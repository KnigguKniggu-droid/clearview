import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const fixturePath = resolve(import.meta.dirname, 'fixtures/clearview-price-association.html');
const work = resolve(root, 'work/goal-cycle-30', `extension-association-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), method: 'Actual unpacked extension and side-panel UI in fresh Playwright Chromium; normal Extensions.triggerAction activeTab grant; owned local fictional forms. No permission expansion, personal profiles or account access.', checks: [], cases: [], screenshots: [], limitations: ['Controlled local fixture, not broad website or owner-installed Chrome validation.', 'No human assistive-technology or comprehension claim.', 'Profiles and evidence are preserved, not deleted.'] };
const lines = [];
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { lines.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
async function until(callback, name) { for (let i = 0; i < 120; i++) { if (await callback()) return; await sleep(100); } throw new Error(`Timed out: ${name}`); }
const html = await readFile(fixturePath);
const server = createServer((request, response) => { if (request.method === 'GET' && request.url?.startsWith('/fixture')) { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(html); } else { response.writeHead(404); response.end('Owned fixture only'); } });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
let context, session, source, panel;
const detach = [];
async function attach(targetId) {
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: false });
  const pending = new Map(); let sequence = 0;
  const listener = event => { if (event.sessionId !== sessionId) return; const message = JSON.parse(event.message), task = pending.get(message.id); if (!task) return; clearTimeout(task.timer); pending.delete(message.id); if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result); };
  session.on('Target.receivedMessageFromTarget', listener);
  detach.push(() => { session.off('Target.receivedMessageFromTarget', listener); for (const task of pending.values()) { clearTimeout(task.timer); task.reject(new Error('Harness closed')); } pending.clear(); });
  const send = (method, params = {}) => new Promise((resolveTask, reject) => {
    const id = ++sequence, timer = setTimeout(() => { pending.delete(id); reject(new Error(`Panel CDP timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve: resolveTask, reject, timer });
    session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(id); reject(error); });
  });
  await send('Runtime.enable'); await send('Page.enable');
  return { targetId, send, async evaluate(expression) { const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text); return result.result.value; } };
}
async function click(selector, index = 0) {
  const point = await panel.evaluate(`(()=>{const e=document.querySelectorAll(${JSON.stringify(selector)})[${index}];if(!e||e.disabled)throw Error('Unavailable control');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function action(selector, kind, index = 0) {
  const count = await panel.evaluate('cvAssociationMessages.length');
  await click(selector, index);
  await until(() => panel.evaluate(`cvAssociationMessages.slice(${count}).some(x=>x.request.action===${JSON.stringify(kind)})`), `${kind} reply`);
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), `${kind} UI settled`);
  const message = await panel.evaluate(`cvAssociationMessages.slice(${count}).find(x=>x.request.action===${JSON.stringify(kind)})`);
  if (message.error) throw new Error(message.error);
  if (!message.response.ok) throw new Error(`${kind} rejected: ${JSON.stringify(message.response)}`);
  return message.response;
}
async function state() { return source.evaluate(() => ({ a: document.querySelector('#a').checked, b: document.querySelector('#b')?.checked ?? null, events: [...window.fixtureEvents], submissions: window.fixtureSubmissions, priceA: document.querySelector('#price-a').textContent, priceB: document.querySelector('#price-b').textContent, samePriceNodes: window.originalPriceA === document.querySelector('#price-a') && window.originalPriceB === document.querySelector('#price-b') })); }
async function screenshot(name, selector = '.receipt') {
  await panel.evaluate(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'start'})`);
  const image = await panel.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const path = resolve(work, `${name}.png`); await writeFile(path, Buffer.from(image.data, 'base64')); receipt.screenshots.push(relative(root, path).replaceAll('\\', '/'));
}
function amounts(response) { return { monthly: response.report.summary.totalRecurringMonthly, selected: response.selectedMonthlyOptionIds, removed: response.removedMonthlyOptionIds, prices: response.report.financialCommitments.map(item => ({ id: item.id, source: item.clearviewId, amount: item.amountText, included: item.includedInTotals, selected: item.isPreselected, reason: item.exclusionReason })) }; }
async function checkAssociationNotice(kind) {
  await panel.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 900, deviceScaleFactor: 1, mobile: false });
  try {
    await panel.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))');
    await panel.evaluate("document.querySelector('.receipt-association-note')?.scrollIntoView({block:'center'})");
    const evidence = await panel.evaluate(`(()=>{
      const notice=document.querySelector('.receipt-association-note');
      if(!notice)return{noticePresent:false,viewport:innerWidth};
      const style=getComputedStyle(notice),strong=getComputedStyle(notice.querySelector('strong')),r=notice.getBoundingClientRect();
      const rgb=value=>{const values=value.match(/[\\d.]+/g)?.map(Number);return values?.length===3||(values?.length===4&&values[3]===1)?values.slice(0,3):null;};
      const luminance=value=>{const channels=rgb(value);if(!channels)return null;return channels.map(c=>{const s=c/255;return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;}).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0);};
      const ratio=foreground=>{const a=luminance(foreground),b=luminance(style.backgroundColor);return a===null||b===null?null:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);};
      return{noticePresent:true,text:notice.textContent,empty:document.querySelector('.empty-line')?.textContent,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,fontSize:parseFloat(style.fontSize),strongFontSize:parseFloat(strong.fontSize),foreground:style.color,strongForeground:strong.color,background:style.backgroundColor,contrast:ratio(style.color),strongContrast:ratio(strong.color),left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportHeight:innerHeight,clientWidth:notice.clientWidth,scrollWidth:notice.scrollWidth};
    })()`);
    check(`${kind}: visible ambiguity notice explains excluded prices without implying free`, evidence.noticePresent && evidence.text === '2 prices could not be linked to a choice. They are not included in the totals. Check these prices below before paying.' && evidence.empty?.includes('This does not mean the page is free.'), { evidence });
    check(`${kind}: ambiguity notice at 360px has 16px text, 7:1 contrast and no overflow`, evidence.noticePresent && evidence.viewport === 360 && evidence.documentWidth <= 360 && evidence.fontSize >= 16 && evidence.strongFontSize >= 16 && evidence.contrast >= 7 && evidence.strongContrast >= 7 && evidence.left >= 0 && evidence.right <= 360 && evidence.top >= 0 && evidence.bottom <= evidence.viewportHeight && evidence.scrollWidth <= evidence.clientWidth, { evidence, scope: 'Actual side-panel DOM with a CDP 360px viewport override; calculated opaque CSS color contrast, not a full accessibility audit.' });
    await screenshot(`${kind}-notice-360`, '.receipt-association-note');
  } finally {
    await panel.send('Emulation.clearDeviceMetricsOverride');
  }
}
async function openFixture(kind) {
  await source.goto(`${origin}/fixture?case=${kind}`); await source.bringToFront();
  const targets = await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
  const target = targets.targetInfos.find(item => item.url === source.url()); if (!target) throw new Error('Owned source target unavailable');
  await session.send('Extensions.triggerAction', { id: receipt.extensionId, targetId: target.targetId });
  let panelTarget;
  await until(async () => { panelTarget = (await session.send('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${receipt.extensionId}/index.html`); return Boolean(panelTarget); }, 'actual side panel');
  if (!panel || panel.targetId !== panelTarget.targetId) { panel = await attach(panelTarget.targetId); await sleep(700); }
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), 'scan ready');
  await panel.evaluate('document.fonts.ready');
  await panel.evaluate(`(()=>{if(globalThis.cvAssociationMessages)return;globalThis.cvAssociationMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);cvAssociationMessages.push({request:args[1],response});return response;}catch(error){cvAssociationMessages.push({request:args[1],error:String(error)});throw error;}};})()`);
  return action('main .scan-button:not(.recovery-scan)', 'scan');
}
async function applyOnlyA(scanned) {
  const aId = await source.locator('#a').getAttribute('data-clearview-id');
  const choices = scanned.report.findings.filter(item => item.isAutoRepairable && item.ruleId === 'DP-001');
  const index = choices.findIndex(item => item.clearviewId === aId);
  if (index < 0) throw new Error('No repair choice linked to checkbox A');
  await click('.safe-button:not(.active)');
  await until(() => panel.evaluate(`document.querySelector('#change-review')?.hidden===false`), 'review open');
  const defaults = await panel.evaluate(`document.querySelectorAll('.repair-option input:checked').length`);
  for (let i = 0; i < defaults; i++) await click('.repair-option input:checked');
  await click('.repair-option[data-rule="DP-001"] input', index);
  const choiceState = await panel.evaluate(`({selected:document.querySelectorAll('.repair-option input:checked').length,financial:[...document.querySelectorAll('.repair-option[data-rule="DP-001"] input')].map(e=>e.checked)})`);
  if (choiceState.selected !== 1 || choiceState.financial[index] !== true) throw new Error(`Wrong review choice: ${JSON.stringify(choiceState)}`);
  return action('.apply-button', 'apply');
}
async function locatePrice(item, name) {
  const details = await panel.evaluate(`(()=>{const rows=[...document.querySelectorAll('.receipt-line')];const row=rows.find(e=>e.querySelector('.receipt-meta strong')?.textContent===${JSON.stringify(item.amountText)}&&e.querySelector('.source-link')?.getAttribute('aria-label')===${JSON.stringify(`Find on Page: ${item.label}`)});if(!row)throw Error('Price row unavailable');const button=row.querySelector('.source-link');return{index:[...document.querySelectorAll('.source-link')].indexOf(button),height:button.getBoundingClientRect().height};})()`);
  check(`${name}: source control is at least 44px tall`, details.height >= 44, details);
  const response = await action('.source-link', 'locate', details.index);
  const sourceEvidence = await source.locator('#price-a').evaluate((element, expected) => ({ id: element.getAttribute('data-clearview-id'), outlined: getComputedStyle(element).outlineStyle === 'solid', original: element === window.originalPriceA, expected }), item.clearviewId);
  check(`${name}: Locate highlights the original price A source`, sourceEvidence.id === item.clearviewId && sourceEvidence.outlined && sourceEvidence.original, sourceEvidence);
  return response;
}
async function runCase(name, callback) { note(`CASE ${name}`); try { await callback(); receipt.cases.push({ name, completed: true }); } catch (error) { check(`${name}: harness/journey completed`, false, { error: error.stack }); receipt.cases.push({ name, completed: false }); if (panel) await screenshot(`${name}-failure`, '.panel').catch(() => {}); } }
try {
  const bytes = await readFile(resolve(extensionPath, 'manifest.json')), manifest = JSON.parse(bytes);
  check('No extension permission expansion', JSON.stringify([...manifest.permissions].sort()) === JSON.stringify(['activeTab', 'scripting', 'sidePanel']) && !manifest.host_permissions);
  receipt.artifacts = { build: manifest.version_name, manifestSha256: createHash('sha256').update(bytes).digest('hex'), fixtureSha256: createHash('sha256').update(html).digest('hex'), contentScriptSha256: createHash('sha256').update(await readFile(resolve(extensionPath, 'contentScript.js'))).digest('hex') };
  // Playwright resolves its installed Chromium on Windows and Linux; no owner Chrome path.
  context = await chromium.launchPersistentContext(resolve(work, 'profile'), { channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 }, args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=0', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`] });
  session = await context.browser().newBrowserCDPSession(); receipt.browser = (await session.send('Browser.getVersion')).product;
  const extension = (await session.send('Extensions.getExtensions')).extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('Unpacked extension not loaded'); receipt.extensionId = extension.id;
  const worker = context.serviceWorkers().find(item => item.url().includes(extension.id)) ?? await context.waitForEvent('serviceworker');
  source = context.pages()[0] ?? await context.newPage(); await source.goto(`${origin}/fixture?case=implicit`);
  const denied = await worker.evaluate(async () => { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['contentScript.js'] }); return false; } catch { return true; } });
  check('No source access before normal toolbar grant', denied);
  for (const kind of ['implicit', 'mixed']) await runCase(kind, async () => {
    const scanned = await openFixture(kind);
    const prices = scanned.report.financialCommitments;
    check(`${kind}: ambiguous prices remain separately cited, not included or selected`, prices.length === 2 && prices.every(item => !item.includedInTotals && !item.isPreselected && Boolean(item.exclusionReason)) && scanned.report.summary.totalRecurringMonthly === 0 && scanned.selectedMonthlyOptionIds.length === 0, { evidence: amounts(scanned) });
    await screenshot(`${kind}-scan`);
    await checkAssociationNotice(kind);
    if (kind === 'mixed') { const unchanged = await state(); check('Mixed-state scan preserves original checkbox states and dispatches no events', unchanged.a && !unchanged.b && unchanged.events.length === 0 && !unchanged.submissions, { state: unchanged }); return; }
    const applied = await applyOnlyA(scanned), current = await state();
    const removed = applied.report.financialCommitments.filter(item => applied.removedMonthlyOptionIds.includes(item.id));
    const ui = await panel.evaluate(`({extras:[...document.querySelectorAll('.extra-summary')].map(e=>e.textContent),removed:[...document.querySelectorAll('.removed-extras .receipt-meta strong')].map(e=>e.textContent)})`);
    check('Implicit label: opt-in changes only A, preserves B, and emits only A events', !current.a && current.b && current.events.map(event => `${event.id}:${event.type}`).join('|') === 'a:input|a:change' && current.submissions === 0, { state: current });
    check('Implicit label: one changed option never claims combined $30 removed', removed.length === 0 && applied.removedMonthlyOptionIds.length === 0 && ui.removed.length === 0 && !ui.extras.some(text => /\$30\.00\/month.*unchecked/.test(text)), { evidence: amounts(applied), ui });
    await screenshot('implicit-after-only-a', '.summary-card');
    const restored = await action('.safe-button.active', 'revert');
    const after = await state(); check('Implicit label: Restore returns only A and preserves price nodes', after.a && after.b && after.samePriceNodes && after.events.every(event => event.id === 'a') && !restored.report.safeModeActive && !after.submissions, { state: after });
  });
  for (const kind of ['distinct', 'external']) await runCase(kind, async () => {
    const scanned = await openFixture(kind);
    const priceA = scanned.report.financialCommitments.find(item => item.amountText === '$10.00/mo');
    if (!priceA) throw new Error('Price A missing');
    check(`${kind}: unique selected labels count both correct prices`, scanned.report.summary.totalRecurringMonthly === 30 && scanned.selectedMonthlyOptionIds.length === 2, { evidence: amounts(scanned) });
    const applied = await applyOnlyA(scanned), current = await state();
    const removed = applied.report.financialCommitments.filter(item => applied.removedMonthlyOptionIds.includes(item.id));
    check(`${kind}: selecting only A removes only its $10, leaving B's $20 selected`, !current.a && current.b && applied.report.summary.totalRecurringMonthly === 20 && removed.length === 1 && removed[0].id === priceA.id && removed[0].numericValue === 10 && current.events.map(event => `${event.id}:${event.type}`).join('|') === 'a:input|a:change', { evidence: amounts(applied), state: current });
    const located = await locatePrice(applied.report.financialCommitments.find(item => item.id === priceA.id), kind);
    check(`${kind}: unchanged Locate preserves report identity and both choices`, located.reportId === applied.reportId && JSON.stringify(located.report) === JSON.stringify(applied.report) && JSON.stringify(await state()) === JSON.stringify(current));
    await screenshot(`${kind}-removed-a`);
    const restored = await action('.safe-button.active', 'revert'), after = await state();
    check(`${kind}: Restore recovers A only and keeps exact original price evidence`, after.a && after.b && after.samePriceNodes && after.priceA === '$10.00/mo' && after.priceB === '$20.00/mo' && after.events.map(event => `${event.id}:${event.type}`).join('|') === 'a:input|a:change|a:input|a:change' && restored.report.summary.totalRecurringMonthly === 30 && !restored.report.safeModeActive && !after.submissions, { evidence: amounts(restored), state: after });
  });
  await runCase('narrower', async () => {
    const scanned = await openFixture('narrower');
    const priceA = scanned.report.financialCommitments.find(item => item.amountText === '$10.00/mo');
    const base = scanned.report.financialCommitments.find(item => item.amountText === '$50.00/mo');
    if (!priceA || !base) throw new Error('Narrow label or outer base price missing');
    const separateBase = response => response.report.financialCommitments.some(item => item.id === base.id && !item.includedInTotals && !item.isPreselected && Boolean(item.exclusionReason)) && !response.selectedMonthlyOptionIds.includes(base.id) && !response.removedMonthlyOptionIds.includes(base.id);
    check('Narrower label: only internal $10 belongs to the option; outer $50 stays separate', scanned.report.summary.totalRecurringMonthly === 10 && scanned.selectedMonthlyOptionIds.length === 1 && scanned.selectedMonthlyOptionIds[0] === priceA.id && separateBase(scanned), { evidence: amounts(scanned) });
    const applied = await applyOnlyA(scanned), current = await state();
    const ui = await panel.evaluate(`({extras:[...document.querySelectorAll('.extra-summary')].map(e=>e.textContent),removed:[...document.querySelectorAll('.removed-extras .receipt-meta strong')].map(e=>e.textContent)})`);
    check('Narrower label: applying option removes only $10, never the outer $50', !current.a && current.b === null && applied.report.summary.totalRecurringMonthly === 0 && applied.removedMonthlyOptionIds.length === 1 && applied.removedMonthlyOptionIds[0] === priceA.id && separateBase(applied) && ui.removed.length === 1 && ui.removed[0] === '$10.00/mo' && !ui.extras.some(text => /\$(?:50|60)\.00\/month.*unchecked/.test(text)) && current.events.map(event => `${event.id}:${event.type}`).join('|') === 'a:input|a:change' && !current.submissions, { evidence: amounts(applied), state: current, ui });
    const located = await locatePrice(applied.report.financialCommitments.find(item => item.id === priceA.id), 'narrower');
    check('Narrower label: unchanged Locate preserves report identity and original choices', located.reportId === applied.reportId && JSON.stringify(located.report) === JSON.stringify(applied.report) && JSON.stringify(await state()) === JSON.stringify(current));
    await screenshot('narrower-removed-a');
    const restored = await action('.safe-button.active', 'revert'), after = await state();
    check('Narrower label: Restore recovers only $10 and preserves the separate $50 source', after.a && after.b === null && after.samePriceNodes && after.priceA === '$10.00/mo' && after.priceB === '$50.00/mo' && after.events.map(event => `${event.id}:${event.type}`).join('|') === 'a:input|a:change|a:input|a:change' && restored.report.summary.totalRecurringMonthly === 10 && separateBase(restored) && !restored.report.safeModeActive && !after.submissions, { evidence: amounts(restored), state: after });
  });
  receipt.status = receipt.checks.every(item => item.passed) ? 'PASS' : 'FAIL';
} catch (error) { receipt.status = 'FAIL'; receipt.error = error.stack; note(error.stack); }
finally {
  for (const close of detach) close();
  await context?.close().catch(error => { receipt.closeError = String(error); });
  await new Promise(done => server.close(done)); receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(work, 'receipt.json'), JSON.stringify(receipt, null, 2)); await writeFile(resolve(work, 'run.log'), lines.join('\n') + '\n');
  note(`Receipt: ${resolve(work, 'receipt.json')}`); if (receipt.status !== 'PASS') process.exitCode = 1;
}
