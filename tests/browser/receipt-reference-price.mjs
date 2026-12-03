import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const work = resolve(root, 'work/goal-cycle-34/browser', `reference-price-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), method: 'Actual unpacked extension and side-panel UI in fresh Playwright Chromium; normal Extensions.triggerAction activeTab grant; owned local fictional forms. No permission expansion, personal profiles or account access.', checks: [], cases: [], screenshots: [], limitations: ['Controlled local fixture, not broad website or owner-installed Chrome validation.', 'No human assistive-technology or comprehension claim.', 'Profiles and evidence are preserved, not deleted.'] };
const lines = [];
const startedAtMs = Date.now();
receipt.startup = { events: [] };
const observeStartup = (stage, details = {}) => receipt.startup.events.push({ stage, elapsedMs: Date.now() - startedAtMs, ...details });
const referenceReason = 'Previous or crossed-out price; confirm the current charge.';
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { lines.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
async function until(callback, name) { for (let i = 0; i < 120; i++) { if (await callback()) return; await sleep(100); } throw new Error(`Timed out: ${name}`); }
const variants = {
  del: { markup: '<del id="old">$99.00/mo</del>', excluded: true },
  's-nested': { markup: '<s><span id="old">$99.00/mo</span></s>', excluded: true },
  'css-own': { markup: '<span id="old" style="text-decoration-line:line-through">$99.00/mo</span>', excluded: true },
  'css-nested': { markup: '<span style="text-decoration-line:line-through"><span id="old" style="text-decoration:none">$99.00/mo</span></span>', excluded: true },
  'css-inline-block': { markup: '<span style="text-decoration-line:line-through"><span id="old" style="display:inline-block">$99.00/mo</span></span>', excluded: false },
  'del-inline-block': { markup: '<del><span id="old" style="display:inline-block">$99.00/mo</span></del>', excluded: true },
};
function fixture(kind) {
  const variant = variants[kind];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Fictional reference-price audit</title><style>body{font:18px/1.6 system-ui;color:#111827;background:white;margin:24px}main{max-width:900px}form,p{padding:16px}label{display:block;margin:24px 0}input{width:22px;height:22px}</style><main><h1>Fictional reference-price audit</h1><p>No transaction or personal data.</p><form action="/never-submit" method="post"><p data-charge>Monthly service: ${variant.markup} <strong id="current">$55.00/mo</strong></p><label><input id="choice" type="checkbox" checked>Optional monthly membership</label></form></main><script>window.events=[];window.submissions=0;window.originalOld=document.querySelector('#old');window.originalCurrent=document.querySelector('#current');for(const type of ['input','change'])document.querySelector('#choice').addEventListener(type,e=>events.push({type:e.type,checked:e.target.checked}));document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();submissions++});</script></html>`;
}
const server = createServer((request, response) => { const kind = new URL(request.url, 'http://localhost').searchParams.get('case'); if (request.method === 'GET' && variants[kind]) { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(fixture(kind)); } else { response.writeHead(404); response.end('Owned fixture only'); } });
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
  const count = await panel.evaluate('cvReferenceMessages.length');
  await click(selector, index);
  await until(() => panel.evaluate(`cvReferenceMessages.slice(${count}).some(x=>x.request.action===${JSON.stringify(kind)})`), `${kind} reply`);
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), `${kind} UI settled`);
  const message = await panel.evaluate(`cvReferenceMessages.slice(${count}).find(x=>x.request.action===${JSON.stringify(kind)})`);
  if (message.error) throw new Error(message.error);
  if (!message.response.ok) throw new Error(`${kind} rejected: ${JSON.stringify(message.response)}`);
  return message.response;
}
async function screenshot(name, selector = '.receipt') {
  await panel.evaluate(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'start'});new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))`);
  const image = await panel.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const path = resolve(work, `${name}.png`); await writeFile(path, Buffer.from(image.data, 'base64')); receipt.screenshots.push(relative(root, path).replaceAll('\\', '/'));
}
async function openFixture(kind) {
  await source.goto(`${origin}/fixture?case=${kind}`); await source.bringToFront();
  const targets = await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
  const target = targets.targetInfos.find(item => item.url === source.url()); if (!target) throw new Error('Owned source target unavailable');
  observeStartup('toolbar-request', { fixture: kind, sourceTargetId: target.targetId, sourceUrl: source.url() });
  await session.send('Extensions.triggerAction', { id: receipt.extensionId, targetId: target.targetId });
  let panelTarget;
  try {
    await until(async () => { panelTarget = (await session.send('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${receipt.extensionId}/index.html`); return Boolean(panelTarget); }, 'actual side panel');
  } catch (error) {
    receipt.startup.failure = { fixture: kind, error: error.stack, workers: context.serviceWorkers().map(item => item.url()) };
    try { receipt.startup.failure.targets = (await session.send('Target.getTargets')).targetInfos.map(item => ({ type: item.type, url: item.url })); }
    catch (diagnosticError) { receipt.startup.failure.diagnosticError = String(diagnosticError); }
    throw error;
  }
  observeStartup('actual-panel-observed', { fixture: kind, targetId: panelTarget.targetId });
  if (!panel || panel.targetId !== panelTarget.targetId) { panel = await attach(panelTarget.targetId); await sleep(700); }
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), 'scan ready');
  await panel.evaluate('document.fonts.ready');
  await panel.evaluate(`(()=>{if(globalThis.cvReferenceMessages)return;globalThis.cvReferenceMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);cvReferenceMessages.push({request:args[1],response});return response;}catch(error){cvReferenceMessages.push({request:args[1],error:String(error)});throw error;}};globalThis.cvExportTexts=[];const create=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{blob.text().then(text=>cvExportTexts.push(text));return create(blob)};})()`);
  return action('main .scan-button:not(.recovery-scan)', 'scan');
}
async function sourceState() {
  return source.evaluate(() => ({ checked: document.querySelector('#choice').checked, events: [...window.events], submissions: window.submissions, oldText: document.querySelector('#old').textContent, currentText: document.querySelector('#current').textContent, originalNodes: document.querySelector('#old') === window.originalOld && document.querySelector('#current') === window.originalCurrent }));
}
try {
  const bytes = await readFile(resolve(extensionPath, 'manifest.json')), manifest = JSON.parse(bytes);
  check('No extension permission expansion', JSON.stringify([...manifest.permissions].sort()) === JSON.stringify(['activeTab', 'scripting', 'sidePanel']) && !manifest.host_permissions);
  receipt.artifacts = { build: manifest.version_name, manifestSha256: createHash('sha256').update(bytes).digest('hex'), contentScriptSha256: createHash('sha256').update(await readFile(resolve(extensionPath, 'contentScript.js'))).digest('hex'), fixtureSha256: createHash('sha256').update(Object.keys(variants).map(fixture).join('\n')).digest('hex') };
  context = await chromium.launchPersistentContext(resolve(work, 'profile'), { channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 }, args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=0', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`] });
  observeStartup('context-returned', { workers: context.serviceWorkers().map(item => item.url()) });
  context.on('serviceworker', worker => observeStartup('worker-created', { url: worker.url() }));
  context.on('console', message => {
    if (receipt.startup.events.length < 120 && message.text().includes('ClearView')) observeStartup('extension-console', { level: message.type(), text: message.text() });
  });
  session = await context.browser().newBrowserCDPSession(); receipt.browser = (await session.send('Browser.getVersion')).product;
  await session.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(work, 'downloads') });
  const extension = (await session.send('Extensions.getExtensions')).extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('Unpacked extension not loaded'); receipt.extensionId = extension.id;
  observeStartup('extension-listed', { workers: context.serviceWorkers().map(item => item.url()) });
  const isWorker = worker => worker.url() === `chrome-extension://${extension.id}/background.js`;
  const worker = context.serviceWorkers().find(isWorker) ?? await context.waitForEvent('serviceworker', { predicate: isWorker, timeout: 12000 });
  let readiness;
  await until(async () => { readiness = await worker.evaluate(() => ({ url: location.href, hasToolbarListener: chrome.action.onClicked.hasListeners(), build: chrome.runtime.getManifest().version_name })); return readiness.hasToolbarListener; }, 'installed extension toolbar listener readiness');
  receipt.startup.readiness = { ...readiness, panelBehavior: await worker.evaluate(() => chrome.sidePanel.getPanelBehavior()) };
  observeStartup('toolbar-listener-ready', receipt.startup.readiness);
  source = context.pages()[0] ?? await context.newPage();
  for (const [name, variant] of Object.entries(variants)) {
    const record = { name, expectedExcluded: variant.excluded }; receipt.cases.push(record);
    try {
      record.scan = await openFixture(name);
      record.source = await sourceState();
      record.styleEvidence = await source.locator('#old').evaluate(element => { const chain = []; for (let e = element; e && e.tagName !== 'BODY'; e = e.parentElement) { const style = getComputedStyle(e); chain.push({ tag: e.tagName, display: style.display, decoration: style.textDecorationLine, position: style.position }); } return chain; });
      const old = record.scan.report.financialCommitments.find(item => item.amountText === '$99.00/mo');
      const current = record.scan.report.financialCommitments.find(item => item.amountText === '$55.00/mo');
      if (!old || !current) throw new Error('Expected original price citations missing');
      record.prices = { old, current };
      const expectedTotal = variant.excluded ? 55 : 154;
      check(`${name}: current totals respect semantic and painted reference-price boundaries`, record.scan.report.summary.totalRecurringMonthly === expectedTotal && old.includedInTotals === !variant.excluded && current.includedInTotals, { expectedTotal, summary: record.scan.report.summary, old, current });
      check(`${name}: original quotes and page choices remain unchanged after scan`, record.source.originalNodes && record.source.oldText === '$99.00/mo' && record.source.currentText === '$55.00/mo' && record.source.checked && !record.source.events.length && !record.source.submissions, { state: record.source });
      record.rows = await panel.evaluate(`(()=>{return [...document.querySelectorAll('.receipt-line')].map(row=>({amount:row.querySelector('.receipt-meta strong')?.textContent,quote:row.querySelector('.receipt-source-quote')?.textContent,reason:row.querySelector('.exclusion')?.textContent,separate:Boolean(row.closest('.other-prices')),name:row.querySelector('.source-link')?.getAttribute('aria-label')}))})()`);
      const oldRow = record.rows.find(row => row.amount === '$99.00/mo');
      check(`${name}: receipt preserves quote and explains separate reference price`, Boolean(oldRow) && oldRow.quote === old.label && oldRow.name === `Find on Page: ${old.label}` && (variant.excluded ? oldRow.separate && old.exclusionReason === referenceReason && oldRow.reason === referenceReason : !oldRow.separate && !old.exclusionReason), { rows: record.rows });
      if (['del', 'css-inline-block'].includes(name)) {
        await screenshot(`${name}-receipt`);
        const sourceImage = await source.screenshot(); await writeFile(resolve(work, `${name}-source.png`), sourceImage);
        receipt.screenshots.push(relative(root, resolve(work, `${name}-source.png`)).replaceAll('\\', '/'));
      }
      const control = await panel.evaluate(`(()=>{const buttons=[...document.querySelectorAll('.source-link')];const index=buttons.findIndex(e=>e.closest('.receipt-line').querySelector('.receipt-meta strong')?.textContent==='$99.00/mo');if(index<0)throw Error('Source action missing');return{index,height:buttons[index].getBoundingClientRect().height}})()`);
      record.locate = await action('.source-link', 'locate', control.index);
      record.located = await source.locator('#old').evaluate(element => ({ id: element.getAttribute('data-clearview-id'), outlined: getComputedStyle(element).outlineStyle === 'solid', original: element === window.originalOld }));
      check(`${name}: Locate uses original reference source and keeps report identity`, control.height >= 44 && record.located.id === old.clearviewId && record.located.outlined && record.located.original && record.locate.reportId === record.scan.reportId && JSON.stringify(record.locate.report) === JSON.stringify(record.scan.report), { control, located: record.located });
      const exportCount = await panel.evaluate('cvExportTexts.length'); await click('.export-button');
      await until(() => panel.evaluate(`cvExportTexts.length>${exportCount}`), 'report export blob');
      record.export = JSON.parse(await panel.evaluate(`cvExportTexts[${exportCount}]`));
      const exportedPrices = record.export.report?.financialCommitments ?? record.export.financialCommitments;
      const exportedOld = exportedPrices?.find(item => item.amountText === '$99.00/mo');
      check(`${name}: UI export preserves reference-price reason and exact amount`, Boolean(exportedOld) && exportedOld.amountText === old.amountText && exportedOld.label === old.label && exportedOld.includedInTotals === !variant.excluded && (variant.excluded ? exportedOld.exclusionReason === referenceReason : !exportedOld.exclusionReason), { exportedOld, exportKeys: Object.keys(record.export) });
      await click('.safe-button:not(.active)');
      await until(() => panel.evaluate(`document.querySelector('#change-review')?.hidden===false`), 'review open');
      record.review = await panel.evaluate(`[...document.querySelectorAll('.repair-option[data-rule="DP-001"] input')].map(e=>({checked:e.checked,disabled:e.disabled}))`);
      record.afterReview = await sourceState();
      check(`${name}: review leaves financial choice opt-in and applies no change`, record.review.length > 0 && record.review.every(item => !item.checked) && JSON.stringify(record.afterReview) === JSON.stringify(record.source), { review: record.review, source: record.afterReview });
      record.completed = true;
    } catch (error) { record.completed = false; record.error = error.stack; check(`${name}: controlled journey completed`, false, { error: error.stack }); note(error.stack); if (panel) await screenshot(`${name}-failure`, '.panel').catch(() => {}); }
  }
  receipt.status = receipt.checks.every(item => item.passed) ? 'PASS' : 'FAIL';
} catch (error) { receipt.status = 'FAIL'; receipt.error = error.stack; note(error.stack); }
finally {
  for (const close of detach) close();
  await context?.close().catch(error => { receipt.closeError = String(error); });
  await new Promise(done => server.close(done)); receipt.finishedAt = new Date().toISOString();
  receipt.exitCode = receipt.status === 'PASS' ? 0 : 1;
  await writeFile(resolve(work, 'receipt.json'), JSON.stringify(receipt, null, 2)); await writeFile(resolve(work, 'run.log'), lines.join('\n') + '\n');
  note(`Receipt: ${resolve(work, 'receipt.json')}`); if (receipt.status !== 'PASS') process.exitCode = 1;
}
