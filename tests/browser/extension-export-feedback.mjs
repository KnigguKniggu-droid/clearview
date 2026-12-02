import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from '@playwright/test';

// Portable companion to the Windows C97 native gate. Only an owned fictional origin is used.
const root = resolve(import.meta.dirname, '../..');
const dist = resolve(root, 'apps/extension/dist');
const fixturePath = resolve(import.meta.dirname, 'fixtures/c97-export-feedback.html');
const expectedPath = resolve(import.meta.dirname, 'fixtures/c97-export-feedback.expected-report.json');
const output = resolve(root, 'test-results/extension-export-feedback', new Date().toISOString().replaceAll(':', '-'));
const profile = resolve(output, 'profile');
const ERROR_TEXT = 'JSON export failed. C97_ONE_USE_EXPORT_FAILURE Try exporting the report again. Export attempt 1.';
const SUCCESS_TEXT = 'JSON report prepared. Check your browser’s downloads. Export attempt 2.';
const CASE_TIMEOUT_MS = 90000;
const receipt = {
  status: 'INCOMPLETE_SETUP', stage: 'bootstrap', startedAt: new Date().toISOString(),
  platform: process.platform, nodeVersion: process.version, viewport: { width: 420, height: 900 },
  actions: { toolbar: 0, scan: 0, save: 0, review: 0, apply: 0, restore: 0, locate: 0 },
  downloads: [], cleanupErrors: [],
  method: 'Fresh Playwright Chromium persistent context; actual unpacked extension; CDP toolbar activeTab grant; source-bound fallback inspector; trusted Tab/Enter Scan and two Save actions.',
  simulations: [
    'The owned worker sidePanel.open rejects once, then restores the original method, to exercise the existing fallback inspector.',
    'One inspector URL.createObjectURL call restores the original method and throws C97_ONE_USE_EXPORT_FAILURE. The second export uses the real method.'
  ],
  limits: [
    'Additional headless Chromium CI evidence. It does not replace the Windows owned native gate or owner Chrome evidence.',
    'The inspector uses a disclosed 420x900 CDP viewport. No physical resize, screen-reader speech or comprehension claim.',
    'No source financial selection, Apply, Restore, Locate, form submission or external account action.',
    'The fresh profile and all generated evidence remain on disk, including on failure. No profile deletion.'
  ]
};
let context, session, worker, server, source, sourceBody, inspector, cdp, extensionId;
let ownedLaunchPromise;
let abortRequested = false;
const log = [];
const wait = ms => new Promise(done => setTimeout(done, ms));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const detail = error => ({ name: error.name, message: error.message, stack: error.stack });
const relativePath = path => relative(root, path).replaceAll('\\', '/');
function note(message) { log.push(message); console.log(message); }
function active() { assert(!abortRequested, 'Bounded case has stopped'); }
async function checkpoint(stage) {
  active(); receipt.stage = stage; note('STAGE ' + stage);
  await writeFile(resolve(output, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  active();
}
async function bounded(promise, label, milliseconds = 15000) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Timed out: ' + label)), milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}
async function until(callback, label, milliseconds = 12000) {
  const end = Date.now() + milliseconds;
  while (Date.now() < end) {
    active();
    const value = await callback();
    active();
    if (value) return value;
    await wait(50);
  }
  throw Error('Timed out: ' + label);
}
async function inventory(dir, prefix = '') {
  const rows = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name), name = prefix + entry.name;
    if (entry.isDirectory()) rows.push(...await inventory(path, name + '/'));
    else { const bytes = await readFile(path); rows.push({ path: name, bytes: bytes.length, sha256: hash(bytes) }); }
  }
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}
async function send(client, method, params = {}) {
  active();
  return bounded(client.send(method, params), method);
}
async function sourceState() {
  const value = await source.evaluate(() => ({
    url: location.href, title: document.title, nonce: fixtureNonce, timeOrigin: performance.timeOrigin,
    text: document.body.innerText, scroll: { x: scrollX, y: scrollY },
    controls: [...document.querySelectorAll('input,select,textarea,button')].map(element => ({
      id: element.id, tag: element.tagName, type: element.type, value: element.value,
      checked: element.checked, indeterminate: element.indeterminate, disabled: element.disabled
    })),
    events: structuredClone(fixtureEvents)
  }));
  if (sourceBody) assert(await sourceBody.evaluate(element => element.isConnected && element === document.body), 'Source body identity changed');
  return value;
}
async function key(keyName) {
  const codes = { Tab: 9, Enter: 13 };
  assert(Object.hasOwn(codes, keyName));
  const down = { type: 'keyDown', key: keyName, code: keyName, windowsVirtualKeyCode: codes[keyName] };
  if (keyName === 'Enter') { down.text = '\r'; down.unmodifiedText = '\r'; }
  await send(cdp, 'Input.dispatchKeyEvent', down);
  await send(cdp, 'Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code: keyName, windowsVirtualKeyCode: codes[keyName] });
}
async function tabTo(selector) {
  const steps = [];
  for (let index = 0; index < 100; index++) {
    active();
    if (await inspector.evaluate(value => document.activeElement === document.querySelector(value), selector)) return steps;
    await key('Tab');
    steps.push(await inspector.evaluate(() => ({
      tag: document.activeElement?.tagName, className: document.activeElement?.className,
      text: document.activeElement?.textContent?.slice(0, 100), scrollY
    })));
  }
  throw Error('Trusted Tab did not reach ' + selector);
}
async function screenshot(name) {
  const snapshot = await send(cdp, 'Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const bytes = Buffer.from(snapshot.data, 'base64');
  await writeFile(resolve(output, name), bytes);
  return { path: name, sha256: hash(bytes), bytes: bytes.length };
}

async function state() {
  return inspector.evaluate(() => {
    const shape = element => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      const clip = { left: 0, top: 0, right: Math.min(innerWidth, document.documentElement.clientWidth), bottom: innerHeight };
      const ancestors = [];
      for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor), box = ancestor.getBoundingClientRect();
        const clipsX = /(auto|scroll|hidden|clip)/.test(style.overflowX);
        const clipsY = /(auto|scroll|hidden|clip)/.test(style.overflowY);
        if (!clipsX && !clipsY) continue;
        ancestors.push({ tag: ancestor.tagName, className: ancestor.className, rect: box.toJSON(),
          overflowX: style.overflowX, overflowY: style.overflowY, scrollTop: ancestor.scrollTop,
          scrollHeight: ancestor.scrollHeight, clientHeight: ancestor.clientHeight });
        if (clipsX) {
          clip.left = Math.max(clip.left, box.left + ancestor.clientLeft);
          clip.right = Math.min(clip.right, box.left + ancestor.clientLeft + ancestor.clientWidth);
        }
        if (clipsY) {
          clip.top = Math.max(clip.top, box.top + ancestor.clientTop);
          clip.bottom = Math.min(clip.bottom, box.top + ancestor.clientTop + ancestor.clientHeight);
        }
      }
      const inside = box => box.width > 0 && box.height > 0 && box.left >= clip.left
        && box.top >= clip.top && box.right <= clip.right && box.bottom <= clip.bottom;
      const centerHit = box => {
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return hit === element || element.contains(hit);
      };
      const range = document.createRange(); range.selectNodeContents(element);
      const lines = [...range.getClientRects()].filter(box => box.width > 0 && box.height > 0)
        .map(box => ({ ...box.toJSON(), inside: inside(box), centerHit: centerHit(box) }));
      return {
        text: element.textContent, rect: rect.toJSON(), clips: ancestors, visibleClip: clip,
        fullyVisible: inside(rect), centerHit: centerHit(rect), focused: document.activeElement === element,
        connected: element.isConnected, enabled: !element.matches(':disabled'),
        describedBy: element.getAttribute('aria-describedby'), role: element.getAttribute('role'),
        atomic: element.getAttribute('aria-atomic'), lines,
        allTextLinesVisible: lines.length > 0 && lines.every(line => line.inside)
      };
    };
    const save = document.querySelector('.export-button');
    const reportFingerprint = [...document.querySelectorAll('.summary-card,.receipt,.finding-list,.score-details,#change-review')]
      .map(element => element.outerHTML);
    return {
      sameSaveControl: Boolean(cv97.saveControl) && save === cv97.saveControl,
      savedSaveControlConnected: Boolean(cv97.saveControl?.isConnected), at: Date.now(), url: location.href,
      visibility: document.visibilityState, hasFocus: document.hasFocus(),
      viewport: { width: innerWidth, height: innerHeight },
      scroll: { x: scrollX, y: scrollY, scrollHeight: document.documentElement.scrollHeight },
      active: { tag: document.activeElement?.tagName, className: document.activeElement?.className,
        text: document.activeElement?.textContent?.slice(0, 120) },
      save: shape(save), error: shape(document.querySelector('.export-error')),
      notice: shape(document.querySelector('.export-notice')),
      globalNotice: shape(document.querySelector('.notice:not(.export-notice)')),
      feedbackPlacement: {
        savePrecededByFeedback: save?.previousElementSibling?.id === 'export-feedback',
        errorInLocalFeedback: Boolean(document.querySelector('#export-feedback > .export-error')),
        noticeInLocalFeedback: Boolean(document.querySelector('#export-feedback > .export-notice')),
        exportAlerts: document.querySelectorAll('.export-error[role=alert]').length,
        exportStatuses: document.querySelectorAll('.export-notice[role=status]').length
      },
      financialProposals: [...document.querySelectorAll('.repair-option[data-rule="DP-001"] input')]
        .map(element => ({ checked: element.checked, disabled: element.disabled })),
      reportFingerprint, messages: structuredClone(cv97.messages), injections: structuredClone(cv97.injections),
      events: structuredClone(cv97.events), faultCalls: cv97.faultCalls,
      faultRestored: !cv97.originalCreate || URL.createObjectURL === cv97.originalCreate,
      clickedDownloads: structuredClone(cv97.clickedDownloads)
    };
  });
}
function canonicalReport(report) {
  const value = structuredClone(report); delete value.timestamp; return value;
}
function feedbackChecks(snapshot, kind) {
  const message = kind === 'error' ? snapshot.error : snapshot.notice;
  return {
    messagePresent: Boolean(message), messageWholeBoxVisible: Boolean(message?.fullyVisible),
    messageAllTextVisible: Boolean(message?.allTextLinesVisible),
    messageAllLineCentersHit: Boolean(message?.lines.every(line => line.centerHit)),
    messageCenterHit: Boolean(message?.centerHit), saveFocused: Boolean(snapshot.save?.focused),
    saveWholeBoxVisible: Boolean(snapshot.save?.fullyVisible), saveCenterHit: Boolean(snapshot.save?.centerHit),
    saveEnabled: Boolean(snapshot.save?.enabled), documentForeground: snapshot.hasFocus && snapshot.visibility === 'visible',
    localPrecedesSave: snapshot.feedbackPlacement.savePrecededByFeedback,
    accessibleDescription: snapshot.save?.describedBy === 'export-feedback',
    singleLocalAnnouncement: kind === 'error'
      ? snapshot.feedbackPlacement.errorInLocalFeedback && snapshot.feedbackPlacement.exportAlerts === 1
      : snapshot.feedbackPlacement.noticeInLocalFeedback && snapshot.feedbackPlacement.exportStatuses === 1 && snapshot.feedbackPlacement.exportAlerts === 0,
    noDuplicateGlobalExportText: !snapshot.globalNotice?.text?.includes('Export attempt')
  };
}
async function settledState() {
  let previous = null;
  for (let index = 0; index < 12; index++) {
    active();
    const current = await state();
    const signature = JSON.stringify([current.scroll, current.save?.rect, current.error?.rect, current.notice?.rect]);
    if (previous === signature) return current;
    previous = signature; await wait(100);
  }
  throw Error('Feedback geometry did not settle');
}

