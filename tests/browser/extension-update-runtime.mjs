import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { lstat, mkdir, readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { extensionIdentity, readExtensionFiles } from '../../scripts/extension-identity.mjs';
import { verifyExtensionRelease } from '../../scripts/package-extension.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const sleep = ms => new Promise(done => setTimeout(done, ms));
const required = (condition, message) => { if (!condition) throw Error(message); };
const sameFiles = (actual, expected) => Object.keys(actual).length === Object.keys(expected).length &&
  Object.entries(expected).every(([name, bytes]) => Buffer.isBuffer(actual[name]) && actual[name].equals(bytes));
required(process.argv.length === 2, 'This remote-only runner accepts no CLI arguments.');
required(process.env.GITHUB_ACTIONS === 'true' && process.env.CI === 'true' && process.env.CLEARVIEW_UPDATE_GO === '1', 'Remote update study admission required.');
required(process.env.GITHUB_REPOSITORY === 'KnigguKniggu-droid/clearview', 'Unexpected repository.');
required(/^[a-f0-9]{40}$/.test(process.env.EXPECTED_UPDATE_SHA ?? '') && process.env.EXPECTED_UPDATE_SHA === process.env.GITHUB_SHA, 'Exact harness source required.');
required(/^[1-9][0-9]*$/.test(process.env.GITHUB_RUN_ID ?? '') && /^[1-9][0-9]*$/.test(process.env.GITHUB_RUN_ATTEMPT ?? ''), 'Exact run identity required.');
const temp = await realpath(process.env.RUNNER_TEMP);
const root = join(temp, `clearview-update-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`);
required(process.env.CLEARVIEW_UPDATE_BINDINGS === join(root, 'BINDINGS.json'), 'Unexpected bindings path.');
required(/^[a-f0-9]{64}$/.test(process.env.CLEARVIEW_UPDATE_BINDINGS_SHA256 ?? ''), 'Bindings hash required.');
async function owned(path, existing = true) {
  const absolute = resolve(path), rel = relative(root, absolute);
  required(absolute === root || rel && !rel.startsWith('..') && !rel.startsWith(sep), 'Path escaped the owned study root.');
  for (let item = absolute; ; item = dirname(item)) {
    const info = await lstat(item).catch(error => { if (!existing && error.code === 'ENOENT') return null; throw error; });
    required(!info?.isSymbolicLink(), 'Linked study path refused.');
    if (item === root) break;
  }
  return absolute;
}
await owned(root);
const bindingBytes = await readFile(await owned(join(root, 'BINDINGS.json')));
required(bindingBytes.length <= 1024 * 1024 && hash(bindingBytes) === process.env.CLEARVIEW_UPDATE_BINDINGS_SHA256, 'Bindings changed.');
const binding = JSON.parse(bindingBytes);
required(binding.schema === 'clearview-unpacked-update-bindings-v1' && binding.root === root && binding.harnessSource === process.env.GITHUB_SHA, 'Bindings identity mismatch.');
const pins = binding.admission;
const evidence = join(root, 'evidence'), installed = join(root, 'installed'), backup = join(root, 'replaced-old-files');
const receipt = { status: 'RUNNING', phase: 'admission', startedAt: new Date().toISOString(), harnessSource: binding.harnessSource,
  admissionSha256: binding.admissionSha256, bindingsSha256: hash(bindingBytes), checks: [], screenshots: [], lifecycle: [], actions: [],
  limits: ['Owned remote Chromium only; not owner Chrome, Windows unzip/picker UX or arbitrary-site validation.',
    'Initial loading uses the harness. The update must use the actual extensions-settings Reload control.',
    'No active repair session, transaction, Apply or Restore is exercised. No public C237 deployment is inferred.'] };
let context, server, session;
const deadline = Date.now() + 230000;
async function save() { await writeFile(join(evidence, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n'); }
async function check(name, condition, details) {
  receipt.checks.push({ name, passed: !!condition, ...(details === undefined ? {} : { details }) });
  await save(); required(condition, name);
}
async function until(operation, name, ms = 12000) {
  const stop = Math.min(deadline, Date.now() + ms);
  while (Date.now() < stop) { if (await operation()) return; await sleep(100); }
  throw Error('Deadline: ' + name);
}
async function screenshot(page, name) {
  const path = join(evidence, name + '.png');
  const bytes = await page.screenshot({ timeout: 5000 });
  required(bytes.length <= 8 * 1024 * 1024, 'Screenshot limit.');
  await writeFile(path, bytes); receipt.screenshots.push({ name: name + '.png', sha256: hash(bytes) }); await save();
}
async function attach(targetId) {
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: false });
  let id = 0;
  const pending = new Map();
  session.on('Target.receivedMessageFromTarget', event => {
    if (event.sessionId !== sessionId) return;
    const value = JSON.parse(event.message), waiter = pending.get(value.id);
    if (waiter) { pending.delete(value.id); clearTimeout(waiter.timer); if (value.error) waiter.reject(Error(value.error.message)); else waiter.resolve(value.result); }
    if (value.method === 'Runtime.exceptionThrown') receipt.lifecycle.push({ kind: 'panel-exception', at: Date.now(), detail: value.params.exceptionDetails.text });
  });
  const send = (method, params = {}) => new Promise((resolveResult, reject) => {
    const messageId = ++id;
    const timer = setTimeout(() => { pending.delete(messageId); reject(Error('CDP deadline: ' + method)); }, 15000);
    pending.set(messageId, { resolve: resolveResult, reject, timer });
    session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: messageId, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(messageId); reject(error); });
  });
  await send('Runtime.enable'); await send('Page.enable');
  const evaluate = async expression => {
    const value = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    required(!value.exceptionDetails, 'Panel evaluation failed: ' + value.exceptionDetails?.text);
    return value.result.value;
  };
  return { send, evaluate, targetId, async screenshot(name) {
    const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const bytes = Buffer.from(result.data, 'base64'); required(bytes.length <= 8 * 1024 * 1024, 'Screenshot limit.');
    await writeFile(join(evidence, name + '.png'), bytes); receipt.screenshots.push({ name: name + '.png', sha256: hash(bytes) }); await save();
  } };
}
async function clickPanel(panel, selector) {
  const point = await panel.evaluate(`(()=>{const nodes=document.querySelectorAll(${JSON.stringify(selector)});if(nodes.length!==1)throw Error('Ambiguous actual control');const e=nodes[0];if(e.disabled)throw Error('Disabled control');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();if(!r.width||!r.height)throw Error('Invisible control');return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function inventory(label) {
  const pin = pins[label], folder = await owned(join(root, label, 'extension/dist'));
  const files = await readExtensionFiles(folder), identity = extensionIdentity(files, { requireStamp: true });
  const manifest = JSON.parse(files['manifest.json']);
  const release = await verifyExtensionRelease(await readFile(join(root, label, 'web-sandbox/dist/downloads/clearview-extension.zip')),
    await readFile(join(root, label, 'web-sandbox/dist/downloads/clearview-extension-release.json')), folder);
  await check(label + ' immutable stamped package', identity.buildId === pin.buildId && identity.payloadSha256 === pin.payloadSha256 &&
    release.bytes === pin.zipBytes && release.sha256 === pin.zipSha256 &&
    JSON.stringify(manifest.permissions) === JSON.stringify(['sidePanel', 'activeTab', 'scripting']) &&
    !manifest.host_permissions && !manifest.optional_permissions && !manifest.key, { identity, release });
  const expected = pin.files.filter(item => item.path.startsWith('extension/dist/'));
  await check(label + ' exact extension file inventory', expected.length === Object.keys(files).length && expected.every(item => {
    const data = files[item.path.slice('extension/dist/'.length)]; return data && data.length === item.bytes && hash(data) === item.sha256;
  }));
  return { folder, files, identity, manifest };
}
async function copyInto(input, destination) {
  for (const [name, bytes] of Object.entries(input.files)) {
    const target = await owned(join(destination, name), false);
    await mkdir(dirname(target), { recursive: true }); await owned(dirname(target));
    await writeFile(target, bytes, { flag: 'wx' });
  }
}
async function actualExtensions() { return (await session.send('Extensions.getExtensions')).extensions; }
async function sourceSnapshot(page) {
  return page.evaluate(() => {
    const clone = document.documentElement.cloneNode(true);
    clone.removeAttribute('data-clearview-id');
    for (const node of clone.querySelectorAll('[data-clearview-id]')) node.removeAttribute('data-clearview-id');
    return { url: location.href, timeOrigin: performance.timeOrigin, html: clone.outerHTML,
      fields: [...document.querySelectorAll('input,select,textarea')].map(node => ({ id: node.id, value: node.value, checked: node.checked })),
      events: globalThis.cvUpdateEvents, overflow: globalThis.cvUpdateOverflow,
      membership: document.querySelector('input[type=checkbox]')?.checked };
  });
}
async function sourceReady(page) {
  await page.locator('input[type=checkbox]').waitFor(); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    globalThis.cvUpdateEvents = []; globalThis.cvUpdateOverflow = false;
    for (const type of ['input', 'change', 'submit', 'click']) document.addEventListener(type, event => {
      if (globalThis.cvUpdateEvents.length >= 64) { globalThis.cvUpdateOverflow = true; return; }
      globalThis.cvUpdateEvents.push({ type, id: event.target?.id, trusted: event.isTrusted });
    }, true);
  });
}
async function openPanel(page, id) {
  await page.bringToFront();
  const tabs = (await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] })).targetInfos.filter(item => item.url === page.url());
  required(tabs.length === 1, 'Exact medical source tab target required.');
  receipt.actions.push({ action: 'Extensions.triggerAction', extensionId: id, targetId: tabs[0].targetId, at: Date.now() });
  await session.send('Extensions.triggerAction', { id, targetId: tabs[0].targetId });
  let targets;
  await until(async () => {
    targets = (await session.send('Target.getTargets')).targetInfos.filter(item => item.url === `chrome-extension://${id}/index.html`);
    return targets.length === 1;
  }, 'one actual side panel');
  const panel = await attach(targets[0].targetId);
  await until(() => panel.evaluate("!!document.querySelector('main .scan-button:not(:disabled)')"), 'actual inspector ready');
  await panel.evaluate('document.fonts.ready');
  return panel;
}
async function installedBuild(panel, label, expected) {
  if (!await panel.evaluate("document.querySelector('.how-to-help').open")) await clickPanel(panel, '.how-to-help summary');
  await until(() => panel.evaluate("document.querySelector('.how-to-help').open"), 'actual Help disclosure');
  const result = await panel.evaluate(`(()=>{const build=document.querySelector('[data-testid="installed-build-id"]');build.scrollIntoView({block:'center'});return {text:build.textContent,versionName:chrome.runtime.getManifest().version_name,id:chrome.runtime.id,timeOrigin:performance.timeOrigin,url:location.href,helpHref:document.querySelector('.install-guide-link')?.href,reportPresent:!!document.querySelector('.summary-card')};})()`);
  await check(label + ' visible build matches actual manifest', result.text === expected && result.versionName === `1.0.0 (${expected})`, result);
  await panel.screenshot(label + '-installed-build'); return result;
}
async function scan(panel, page, label, id) {
  if (await panel.evaluate("document.querySelector('.how-to-help').open")) await clickPanel(panel, '.how-to-help summary');
  const before = await sourceSnapshot(page);
  await panel.evaluate(`(()=>{const original=chrome.tabs.sendMessage,execute=chrome.scripting.executeScript;globalThis.cvUpdateScan={calls:[],injections:[],reply:null};chrome.tabs.sendMessage=async function(...args){cvUpdateScan.calls.push({tabId:args[0],request:args[1]});const reply=await Reflect.apply(original,this,args);cvUpdateScan.reply=reply;return reply;};chrome.scripting.executeScript=async function(...args){cvUpdateScan.injections.push(args[0]);return Reflect.apply(execute,this,args);};})()`);
  await clickPanel(panel, 'main .scan-button:not(.recovery-scan)');
  await until(() => panel.evaluate("!!cvUpdateScan.reply && !!document.querySelector('.summary-card') && !!document.querySelector('main .scan-button:not(:disabled)')"), label + ' real Scan');
  const actual = await panel.evaluate(`({trace:cvUpdateScan,totals:[...document.querySelectorAll('.totals strong')].map(e=>e.textContent),financial:[...document.querySelectorAll('[data-rule="DP-001"] input')].map(e=>e.checked),error:document.querySelector('.error')?.textContent,id:chrome.runtime.id})`);
  const after = await sourceSnapshot(page), reply = actual.trace.reply;
  const currentTab = await panel.evaluate(`chrome.tabs.get(${JSON.stringify(actual.trace.calls[0]?.tabId)})`);
  receipt[label + 'Scan'] = { before, after, actual, sourceTab: currentTab };
  await check(label + ' genuine source-bound Scan only', actual.id === id && actual.trace.calls.length === 1 && actual.trace.calls[0].request.action === 'scan' &&
    currentTab.url === page.url() && reply?.ok === true && reply.url === page.url() && !!reply.documentToken && !!reply.reportId && !actual.error);
  const injection = actual.trace.injections[0];
  await check(label + ' only the real source-bound Scan injection occurs', actual.trace.injections.length === 1 &&
    injection?.target?.tabId === currentTab.id && Object.keys(injection.target).length === 1 &&
    JSON.stringify(injection.files) === JSON.stringify(['contentScript.js']) && injection.injectImmediately === true &&
    Object.keys(injection).length === 3, actual.trace.injections);
  await check(label + ' medical amounts and consent remain unchanged', reply.report.summary.totalImmediateDue === 334 && reply.report.summary.totalRecurringMonthly === 29.99 &&
    reply.report.safeModeActive === false && actual.financial.length > 0 && actual.financial.every(value => value === false) &&
    before.membership === true && after.membership === true && !after.overflow && after.events.length === 0 && JSON.stringify(before) === JSON.stringify(after),
    { totals: actual.totals, selectedFinancialChanges: actual.financial });
  await panel.screenshot(label + '-medical-scan'); return reply;
}

