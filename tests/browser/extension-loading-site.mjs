import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { extensionIdentity, readExtensionFiles } from '../../scripts/extension-identity.mjs';
import { measurePanelViewport } from '../../scripts/panel-viewport.mjs';
import { LOADING_SITE_URL, classifyLoadingReadiness, classifyLoadingScan } from '../../scripts/loading-scan-diagnostic.mjs';

// Separate, manually dispatched diagnostic. Never changes the completed-page gate.
// One fresh public navigation, one real toolbar grant, at most one explicit Scan.
assert(process.env.CI === 'true' && process.env.GITHUB_ACTIONS === 'true', 'Remote CI only; no local/private browser execution');
const root = resolve(import.meta.dirname, '../..'), dist = resolve(root, 'apps/extension/dist');
const output = resolve(root, 'work/extension-loading-site', new Date().toISOString().replaceAll(':', '-') + '-' + randomUUID());
const limits = { totalMs: 120000, operationMs: 15000, navigationMs: 20000, readinessMs: 10000, readinessReads: 21,
  cleanupMs: 15000, jsonFileBytes: 4 * 1024 * 1024, jsonTotalBytes: 12 * 1024 * 1024, finalReserveBytes: 1024 * 1024,
  pngBytes: 2 * 1024 * 1024, pngTotalBytes: 4 * 1024 * 1024, choices: 256, sourceIds: 4096, messages: 8 };
const started = performance.now(), absoluteDeadline = Date.now() + limits.totalMs;
const receipt = { schema: 1, status: 'INCOMPLETE', source: process.env.GITHUB_SHA ?? null, runId: process.env.GITHUB_RUN_ID ?? null,
  attempt: process.env.GITHUB_RUN_ATTEMPT ?? null, startedAt: new Date().toISOString(), url: LOADING_SITE_URL, limits,
  actions: { navigation: 0, toolbar: 0, scan: 0, review: 0, apply: 0, restore: 0, locate: 0 }, readiness: [], viewportMeasurements: [],
  files: {}, cleanup: {}, limitations: [
    'Separate loading-page diagnostic in owned headless CI Chromium. Not the completed-page public diagnostic or owner-installed Chrome acceptance.',
    'A loading phase may finish before the single Scan. No reload, retry, consent dismissal, throttling or forced readiness is permitted.',
    'No Review, Apply, Restore, Locate, form activation, submission, account or payment action. Source choice state is observed without input values.',
    'A changed public page, challenged response or incomplete evidence is not diagnosed as a product defect. Challenge detection is a bounded text heuristic.',
    'Raw actual Scan messages and public report text are retained when within the explicit JSON cap. No full page DOM, cookies, headers, input values or profile is uploaded.',
    'Report source bindings verify unique generated IDs at observation time. They do not prove a third-party page stayed static during the Scan.',
    'PNG creation is not visual, speech, accessibility-conformance or full-site acceptance. Images require separate review.',
    'JSON/PNG evidence and operation time are bounded. Chromium profile, transient DOM/CDP buffers and process memory are not byte-capped.',
    'A deadline cannot cancel an already dispatched request. The harness stops further actions and closes its context; the outer CI timeout bounds the process.'
  ] };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const inventory = files => Object.entries(files).map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: hash(bytes) })).sort((a, b) => a.path.localeCompare(b.path));