async function runScenario() {
  active();
  receipt.distBefore = await inventory(dist);
  assert(receipt.distBefore.some(entry => entry.path === 'manifest.json'));
  assert(receipt.distBefore.some(entry => entry.path === 'contentScript.js'));
  const manifest = JSON.parse(await readFile(resolve(dist, 'manifest.json'), 'utf8'));
  const buildMatch = manifest.version_name?.match(/\((cv-[0-9a-f]{16})\)$/);
  assert(buildMatch, 'Built extension version identity missing');
  receipt.build = buildMatch[1];
  assert.deepEqual([...manifest.permissions].sort(), ['activeTab', 'scripting', 'sidePanel'].sort());
  assert(!manifest.host_permissions?.length, 'No host permission expansion');
  const fixtureBytes = await readFile(fixturePath);
  const expected = JSON.parse(await readFile(expectedPath, 'utf8'));
  assert.equal(hash(fixtureBytes), expected.fixtureSha256, 'Expected report fixture binding');
  receipt.inputs = {};
  for (const path of [resolve(import.meta.dirname, 'extension-export-feedback.mjs'), fixturePath, expectedPath]) {
    receipt.inputs[relativePath(path)] = hash(await readFile(path));
  }
  active();
  receipt.fixtureRequests = [];
  server = createServer((request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname;
    const row = { method: request.method, path };
    receipt.fixtureRequests.push(row);
    if (request.method === 'GET' && path === '/fixture') {
      row.status = 200;
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(fixtureBytes);
    } else if (request.method === 'GET' && path === '/favicon.ico') {
      row.status = 204; response.writeHead(204); response.end();
    } else { row.status = 404; response.writeHead(404); response.end('Owned fixture only'); }
  });
  await bounded(new Promise((done, reject) => {
    server.once('error', reject); server.listen(0, '127.0.0.1', done);
  }), 'owned fixture server', 5000);
  receipt.serverStarted = true;
  receipt.sourceUrl = 'http://127.0.0.1:' + server.address().port + '/fixture';
  await checkpoint('fixture-ready');

  // Same portable launch pattern used by extension-receipt-zoom.mjs in Ubuntu CI.
  active();
  receipt.ownedLaunch = { startedAt: new Date().toISOString(), timeoutMs: 30000, settled: false };
  ownedLaunchPromise = chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless: true, viewport: null, acceptDownloads: true, timeout: 30000,
    args: ['--window-size=1280,1000', '--enable-unsafe-extension-debugging', '--remote-debugging-port=0',
      '--disable-extensions-except=' + dist, '--load-extension=' + dist]
  }).then(launchedContext => {
    context = launchedContext;
    receipt.ownedLaunch.settled = true;
    receipt.ownedLaunch.created = true;
    receipt.ownedLaunch.settledAt = new Date().toISOString();
    return launchedContext;
  }, error => {
    receipt.ownedLaunch.settled = true;
    receipt.ownedLaunch.created = false;
    receipt.ownedLaunch.settledAt = new Date().toISOString();
    receipt.ownedLaunch.error = detail(error);
    throw error;
  });
  await ownedLaunchPromise;
  active(); context.setDefaultTimeout(8000);
  session = await context.browser().newBrowserCDPSession();
  receipt.browser = await send(session, 'Browser.getVersion');
  const extensions = await send(session, 'Extensions.getExtensions');
  const normalize = path => process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path);
  const found = extensions.extensions.filter(extension => normalize(extension.path) === normalize(dist));
  assert.equal(found.length, 1, 'Exact installed extension required');
  extensionId = found[0].id;
  worker = await until(() => context.serviceWorkers().find(item => item.url() === 'chrome-extension://' + extensionId + '/background.js'), 'exact extension worker');
  await until(() => worker.evaluate(() => chrome.action.onClicked.hasListeners()), 'actual toolbar listener');
  await worker.evaluate(() => {
    globalThis.cv97ToolbarEvents = [];
    globalThis.cv97WorkerCommands = [];
    globalThis.cv97FallbackFaultCalls = 0;
    chrome.action.onClicked.addListener(tab => cv97ToolbarEvents.push({ at: Date.now(), tab: { id: tab.id, url: tab.url, windowId: tab.windowId } }));
    const originalOpen = chrome.sidePanel.open.bind(chrome.sidePanel);
    globalThis.cv97OriginalOpen = originalOpen;
    chrome.sidePanel.open = async () => {
      chrome.sidePanel.open = originalOpen;
      cv97FallbackFaultCalls++;
      throw Error('SIMULATED TEST CAPABILITY FAILURE: bound inspector path');
    };
    for (const [api, name] of [[chrome.tabs, 'sendMessage'], [chrome.scripting, 'executeScript']]) {
      const original = api[name].bind(api);
      api[name] = (...args) => { cv97WorkerCommands.push({ api: name, at: Date.now() }); return original(...args); };
    }
  });
  const initialPages = context.pages();
  assert.equal(initialPages.length, 1, 'Expected one fresh context page');
  assert.equal(initialPages[0].url(), 'about:blank');
  source = initialPages[0];
  await source.goto(receipt.sourceUrl, { waitUntil: 'load', timeout: 15000 });
  sourceBody = await source.locator('body').elementHandle();
  receipt.sourceBefore = await sourceState();
  assert.equal(receipt.sourceBefore.controls.find(item => item.id === 'fictional-extra').checked, true);
  assert.deepEqual(receipt.sourceBefore.events, []);
  active(); await source.bringToFront();
  const targets = await send(session, 'Target.getTargets', { filter: [{ type: 'tab' }] });
  const sourceTargets = targets.targetInfos.filter(target => target.type === 'tab' && target.url === receipt.sourceUrl);
  assert.equal(sourceTargets.length, 1);
  receipt.actions.toolbar++;
  await send(session, 'Extensions.triggerAction', { id: extensionId, targetId: sourceTargets[0].targetId });
  const toolbarAction = await until(() => worker.evaluate(url => cv97ToolbarEvents.find(event => event.tab.url === url) ?? null, receipt.sourceUrl), 'actual source toolbar event');
  receipt.sourceTabId = toolbarAction.tab.id;
  receipt.inspectorUrl = 'chrome-extension://' + extensionId + '/index.html?targetTabId=' + receipt.sourceTabId;
  inspector = await until(() => context.pages().find(page => page.url() === receipt.inspectorUrl), 'actual source-bound fallback inspector');
  cdp = await context.newCDPSession(inspector);
  await send(cdp, 'Emulation.setDeviceMetricsOverride', { width: 420, height: 900, deviceScaleFactor: 1, mobile: false });
  await until(() => inspector.locator('.scan-button').isEnabled(), 'bound page lookup');

  // Observe real message responses and inputs. Do not substitute a Scan report.
  await inspector.evaluate(() => {
    globalThis.cv97 = { messages: [], injections: [], events: [], clickedDownloads: [], faultCalls: 0, originalCreate: null, saveControl: null };
    const originalSend = chrome.tabs.sendMessage.bind(chrome.tabs);
    const originalExecute = chrome.scripting.executeScript.bind(chrome.scripting);
    chrome.tabs.sendMessage = async (...args) => {
      const row = { at: Date.now(), tabId: args[0], request: structuredClone(args[1]) };
      cv97.messages.push(row);
      try { const response = await originalSend(...args); row.response = structuredClone(response); return response; }
      catch (error) { row.error = String(error); throw error; }
    };
    chrome.scripting.executeScript = (...args) => {
      cv97.injections.push({ at: Date.now(), target: structuredClone(args[0]?.target) });
      return originalExecute(...args);
    };
    for (const type of ['keydown', 'keyup', 'focusin', 'click', 'pointerdown']) {
      document.addEventListener(type, event => cv97.events.push({
        at: Date.now(), type, key: event.key, isTrusted: event.isTrusted,
        tag: event.target.tagName, className: event.target.className
      }), true);
    }
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (...args) {
      if (this.download) cv97.clickedDownloads.push({ href: this.href, name: this.download });
      return originalClick.apply(this, args);
    };
  });
  active(); await inspector.bringToFront();
  receipt.scanTabs = await tabTo('.scan-button');
  receipt.actions.scan++;
  await key('Enter');
  await until(() => inspector.locator('#summary-title').count(), 'actual Scan report');
  await until(() => inspector.locator('.scan-button').isEnabled(), 'Scan settled');
  receipt.scan = await state();
  const successfulMessages = receipt.scan.messages.filter(message => message.response?.ok === true);
  assert.equal(successfulMessages.length, 1);
  assert(receipt.scan.messages.length >= 1 && receipt.scan.messages.length <= 2);
  assert(receipt.scan.messages.every(message => message.tabId === receipt.sourceTabId && message.request.action === 'scan'));
  assert(receipt.scan.injections.length <= 1);
  receipt.scanResponse = successfulMessages[0].response;
  assert.equal(receipt.scanResponse.url, receipt.sourceUrl);
  assert(receipt.scanResponse.documentToken && receipt.scanResponse.reportId);
  assert(receipt.scanResponse.report.findings.some(finding => finding.ruleId === 'DP-001'));
  assert(receipt.scan.financialProposals.length > 0 && receipt.scan.financialProposals.every(choice => !choice.checked));
  assert(receipt.scan.scroll.scrollHeight > 2 * receipt.scan.viewport.height, 'Real report must exceed two viewports');
  assert.deepEqual(await sourceState(), receipt.sourceBefore);
  assert.deepEqual(canonicalReport(receipt.scanResponse.report), expected.report, 'Full canonical fictional report must match; only timestamp is omitted');
  assert.equal(receipt.scanResponse.report.findings.length, 17);
  assert.equal(receipt.scan.financialProposals.length, 1);
  assert.equal(receipt.scanResponse.report.summary.totalRecurringMonthly, 10);
  receipt.expectedReportComparison = { fullReportEqualExceptTimestamp: true, ignoredFields: ['timestamp'], expectedSha256: receipt.inputs[relativePath(expectedPath)] };
  await checkpoint('scan-complete');

  const downloadDir = resolve(output, 'downloads');
  await mkdir(downloadDir);
  await send(session, 'Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: downloadDir, eventsEnabled: true });
  session.on('Browser.downloadWillBegin', event => receipt.downloads.push({ type: 'begin', ...event }));
  session.on('Browser.downloadProgress', event => receipt.downloads.push({ type: 'progress', ...event }));
  receipt.saveTabs = await tabTo('.export-button');
  await inspector.evaluate(() => { cv97.saveControl = document.querySelector('.export-button'); });
  receipt.beforeFailure = await settledState();
  assert(receipt.beforeFailure.sameSaveControl && receipt.beforeFailure.savedSaveControlConnected);
  assert(receipt.beforeFailure.save.focused && receipt.beforeFailure.save.enabled && receipt.beforeFailure.save.fullyVisible && receipt.beforeFailure.save.centerHit);
  assert(receipt.beforeFailure.scroll.y > 0, 'Keyboard must reach the offscreen export area');
  receipt.beforeImage = await screenshot('save-before-failure.png');
  await checkpoint('export-ready');
  await inspector.evaluate(() => {
    const original = URL.createObjectURL;
    cv97.originalCreate = original;
    URL.createObjectURL = function () {
      URL.createObjectURL = original;
      cv97.faultCalls++;
      throw Error('C97_ONE_USE_EXPORT_FAILURE');
    };
  });
  receipt.actions.save++;
  await key('Enter');
  await until(() => inspector.locator('.export-error').textContent().catch(() => null).then(text => text?.includes('C97_ONE_USE_EXPORT_FAILURE')), 'real export catch');
  receipt.afterFailure = await settledState();
  receipt.failureImage = await screenshot('export-error-at-save.png');
  assert.equal(receipt.afterFailure.faultCalls, 1);
  assert.equal(receipt.afterFailure.faultRestored, true);
  assert.equal(receipt.afterFailure.error.text, ERROR_TEXT);
  assert.equal(receipt.afterFailure.error.role, 'alert');
  assert.equal(receipt.afterFailure.error.atomic, 'true');
  assert(receipt.afterFailure.error.rect.width > 0 && receipt.afterFailure.error.rect.height > 0);
  assert.deepEqual(receipt.afterFailure.clickedDownloads, []);
  assert.equal(receipt.downloads.filter(event => event.type === 'begin').length, 0);
  assert.deepEqual(receipt.afterFailure.messages, receipt.scan.messages);
  assert.deepEqual(receipt.afterFailure.injections, receipt.scan.injections);
  assert.deepEqual(receipt.afterFailure.reportFingerprint, receipt.scan.reportFingerprint);
  assert.deepEqual(receipt.afterFailure.financialProposals, receipt.scan.financialProposals);
  assert.deepEqual(await sourceState(), receipt.sourceBefore);
  receipt.feedbackChecks = { failure: feedbackChecks(receipt.afterFailure, 'error') };
  assert(receipt.afterFailure.sameSaveControl && receipt.afterFailure.savedSaveControlConnected, 'The original Save node must remain connected');
  assert(receipt.afterFailure.save.focused && receipt.afterFailure.save.fullyVisible && receipt.afterFailure.save.centerHit && receipt.afterFailure.save.enabled,
    'The same Save control must retain visible focus before recovery; no corrective Tab, focus or scroll is allowed');
  await checkpoint('export-failure-measured');

  receipt.recoveryTabs = [];
  receipt.actions.save++;
  await key('Enter');
  await until(() => receipt.downloads.some(event => event.type === 'progress' && event.state === 'completed'), 'actual recovery JSON download');
  await until(() => inspector.locator('.export-notice').textContent().then(text => text?.includes('Export attempt 2.')), 'actual success notice');
  receipt.afterRecovery = await settledState();
  receipt.feedbackChecks.success = feedbackChecks(receipt.afterRecovery, 'notice');
  assert.equal(receipt.afterRecovery.notice.text, SUCCESS_TEXT);
  assert.equal(receipt.afterRecovery.notice.role, 'status');
  assert.equal(receipt.afterRecovery.notice.atomic, 'true');
  assert(receipt.afterRecovery.sameSaveControl && receipt.afterRecovery.savedSaveControlConnected, 'Recovery must retain the original Save node');
  receipt.recoveryImage = await screenshot('export-recovery-at-save.png');
  const downloads = receipt.downloads.filter(event => event.type === 'begin');
  assert.equal(downloads.length, 1);
  assert(downloads[0].url.startsWith('blob:chrome-extension://' + extensionId + '/'));
  assert.match(downloads[0].suggestedFilename, /^clearview-report-\d{4}-\d{2}-\d{2}\.json$/);
  assert.match(downloads[0].guid, /^[0-9a-f-]+$/i);
  const downloaded = await readFile(resolve(downloadDir, downloads[0].guid));
  const exported = JSON.parse(downloaded.toString('utf8'));
  assert.equal(exported.schemaVersion, 1);
  assert.equal(exported.source.kind, 'extension');
  assert.equal(exported.source.origin, new URL(receipt.sourceUrl).origin);
  assert.deepEqual(exported.report, receipt.scanResponse.report, 'Download must contain the exact real Scan report, including timestamp');
  receipt.exported = { bytes: downloaded.length, sha256: hash(downloaded), schemaVersion: exported.schemaVersion, source: exported.source, reportMatchesActualScan: true };
  assert.equal(receipt.afterRecovery.error, null);
  assert.equal(receipt.afterRecovery.faultCalls, 1);
  assert.equal(receipt.afterRecovery.faultRestored, true);
  assert.equal(receipt.afterRecovery.clickedDownloads.length, 1);
  assert.deepEqual(receipt.afterRecovery.reportFingerprint, receipt.scan.reportFingerprint);
  assert.deepEqual(receipt.afterRecovery.messages, receipt.scan.messages);
  assert.deepEqual(receipt.afterRecovery.injections, receipt.scan.injections);
  assert.deepEqual(receipt.afterRecovery.financialProposals, receipt.scan.financialProposals);
  receipt.sourceAfter = await sourceState();
  assert.deepEqual(receipt.sourceAfter, receipt.sourceBefore);
  receipt.workerEvidence = await worker.evaluate(() => ({
    commands: cv97WorkerCommands, toolbarEvents: cv97ToolbarEvents,
    fallbackFaultCalls: cv97FallbackFaultCalls, openRestored: chrome.sidePanel.open === cv97OriginalOpen
  }));
  assert.deepEqual(receipt.workerEvidence.commands, []);
  assert.equal(receipt.workerEvidence.toolbarEvents.length, 1);
  assert.equal(receipt.workerEvidence.toolbarEvents[0].tab.id, receipt.sourceTabId);
  assert.equal(receipt.workerEvidence.fallbackFaultCalls, 1);
  assert.equal(receipt.workerEvidence.openRestored, true);
  receipt.trustedSaveClicks = receipt.afterRecovery.events.filter(event => event.type === 'click' && event.className === 'export-button' && event.isTrusted).length;
  receipt.trustedScanClicks = receipt.afterRecovery.events.filter(event => event.type === 'click' && String(event.className).includes('scan-button') && event.isTrusted).length;
  assert.equal(receipt.trustedSaveClicks, 2);
  assert.equal(receipt.trustedScanClicks, 1);
  assert.deepEqual(receipt.actions, { toolbar: 1, scan: 1, save: 2, review: 0, apply: 0, restore: 0, locate: 0 });
  assert.equal(context.pages().length, 2, 'Only the source and its bound inspector may exist');
  assert(receipt.fixtureRequests.every(request => request.status === 200 || request.status === 204));
  receipt.normalComplete = true;
  receipt.failedFeedbackPredicates = Object.entries(receipt.feedbackChecks).flatMap(([phase, checks]) =>
    Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => phase + '.' + name));
  receipt.status = receipt.failedFeedbackPredicates.length ? 'FAIL_EXPORT_FEEDBACK' : 'PASS';
  await checkpoint('recovery-verified');
}