try {
  const old = await inventory('old'), next = await inventory('new');
  await mkdir(installed); await mkdir(backup); const directoryBefore = await lstat(installed);
  await copyInto(old, installed);
  await check('Installed directory initially contains exact old bytes', sameFiles(await readExtensionFiles(installed), old.files));
  receipt.installedPath = await realpath(installed);
  const web = join(root, 'new/web-sandbox/dist');
  const allowed = new Map(pins.new.files.filter(item => item.path.startsWith('web-sandbox/dist/')).map(item => [item.path.slice('web-sandbox/dist/'.length), item]));
  server = createServer(async (request, response) => {
    try {
      required(['GET', 'HEAD'].includes(request.method), 'Unsupported method.');
      const url = new URL(request.url, 'http://127.0.0.1:4173');
      const name = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html';
      required(allowed.has(name), 'Unknown admitted resource.');
      const data = await readFile(await owned(join(web, name))), pin = allowed.get(name);
      required(data.length === pin.bytes && hash(data) === pin.sha256, 'Changed admitted resource.');
      const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' }[extname(name)] ?? 'application/octet-stream';
      response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' }); response.end(request.method === 'HEAD' ? undefined : data);
    } catch { response.writeHead(404); response.end('Not available in admitted fixture.'); }
  });
  await new Promise((done, reject) => { server.once('error', reject); server.listen(4173, '127.0.0.1', done); });
  receipt.phase = 'old-copy'; await save();
  context = await chromium.launchPersistentContext(join(root, 'browser-profile'), { channel: 'chromium', headless: false,
    viewport: { width: 1440, height: 1000 }, locale: 'en-US',
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US', `--disable-extensions-except=${installed}`, `--load-extension=${installed}`] });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return /^https?:$/.test(url.protocol) && url.origin !== 'http://127.0.0.1:4173' ? route.abort('blockedbyclient') : route.continue();
  });
  session = await context.browser().newBrowserCDPSession();
  receipt.browser = await session.send('Browser.getVersion');
  await session.send('Target.setDiscoverTargets', { discover: true });
  session.on('Target.targetDestroyed', value => { if (receipt.lifecycle.length < 100) receipt.lifecycle.push({ kind: 'target-destroyed', at: Date.now(), ...value }); });
  receipt.extensionsBefore = await actualExtensions();
  const matching = receipt.extensionsBefore.filter(item => resolve(item.path) === installed);
  await check('Exactly one original ClearView copy', matching.length === 1 && receipt.extensionsBefore.filter(item => item.name === old.manifest.name).length === 1, receipt.extensionsBefore);
  const id = matching[0].id; receipt.extensionId = id;
  let oldWorker;
  await until(async () => { oldWorker = context.serviceWorkers().find(worker => worker.url() === `chrome-extension://${id}/background.js`); return !!oldWorker; }, 'old actual worker');
  receipt.oldWorker = await oldWorker.evaluate(() => ({ id: chrome.runtime.id, manifest: chrome.runtime.getManifest() }));
  const workerTarget = (await session.send('Target.getTargets')).targetInfos.find(item => item.type === 'service_worker' && item.url === oldWorker.url());
  required(workerTarget, 'Old worker target required.'); receipt.oldWorker.targetId = workerTarget.targetId;
  oldWorker.on('close', () => { receipt.lifecycle.push({ kind: 'old-worker-closed', at: Date.now() }); });
  const source = context.pages()[0] ?? await context.newPage();
  await source.goto('http://127.0.0.1:4173/?standalone=medical'); await sourceReady(source);
  const oldPanel = await openPanel(source, id);
  receipt.oldPanel = await installedBuild(oldPanel, 'old', pins.old.buildId);
  await check('Old running identity is source-bound and starts without a report', receipt.oldWorker.id === id && receipt.oldPanel.id === id && !receipt.oldPanel.reportPresent);
  const oldReply = await scan(oldPanel, source, 'old', id);
  const settings = await context.newPage(); await settings.goto('chrome://extensions/');
  await settings.locator('extensions-manager').waitFor();
  const devMode = settings.locator('extensions-toolbar #devMode');
  required(await devMode.count() === 1, 'Actual Developer mode control is unavailable.');
  const devBefore = await devMode.evaluate(element => element.checked);
  if (!devBefore) { await devMode.click(); receipt.actions.push({ action: 'settings-developer-mode', at: Date.now() }); }
  await until(() => devMode.evaluate(element => element.checked === true), 'owned settings Developer mode');
  const item = settings.locator(`extensions-item[id="${id}"]`);
  required(await item.count() === 1, 'Exact settings item is missing or duplicated.');
  receipt.settingsBefore = await item.evaluate(element => ({ id: element.id, name: element.shadowRoot.querySelector('#name')?.textContent.trim(), location: element.data?.location, state: element.data?.state }));
  await check('Settings item binds to the original enabled unpacked copy', receipt.settingsBefore.id === id && receipt.settingsBefore.name === old.manifest.name &&
    receipt.settingsBefore.location === 'UNPACKED' && receipt.settingsBefore.state === 'ENABLED', receipt.settingsBefore);
  const reload = item.locator('#dev-reload-button');
  required(await reload.count() === 1 && await reload.isVisible() && await reload.isEnabled() && /reload/i.test(await reload.getAttribute('aria-label') ?? ''), 'Actual item Reload control is unavailable.');
  await screenshot(settings, 'settings-before-reload');
  receipt.phase = 'same-directory-replacement'; await save();
  required(sameFiles(await readExtensionFiles(installed), old.files), 'Installed files changed before replacement.');
  receipt.replacedFiles = [];
  for (const name of Object.keys(old.files)) {
    const from = await owned(join(installed, name)), to = await owned(join(backup, name), false);
    await mkdir(dirname(to), { recursive: true }); await owned(dirname(to)); await rename(from, to);
    receipt.replacedFiles.push({ path: name, oldSha256: hash(old.files[name]) });
  }
  await copyInto(next, installed);
  const directoryAfter = await lstat(installed), installedFiles = await readExtensionFiles(installed);
  await check('Replacement keeps the exact directory and contains only admitted new files', directoryBefore.dev === directoryAfter.dev && directoryBefore.ino === directoryAfter.ino &&
    await realpath(installed) === receipt.installedPath && sameFiles(installedFiles, next.files), extensionIdentity(installedFiles, { requireStamp: true }));
  await check('Every replaced old file is preserved outside the loaded directory', sameFiles(await readExtensionFiles(backup), old.files));
  receipt.phase = 'settings-reload'; await save();
  await settings.bringToFront();
  await reload.evaluate(element => {
    globalThis.cvReloadEvents = [];
    for (const type of ['pointerdown', 'pointerup', 'click']) document.addEventListener(type, event => {
      if (event.composedPath().includes(element)) globalThis.cvReloadEvents.push({ type, trusted: event.isTrusted, id: element.id, label: element.getAttribute('aria-label'), at: performance.now() });
    }, { capture: true });
  });
  receipt.reloadStartedAt = Date.now();
  receipt.actions.push({ action: 'settings-item-reload', extensionId: id, at: receipt.reloadStartedAt });
  await reload.click({ timeout: 10000 });
  receipt.reloadEvents = await settings.evaluate(() => globalThis.cvReloadEvents);
  await check('Actual settings Reload receives trusted native activation', ['pointerdown', 'pointerup', 'click'].every(type => receipt.reloadEvents.filter(event => event.type === type && event.trusted && event.id === 'dev-reload-button').length === 1), receipt.reloadEvents);
  let newWorker;
  await until(async () => {
    newWorker = context.serviceWorkers().find(worker => worker !== oldWorker && worker.url() === `chrome-extension://${id}/background.js`);
    if (!newWorker) return false;
    return (await newWorker.evaluate(() => chrome.runtime.getManifest().version_name).catch(() => null)) === next.identity.versionName;
  }, 'fresh actual worker after settings Reload');
  receipt.newWorker = await newWorker.evaluate(() => ({ id: chrome.runtime.id, manifest: chrome.runtime.getManifest() }));
  await check('The old execution context ended after actual Reload', receipt.lifecycle.some(event => event.at >= receipt.reloadStartedAt &&
    (event.kind === 'old-worker-closed' || event.kind === 'target-destroyed' && event.targetId === workerTarget.targetId)));
  receipt.extensionsAfter = await actualExtensions();
  await check('Reload preserves one copy and exactly the same extension ID and path', receipt.newWorker.id === id &&
    receipt.extensionsAfter.filter(item => item.name === old.manifest.name).length === 1 &&
    receipt.extensionsAfter.filter(item => item.id === id && resolve(item.path) === installed).length === 1 &&
    JSON.stringify(receipt.extensionsAfter.map(item => item.id).sort()) === JSON.stringify(receipt.extensionsBefore.map(item => item.id).sort()), receipt.extensionsAfter);
  receipt.settingsAfter = await item.evaluate(element => ({ id: element.id, state: element.data?.state, runtimeErrors: element.data?.runtimeErrors, manifestErrors: element.data?.manifestErrors }));
  await check('Settings reports enabled without extension errors', receipt.settingsAfter.state === 'ENABLED' &&
    receipt.settingsAfter.runtimeErrors?.length === 0 && receipt.settingsAfter.manifestErrors?.length === 0, receipt.settingsAfter);
  await screenshot(settings, 'settings-after-reload');
  receipt.phase = 'new-copy'; await save();
  const newPanel = await openPanel(source, id);
  receipt.newPanel = await installedBuild(newPanel, 'new', pins.new.buildId);
  await check('Reopened inspector is fresh and exposes the update guide', receipt.newPanel.id === id && receipt.newPanel.timeOrigin !== receipt.oldPanel.timeOrigin &&
    !receipt.newPanel.reportPresent && receipt.newPanel.helpHref === 'https://clearview-brown.vercel.app/?view=install&setup=update', receipt.newPanel);
  receipt.sourceBeforeHostRefresh = await sourceSnapshot(source);
  await check('Same-folder replacement and actual Reload preserve the original source document and choices',
    JSON.stringify(receipt.sourceBeforeHostRefresh) === JSON.stringify(receipt.oldScan.after),
    { timeOrigin: receipt.sourceBeforeHostRefresh.timeOrigin, membership: receipt.sourceBeforeHostRefresh.membership,
      events: receipt.sourceBeforeHostRefresh.events, overflow: receipt.sourceBeforeHostRefresh.overflow });
  const priorTimeOrigin = await source.evaluate(() => performance.timeOrigin);
  await source.reload({ waitUntil: 'load' }); await sourceReady(source);
  const freshPanel = await openPanel(source, id);
  const newReply = await scan(freshPanel, source, 'new', id);
  await check('Refresh creates a genuinely new source document before the new Scan', await source.evaluate(() => performance.timeOrigin) !== priorTimeOrigin &&
    newReply.documentToken !== oldReply.documentToken && newReply.reportId !== oldReply.reportId);
  await inventory('old'); await inventory('new');
  await check('No panel runtime exception occurred', !receipt.lifecycle.some(item => item.kind === 'panel-exception'));
  receipt.status = 'PASS'; receipt.phase = 'complete';
} catch (error) {
  receipt.status = 'FAIL'; receipt.error = error.message;
  receipt.failureKind = receipt.phase === 'settings-reload' || receipt.phase === 'old-copy' ? 'SETTINGS_OR_NATIVE_FAILURE_REQUIRES_REVIEW' : 'ASSERTION_OR_PREPARATION_FAILURE';
  if (session) receipt.failureTargets = await session.send('Target.getTargets').catch(() => null);
  if (context) {
    const page = context.pages().find(item => item.url().startsWith('chrome://extensions')) ?? context.pages()[0];
    if (page) await screenshot(page, 'failure-context').catch(failure => { receipt.failureScreenshotError = failure.message; });
  }
} finally {
  receipt.cleanup = {};
  try { if (context) await context.close(); receipt.cleanup.browserClosed = true; } catch (error) { receipt.cleanup.browserError = error.message; receipt.status = 'FAIL'; }
  try {
    if (server) { server.closeAllConnections(); await new Promise((done, reject) => server.close(error => error ? reject(error) : done())); }
    receipt.cleanup.serverClosed = true;
  } catch (error) { receipt.cleanup.serverError = error.message; receipt.status = 'FAIL'; }
  receipt.finishedAt = new Date().toISOString(); await save();
}
console.log(JSON.stringify({ status: receipt.status, phase: receipt.phase, error: receipt.error, checks: receipt.checks.map(({ name, passed }) => ({ name, passed })), cleanup: receipt.cleanup }));
if (receipt.status !== 'PASS') process.exitCode = 1;
