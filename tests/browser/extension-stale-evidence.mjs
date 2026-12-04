import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

// Real toolbar grant and real side panel. Only owned fictional loopback origins are used.
const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const fixturePath = resolve(import.meta.dirname, 'fixtures/clearview-stale-evidence.html');
const selectedCase = process.argv.find(value => value.startsWith('--case='))?.slice(7);
const caseNames = ['cross-origin-permission-recovery', 'superseded-report-locate', 'reviewed-form-action', 'reviewed-form-method', 'next-form-context', 'applied-recheck-locate', 'applied-price-locate', 'applied-outline-callback-locate'];
if (selectedCase && !caseNames.includes(selectedCase)) throw new Error(`Unknown isolated case: ${selectedCase}`);
const work = resolve(root, 'work/goal-cycle-29', `extension-stale-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), selectedCase, method: 'Isolated unpacked Chromium; normal CDP Extensions.triggerAction toolbar activeTab grant; actual side-panel UI; local fictional forms; no permission expansion or API failure mocks.', checks: [], cases: [], screenshots: [], limitations: ['Not an owner-installed Chrome or native Codex test.', 'Host mutations are controlled fixture buttons; no transaction or external account.', 'Profiles are closed and preserved, never deleted.'] };
const log = [];
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { log.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
function exactStaleDiagnostic(value, phase, category) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).sort().join('|') === 'category|phase'
    && value.phase === phase && value.category === category;
}
async function until(callback, label) {
  for (let i = 0; i < 120; i++) { if (await callback()) return; await sleep(100); }
  throw new Error(`Timed out waiting for ${label}`);
}
const fixture = await readFile(fixturePath);
const server = createServer((request, response) => {
  if (request.method === 'GET' && request.url?.startsWith('/fixture')) { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(fixture); }
  else { response.writeHead(404); response.end('Owned fixture only'); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
let context, browserSession, worker, source, panel;
let crossOriginServer;
const detach = [];
async function attach(targetId) {
  const { sessionId } = await browserSession.send('Target.attachToTarget', { targetId, flatten: false });
  let sequence = 0;
  const pending = new Map();
  const listener = event => {
    if (event.sessionId !== sessionId) return;
    const message = JSON.parse(event.message);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id); clearTimeout(request.timer);
    if (message.error) request.reject(new Error(message.error.message)); else request.resolve(message.result);
  };
  browserSession.on('Target.receivedMessageFromTarget', listener);
  detach.push(() => { browserSession.off('Target.receivedMessageFromTarget', listener); for (const request of pending.values()) { clearTimeout(request.timer); request.reject(new Error('Harness closed')); } pending.clear(); });
  const send = (method, params = {}) => new Promise((resolveRequest, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Panel CDP timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve: resolveRequest, reject, timer });
    browserSession.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(id); reject(error); });
  });
  await send('Runtime.enable'); await send('Page.enable');
  return { targetId, send, async evaluate(expression) { const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text); return result.result.value; } };
}
async function click(selector) {
  const point = await panel.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)throw Error('Unavailable control: '+${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function key(keyName, shift = false) {
  const params = { key: keyName, code: keyName, windowsVirtualKeyCode: keyName === 'Tab' ? 9 : 13, modifiers: shift ? 8 : 0, ...(keyName === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}) };
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
}
async function messageAction(selector, action, keyboard = false) {
  const count = await panel.evaluate('globalThis.cvStaleMessages.length');
  if (keyboard) {
    await panel.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    await key('Enter');
  } else await click(selector);
  await until(() => panel.evaluate(`globalThis.cvStaleMessages.slice(${count}).some(x=>x.request.action===${JSON.stringify(action)})`), `${action} reply`);
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), `${action} UI settled`);
  const message = await panel.evaluate(`globalThis.cvStaleMessages.slice(${count}).find(x=>x.request.action===${JSON.stringify(action)})`);
  if (message.error) throw new Error(`Page messaging rejected: ${message.error}`);
  return message.response;
}
async function startFocusTrace(selector) {
  await panel.evaluate(`(()=>{
    globalThis.cvReadFocus=()=>{
      const e=document.activeElement,r=e?.getBoundingClientRect(),s=e?getComputedStyle(e):null;
      const recovery=document.querySelector('.recovery-scan'),rr=recovery?.getBoundingClientRect();
      return{tag:e?.tagName,id:e?.id,className:e?.className,text:e?.textContent?.trim().slice(0,120),ariaLabel:e?.getAttribute('aria-label'),disabled:!!e?.disabled,body:e===document.body||e===document.documentElement,recoveryFocused:e===recovery,rect:r?{top:r.top,bottom:r.bottom,height:r.height}:null,outline:s?{style:s.outlineStyle,width:s.outlineWidth}:null,scrollY,viewportHeight:innerHeight,busy:!!document.querySelector('main .scan-button:disabled'),recovery:rr?{top:rr.top,bottom:rr.bottom,height:rr.height,disabled:recovery.disabled}:null};
    };
    document.querySelector(${JSON.stringify(selector)}).focus();
    globalThis.cvFocusTrace={before:cvReadFocus(),busy:[]};
    globalThis.cvFocusObserver=new MutationObserver(()=>{const value=cvReadFocus();if(value.busy&&cvFocusTrace.busy.length<12)cvFocusTrace.busy.push(value);});
    cvFocusObserver.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','class']});
  })()`);
}
async function inspectKeyboardRecovery() {
  const trace = await panel.evaluate(`(()=>{cvFocusObserver.disconnect();cvFocusTrace.after=cvReadFocus();return cvFocusTrace;})()`);
  check('Keyboard stale Locate retains a meaningful focus target', !trace.after.body && !trace.after.disabled, { before: trace.before, busy: trace.busy, after: trace.after });
  await key('Tab');
  trace.firstTab = await panel.evaluate('cvReadFocus()');
  trace.path = [trace.firstTab];
  // If recovery already received focus, return from the required first-Tab observation.
  if (trace.after.recoveryFocused) { await key('Tab', true); trace.path.push(await panel.evaluate('cvReadFocus()')); }
  for (let i = 0; i < 12 && !trace.path.at(-1).recoveryFocused; i++) { await key('Tab'); trace.path.push(await panel.evaluate('cvReadFocus()')); }
  const reached = trace.path.at(-1);
  trace.reached = reached;
  receipt.keyboardRecovery = trace;
  check('Keyboard Tab reaches the enabled Scan this page again recovery control', reached.recoveryFocused && !reached.disabled, { firstTab: trace.firstTab, tabSteps: trace.path.length, reached });
  check('Focused recovery scrolls into view with a 44px target and visible focus ring', reached.recoveryFocused && reached.rect.top >= 0 && reached.rect.bottom <= reached.viewportHeight && reached.rect.height >= 44 && parseFloat(reached.outline.width) >= 3 && reached.outline.style !== 'none', { reached });
  await screenshot('keyboard-stale-recovery-focused');
  if (!reached.recoveryFocused || reached.disabled) throw new Error('Keyboard recovery was not reached within the bounded Tab path; no artificial focus repair attempted.');
}
async function sourceState() {
  return source.evaluate(() => ({ first: document.querySelector('#first-extra').checked, second: document.querySelector('#second-extra').checked, label: document.querySelector('#unlabelled').getAttribute('aria-label'), price: document.querySelector('#first-price').textContent, secondAction: document.querySelector('#second-form').action, events: [...window.fixtureEvents], submissions: window.fixtureSubmissions, outlineCallbackCount: window.outlineCallbackCount }));
}
async function panelState() {
  return panel.evaluate(`({heading:document.querySelector('#summary-title')?.textContent,scope:document.querySelector('.receipt-scope')?.textContent,totals:[...document.querySelectorAll('.totals dt,.totals strong')].map(e=>e.textContent),recovery:!!document.querySelector('.recovery-scan'),restore:document.querySelector('.safe-button')?.textContent,error:document.querySelector('.error')?.textContent})`);
}
async function screenshot(name) {
  const path = resolve(work, `${name}.png`);
  const result = await panel.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path, Buffer.from(result.data, 'base64')); receipt.screenshots.push(relative(root, path).replaceAll('\\', '/'));
}
async function openFixture(name, two = false) {
  await source.goto(`${origin}/fixture?case=${name}${two ? '&two=1' : ''}`);
  await source.bringToFront();
  const targets = await browserSession.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
  const target = targets.targetInfos.find(item => item.url === source.url());
  if (!target) throw new Error('Owned source tab target not found.');
  await browserSession.send('Extensions.triggerAction', { id: receipt.extensionId, targetId: target.targetId });
  let panelTarget;
  await until(async () => { panelTarget = (await browserSession.send('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${receipt.extensionId}/index.html`); return Boolean(panelTarget); }, 'real side panel');
  if (!panel || panel.targetId !== panelTarget.targetId) {
    panel = await attach(panelTarget.targetId);
    // Match the existing extension-runtime harness's initial native panel opening wait.
    // DOM availability precedes the first docked surface becoming ready for CDP input.
    await sleep(700);
  }
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), 'panel ready');
  await panel.evaluate('document.fonts.ready');
  await panel.evaluate(`(()=>{if(globalThis.cvStaleMessages)return;globalThis.cvStaleMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);globalThis.cvStaleMessages.push({tabId:args[0],request:args[1],response});return response;}catch(error){globalThis.cvStaleMessages.push({tabId:args[0],request:args[1],error:String(error)});throw error;}};})()`);
  const response = await messageAction('main .scan-button:not(.recovery-scan)', 'scan');
  if (!response.ok) throw new Error(`Initial scan failed: ${JSON.stringify(response)}`);
  return response;
}
async function review(financialOnly = false) {
  await click('.safe-button:not(.active)');
  await until(() => panel.evaluate(`document.querySelector('#change-review')?.hidden===false`), 'review choices');
  if (financialOnly) {
    const count = await panel.evaluate(`document.querySelectorAll('.repair-option:not([data-rule="DP-001"]) input:checked').length`);
    for (let i = 0; i < count; i++) await click('.repair-option:not([data-rule="DP-001"]) input:checked');
  }
  const optional = await panel.evaluate(`document.querySelectorAll('.repair-option[data-rule="DP-001"] input:not(:checked)').length`);
  if (!optional) throw new Error('Fixture lacks the expected optional repair.');
  for (let i = 0; i < optional; i++) await click('.repair-option[data-rule="DP-001"] input:not(:checked)');
}
async function locateFirstExtra(report, keyboard = false) {
  const item = report.financialCommitments.find(item => item.label.includes('Optional support membership'));
  if (!item) throw new Error('Fixture membership missing from report.');
  const selector = `button.source-link[aria-label=${JSON.stringify(`Find on Page: ${item.label}`)}]`;
  if (keyboard) await startFocusTrace(selector);
  return messageAction(selector, 'locate', keyboard);
}
async function runCase(name, callback) {
  if (selectedCase && name !== selectedCase) return;
  note(`CASE ${name}`);
  try { await callback(); receipt.cases.push({ name, completed: true }); }
  catch (error) { check(`${name}: harness/journey completed`, false, { error: error.stack }); receipt.cases.push({ name, completed: false }); if (panel) await screenshot(`${name}-failure`).catch(() => {}); if (error.stopHarness) throw error; }
}
try {
  const manifestBytes = await readFile(resolve(extensionPath, 'manifest.json'));
  const manifest = JSON.parse(manifestBytes);
  check('Extension uses only existing permissions', JSON.stringify([...manifest.permissions].sort()) === JSON.stringify(['activeTab', 'scripting', 'sidePanel']) && !manifest.host_permissions, { permissions: manifest.permissions });
  receipt.artifacts = { build: manifest.version_name, fixtureSha256: createHash('sha256').update(fixture).digest('hex'), manifestSha256: createHash('sha256').update(manifestBytes).digest('hex'), contentScriptSha256: createHash('sha256').update(await readFile(resolve(extensionPath, 'contentScript.js'))).digest('hex') };
  context = await chromium.launchPersistentContext(resolve(work, 'profile'), { channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 }, args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=0', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`] });
  browserSession = await context.browser().newBrowserCDPSession();
  receipt.browser = (await browserSession.send('Browser.getVersion')).product;
  const extensions = (await browserSession.send('Extensions.getExtensions')).extensions;
  const extension = extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('Unpacked extension unavailable.');
  receipt.extensionId = extension.id;
  worker = context.serviceWorkers().find(item => item.url().includes(extension.id)) ?? await context.waitForEvent('serviceworker');
  source = context.pages()[0] ?? await context.newPage();
  await source.goto(`${origin}/fixture?case=permission`);
  const denied = await worker.evaluate(async () => { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['contentScript.js'] }); return false; } catch { return true; } });
  check('Page access is denied before the toolbar grant', denied);

  await runCase('cross-origin-permission-recovery', async () => {
    const probe = receipt.crossOrigin = {
      status: 'RUNNING', phase: 'initial-scan',
      scope: 'Owned loopback origins in CI Chromium; not public-site or human toolbar acceptance.',
    };
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    function requireCross(name, passed, details = {}) {
      check('Cross-origin: ' + name, passed, details);
      if (!passed) throw new Error('Cross-origin invariant failed: ' + name);
    }
    async function bounded(promise, label, ms = 15000) {
      let timer;
      try {
        return await Promise.race([promise, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Cross-origin timeout: ' + label)), ms);
        })]);
      } finally { clearTimeout(timer); }
    }
    const identity = () => source.evaluate(() => ({
      url: location.href, origin: location.origin, timeOrigin: performance.timeOrigin,
    }));
    const ui = () => panel.evaluate("({heading:document.querySelector('#summary-title')?.textContent??null,receiptCount:document.querySelectorAll('.totals').length,findingCount:document.querySelectorAll('.finding').length,actionCount:document.querySelectorAll('.safe-button,.source-link,.finding-bottom button').length,reviewOpen:document.querySelector('#change-review')?.hidden===false,scanEnabled:!!document.querySelector('main .scan-button:not(:disabled)'),host:document.querySelector('.host')?.textContent??null,help:document.querySelector('.page-access-help')?.textContent??null,error:document.querySelector('.error p')?.textContent??null})");
    const cleared = state => state.heading === null && state.receiptCount === 0
      && state.findingCount === 0 && state.actionCount === 0 && !state.reviewOpen;
    let messageStart;
    try {
      requireCross('one owned fixture handler', server.listeners('request').length === 1);
      crossOriginServer = createServer(server.listeners('request')[0]);
      await bounded(new Promise((done, reject) => {
        crossOriginServer.once('error', reject);
        crossOriginServer.listen(0, '127.0.0.2', () => {
          crossOriginServer.off('error', reject); done();
        });
      }), 'second loopback listener', 5000);
      const secondOrigin = 'http://127.0.0.2:' + crossOriginServer.address().port;
      const secondUrl = secondOrigin + '/fixture?case=cross-origin-permission-recovery';
      probe.origins = { first: origin, second: secondOrigin };
      requireCross('distinct loopback hosts', new URL(origin).hostname !== new URL(secondOrigin).hostname);
      await bounded(worker.evaluate(() => {
        globalThis.cvCrossActions = [];
        globalThis.cvCrossActionListener = tab => globalThis.cvCrossActions.push({
          tabId: tab.id, windowId: tab.windowId, url: tab.url, time: new Date().toISOString(),
        });
        chrome.action.onClicked.addListener(globalThis.cvCrossActionListener);
      }), 'toolbar observer');
      probe.scanA = await openFixture('cross-origin-permission-recovery');
      probe.documentA = await identity();
      probe.sourceA = await sourceState();
      probe.tabsA = await bounded(worker.evaluate(async url =>
        (await chrome.tabs.query({})).filter(tab => tab.url === url)
          .map(tab => ({ id: tab.id, windowId: tab.windowId, url: tab.url })),
      probe.documentA.url), 'first source identity');
      requireCross('one authorized source tab', probe.tabsA.length === 1);
      const tabId = probe.tabsA[0].id;
      requireCross('initial real scan and source identity', Number.isSafeInteger(tabId)
        && probe.scanA.ok && probe.scanA.url === probe.documentA.url
        && typeof probe.scanA.documentToken === 'string' && !!probe.scanA.documentToken
        && typeof probe.scanA.reportId === 'string' && !!probe.scanA.reportId);
      requireCross('initial choices unchanged and no repairs', probe.sourceA.first && probe.sourceA.second
        && probe.sourceA.label === null && probe.sourceA.events.length === 0 && probe.sourceA.submissions === 0
        && !probe.scanA.report.safeModeActive && probe.scanA.report.repairSummary.nodes === 0);
      probe.panelTargetId = panel.targetId;
      const initialMessages = await panel.evaluate('globalThis.cvStaleMessages');
      messageStart = initialMessages.length - 1;
      requireCross('initial scan evidence retained', messageStart >= 0
        && initialMessages[messageStart].tabId === tabId
        && initialMessages[messageStart].request.action === 'scan'
        && initialMessages[messageStart].response?.reportId === probe.scanA.reportId);

      probe.phase = 'ungranted-navigation';
      probe.navigationStatus = (await source.goto(secondUrl, { waitUntil: 'load', timeout: 15000 }))?.status();
      probe.documentB = await identity();
      probe.beforeGrant = await sourceState();
      probe.markupBeforeGrant = await source.locator('body').innerHTML();
      probe.tabBeforeGrant = await bounded(worker.evaluate(id => chrome.tabs.get(id), tabId), 'ungranted tab');
      const targets = (await bounded(browserSession.send('Target.getTargets'), 'retained panel')).targetInfos;
      requireCross('same tab changed to distinct document and origin', probe.navigationStatus === 200
        && probe.documentB.url === secondUrl && probe.documentB.origin === secondOrigin
        && probe.documentB.timeOrigin !== probe.documentA.timeOrigin && probe.tabBeforeGrant.id === tabId);
      requireCross('original panel retained without reactivation', targets.some(target =>
        target.targetId === probe.panelTargetId && target.url === 'chrome-extension://' + receipt.extensionId + '/index.html'));
      await until(async () => { const state = await ui(); return cleared(state) && state.scanEnabled; },
        'cross-origin report clearance');
      probe.uiBeforeGrant = await ui();
      probe.actionsBeforeGrant = await bounded(worker.evaluate(() => globalThis.cvCrossActions), 'pregrant toolbar history');
      requireCross('only initial toolbar event occurred', probe.actionsBeforeGrant.length === 1
        && probe.actionsBeforeGrant[0].tabId === tabId);
      // This probe reads only URL metadata. It neither installs contentScript.js nor grants access.
      probe.permission = await bounded(worker.evaluate(async id => {
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId: id }, func: () => ({ url: location.href, origin: location.origin }),
          });
          return { allowed: true, results };
        } catch (error) {
          return { allowed: false, error: { name: error.name, message: error.message, stack: error.stack ?? null } };
        }
      }, tabId), 'real permission denial');
      const denial = probe.permission.error?.message ?? '';
      // Chromium intentionally omits the URL when host access is absent.
      // The target remains independently bound by the numeric tab and source document above.
      const expectedDenial = 'Cannot access contents of the page. Extension manifest must request permission to access the respective host.';
      requireCross('precise missing-host-permission denial', probe.permission.allowed === false
        && denial === expectedDenial && probe.tabBeforeGrant.url === undefined,
      { permission: probe.permission });
      const deniedStart = await panel.evaluate('globalThis.cvStaleMessages.length');
      await click('main .scan-button:not(.recovery-scan)');
      await until(async () => { const state = await ui(); return !!state.error && state.scanEnabled; },
        'ungranted scan recovery message');
      probe.uiDenied = await ui();
      probe.deniedMessages = await panel.evaluate('globalThis.cvStaleMessages.slice(' + deniedStart + ')');
      probe.afterDenied = await sourceState();
      probe.markupAfterDenied = await source.locator('body').innerHTML();
      const expected = 'Page access is not available. If the page is still loading, wait for it to finish. Then click the ClearView toolbar icon on that page again. Use the scan button in the inspector.';
      requireCross('old report stays absent and recovery is actionable',
        cleared(probe.uiDenied) && probe.uiDenied.error === expected, { ui: probe.uiDenied });
      requireCross('denied scan sends no command and leaves source unchanged', probe.deniedMessages.length === 0
        && same(probe.beforeGrant, probe.afterDenied) && probe.markupBeforeGrant === probe.markupAfterDenied);
      await screenshot('cross-origin-access-denied');

      probe.phase = 'fresh-grant-and-scan';
      await source.bringToFront();
      const tabTargets = await bounded(browserSession.send('Target.getTargets', {
        filter: [{ type: 'tab', exclude: false }, { exclude: true }],
      }), 'second toolbar target');
      const matching = tabTargets.targetInfos.filter(target => target.url === secondUrl);
      requireCross('one exact new-origin toolbar target', matching.length === 1);
      await bounded(browserSession.send('Extensions.triggerAction', {
        id: receipt.extensionId, targetId: matching[0].targetId,
      }), 'fresh toolbar grant');
      await until(async () => (await bounded(worker.evaluate(() => globalThis.cvCrossActions), 'toolbar history')).length === 2,
        'second toolbar event');
      probe.actionsAfterGrant = await bounded(worker.evaluate(() => globalThis.cvCrossActions), 'postgrant toolbar history');
      requireCross('exactly two toolbar events for same tab', probe.actionsAfterGrant.length === 2
        && probe.actionsAfterGrant.every(action => action.tabId === tabId));
      probe.scanB = await messageAction('main .scan-button:not(.recovery-scan)', 'scan');
      probe.tabAfterGrant = await bounded(worker.evaluate(id => chrome.tabs.get(id), tabId), 'authorized tab');
      probe.uiAfterScan = await ui();
      probe.afterScan = await sourceState();
      probe.markupAfterScan = await source.locator('body').innerHTML();
      requireCross('new report binds to fresh document in same tab', probe.scanB.ok && probe.scanB.url === secondUrl
        && probe.tabAfterGrant.id === tabId && probe.tabAfterGrant.url === secondUrl
        && typeof probe.scanB.documentToken === 'string' && !!probe.scanB.documentToken
        && probe.scanB.documentToken !== probe.scanA.documentToken
        && typeof probe.scanB.reportId === 'string' && !!probe.scanB.reportId
        && probe.scanB.reportId !== probe.scanA.reportId
        && probe.uiAfterScan.heading !== null && probe.uiAfterScan.error === null);
      requireCross('scan preserves choices and financial totals without repairs', same(probe.afterScan, probe.beforeGrant)
        && !probe.scanB.report.safeModeActive && probe.scanB.report.repairSummary.nodes === 0
        && probe.scanB.report.summary.totalImmediateDue === probe.scanA.report.summary.totalImmediateDue
        && probe.scanB.report.summary.totalRecurringMonthly === probe.scanA.report.summary.totalRecurringMonthly);

      probe.phase = 'locate';
      const item = probe.scanB.report.financialCommitments.find(value => value.label.includes('Optional support membership'));
      requireCross('expected source belongs to new report', !!item && /^cv-\d+$/.test(item.clearviewId));
      const locatedSource = source.locator('[data-clearview-id="' + item.clearviewId + '"]');
      probe.locateBefore = await locatedSource.evaluate(element => {
        globalThis.cvCrossStyleEvents = [];
        const originalId = element.getAttribute('data-clearview-id');
        globalThis.cvCrossStyleOverflow = false;
        globalThis.cvCrossStyleObserver = new MutationObserver(records => {
          for (const record of records) {
            if (globalThis.cvCrossStyleEvents.length >= 32) { globalThis.cvCrossStyleOverflow = true; continue; }
            globalThis.cvCrossStyleEvents.push({
              oldStyle: record.oldValue, style: element.getAttribute('style'),
              connected: element.isConnected, sourceId: element.getAttribute('data-clearview-id'), offset: element.style.outlineOffset,
              width: element.style.outlineWidth, kind: element.style.outlineStyle,
              color: element.style.outlineColor, priority: element.style.getPropertyPriority('outline'),
            });
          }
        });
        globalThis.cvCrossStyleObserver.observe(element, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
        globalThis.cvReadCrossHighlight = () => {
          globalThis.cvCrossStyleObserver.disconnect();
          const matches = [...document.querySelectorAll('[data-clearview-id]')]
            .filter(node => node.getAttribute('data-clearview-id') === originalId);
          return {
            sourceId: originalId, finalStyle: element.getAttribute('style'),
            sourceStillCurrent: element.isConnected && matches.length === 1 && matches[0] === element,
            overflow: globalThis.cvCrossStyleOverflow, events: globalThis.cvCrossStyleEvents,
          };
        };
        return { sourceId: originalId, style: element.getAttribute('style') };
      });
      probe.locate = await locateFirstExtra(probe.scanB.report);
      await until(async () => source.evaluate(() => globalThis.cvCrossStyleEvents.some(event =>
        event.connected && event.width === '3px' && event.kind === 'solid' && event.color === 'rgb(239, 68, 68)' && event.offset === '4px' && event.priority === 'important')),
      'observed Locate pulse');
      await until(async () => await locatedSource.getAttribute('style') === probe.locateBefore.style, 'Locate cleanup');
      probe.highlight = await source.evaluate(() => globalThis.cvReadCrossHighlight());
      probe.afterLocate = await sourceState();
      probe.markupAfterLocate = await source.locator('body').innerHTML();
      probe.documentAfterLocate = await identity();
      probe.messages = await panel.evaluate('globalThis.cvStaleMessages.slice(' + messageStart + ')');
      const last = probe.messages.at(-1);
      requireCross('Locate retains fresh source and report identity', probe.locate.ok && probe.locate.url === secondUrl
        && probe.locate.documentToken === probe.scanB.documentToken && probe.locate.reportId === probe.scanB.reportId
        && same(probe.locate.report, probe.scanB.report)
        && probe.locateBefore.sourceId === item.clearviewId && probe.highlight.sourceStillCurrent
        && probe.highlight.sourceId === item.clearviewId && !probe.highlight.overflow
        && probe.highlight.finalStyle === probe.locateBefore.style
        && probe.highlight.events.some(event => event.connected && event.sourceId === item.clearviewId
          && event.width === '3px' && event.kind === 'solid' && event.color === 'rgb(239, 68, 68)'
          && event.offset === '4px' && event.priority === 'important'));
      requireCross('only scan, scan, Locate target the measured tab with current tokens',
        same(probe.messages.map(message => message.request.action), ['scan', 'scan', 'locate'])
        && probe.messages.every(message => message.tabId === tabId && !message.error && message.response?.ok)
        && last.request.documentToken === probe.scanB.documentToken && last.request.reportId === probe.scanB.reportId
        && last.request.clearviewId === item.clearviewId);
      requireCross('Locate restores exact markup and preserves document and choices',
        same(probe.afterLocate, probe.beforeGrant) && probe.markupAfterLocate === probe.markupAfterScan
        && same(probe.documentAfterLocate, probe.documentB));
      await screenshot('cross-origin-access-recovered');
      probe.status = 'PASS'; probe.phase = 'complete';
    } catch (error) {
      probe.status = 'FAIL'; probe.error = { name: error.name, message: error.message, stack: error.stack };
      throw error;
    } finally {
      try {
        if (messageStart !== undefined) probe.messages = await panel.evaluate('globalThis.cvStaleMessages.slice(' + messageStart + ')');
        probe.toolbarEvents = await bounded(worker.evaluate(() => {
          if (globalThis.cvCrossActionListener) chrome.action.onClicked.removeListener(globalThis.cvCrossActionListener);
          return globalThis.cvCrossActions ?? [];
        }), 'observer cleanup');
        probe.highlight = await source.evaluate(() => globalThis.cvReadCrossHighlight?.() ?? null);
      } catch (error) {
        probe.status = 'FAIL'; probe.cleanupError = String(error);
        check('Cross-origin: evidence and observer cleanup completed', false, { error: String(error) });
      }
    }
  });

  await runCase('superseded-report-locate', async () => {
    const probe = receipt.reportIdentity = {
      status: 'RUNNING', phase: 'panel-scan-a',
      method: 'One native panel plus one real worker-dispatched second-client Scan; not two native panels. No Apply or Restore.',
    };
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const requireReport = (name, passed) => {
      check('Report identity: ' + name, passed);
      if (!passed) throw new Error('Report identity invariant failed: ' + name);
    };
    const identity = () => source.evaluate(() => ({ url: location.href, timeOrigin: performance.timeOrigin }));
    const view = () => panel.evaluate(`({
      timestamp:document.querySelector('.scan-snapshot time')?.dateTime??null,
      heading:document.querySelector('#summary-title')?.textContent??null,
      reviewHeading:document.querySelector('#repair-title')?.textContent??null,
      reviewOpen:document.querySelector('#change-review')?.hidden===false,
      financial:[...document.querySelectorAll('.repair-option[data-rule="DP-001"] input')].map(e=>({checked:e.checked,disabled:e.disabled,effectivelyDisabled:e.matches(':disabled'),fieldsetDisabled:e.closest('fieldset')?.disabled??null})),
      applyDisabled:document.querySelector('.apply-button')?.disabled??null,
      recovery:!!document.querySelector('.recovery-scan:not(:disabled)'),
      error:document.querySelector('.error')?.textContent??null
    })`);
    let messageStart, observing = false;
    try {
      probe.scanA = await openFixture('superseded-report-locate');
      messageStart = await panel.evaluate('globalThis.cvStaleMessages.length - 1');
      const scanCall = await panel.evaluate('globalThis.cvStaleMessages.at(-1)');
      probe.tabId = scanCall.tabId;
      probe.sourceBefore = await sourceState(); probe.documentBefore = await identity();
      probe.markupBefore = await source.locator('body').innerHTML();
      requireReport('accepted A belongs to the actual source and numeric tab', Number.isInteger(probe.tabId)
        && scanCall.request.action === 'scan' && same(scanCall.response, probe.scanA)
        && probe.scanA.url === probe.documentBefore.url && !probe.scanA.report.safeModeActive
        && probe.sourceBefore.first && probe.sourceBefore.events.length === 0 && probe.sourceBefore.submissions === 0);
      // Select a proposal in the real Review UI, but never apply it to the source.
      await review(true);
      probe.viewA = await view();
      requireReport('A has an explicit financial review selection without a source mutation',
        probe.viewA.timestamp === probe.scanA.report.timestamp && probe.viewA.reviewOpen
        && probe.viewA.financial.length === 1 && probe.viewA.financial[0].checked && !probe.viewA.financial[0].effectivelyDisabled && probe.viewA.financial[0].fieldsetDisabled === false
        && same(await sourceState(), probe.sourceBefore));

      probe.phase = 'second-client-scan-b';
      let timer;
      try {
        probe.secondClient = await Promise.race([
          worker.evaluate(async ({ tabId, url }) => {
            const tab = await chrome.tabs.get(tabId);
            if (tab.id !== tabId || tab.url !== url) throw new Error('Second-client source changed before Scan');
            const request = { source: 'clearview-panel', action: 'scan' };
            return { tabId, request, response: await chrome.tabs.sendMessage(tabId, request) };
          }, { tabId: probe.tabId, url: probe.scanA.url }),
          new Promise((_, reject) => { timer = setTimeout(() => {
            const error = new Error('Second-client Scan exceeded the existing 15-second operation budget');
            error.stopHarness = true; reject(error);
          }, 15000); }),
        ]);
      } finally { clearTimeout(timer); }
      const scanB = probe.secondClient.response;
      probe.viewAfterB = await view(); probe.sourceAfterB = await sourceState(); probe.documentAfterB = await identity();
      probe.markupAfterB = await source.locator('body').innerHTML();
      requireReport('B is a real new report for the same document', scanB?.ok && probe.secondClient.tabId === probe.tabId
        && scanB.url === probe.scanA.url && scanB.documentToken === probe.scanA.documentToken
        && scanB.reportId !== probe.scanA.reportId && scanB.report.timestamp !== probe.scanA.report.timestamp);
      requireReport('B changes only report identity/time, not evidence or source',
        same({ ...scanB.report, timestamp: probe.scanA.report.timestamp }, probe.scanA.report)
        && same(scanB.selectedMonthlyOptionIds, probe.scanA.selectedMonthlyOptionIds)
        && same(scanB.removedMonthlyOptionIds, probe.scanA.removedMonthlyOptionIds)
        && same(probe.sourceAfterB, probe.sourceBefore) && same(probe.documentAfterB, probe.documentBefore)
        && probe.markupAfterB === probe.markupBefore && same(probe.viewAfterB, probe.viewA));
      const item = probe.scanA.report.financialCommitments.find(value => value.label.includes('Optional support membership'));
      requireReport('Locate source belongs unchanged to both reports', !!item
        && same(scanB.report.financialCommitments.find(value => value.id === item.id), item));
      probe.locateBefore = await source.evaluate(id => {
        const matches = [...document.querySelectorAll('[data-clearview-id]')].filter(e => e.dataset.clearviewId === id);
        if (matches.length !== 1 || globalThis.cvReportHighlight) throw new Error('Unique untouched report source required');
        const element = matches[0], style = element.getAttribute('style'), events = [];
        let overflow = false;
        const observer = new MutationObserver(records => {
          for (const record of records) {
            if (events.length >= 32) { overflow = true; continue; }
            events.push({ oldStyle: record.oldValue, style: element.getAttribute('style'),
              sourceId: element.dataset.clearviewId, connected: element.isConnected,
              width: element.style.outlineWidth, kind: element.style.outlineStyle,
              color: element.style.outlineColor, offset: element.style.outlineOffset,
              priority: element.style.getPropertyPriority('outline') });
          }
        });
        observer.observe(element, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
        globalThis.cvReportHighlight = { read: () => ({ sourceId: id, originalStyle: style,
          finalStyle: element.getAttribute('style'), overflow, events: [...events],
          sameSource: element.isConnected && [...document.querySelectorAll('[data-clearview-id]')].filter(e => e.dataset.clearviewId === id).length === 1
            && document.querySelector('[data-clearview-id="' + id + '"]') === element }), disconnect: () => observer.disconnect() };
        return { sourceId: id, style };
      }, item.clearviewId);
      observing = true;

      probe.phase = 'old-a-locate';
      probe.staleLocate = await locateFirstExtra(probe.scanA.report);
      probe.staleMessage = await panel.evaluate('globalThis.cvStaleMessages.at(-1)');
      probe.staleHighlight = await source.evaluate(() => globalThis.cvReportHighlight.read());
      probe.staleView = await view(); probe.sourceAfterStale = await sourceState();
      probe.markupAfterStale = await source.locator('body').innerHTML();
      requireReport('old A request refuses before any observed target highlight',
        probe.staleMessage.tabId === probe.tabId && probe.staleMessage.request.action === 'locate'
        && probe.staleMessage.request.reportId === probe.scanA.reportId
        && probe.staleMessage.request.documentToken === probe.scanA.documentToken
        && probe.staleMessage.request.clearviewId === item.clearviewId
        && same(probe.staleMessage.response, probe.staleLocate)
        && probe.staleLocate.ok === false && probe.staleLocate.code === 'STALE_REPORT'
        && probe.staleHighlight.sameSource && !probe.staleHighlight.overflow
        && probe.staleHighlight.events.length === 0 && probe.staleHighlight.finalStyle === probe.locateBefore.style);
      requireReport('old A refusal reports only its existing report-identity boundary',
        exactStaleDiagnostic(probe.staleLocate.locateStale, 'before-highlight', 'report-identity'));
      requireReport('panel retains A as historical without adopting B or changing the selection',
        probe.staleView.timestamp === probe.scanA.report.timestamp && probe.staleView.timestamp !== scanB.report.timestamp
        && /Previous scan/.test(probe.staleView.heading ?? '') && /Previous review/.test(probe.staleView.reviewHeading ?? '')
        && probe.staleView.recovery && probe.staleView.applyDisabled && probe.staleView.reviewOpen
        && probe.staleView.financial.length === 1 && probe.staleView.financial[0].checked && probe.staleView.financial[0].effectivelyDisabled && probe.staleView.financial[0].fieldsetDisabled === true
        && same(probe.sourceAfterStale, probe.sourceBefore) && probe.markupAfterStale === probe.markupBefore);
      await screenshot('superseded-report-historical');

      probe.phase = 'explicit-recovery-scan';
      probe.scanC = await messageAction('.recovery-scan', 'scan');
      probe.recoveryMessage = await panel.evaluate('globalThis.cvStaleMessages.at(-1)');
      requireReport('explicit recovery carries retained A and accepts fresh C', probe.scanC.ok
        && probe.recoveryMessage.tabId === probe.tabId && probe.recoveryMessage.request.action === 'scan'
        && probe.recoveryMessage.request.reportId === probe.scanA.reportId
        && probe.recoveryMessage.request.documentToken === probe.scanA.documentToken
        && probe.scanC.documentToken === probe.scanA.documentToken && probe.scanC.url === probe.scanA.url
        && ![probe.scanA.reportId, scanB.reportId].includes(probe.scanC.reportId)
        && same({ ...probe.scanC.report, timestamp: probe.scanA.report.timestamp }, probe.scanA.report));
      await click('.safe-button:not(.active)');
      await until(() => panel.evaluate('document.querySelector("#change-review")?.hidden===false'), 'fresh report review');
      probe.freshView = await view();
      requireReport('fresh review resets financial opt-in without changing the source choice',
        !probe.freshView.recovery && probe.freshView.timestamp === probe.scanC.report.timestamp
        && probe.freshView.financial.length === 1 && !probe.freshView.financial[0].checked && !probe.freshView.financial[0].effectivelyDisabled && probe.freshView.financial[0].fieldsetDisabled === false
        && same(await sourceState(), probe.sourceBefore));

      probe.phase = 'fresh-c-locate';
      probe.freshLocate = await locateFirstExtra(probe.scanC.report);
      await until(() => source.evaluate(() => globalThis.cvReportHighlight.read().events.some(event =>
        event.connected && event.width === '3px' && event.kind === 'solid' && event.color === 'rgb(239, 68, 68)' && event.offset === '4px' && event.priority === 'important')), 'fresh report Locate pulse');
      await until(() => source.evaluate(() => { const value = globalThis.cvReportHighlight.read(); return value.finalStyle === value.originalStyle; }), 'fresh report Locate cleanup');
      probe.freshHighlight = await source.evaluate(() => globalThis.cvReportHighlight.read());
      probe.messages = await panel.evaluate('globalThis.cvStaleMessages.slice(' + messageStart + ')');
      const last = probe.messages.at(-1);
      probe.sourceAfter = await sourceState(); probe.documentAfter = await identity(); probe.markupAfter = await source.locator('body').innerHTML();
      requireReport('fresh Locate preserves C and exact target after real pulse cleanup',
        probe.freshLocate.ok && !Object.hasOwn(probe.freshLocate, 'locateStale') && probe.freshLocate.reportId === probe.scanC.reportId
        && probe.freshLocate.documentToken === probe.scanC.documentToken && probe.freshLocate.url === probe.scanC.url
        && same(probe.freshLocate.report, probe.scanC.report) && probe.freshHighlight.sameSource && !probe.freshHighlight.overflow
        && probe.freshHighlight.finalStyle === probe.locateBefore.style
        && same(probe.sourceAfter, probe.sourceBefore) && same(probe.documentAfter, probe.documentBefore)
        && probe.markupAfter === probe.markupBefore);
      requireReport('only explicit panel Scan, stale Locate, recovery Scan and fresh Locate',
        same(probe.messages.map(value => value.request.action), ['scan', 'locate', 'scan', 'locate'])
        && probe.messages.every(value => value.tabId === probe.tabId && !value.error)
        && last.request.reportId === probe.scanC.reportId && last.request.documentToken === probe.scanC.documentToken
        && last.request.clearviewId === item.clearviewId && same(last.response, probe.freshLocate));
      await screenshot('superseded-report-recovered');
      probe.status = 'PASS'; probe.phase = 'complete';
    } catch (error) {
      probe.status = 'FAIL'; probe.error = { name: error.name, message: error.message, stack: error.stack };
      throw error;
    } finally {
      try {
        if (messageStart !== undefined) probe.messages = await panel.evaluate('globalThis.cvStaleMessages.slice(' + messageStart + ')');
        if (observing) probe.finalHighlight = await source.evaluate(() => {
          const observer = globalThis.cvReportHighlight;
          observer.disconnect(); const result = observer.read(); delete globalThis.cvReportHighlight; return result;
        });
      } catch (error) {
        probe.status = 'FAIL'; probe.cleanupError = String(error);
        error.stopHarness = true; throw error;
      }
    }
  });

  for (const mutation of ['action', 'method']) await runCase(`reviewed-form-${mutation}`, async () => {
    await openFixture(`reviewed-form-${mutation}`); await review(true);
    await source.locator(`#change-${mutation}`).click();
    const response = await messageAction('.apply-button', 'apply');
    const state = await sourceState();
    check(`Changed reviewed form ${mutation} leaves choice selected and dispatches no events`, state.first && state.events.length === 0 && state.submissions === 0, { response: { ok: response.ok, code: response.code, operation: response.operation }, state });
    check(`Changed reviewed form ${mutation} reports rejection or skipped repair`, response.code === 'STALE_REPORT' || (response.ok && response.operation?.skipped >= 1 && response.operation.applied === 0));
  });

  await runCase('next-form-context', async () => {
    await openFixture('next-form-context', true); await review(true);
    await source.locator('#arm-next-form').click();
    const response = await messageAction('.apply-button', 'apply');
    const state = await sourceState();
    check('First repair changes the next form context; later choice stays selected without events', response.ok && !state.first && state.second && state.secondAction.endsWith('/changed-by-first-option') && state.events.filter(event => event.id === 'first-extra').map(event => event.type).join('|') === 'input|change' && !state.events.some(event => event.id === 'second-extra') && response.operation.skipped >= 1 && !state.submissions, { operation: response.operation, state });
  });

  for (const mutation of ['recheck', 'price', 'outline-callback']) await runCase(`applied-${mutation}-locate`, async () => {
    await openFixture(`applied-${mutation}-locate`); await review();
    const applied = await messageAction('.apply-button', 'apply');
    const initialState = await sourceState();
    if (!applied.ok || initialState.first || !initialState.label) throw new Error(`Fixture apply did not establish both checkbox and label repairs: ${JSON.stringify({ applied, initialState })}`);
    check(`${mutation}: applied receipt records zero monthly and retains an owned label`, applied.report.summary.totalRecurringMonthly === 0 && applied.report.safeModeActive && Boolean(initialState.label));
    const unchanged = await locateFirstExtra(applied.report);
    check(`${mutation}: unchanged Locate preserves report ID and exact report data`, unchanged.ok && !Object.hasOwn(unchanged, 'locateStale') && unchanged.reportId === applied.reportId && JSON.stringify(unchanged.report) === JSON.stringify(applied.report));
    // Let the earlier pulse expire before arming the host callback.
    await sleep(1600);
    await source.locator(mutation === 'recheck' ? '#host-recheck' : mutation === 'price' ? '#change-price' : '#arm-outline-callback').click();
    const before = await sourceState();
    const keyboard = mutation === 'outline-callback';
    const located = await locateFirstExtra(applied.report, keyboard);
    const hostState = await sourceState();
    if (mutation === 'outline-callback') check('Real custom-element outline callback rechecks the option once', hostState.outlineCallbackCount === 1 && hostState.first, { hostState });
    const staleUI = await panelState();
    check(`${mutation}: changed evidence is rejected by Locate`, located.ok === false && located.code === 'STALE_REPORT', { response: { ok: located.ok, code: located.code, reportId: located.reportId, locateStale: located.locateStale } });
    check(`${mutation}: refusal reports only the actual guard phase and first changed category`, exactStaleDiagnostic(located.locateStale,
      mutation === 'outline-callback' ? 'after-highlight' : 'before-highlight',
      mutation === 'price' ? 'price-evidence' : 'automatic-evidence'), { locateStale: located.locateStale });
    check(`${mutation}: old zero receipt is visibly historical with Rescan recovery`, staleUI.recovery && /Previous scan/.test(staleUI.heading ?? '') && /last scan/.test(staleUI.scope ?? '') && /last scan/.test(staleUI.totals[0] ?? '') && /last scan/.test(staleUI.totals[2] ?? '') && !/Restore Original Page/.test(staleUI.restore ?? ''), { staleUI });
    check(`${mutation}: stale Locate dispatches no option events or transaction`, JSON.stringify((await sourceState()).events) === JSON.stringify(before.events) && (await sourceState()).submissions === 0);
    await screenshot(`applied-${mutation}-locate`);
    if (keyboard) await inspectKeyboardRecovery();
    const refreshed = await messageAction(keyboard ? '.recovery-scan' : 'main .scan-button:not(.recovery-scan)', 'scan', keyboard);
    const refreshedUI = await panelState();
    check(`${mutation}: explicit Rescan refreshes identity and keeps remaining Restore`, refreshed.ok && refreshed.reportId !== applied.reportId && refreshed.report.safeModeActive && /Restore Original Page/.test(refreshedUI.restore ?? '') && !refreshedUI.recovery);
    if (mutation !== 'price') check(`${mutation}: Rescan shows the host-rechecked monthly amount`, refreshed.report.summary.totalRecurringMonthly === 29.99);
    else check('Rescan retains the host price in excluded evidence', refreshed.report.financialCommitments.some(item => item.amountText === '$39.99/mo' && !item.includedInTotals));
    const restored = await messageAction('.safe-button.active', 'revert');
    const after = await sourceState();
    check(`${mutation}: Restore keeps host choice/price while removing the remaining owned label`, restored.ok && after.first === hostState.first && after.price === hostState.price && after.label === null && JSON.stringify(after.events) === JSON.stringify(hostState.events) && after.submissions === 0, { hostState, after, operation: restored.operation });
  });
  receipt.status = receipt.checks.every(item => item.passed) ? 'PASS' : 'FAIL';
} catch (error) { receipt.status = 'FAIL'; receipt.error = error.stack; note(error.stack); }
finally {
  for (const close of detach) close();
  await context?.close().catch(error => { receipt.closeError = String(error); });
  if (crossOriginServer) {
    try {
      await new Promise((done, reject) => {
        const timer = setTimeout(() => reject(new Error('Second loopback listener close timed out')), 5000);
        crossOriginServer.close(error => {
          clearTimeout(timer);
          if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') reject(error); else done();
        });
        crossOriginServer.closeAllConnections();
      });
    } catch (error) { receipt.status = 'FAIL'; receipt.crossOriginServerCloseError = String(error); }
  }
  await new Promise(done => server.close(done));
  receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(work, 'receipt.json'), JSON.stringify(receipt, null, 2));
  await writeFile(resolve(work, 'run.log'), log.join('\n') + '\n');
  note(`Receipt: ${resolve(work, 'receipt.json')}`);
  if (receipt.status !== 'PASS') process.exitCode = 1;
}