await mkdir(output, { recursive: true });
let watchdog;
try {
  await Promise.race([
    runScenario(),
    new Promise((_, reject) => {
      watchdog = setTimeout(() => {
        abortRequested = true;
        const error = Error('Export feedback case exceeded90s');
        const pendingLaunch = Boolean(ownedLaunchPromise && !receipt.ownedLaunch.settled);
        receipt.watchdog = { firedAt: new Date().toISOString(), pendingLaunch, error: detail(error) };
        // Do not let finally run before an in-flight launch returns its owned context.
        // Playwright retains the existing 30-second launch timeout. No later scenario action may run.
        if (pendingLaunch) ownedLaunchPromise.then(() => reject(error), () => reject(error));
        else reject(error);
      }, CASE_TIMEOUT_MS);
    })
  ]);
} catch (error) {
  receipt.status = 'FAIL_SETUP_OR_INVARIANT'; receipt.error = detail(error); note(error.stack ?? String(error));
  if (!abortRequested && inspector && !inspector.isClosed()) {
    try { receipt.failureState = await bounded(state(), 'failure observation', 5000); }
    catch (captureError) { receipt.failureStateError = detail(captureError); }
    try { receipt.setupFailureImage = await screenshot('setup-failure.png'); }
    catch (captureError) { receipt.failureImageError = detail(captureError); }
  }
} finally {
  clearTimeout(watchdog); abortRequested = true;
  // Drain the exact owned launch before closure and final evidence. Never forget a late context.
  if (ownedLaunchPromise) {
    try { await ownedLaunchPromise; }
    catch (error) { receipt.ownedLaunchDrainError = detail(error); }
    receipt.ownedLaunchDrained = receipt.ownedLaunch.settled === true;
    if (!receipt.ownedLaunchDrained) receipt.cleanupErrors.push(detail(Error('Owned launch did not settle before finalization')));
  }
  // Close only this test's persistent context and server. Preserve all profile/evidence files.
  if (context) {
    try { await bounded(context.close(), 'owned context closure', 15000); receipt.contextClosed = true; }
    catch (error) { receipt.cleanupErrors.push(detail(error)); }
  }
  if (server?.listening) {
    try {
      await bounded(new Promise((done, reject) => {
        server.close(error => error ? reject(error) : done()); server.closeAllConnections();
      }), 'owned server closure', 5000);
      receipt.serverClosed = true;
    } catch (error) { receipt.cleanupErrors.push(detail(error)); }
  }
  try {
    receipt.distAfter = await inventory(dist);
    receipt.distUnchanged = JSON.stringify(receipt.distBefore) === JSON.stringify(receipt.distAfter);
    assert(receipt.distUnchanged, 'Built extension changed during the case');
    for (const [path, expectedHash] of Object.entries(receipt.inputs ?? {})) {
      assert.equal(hash(await readFile(resolve(root, path))), expectedHash, 'Test input changed: ' + path);
    }
    receipt.testInputsUnchanged = true;
  } catch (error) { receipt.cleanupErrors.push(detail(error)); }
  receipt.contextNotCreated = !context;
  receipt.serverNotStarted = !receipt.serverStarted;
  if (receipt.cleanupErrors.length || (context && !receipt.contextClosed) || (receipt.serverStarted && !receipt.serverClosed)) {
    receipt.status = 'FAIL_CLOSURE_OR_INPUT'; receipt.normalComplete = false;
  }
  receipt.finishedAt = new Date().toISOString();
  receipt.profile = relativePath(profile);
  receipt.exitCode = receipt.status === 'PASS' ? 0 : 1;
  await writeFile(resolve(output, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  await writeFile(resolve(output, 'run.log'), log.join('\n') + '\n');
  console.log(JSON.stringify({ status: receipt.status, stage: receipt.stage, output: relativePath(output), exitCode: receipt.exitCode }));
  process.exitCode = receipt.exitCode;
}
