import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

// Real toolbar grant and real side panel. Only this owned fictional origin is used.
const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const fixturePath = resolve(import.meta.dirname, 'fixtures/clearview-stale-evidence.html');
const selectedCase = process.argv.find(value => value.startsWith('--case='))?.slice(7);
const caseNames = ['reviewed-form-action', 'reviewed-form-method', 'next-form-context', 'applied-recheck-locate', 'applied-price-locate', 'applied-outline-callback-locate'];
if (selectedCase && !caseNames.includes(selectedCase)) throw new Error(`Unknown isolated case: ${selectedCase}`);
const work = resolve(root, 'work/goal-cycle-29', `extension-stale-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), selectedCase, method: 'Isolated unpacked Chromium; normal CDP Extensions.triggerAction toolbar activeTab grant; actual side-panel UI; local fictional forms; no permission expansion or API failure mocks.', checks: [], cases: [], screenshots: [], limitations: ['Not an owner-installed Chrome or native Codex test.', 'Host mutations are controlled fixture buttons; no transaction or external account.', 'Profiles are closed and preserved, never deleted.'] };
const log = [];
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { log.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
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
  await panel.evaluate(`(()=>{if(globalThis.cvStaleMessages)return;globalThis.cvStaleMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);globalThis.cvStaleMessages.push({request:args[1],response});return response;}catch(error){globalThis.cvStaleMessages.push({request:args[1],error:String(error)});throw error;}};})()`);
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
  catch (error) { check(`${name}: harness/journey completed`, false, { error: error.stack }); receipt.cases.push({ name, completed: false }); if (panel) await screenshot(`${name}-failure`).catch(() => {}); }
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
    check(`${mutation}: unchanged Locate preserves report ID and exact report data`, unchanged.ok && unchanged.reportId === applied.reportId && JSON.stringify(unchanged.report) === JSON.stringify(applied.report));
    // Let the earlier pulse expire before arming the host callback.
    await sleep(1600);
    await source.locator(mutation === 'recheck' ? '#host-recheck' : mutation === 'price' ? '#change-price' : '#arm-outline-callback').click();
    const before = await sourceState();
    const keyboard = mutation === 'outline-callback';
    const located = await locateFirstExtra(applied.report, keyboard);
    const hostState = await sourceState();
    if (mutation === 'outline-callback') check('Real custom-element outline callback rechecks the option once', hostState.outlineCallbackCount === 1 && hostState.first, { hostState });
    const staleUI = await panelState();
    check(`${mutation}: changed evidence is rejected by Locate`, located.ok === false && located.code === 'STALE_REPORT', { response: { ok: located.ok, code: located.code, reportId: located.reportId } });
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
  await new Promise(done => server.close(done));
  receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(work, 'receipt.json'), JSON.stringify(receipt, null, 2));
  await writeFile(resolve(work, 'run.log'), log.join('\n') + '\n');
  note(`Receipt: ${resolve(work, 'receipt.json')}`);
  if (receipt.status !== 'PASS') process.exitCode = 1;
}