const detail = error => ({ name: String(error?.name ?? 'Error').slice(0, 128), message: String(error?.message ?? error).slice(0, 8192), stack: String(error?.stack ?? '').slice(0, 16384) });
const wait = ms => new Promise(done => setTimeout(done, ms));
let context, session, worker, source, sourceHandle, panel, expected, before, after, telemetry;
let aborted = false, jsonBytes = 0, pngBytes = 0;
const detach = [];
async function bounded(callback, label, maximum = limits.operationMs, cleanup = false) {
  const remaining = cleanup ? maximum : Math.min(maximum, limits.totalMs - (performance.now() - started));
  assert(cleanup || !aborted, 'No operation after a deadline: ' + label);
  assert(remaining > 0, 'Total action deadline reached: ' + label);
  let timer;
  try {
    return await Promise.race([callback(), new Promise((_, reject) => {
      timer = setTimeout(() => { if (!cleanup) aborted = true; reject(Error('Timed out: ' + label)); }, remaining);
    })]);
  } finally { clearTimeout(timer); }
}
async function until(callback, label, maximum = limits.operationMs) {
  const end = Math.min(started + limits.totalMs, performance.now() + maximum);
  while (performance.now() < end) {
    const value = await bounded(callback, label, end - performance.now());
    if (value) return value;
    await wait(Math.min(100, Math.max(0, end - performance.now())));
  }
  throw Error('Observation deadline: ' + label);
}
async function json(name, value, final = false) {
  const bytes = Buffer.from(JSON.stringify(value) + '\n', 'utf8');
  const maximum = final ? limits.finalReserveBytes : limits.jsonFileBytes;
  assert(bytes.length <= maximum && jsonBytes + bytes.length <= limits.jsonTotalBytes - (final ? 0 : limits.finalReserveBytes), 'JSON evidence cap: ' + name);
  await writeFile(resolve(output, name), bytes, { flag: 'wx' }); jsonBytes += bytes.length;
  return { path: name, bytes: bytes.length, sha256: hash(bytes) };
}
function browserSend(method, params) { return bounded(() => session.send(method, params), method); }
async function attach(targetId) {
  const { sessionId } = await browserSend('Target.attachToTarget', { targetId, flatten: false });
  const pending = new Map(); let sequence = 0;
  const listener = event => {
    if (event.sessionId !== sessionId) return;
    const message = JSON.parse(event.message), task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id); clearTimeout(task.timer);
    if (message.error) task.reject(Error(message.error.message)); else task.resolve(message.result);
  };
  session.on('Target.receivedMessageFromTarget', listener);
  detach.push(() => { session.off('Target.receivedMessageFromTarget', listener); for (const task of pending.values()) { clearTimeout(task.timer); task.reject(Error('Owned diagnostic closed')); } pending.clear(); });
  const send = (method, params = {}) => bounded(() => new Promise((resolveTask, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); aborted = true; reject(Error('Panel command timed out: ' + method)); }, limits.operationMs);
    pending.set(id, { resolve: resolveTask, reject, timer });
    browserSend('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(id); reject(error); });
  }), 'panel ' + method);
  await send('Runtime.enable'); await send('Page.enable');
  return { targetId, send, async evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  } };
}
async function uiState() {
  return panel.evaluate(`(() => {
    const scan=document.querySelector('main .scan-button:not(.recovery-scan)');
    return {url:location.href,scanEnabled:scan? !scan.disabled:false,hint:document.querySelector('#page-loading-hint')?.textContent??null,
      reportPresent:Boolean(document.querySelector('.scan-snapshot time')),reportTimestamp:document.querySelector('.scan-snapshot time')?.getAttribute('datetime')??null,
      loadingCaveat:document.querySelector('.loading-snapshot')?.textContent??null,error:document.querySelector('.error')?.textContent?.slice(0,4096)??null,
      reviewOpen:Boolean(document.querySelector('#change-review:not([hidden])')),width:innerWidth,height:innerHeight};
  })()`);
}
async function sourceState() {
  return bounded(() => sourceHandle.evaluate(saved => {
    const current = [...document.querySelectorAll('input[type="checkbox"],input[type="radio"]')];
    const excerpt = (document.body?.innerText ?? '').slice(0, 2000), title = document.title.slice(0, 512);
    return { url: location.href, timeOrigin: performance.timeOrigin, readyState: document.readyState,
      sameDocument: saved.document === document, sameBody: saved.body === document.body,
      title, excerpt, challengeSuspected: /verify (?:that )?you are human|access denied|captcha|checking your browser|unusual traffic/i.test(title + '\n' + excerpt),
      choices: { total: current.length, overflow: current.length > saved.limit || saved.overflow,
        entries: saved.choices.map((node, index) => ({ index, type: node.type, connected: node.isConnected,
          samePosition: current[index] === node, checked: node.checked, indeterminate: node.indeterminate })) } };
  }), 'source identity and choices');
}
async function observation() {
  // Each constituent observation is retained; these reads are not atomic.
  const beginMs = performance.now() - started;
  const tab = await bounded(() => worker.evaluate(id => chrome.tabs.get(id).then(t => ({ id: t.id, url: t.url, status: t.status })), expected.tabId), 'exact source tab');
  const target = (await browserSend('Target.getTargetInfo', { targetId: expected.targetId })).targetInfo;
  return { beginMs, tab, target: { targetId: target.targetId, url: target.url, type: target.type },
    source: await sourceState(), panelTargetId: panel.targetId, ui: await uiState(), endMs: performance.now() - started };
}
async function capture(name, kind) {
  let bytes;
  if (kind === 'panel') {
    const result = await panel.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    assert(result.data.length <= Math.ceil(limits.pngBytes / 3) * 4, 'Encoded PNG cap'); bytes = Buffer.from(result.data, 'base64');
  } else {
    bytes = await bounded(() => source.screenshot({ fullPage: false, caret: 'initial', timeout: limits.operationMs }), 'source screenshot');
  }
  assert(bytes.length <= limits.pngBytes && pngBytes + bytes.length <= limits.pngTotalBytes, 'PNG evidence cap');
  assert(bytes.length >= 24 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', 'PNG header');
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  assert(width > 0 && height > 0 && width <= 8192 && height <= 16384, 'PNG dimensions');
  await writeFile(resolve(output, name), bytes, { flag: 'wx' }); pngBytes += bytes.length;
  return { path: name, bytes: bytes.length, sha256: hash(bytes), width, height, caret: 'initial', originalUncropped: true, visualAcceptance: false };
}
async function installObservation() {
  await panel.evaluate(`(() => {
    globalThis.loadingSiteEvidence={messages:[],injections:[],overflow:false};
    for(const [api,name,kind] of [[chrome.tabs,'sendMessage','messages'],[chrome.scripting,'executeScript','injections']]) {
      const original=api[name];api[name]=function(...args) {
        const row=kind==='messages'?{tabId:args[0],request:structuredClone(args[1])}:{target:structuredClone(args[0]?.target),files:args[0]?.files,injectImmediately:args[0]?.injectImmediately};
        if(loadingSiteEvidence[kind].length<${limits.messages})loadingSiteEvidence[kind].push(row);else loadingSiteEvidence.overflow=true;
        try { const promise=Reflect.apply(original,this,args);
          promise.then(value=>{row.complete=true;if(kind==='messages')row.response=structuredClone(value)},error=>{row.complete=true;row.error=String(error)}).catch(()=>{loadingSiteEvidence.overflow=true});
          return promise;
        }catch(error){row.complete=true;row.error=String(error);throw error;}
      };
    }
  })()`);
}
async function clickScan() {
  const point = await panel.evaluate(`(() => {const e=document.querySelector('main .scan-button:not(.recovery-scan)');if(!e||e.disabled)throw Error('Enabled Scan missing');
    e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();if(!r.width||!r.height)throw Error('Scan geometry missing');return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  receipt.actions.scan++;
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}

await mkdir(resolve(output, '..'), { recursive: true });
await mkdir(output);
try {
  const files = await readExtensionFiles(dist), manifest = JSON.parse(files['manifest.json']);
  receipt.distBefore = inventory(files); receipt.extensionIdentity = extensionIdentity(files, { requireStamp: true });
  assert.deepEqual([...manifest.permissions].sort(), ['activeTab', 'scripting', 'sidePanel'], 'Exact production permissions');
  for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions']) assert.deepEqual(manifest[key] ?? [], [], 'No ' + key);
  receipt.harnessSha256 = hash(await readFile(new URL(import.meta.url)));
  receipt.classifierSha256 = hash(await readFile(new URL('../../scripts/loading-scan-diagnostic.mjs', import.meta.url)));
  // Await native launch timeout, rather than abandon a launch Promise on timeout.
  context = await chromium.launchPersistentContext(resolve(output, 'profile'), { channel: 'chromium', headless: true, timeout: 30000,
    viewport: { width: 1200, height: 1000 }, args: ['--enable-unsafe-extension-debugging', `--disable-extensions-except=${dist}`, `--load-extension=${dist}`] });
  session = await bounded(() => context.browser().newBrowserCDPSession(), 'browser session');
  receipt.browser = await browserSend('Browser.getVersion');
  const extensions = (await browserSend('Extensions.getExtensions')).extensions.filter(item => resolve(item.path) === dist);
  assert.equal(extensions.length, 1, 'One exact extension'); assert.equal(extensions[0].enabled, true, 'Enabled exact extension');
  receipt.extensionId = extensions[0].id;
  worker = await until(() => context.serviceWorkers().find(item => item.url() === `chrome-extension://${receipt.extensionId}/background.js`), 'extension worker');
  await until(() => worker.evaluate(() => chrome.action.onClicked.hasListeners()), 'toolbar listener');
  await bounded(() => worker.evaluate(() => {
    globalThis.loadingSiteToolbar = [];
    chrome.action.onClicked.addListener(tab => { if (loadingSiteToolbar.length < 8) loadingSiteToolbar.push({ id: tab.id, url: tab.url, status: tab.status }); });
  }), 'observe real toolbar');
  source = context.pages()[0] ?? await bounded(() => context.newPage(), 'source tab');
  receipt.actions.navigation++;
  const navigation = await bounded(() => source.goto(LOADING_SITE_URL, { waitUntil: 'domcontentloaded', timeout: limits.navigationMs }), 'single public navigation', limits.navigationMs + 500);
  receipt.navigation = { status: navigation?.status() ?? null, url: source.url() };
  if (source.url() !== LOADING_SITE_URL) { receipt.status = 'NAVIGATION_CHANGED'; }
  else if (!navigation) { receipt.status = 'NAVIGATION_UNVERIFIED'; }
  else if (navigation.status() < 200 || navigation.status() >= 400) { receipt.status = 'HTTP_UNAVAILABLE'; }
  else {
    sourceHandle = await bounded(() => source.evaluateHandle(limit => {
      const choices = [...document.querySelectorAll('input[type="checkbox"],input[type="radio"]')];
      return { document, body: document.body, choices: choices.slice(0, limit), overflow: choices.length > limit, limit };
    }, limits.choices), 'source identity handle');
    receipt.sourceBeforeToolbar = await sourceState();
    await bounded(() => source.bringToFront(), 'foreground source');
    const targets = (await browserSend('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] })).targetInfos.filter(item => item.url === LOADING_SITE_URL);
    assert.equal(targets.length, 1, 'One exact source tab target');
    receipt.actions.toolbar++;
    await browserSend('Extensions.triggerAction', { id: receipt.extensionId, targetId: targets[0].targetId });
    const toolbar = await until(() => worker.evaluate(() => loadingSiteToolbar.length ? loadingSiteToolbar[0] : null), 'actual toolbar event');
    receipt.toolbar = toolbar; assert(Number.isSafeInteger(toolbar.id) && toolbar.id >= 0 && toolbar.url === LOADING_SITE_URL, 'Exact numeric toolbar source');
    const panelUrl = `chrome-extension://${receipt.extensionId}/index.html`;
    const panelTarget = await until(async () => (await browserSend('Target.getTargets')).targetInfos.find(item => item.url === panelUrl), 'actual side panel');
    panel = await attach(panelTarget.targetId);
    await until(() => panel.evaluate('Boolean(document.querySelector("main .scan-button:not(.recovery-scan)"))'), 'mounted Scan control');
    expected = { tabId: toolbar.id, targetId: targets[0].targetId, url: LOADING_SITE_URL, timeOrigin: receipt.sourceBeforeToolbar.timeOrigin, panelTargetId: panel.targetId, panelUrl };
    receipt.expected = expected;
    receipt.viewport = await measurePanelViewport({ phase: 'initial-native', waitForVisibility: true, observations: receipt.viewportMeasurements,
      deadline: absoluteDeadline, sleep: wait, read: maximum => bounded(() => panel.evaluate('({width:innerWidth,height:innerHeight,devicePixelRatio})'), 'panel visible viewport', maximum) });
    await installObservation();
    const readinessStart = performance.now(), readinessEnd = readinessStart + limits.readinessMs; let readiness;
    for (let index = 0; index < limits.readinessReads && performance.now() - readinessStart < limits.readinessMs; index++) {
      const read = { index, beginMs: performance.now() - started }; receipt.readiness.push(read);
      try {
        before = await bounded(observation, 'bounded loading readiness observation', readinessEnd - performance.now());
        readiness = classifyLoadingReadiness(before, expected); read.observation = before; read.classification = readiness;
      } catch (error) { read.error = detail(error); throw error; }
      finally { read.endMs = performance.now() - started; }
      if (readiness.status !== 'WAITING_FOR_OBSERVABLE_LOADING_PHASE') break;
      await wait(Math.min(500, Math.max(0, limits.readinessMs - (performance.now() - readinessStart))));
    }
    receipt.readinessElapsedMs = performance.now() - readinessStart;
    receipt.status = readiness?.status ?? 'READINESS_NOT_OBSERVED';
    if (readiness?.status === 'ELIGIBLE_LOADING_SCAN') {
      assert.equal(before.ui.reviewOpen, false, 'No Review opened');
      assert.deepEqual(await panel.evaluate('loadingSiteEvidence'), { messages: [], injections: [], overflow: false }, 'No command before explicit Scan');
      await clickScan();
      await until(() => panel.evaluate('Boolean((loadingSiteEvidence.messages[0]?.complete || document.querySelector(".error")) && !document.querySelector("main .scan-button").disabled)'), 'single Scan response or error');
      telemetry = await panel.evaluate('loadingSiteEvidence');
      // Preserve failed as well as successful real responses before classification.
      receipt.files.transport = await json('transport.json', telemetry);
      const response = telemetry.messages[0]?.response;
      const ids = [...new Set([...(response?.report?.findings ?? []), ...(response?.report?.financialCommitments ?? [])].map(item => item.clearviewId))].sort();
      assert(ids.length <= limits.sourceIds && ids.every(id => typeof id === 'string' && /^cv-\d+$/.test(id)), 'Bounded generated report source IDs');
      const sourceBindings = await bounded(() => source.evaluate(values => values.map(id => ({ id, count: document.querySelectorAll(`[data-clearview-id="${id}"]`).length })), ids), 'exact report source bindings');
      after = await observation();
      const evidence = { expected, before, after, telemetry, sourceBindings };
      receipt.files.observations = await json('observations.json', evidence);
      receipt.classification = classifyLoadingScan(evidence); receipt.status = receipt.classification.status;
      receipt.responseIdentity = response?.ok === true ? { documentToken: response.documentToken, reportId: response.reportId, url: response.url, timestamp: response.report?.timestamp, pageLoading: response.pageLoading } : null;
      receipt.reviewRemainedClosed = after.ui.reviewOpen === false;
      if (!receipt.reviewRemainedClosed) receipt.status = 'ACTION_SCOPE_MISMATCH';
    }
    // Only after the decisive observations. These images cannot establish scan-time readiness.
    if (!aborted) {
      try {
        const captureBefore = await sourceState();
        receipt.files.panel = await capture('panel-native.png', 'panel');
        receipt.files.source = await capture('source.png', 'source');
        const captureAfter = await sourceState();
        receipt.capture = { before: captureBefore, after: captureAfter, sourceChoicesUnchanged: JSON.stringify(captureBefore.choices) === JSON.stringify(captureAfter.choices),
          sourceIdentityUnchanged: captureAfter.sameDocument && captureAfter.sameBody && captureAfter.url === expected.url && captureAfter.timeOrigin === expected.timeOrigin };
      } catch (error) { receipt.captureError = detail(error); }
    }
  }
} catch (error) {
  receipt.error = detail(error);
  receipt.status = aborted ? 'HARNESS_DEADLINE' : receipt.actions.navigation === 1 && !receipt.navigation ? 'NAVIGATION_ERROR' : 'DIAGNOSTIC_ERROR';
  // Do not send a further browser request after a possibly in-flight timeout.
  if (telemetry && !receipt.files.transport) {
    try { receipt.files.transport = await json('transport.json', telemetry); }
    catch (saveError) { receipt.transportRetentionError = detail(saveError); }
  }
} finally {
  for (const fn of detach) fn(); receipt.cleanup.listenersDetached = true;
  if (context) {
    try { await bounded(() => context.close(), 'owned context cleanup', limits.cleanupMs, true); receipt.cleanup.contextClosed = true; }
    catch (error) { receipt.cleanup.contextError = detail(error); }
  }
  try { receipt.distAfter = inventory(await bounded(() => readExtensionFiles(dist), 'dist verification', 5000, true)); receipt.cleanup.distUnchanged = JSON.stringify(receipt.distAfter) === JSON.stringify(receipt.distBefore); }
  catch (error) { receipt.cleanup.distError = detail(error); }
  receipt.deadlineAborted = aborted; receipt.finishedAt = new Date().toISOString(); receipt.elapsedMs = performance.now() - started;
  receipt.diagnosticCompleted = ['CAVEATED_LOADING_SNAPSHOT_ACCEPTED', 'CONSERVATIVE_PAGE_NOT_READY'].includes(receipt.status)
    && !aborted && !receipt.captureError && receipt.capture?.sourceChoicesUnchanged === true && receipt.capture.sourceIdentityUnchanged === true
    && receipt.cleanup.contextClosed === true && receipt.cleanup.distUnchanged === true;
  receipt.productAcceptance = false;
  await json('receipt.json', receipt, true);
  console.log(JSON.stringify({ status: receipt.status, diagnosticCompleted: receipt.diagnosticCompleted, productAcceptance: false, output }));
  if (!receipt.diagnosticCompleted) process.exitCode = 1;
}
