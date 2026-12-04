import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { extensionIdentity, readExtensionFiles } from '../../scripts/extension-identity.mjs';
import { measurePanelViewport } from '../../scripts/panel-viewport.mjs';

// CI-only owned fixture. An unfinished image response controls real document loading.
// No API failure simulation, host permission expansion, Apply, Restore or submission.
const root = resolve(import.meta.dirname, '../..');
const dist = resolve(root, 'apps/extension/dist');
const output = resolve(root, 'work/extension-partial-loading', new Date().toISOString().replaceAll(':', '-'));
const hintText = 'This page is still loading. Wait for it to finish for a more complete scan.';
const privateMarker = 'C211_FICTIONAL_PRIVATE_VALUE';
const loadingNote = 'The page was still loading when scanned. These results cover the content available then. After loading finishes, select the scan button to start a new scan.';
let viewport = null;
const limits = { totalMs: 120000, operationMs: 15000, cleanupMs: 15000, jsonBytes: 2 * 1024 * 1024, pngBytes: 2 * 1024 * 1024, pngTotalBytes: 4 * 1024 * 1024, events: 64 };
const deadline = Date.now() + limits.totalMs;
const receipt = { status: 'INCOMPLETE', startedAt: new Date().toISOString(), viewport, viewportMeasurements: [], limits, phases: {}, actions: { toolbar: 0, scan: 0, exports: 0, review: 0, cancel: 0, apply: 0, restore: 0 }, requests: [], scripts: [], checks: [], cleanup: {}, limitations: [
  'Controlled headless Chromium; lifecycle captures use the measured native panel viewport. Not owner-installed Chrome, physical monitor, speech, comprehension or WCAG certification.',
  'This case covers a useful partial Scan, matching completion with its report retained, and an explicit completed rescan. Unrelated-tab and pending-lookup races, empty loading shells and indefinitely stalled public sites remain outside this proof.',
  'The real JSON export Blob is observed without replacing the Blob, object URL or download action. Exported report content is checked; successful filesystem delivery is not claimed.',
  'Screenshots use a disclosed panel-only scroll to the historical caveat. Source-page scrolling and source state are not changed for capture.',
  'Source Debugger observation starts before the toolbar action. Panel API observation starts after the panel mounts; earlier API calls are not individually intercepted.',
  'JSON and PNG outputs are capped. Chromium profile, process memory and temporary protocol allocations are not byte-capped. Profiles remain private and are not uploaded.',
  'Promise deadlines cannot cancel an already dispatched operation. Cleanup and the CI process timeout bound the owned processes.'
] };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const inventory = files => Object.entries(files).map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: hash(bytes) })).sort((a, b) => a.path.localeCompare(b.path));
const detail = error => ({ name: error.name, message: error.message, stack: error.stack });
const wait = ms => new Promise(done => setTimeout(done, ms));
let context, session, worker, source, sourceCDP, sourceBody, panel, server, heldResponse, imageReleased = false, pngBytes = 0;
const sockets = new Set(), detach = [];
let eventOverflow = false;
function event(list, value) { if (list.length < limits.events) list.push(value); else eventOverflow = true; }
async function bounded(callback, label, maximum = limits.operationMs, cleanup = false) {
  const remaining = cleanup ? maximum : Math.min(maximum, deadline - Date.now());
  assert(remaining > 0, 'Total action deadline reached: ' + label);
  let timer;
  try { return await Promise.race([callback(), new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Timed out: ' + label)), remaining); })]); }
  finally { clearTimeout(timer); }
}
async function until(callback, label) {
  const end = Math.min(deadline, Date.now() + 15000);
  while (Date.now() < end) { const value = await bounded(callback, label, end - Date.now()); if (value) return value; await wait(50); }
  throw Error('Timed out: ' + label);
}
async function json(name, value) {
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n');
  assert(bytes.length <= limits.jsonBytes, 'JSON evidence cap');
  await writeFile(resolve(output, name), bytes);
  return { path: name, bytes: bytes.length, sha256: hash(bytes) };
}
function check(name, actual, expected = true) { assert.deepEqual(actual, expected, name); receipt.checks.push(name); }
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
  detach.push(() => { session.off('Target.receivedMessageFromTarget', listener); for (const task of pending.values()) { clearTimeout(task.timer); task.reject(Error('Owned harness closed')); } pending.clear(); });
  const send = (method, params = {}) => bounded(() => new Promise((resolveTask, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(Error('Panel command timed out: ' + method)); }, limits.operationMs);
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
async function click(selector) {
  const point = await panel.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e || e.disabled) throw Error('Enabled control missing'); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); if (!r.width || !r.height) throw Error('Control geometry missing'); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function measuredViewport(phase, waitForVisibility = false) {
  return measurePanelViewport({ phase, waitForVisibility, observations: receipt.viewportMeasurements, deadline, sleep: wait,
    read: maximum => bounded(() => panel.evaluate('({width:innerWidth,height:innerHeight,devicePixelRatio})'),
      'panel viewport ' + phase, Math.min(maximum, limits.operationMs)) });
}
async function captureBoundary() {
  const dom = await panel.evaluate(`(() => {
    const selectors=['#root','.panel','header.brand','main','footer'];
    const shape=e=>({tag:e.tagName,id:e.id,className:e.className,rect:e.getBoundingClientRect().toJSON(),
      text:e.textContent.slice(0,200),textLength:e.textContent.length,
      computed:{display:getComputedStyle(e).display,position:getComputedStyle(e).position,minHeight:getComputedStyle(e).minHeight,
        height:getComputedStyle(e).height,overflowX:getComputedStyle(e).overflowX,overflowY:getComputedStyle(e).overflowY}});
    if(!globalThis.clearviewCaptureNodes)globalThis.clearviewCaptureNodes=new Map(selectors.map(s=>[s,[...document.querySelectorAll(s)]]));
    const groups=selectors.map(selector=>{const nodes=[...document.querySelectorAll(selector)],saved=clearviewCaptureNodes.get(selector);
      return {selector,count:nodes.length,truncated:nodes.length>8,sameNodesAsFirstCapture:nodes.length===saved.length&&nodes.every((n,i)=>n===saved[i]),nodes:nodes.slice(0,8).map(shape)};});
    const bodyHtml=document.body.outerHTML, visual=visualViewport;
    const points=[...new Set([20,Math.floor(innerHeight/2),innerHeight-1,864,865,900,999])];
    return {url:location.href,readyState:document.readyState,fontStatus:document.fonts.status,
      bodyHtml:bodyHtml.slice(0,262144),bodyHtmlLength:bodyHtml.length,bodyTruncated:bodyHtml.length>262144,groups,
      viewport:{width:innerWidth,height:innerHeight,outerWidth,outerHeight,devicePixelRatio,scrollX,scrollY},
      visualViewport:visual?{width:visual.width,height:visual.height,offsetLeft:visual.offsetLeft,offsetTop:visual.offsetTop,pageLeft:visual.pageLeft,pageTop:visual.pageTop,scale:visual.scale}:null,
      screen:{width:screen.width,height:screen.height,availWidth:screen.availWidth,availHeight:screen.availHeight},
      documentElement:shape(document.documentElement),body:shape(document.body),
      hitTests:points.map(y=>{const x=Math.floor(innerWidth/2),e=document.elementFromPoint(x,y);return {x,y,insideViewport:y>=0&&y<innerHeight,element:e?shape(e):null}})};
  })()`);
  dom.bodySha256 = hash(Buffer.from(dom.bodyHtml));
  const layoutMetrics = await panel.send('Page.getLayoutMetrics');
  async function windowMetrics(targetId) {
    try {
      const targetWindow = await browserSend('Browser.getWindowForTarget', { targetId });
      const actualBounds = await browserSend('Browser.getWindowBounds', { windowId: targetWindow.windowId });
      return { available: true, targetId, targetWindow, actualBounds };
    } catch (error) { return { available: false, targetId, error: detail(error) }; }
  }
  const targets = (await browserSend('Target.getTargets')).targetInfos.filter(target => target.targetId === panel.targetId || target.targetId === receipt.sourceTargetId);
  return { dom, layoutMetrics, targets, nativeWindows: { panel: await windowMetrics(panel.targetId), source: await windowMetrics(receipt.sourceTargetId) } };
}
function assertCaptureState(capture, requireNativeDimensions = true) {
  for (const state of [capture.boundaryBefore, capture.boundaryAfter]) {
    check('Capture keeps full bounded body DOM', state.dom.bodyTruncated, false);
    if (requireNativeDimensions) check('Capture DOM keeps measured native viewport',
      { width: state.dom.viewport.width, height: state.dom.viewport.height, devicePixelRatio: state.dom.viewport.devicePixelRatio }, capture.expectedViewport);
    for (const group of state.dom.groups) {
      check('One rendered ' + group.selector, group.count, 1);
      check('Stable captured ' + group.selector, group.sameNodesAsFirstCapture);
    }
  }
  check('Capture preserves exact body DOM', capture.boundaryAfter.dom.bodySha256, capture.boundaryBefore.dom.bodySha256);
  if (requireNativeDimensions) check('PNG matches measured native pixels', capture.dimensionsMatchExpected);
}
async function image(name, expectedViewport = viewport) {
  // Preserve the full original surface. Do not crop away a possible capture anomaly.
  const boundaryBefore = await captureBoundary();
  const result = await panel.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  assert(result.data.length <= Math.ceil(limits.pngBytes / 3) * 4, 'Encoded PNG cap');
  const bytes = Buffer.from(result.data, 'base64');
  assert(bytes.length <= limits.pngBytes && pngBytes + bytes.length <= limits.pngTotalBytes, 'PNG evidence cap');
  assert(bytes.length >= 24 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', 'PNG signature and header');
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  assert(width > 0 && height > 0 && width <= 8192 && height <= 16384, 'Bounded PNG dimensions');
  pngBytes += bytes.length; await writeFile(resolve(output, name), bytes);
  const boundaryAfter = await captureBoundary();
  const expectedPixels = { width: Math.round(expectedViewport.width * expectedViewport.devicePixelRatio), height: Math.round(expectedViewport.height * expectedViewport.devicePixelRatio) };
  return { path: name, bytes: bytes.length, sha256: hash(bytes), width, height, expectedViewport, expectedPixels,
    dimensionsMatchExpected: width === expectedPixels.width && height === expectedPixels.height,
    originalUncropped: true, visualAcceptance: 'PENDING_INDEPENDENT_IMAGE_REVIEW', caret: 'initial; no capture-time alteration', boundaryBefore, boundaryAfter };
}
async function sourceState() {
  assert(await bounded(() => sourceBody.evaluate(node => node.isConnected && node === document.body), 'body identity'), 'Original source body changed');
  return bounded(() => source.evaluate(() => {
    const copy = document.body.cloneNode(true);
    for (const node of copy.querySelectorAll('[data-clearview-id]')) node.removeAttribute('data-clearview-id');
    return { url: location.href, nonce: window.fixtureNonce, timeOrigin: performance.timeOrigin, readyState: document.readyState, markup: copy.innerHTML,
      checked: document.querySelector('#extra').checked, privateValue: document.querySelector('#private').value,
      sourceIds: document.querySelectorAll('[data-clearview-id]').length, extraSourceId: document.querySelector('#extra').getAttribute('data-clearview-id'), events: structuredClone(window.fixtureEvents) };
  }), 'source state');
}
async function uiState() {
  return panel.evaluate(`(() => {
    const scan = document.querySelector('main .scan-button:not(.recovery-scan)'), hint = document.querySelector('#page-loading-hint');
    const shape = e => { if (!e) return null; const r=e.getBoundingClientRect(), s=getComputedStyle(e), range=document.createRange(); range.selectNodeContents(e); return {text:e.textContent,rect:r.toJSON(),fontSize:s.fontSize,color:s.color,background:s.backgroundColor,role:e.getAttribute('role'),live:e.getAttribute('aria-live'),lines:[...range.getClientRects()].map(r=>r.toJSON())}; };
    const copy = document.querySelector('main')?.cloneNode(true); copy?.querySelector('#page-loading-hint')?.remove(); copy?.querySelector('.scan-button')?.removeAttribute('aria-describedby');
    return {url:location.href,width:innerWidth,height:innerHeight,fontStatus:document.fonts.status,scan:scan?{text:scan.textContent,enabled:!scan.disabled,describedBy:scan.getAttribute('aria-describedby')}:null,
      hint:shape(hint),historical:shape(document.querySelector('.loading-snapshot')),snapshot:shape(document.querySelector('.scan-snapshot')),error:document.querySelector('.error')?.textContent??null,reportPresent:Boolean(document.querySelector('.summary-card,.receipt,.scan-snapshot')),reviewOpen:document.querySelector('#change-review')?.hidden===false,
      normalizedMain:copy?.innerHTML,telemetry:globalThis.loadingEvidence??null};
  })()`);
}
async function tabState() { return bounded(() => worker.evaluate(id => chrome.tabs.get(id), receipt.sourceTabId), 'actual Chrome tab'); }
function assertSourceUnchanged(before, after) {
  for (const key of ['url', 'nonce', 'timeOrigin', 'markup', 'checked', 'privateValue', 'events']) check('Source unchanged: ' + key, after[key], before[key]);
}

async function revealHistoricalCaveat() {
  return panel.evaluate(`(() => { const before={x:scrollX,y:scrollY}, e=document.querySelector('.loading-snapshot'); if(!e)return {found:false,before,after:before}; e.scrollIntoView({block:'center',behavior:'instant'}); return {found:true,before,after:{x:scrollX,y:scrollY}}; })()`);
}
function assertHistoricalCaveat(ui) {
  check('Historical caveat stays exact', ui.historical?.text, loadingNote);
  const rect=ui.historical.rect;
  check('Historical caveat is visible for capture', rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.right <= viewport.width && rect.top >= 0 && rect.bottom <= viewport.height);
}
function assertInjection(injection) {
  check('Injection targets actual source', injection.target, {tabId:receipt.sourceTabId});
  check('Production script injected immediately', [injection.files,injection.injectImmediately], [['contentScript.js'],true]);
}
function assertScanCall(call, state) {
  check('Only explicit Scan commands',call.request.action,'scan'); check('Scan targets numeric source tab',call.tabId,receipt.sourceTabId);
  const response=call.response; check('Real Scan succeeds',response?.ok); check('Response URL remains exact',response.url,receipt.sourceUrl);
  check('Real document and report identifiers',typeof response.documentToken==='string' && response.documentToken.length>0 && typeof response.reportId==='string' && response.reportId.length>0);
  check('Identified monthly amount remains selected',response.report.summary.totalRecurringMonthly,29.99); check('Scan applies no changes',response.report.safeModeActive,false);
  const choices=response.report.findings.filter(item=>item.ruleId==='DP-001'); check('One financial source finding',choices.length,1); check('Finding binds real checkbox',choices[0].clearviewId,state.extraSourceId);
  check('Private value omitted from response report',JSON.stringify(response.report).includes(privateMarker),false);
}
async function exportSnapshot() {
  const index=receipt.actions.exports++;
  await click('.export-button');
  await until(()=>panel.evaluate(`Boolean(loadingEvidence.exports[${index}]?.complete)`),'real JSON export Blob');
  const value=await panel.evaluate(`loadingEvidence.exports[${index}]`);
  assert(!value.error,'JSON Blob read failed: '+value.error); assert.equal(typeof value.text,'string');
  const bytes=Buffer.from(value.text); assert.equal(bytes.length,value.size); assert(bytes.length<=limits.jsonBytes,'JSON Blob cap');
  return {...value,sha256:hash(bytes),parsed:JSON.parse(value.text)};
}

function releaseImage() {
  if (!heldResponse || imageReleased) return;
  imageReleased = true;
  heldResponse.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>');
}
const fixture = Buffer.from(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Owned ClearView loading fixture</title><style>body{font:18px Arial;color:#111;background:white;margin:32px}label{display:block;margin:24px 0}</style><body><main><h1>Fictional membership review</h1><form><label><input id="extra" type="checkbox" checked> Optional membership $29.99/mo</label><label for="private">Fictional private note</label><input id="private" type="password" autocomplete="off"><button type="button">Continue reviewing</button></form><img src="/held.svg" width="1" height="1" alt=""></main><script>window.fixtureNonce=crypto.randomUUID();window.fixtureEvents=[];document.querySelector('#private').value=${JSON.stringify(privateMarker)};for(const type of ['input','change','submit'])document.addEventListener(type,event=>{fixtureEvents.push({type,id:event.target.id});if(type==='submit')event.preventDefault()});</script></body></html>`);

await mkdir(output, { recursive: true });
try {
  const files = await readExtensionFiles(dist);
  receipt.distBefore = inventory(files); receipt.extensionIdentity = extensionIdentity(files, { requireStamp: true });
  const manifest = JSON.parse(files['manifest.json']);
  check('Exact existing permissions', [...manifest.permissions].sort(), ['activeTab', 'scripting', 'sidePanel']);
  for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions']) check('No ' + key, manifest[key] ?? [], []);
  receipt.fixtureSha256 = hash(fixture); receipt.harnessSha256 = hash(await readFile(new URL(import.meta.url)));
  receipt.viewportHelperSha256 = hash(await readFile(new URL('../../scripts/panel-viewport.mjs', import.meta.url)));
  server = createServer((request, response) => {
    event(receipt.requests, { method: request.method, path: request.url });
    if (request.method === 'GET' && request.url === '/fixture') { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(fixture); }
    else if (request.method === 'GET' && request.url === '/held.svg' && !heldResponse) { heldResponse = response; response.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' }); response.flushHeaders(); }
    else { response.writeHead(request.url === '/favicon.ico' ? 204 : 404); response.end(); }
  });
  server.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  await bounded(() => new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); }), 'owned server');
  receipt.sourceUrl = `http://127.0.0.1:${server.address().port}/fixture`;
  // Await the launch's native timeout; do not abandon it in a Promise race.
  context = await chromium.launchPersistentContext(resolve(output, 'profile'), { channel: 'chromium', headless: true, timeout: 30000, viewport: { width: 1200, height: 1000 }, args: ['--enable-unsafe-extension-debugging', `--disable-extensions-except=${dist}`, `--load-extension=${dist}`] });
  session = await bounded(() => context.browser().newBrowserCDPSession(), 'browser session');
  receipt.browser = (await browserSend('Browser.getVersion')).product;
  const extensions = (await browserSend('Extensions.getExtensions')).extensions.filter(item => resolve(item.path) === dist);
  check('One exact loaded extension', extensions.length, 1); receipt.extensionId = extensions[0].id;
  worker = await until(() => context.serviceWorkers().find(item => item.url() === `chrome-extension://${receipt.extensionId}/background.js`), 'exact extension worker');
  await until(() => worker.evaluate(() => chrome.action.onClicked.hasListeners()), 'toolbar listener');
  await bounded(() => worker.evaluate(() => { globalThis.loadingToolbarEvents = []; chrome.action.onClicked.addListener(tab => { if (loadingToolbarEvents.length < 8) loadingToolbarEvents.push({ id: tab.id, url: tab.url, status: tab.status }); }); }), 'toolbar observation');
  source = context.pages()[0] ?? await bounded(() => context.newPage(), 'source page');
  await bounded(() => source.goto(receipt.sourceUrl, { waitUntil: 'domcontentloaded', timeout: 15000 }), 'fixture DOM');
  await until(() => Boolean(heldResponse), 'held image request');
  sourceBody = await bounded(() => source.locator('body').elementHandle(), 'original source body');
  sourceCDP = await bounded(() => context.newCDPSession(source), 'source protocol');
  sourceCDP.on('Debugger.scriptParsed', script => { if (script.url.startsWith(`chrome-extension://${receipt.extensionId}/`)) event(receipt.scripts, { url: script.url, scriptId: script.scriptId, executionContextId: script.executionContextId }); });
  await bounded(() => sourceCDP.send('Debugger.enable'), 'source script observation');
  receipt.sourceBefore = await sourceState(); check('Controlled document is interactive', receipt.sourceBefore.readyState, 'interactive');
  await bounded(() => source.bringToFront(), 'source foreground');
  const targets = (await browserSend('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] })).targetInfos.filter(item => item.url === receipt.sourceUrl);
  check('One exact source target', targets.length, 1); receipt.sourceTargetId = targets[0].targetId;
  receipt.actions.toolbar++; await browserSend('Extensions.triggerAction', { id: receipt.extensionId, targetId: receipt.sourceTargetId });
  const toolbar = await until(() => worker.evaluate(url => loadingToolbarEvents.find(tab => tab.url === url), receipt.sourceUrl), 'delivered source toolbar');
  receipt.sourceTabId = toolbar.id; receipt.toolbar = toolbar; check('Numeric source tab', Number.isInteger(toolbar.id));
  const panelTarget = await until(async () => (await browserSend('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${receipt.extensionId}/index.html`), 'actual side panel');
  panel = await attach(panelTarget.targetId); receipt.panelTargetId = panelTarget.targetId;
  await until(() => panel.evaluate('Boolean(document.querySelector("main .scan-button:not(:disabled)"))'), 'explicit enabled Scan');
  await panel.evaluate('document.fonts.ready');
  viewport = await measuredViewport('initial-native', true); receipt.viewport = viewport;
  receipt.visualAcceptance = 'PENDING_INDEPENDENT_IMAGE_REVIEW';
  await panel.evaluate(`(() => {
    globalThis.loadingEvidence={messages:[],injections:[],exports:[],overflow:false};
    for (const [api,name,kind] of [[chrome.tabs,'sendMessage','messages'],[chrome.scripting,'executeScript','injections']]) {
      const original=api[name]; api[name]=function(...args) {
        const row=kind==='messages'?{tabId:args[0],request:structuredClone(args[1])}:{target:structuredClone(args[0]?.target),files:args[0]?.files,injectImmediately:args[0]?.injectImmediately};
        if(loadingEvidence[kind].length<16)loadingEvidence[kind].push(row);else loadingEvidence.overflow=true;
        const promise=Reflect.apply(original,this,args);
        promise.then(value=>{row.complete=true;if(kind==='messages')row.response=structuredClone(value)},error=>{row.complete=true;row.error=String(error)}).catch(()=>{loadingEvidence.overflow=true});
        return promise;
      };
    }
    const create=URL.createObjectURL;
    URL.createObjectURL=function(...args) {
      const url=Reflect.apply(create,this,args), blob=args[0];
      if(blob instanceof Blob && blob.type==='application/json') {
        const row={type:blob.type,size:blob.size,complete:false};
        if(loadingEvidence.exports.length<4 && blob.size<=2097152) {
          loadingEvidence.exports.push(row);
          blob.text().then(text=>{row.text=text;row.complete=true},error=>{row.error=String(error);row.complete=true}).catch(()=>{loadingEvidence.overflow=true});
        } else loadingEvidence.overflow=true;
      }
      return url;
    };
  })()`);
  receipt.lifecycleViewport = viewport;
  const loading = { tab: await tabState(), source: await sourceState(), ui: await uiState(), scripts: [...receipt.scripts] };
  receipt.phases.loading = await json('loading.json', loading);
  check('Actual bound tab is loading', loading.tab.status, 'loading'); check('Same tab URL', loading.tab.url, receipt.sourceUrl);
  check('Loading Scan remains enabled', loading.ui.scan.enabled); check('Hint describes Scan', loading.ui.scan.describedBy, 'page-loading-hint');
  check('Plain loading hint', loading.ui.hint?.text, hintText); check('Hint text is 16px', loading.ui.hint.fontSize, '16px');
  check('Hint is neutral, not alert/live', [loading.ui.hint.role, loading.ui.hint.live], [null, null]);
  check('Viewport matches native width', loading.ui.width, viewport.width); check('Fonts loaded', loading.ui.fontStatus, 'loaded');
  check('Hint is within the viewport', loading.ui.hint.rect.left >= 0 && loading.ui.hint.rect.right <= viewport.width && loading.ui.hint.rect.top >= 0 && loading.ui.hint.rect.bottom <= viewport.height);
  check('No report before Scan', loading.ui.reportPresent, false); check('No source scan markers', loading.source.sourceIds, 0); check('No content script before Scan', loading.scripts, []);
  check('No requests before Scan', [loading.ui.telemetry.messages, loading.ui.telemetry.injections], [[], []]); assertSourceUnchanged(receipt.sourceBefore, loading.source);
  receipt.actions.scan++; await click('main .scan-button:not(.recovery-scan)');
  await until(() => panel.evaluate('Boolean((loadingEvidence.messages[0]?.complete || document.querySelector(".error")) && !document.querySelector("main .scan-button").disabled)'), 'partial Scan response or error');
  const partialCaptureScroll = await revealHistoricalCaveat();
  const partial = { tab: await tabState(), source: await sourceState(), ui: await uiState(), scripts: [...receipt.scripts], imageHeld: !imageReleased && !heldResponse.writableEnded, captureScroll: partialCaptureScroll };
  partial.screenshot = await image('partial-report-native.png');
  receipt.phases.partial = await json('partial.json', partial);
  assertCaptureState(partial.screenshot);
  check('Image remains held during partial Scan', partial.imageHeld);
  check('Partial Scan uses a loading tab', partial.tab.status, 'loading'); check('Partial document remains interactive', partial.source.readyState, 'interactive');
  check('Partial Scan has current loading hint', partial.ui.hint?.text, hintText); check('Partial Scan is idle and enabled', partial.ui.scan.enabled);
  check('Accepted partial report has no UI error', partial.ui.error, null);
  assertHistoricalCaveat(partial.ui);
  const partialMessages = partial.ui.telemetry.messages, partialInjections = partial.ui.telemetry.injections;
  check('Exactly one explicit partial Scan', partialMessages.length, 1); assertScanCall(partialMessages[0], partial.source);
  check('One partial content injection', partialInjections.length, 1); assertInjection(partialInjections[0]);
  const partialResponse = partialMessages[0].response;
  check('Real response retains loading metadata', partialResponse.pageLoading);
  check('Real partial report contains caveat', partialResponse.report.limitations.includes(loadingNote));
  check('Actual partial findings or charges exist', partialResponse.report.findings.length > 0 || partialResponse.report.financialCommitments.length > 0);
  check('Source observer sees real partial injection', partial.scripts.some(item => item.url.endsWith('/contentScript.js')));
  assertSourceUnchanged(receipt.sourceBefore, partial.source);
  const partialExport = await exportSnapshot();
  const baseline = { export: partialExport, ui: await uiState(), source: await sourceState() };
  receipt.phases.partialExport = await json('partial-export.json', baseline);
  check('Actual partial JSON matches returned report', partialExport.parsed.report, partialResponse.report);
  check('Partial export keeps caveat', partialExport.parsed.report.limitations.includes(loadingNote));
  check('Partial export excludes private value', partialExport.text.includes(privateMarker), false);
  check('Export does not send command', baseline.ui.telemetry.messages, partialMessages); check('Export does not inject', baseline.ui.telemetry.injections, partialInjections);
  assertSourceUnchanged(receipt.sourceBefore, baseline.source);
  releaseImage(); receipt.imageReleasedNormally = true;
  await until(async () => (await tabState()).status === 'complete' && await bounded(() => source.evaluate(() => document.readyState === 'complete'), 'document completion'), 'matching source completion');
  await until(async () => !(await uiState()).hint, 'current hint removed on completion');
  const completeCaptureScroll = await revealHistoricalCaveat();
  const complete = { tab: await tabState(), source: await sourceState(), ui: await uiState(), scripts: [...receipt.scripts], captureScroll: completeCaptureScroll };
  complete.screenshot = await image('completed-with-partial-report-native.png'); receipt.phases.complete = await json('complete.json', complete);
  assertCaptureState(complete.screenshot);
  check('Completion removes only current hint and description', complete.ui.normalizedMain, baseline.ui.normalizedMain);
  check('Completion keeps explicit Scan enabled', complete.ui.scan.enabled); check('Current loading description removed', complete.ui.scan.describedBy, null);
  check('Completion keeps a report', complete.ui.reportPresent); assertHistoricalCaveat(complete.ui);
  check('Completion does not dispatch a command', complete.ui.telemetry.messages, partialMessages); check('Completion does not inject', complete.ui.telemetry.injections, partialInjections);
  check('Completion adds no extension script', complete.scripts, partial.scripts); assertSourceUnchanged(receipt.sourceBefore, complete.source);
  const completedExport = await exportSnapshot();
  const retained = { export: completedExport, ui: await uiState(), source: await sourceState() };
  receipt.phases.retainedExport = await json('retained-export.json', retained);
  check('Actual retained JSON preserves entire partial report including timestamp', completedExport.parsed.report, partialExport.parsed.report);
  check('Retained JSON matches original real response', completedExport.parsed.report, partialResponse.report);
  check('Retained export keeps caveat', completedExport.parsed.report.limitations.includes(loadingNote));
  check('Retained export excludes private value', completedExport.text.includes(privateMarker), false);
  check('Retained export sends no command', retained.ui.telemetry.messages, partialMessages); check('Retained export does not inject', retained.ui.telemetry.injections, partialInjections);
  assertSourceUnchanged(receipt.sourceBefore, retained.source);
  receipt.actions.scan++; await click('main .scan-button:not(.recovery-scan)');
  await until(() => panel.evaluate('Boolean((loadingEvidence.messages[1]?.complete || document.querySelector(".error")) && !document.querySelector("main .scan-button").disabled)'), 'explicit completed rescan response or error');
  const scanned = { tab: await tabState(), source: await sourceState(), ui: await uiState(), scripts: [...receipt.scripts] };
  receipt.phases.rescanned = await json('rescanned.json', scanned);
  const messages = scanned.ui.telemetry.messages, injections = scanned.ui.telemetry.injections;
  check('Exactly two explicit Scans', messages.length, 2); check('First response remains unchanged', messages[0], partialMessages[0]);
  assertScanCall(messages[1], scanned.source);
  check('Rescan request retains exact previous report ID', messages[1].request.reportId, partialResponse.reportId);
  check('Rescan request retains exact source document token', messages[1].request.documentToken, partialResponse.documentToken);
  check('Exactly two explicit content injections', injections.length, 2); check('First injection observation preserved', injections[0], partialInjections[0]); assertInjection(injections[1]);
  const response = messages[1].response;
  check('Completed rescan remains in same document', response.documentToken, partialResponse.documentToken);
  check('Explicit rescan creates a new report ID', response.reportId !== partialResponse.reportId);
  check('Completed response is no longer partial', response.pageLoading, false);
  check('Completed report removes historical loading caveat', response.report.limitations.includes(loadingNote), false);
  check('Completed UI removes historical caveat', scanned.ui.historical, null); check('Completed UI has no current loading hint', scanned.ui.hint, null);
  check('Completed rescan has no UI error', scanned.ui.error, null);
  check('Rescan preserves financial commitments', response.report.financialCommitments, partialResponse.report.financialCommitments);
  assertSourceUnchanged(receipt.sourceBefore, scanned.source);
  const finalExport = await exportSnapshot();
  receipt.phases.finalExport = await json('final-export.json', finalExport);
  check('Completed JSON matches actual new response', finalExport.parsed.report, response.report);
  check('Completed export removes historical caveat', finalExport.parsed.report.limitations.includes(loadingNote), false);
  check('Completed export excludes private value', finalExport.text.includes(privateMarker), false);
  receipt.actions.review++; await click('.safe-button'); await until(() => panel.evaluate('document.querySelector("#change-review")?.hidden===false'), 'review opened');
  const review = await panel.evaluate(`({choices:[...document.querySelectorAll('#change-review [data-rule="DP-001"] input')].map(e=>({checked:e.checked,disabled:e.disabled})),telemetry:loadingEvidence})`);
  receipt.phases.review = await json('review.json', review); check('Financial change requires opt-in', review.choices, [{ checked: false, disabled: false }]);
  check('Review sends no command', review.telemetry.messages, messages); check('Review does not inject again', review.telemetry.injections, injections);
  receipt.actions.cancel++; await click('.cancel-review'); await until(() => panel.evaluate('document.querySelector("#change-review")?.hidden===true'), 'review cancelled');
  receipt.sourceAfter = await sourceState(); assertSourceUnchanged(receipt.sourceBefore, receipt.sourceAfter);
  receipt.finalUi = await uiState(); check('No later command', receipt.finalUi.telemetry.messages, messages); check('No observation overflow', eventOverflow || receipt.finalUi.telemetry.overflow, false);
  check('No later injection', receipt.finalUi.telemetry.injections, injections);
  check('Exactly three actual JSON exports', receipt.finalUi.telemetry.exports.length, 3);
  receipt.status = 'PASS_PARTIAL_LOADING_REPORT_LIFECYCLE';
} catch (error) {
  receipt.error = detail(error); receipt.status = 'FAIL';
  if (panel) { try { receipt.failureUi = await uiState(); } catch (failure) { receipt.failureUiError = detail(failure); } }
  if (source && sourceBody) { try { receipt.failureSource = await sourceState(); } catch (failure) { receipt.failureSourceError = detail(failure); } }
}
finally {
  releaseImage(); receipt.cleanup.imageResponseEnded = Boolean(heldResponse?.writableEnded);
  for (const dispose of detach) dispose();
  if (context) { try { await bounded(() => context.close(), 'close owned browser', limits.cleanupMs, true); receipt.cleanup.browserClosed = true; } catch (error) { receipt.cleanup.browserError = detail(error); } }
  if (server) {
    for (const socket of sockets) socket.destroy();
    try { await bounded(() => new Promise((done, reject) => server.close(error => error ? reject(error) : done())), 'close owned server', limits.cleanupMs, true); receipt.cleanup.serverClosed = true; } catch (error) { receipt.cleanup.serverError = detail(error); }
  }
  try { receipt.distAfter = inventory(await readExtensionFiles(dist)); assert.deepEqual(receipt.distAfter, receipt.distBefore); receipt.distUnchanged = true; } catch (error) { receipt.distUnchanged = false; receipt.distError = detail(error); }
  if (!receipt.cleanup.browserClosed || !receipt.cleanup.serverClosed || !receipt.cleanup.imageResponseEnded || !receipt.distUnchanged) receipt.status = 'FAIL';
  receipt.finishedAt = new Date().toISOString(); await json('receipt.json', receipt);
}
console.log(JSON.stringify({ status: receipt.status, checks: receipt.checks.length, error: receipt.error?.message }));
if (receipt.status !== 'PASS_PARTIAL_LOADING_REPORT_LIFECYCLE') process.exitCode = 1;
