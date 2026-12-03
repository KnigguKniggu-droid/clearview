import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const work = resolve(root, 'work/goal-cycle-35/browser', `fragmented-price-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), method: 'Actual unpacked extension and side-panel UI in fresh Playwright Chromium; normal Extensions.triggerAction activeTab grant; owned local fictional forms. No permission expansion, personal profiles or account access.', checks: [], cases: [], screenshots: [], limitations: ['Controlled local fixture, not broad website or owner-installed Chrome validation.', 'No human assistive-technology or comprehension claim.', 'Profiles and evidence are preserved, not deleted.'] };
const lines = [];
const startedAtMs = Date.now();
receipt.startup = { events: [] };
const observeStartup = (stage, details = {}) => receipt.startup.events.push({ stage, elapsedMs: Date.now() - startedAtMs, ...details });
const selectedCase = process.argv.find(value => value.startsWith('--case='))?.slice(7);
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { lines.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
async function until(callback, name) { for (let i = 0; i < 120; i++) { if (await callback()) return; await sleep(100); } throw new Error(`Timed out: ${name}`); }
const split = (id, dollars, cents='99') => `<span id="${id}"><span>$</span><span>${dollars}</span><span>.${cents}</span><span>/mo</span></span>`;
const variants = {
  plain: { markup: '<p data-charge>Monthly service <span id="price-a">$29.99/mo</span></p>', total:29.99, amounts:['$29.99/mo'], source:'#price-a' },
  split: { markup: `<p data-charge>Monthly service ${split('price-a','29')}</p>`, total:29.99, amounts:['$29.99/mo'], source:'#price-a' },
  'split-nested': { markup: '<p data-charge>Monthly service <span id="price-a"><span>$</span><strong><span>29</span><span>.99</span></strong><span>/mo</span></span></p>', total:29.99, amounts:['$29.99/mo'], source:'#price-a' },
  'unrelated-text': { markup:'<p data-charge><span>$</span><span> seats remaining </span><span>29</span><span>.99/mo</span></p>', total:0, amounts:[] },
  'control-boundary': { markup:'<p data-charge><span>$</span><button type="button" aria-label="Show details">Details</button><span>29</span><span>.99/mo</span></p>', total:0, amounts:[] },
  'two-current': { markup:`<p data-charge>Monthly service ${split('price-a','29')} plus separate service ${split('price-b','19')}</p>`, total:49.98, amounts:['$29.99/mo','$19.99/mo'], source:'#price-a' },
  'current-future': { markup:`<p data-charge>Monthly service ${split('price-a','29')} then ${split('price-b','49')}</p>`, total:29.99, amounts:['$29.99/mo','$49.99/mo'], source:'#price-a', excluded:{amount:'$49.99/mo',reason:'Future or promotional renewal rate.'} },
  'hidden-boundary': { markup:'<p data-charge><span>$</span><span hidden>29</span><span>.99/mo</span></p><p hidden>$77.00/mo</p>', total:0, amounts:[] },
  'editable-boundary': { markup:'<p data-charge><span>$</span><span contenteditable="true">29</span><span>.99/mo</span></p><div contenteditable="true">$88.00/mo</div>', total:0, amounts:[] },
  'old-current': { markup:`<p data-charge>Monthly service <del>${split('price-b','99','00')}</del> ${split('price-a','55','00')}</p>`, total:55, amounts:['$99.00/mo','$55.00/mo'], source:'#price-a', excluded:{amount:'$99.00/mo',reason:'Previous or crossed-out price; confirm the current charge.'} },
  'localized-numeric-prefixes': { markup:'<p data-charge>Monthly fee <span id="unsupported-dot">$1.234,56</span></p><p data-charge>Monthly fee <span id="unsupported-space">$1 234.56</span></p><p data-charge>Monthly fee <span id="unsupported-nbsp">$1\u00a0234.56</span></p><p data-charge>Monthly fee <span id="unsupported-narrow">$1\u202f234.56</span></p><p data-charge>Separate service <span id="price-a">$5/mo</span></p>', total:5, amounts:['$5/mo'], source:'#price-a', rejectedSources:[{selector:'#unsupported-dot',text:'$1.234,56'},{selector:'#unsupported-space',text:'$1 234.56'},{selector:'#unsupported-nbsp',text:'$1\u00a0234.56'},{selector:'#unsupported-narrow',text:'$1\u202f234.56'}] },
  'cross-node-digit-prefix': { markup:'<p data-charge>Monthly fee <span id="unsupported-fragment"><span>$1</span><span>234.56</span></span></p><p data-charge>Separate service <span id="price-a">$5/mo</span></p>', total:5, amounts:['$5/mo'], source:'#price-a', rejectedSources:[{selector:'#unsupported-fragment',text:'$1234.56'}] },
  'localized-prefix-with-split-neighbor': { markup:'<p id="price-a" data-charge>Monthly fees <span id="bad-number">$1 234.56</span> <b>$</b><i>5</i><b>/mo</b></p>', total:5, amounts:['$5/mo'], source:'#price-a', rejectedSources:[{selector:'#bad-number',text:'$1 234.56'},{selector:'#price-a',text:'Monthly fees $1 234.56 $5/mo'}] },
  'clipped-duplicate': { markup:`<p data-charge>Monthly service <span id="screen-reader-copy" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">$29.99/mo</span>${split('price-a','29')}</p>`, total:29.99, amounts:['$29.99/mo'], source:'#price-a' },
};
function fixture(kind) {
  const variant = variants[kind];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Fictional fragmented-price audit</title><style>body{font:18px/1.6 system-ui;color:#111827;background:white;margin:24px}main{max-width:900px}form,p{padding:16px}label{display:block;margin:24px 0}input{width:22px;height:22px}</style><main><h1>Fictional fragmented-price audit</h1><p>No transaction or personal data.</p><form action="/never-submit" method="post">${variant.markup}${kind === 'split' ? '<button id=change-fragment type=button>Change monthly price to 39.99</button>' : ''}<label><input id="choice" type="checkbox" checked>Optional monthly membership</label></form></main><script>window.events=[];window.submissions=0;window.originalNodes=[...document.querySelector('form').querySelectorAll('*')];window.originalTexts=originalNodes.map(e=>e.textContent);document.querySelector('#change-fragment')?.addEventListener('click',()=>document.querySelector('#price-a').children[1].textContent='39');for(const type of ['input','change'])document.querySelector('#choice').addEventListener(type,e=>events.push({type:e.type,checked:e.target.checked}));document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();submissions++});</script></html>`;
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
async function action(selector, kind, index = 0, allowFailure = false) {
  const count = await panel.evaluate('cvFragmentMessages.length');
  await click(selector, index);
  await until(() => panel.evaluate(`cvFragmentMessages.slice(${count}).some(x=>x.request.action===${JSON.stringify(kind)})`), `${kind} reply`);
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), `${kind} UI settled`);
  const message = await panel.evaluate(`cvFragmentMessages.slice(${count}).find(x=>x.request.action===${JSON.stringify(kind)})`);
  if (message.error) throw new Error(message.error);
  if (!message.response.ok && !allowFailure) throw new Error(`${kind} rejected: ${JSON.stringify(message.response)}`);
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
  observeStartup('toolbar-request', { fixture: kind, sourceTargetId: target.targetId });
  await session.send('Extensions.triggerAction', { id: receipt.extensionId, targetId: target.targetId });
  let panelTarget;
  try {
    await until(async () => { panelTarget = (await session.send('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${receipt.extensionId}/index.html`); return Boolean(panelTarget); }, 'actual side panel');
  } catch (error) {
    receipt.startup.failure = { fixture: kind, error: error.stack, targets: (await session.send('Target.getTargets')).targetInfos.map(item => ({ type: item.type, url: item.url })), workers: context.serviceWorkers().map(item => item.url()) };
    throw error;
  }
  observeStartup('actual-panel-observed', { fixture: kind, targetId: panelTarget.targetId });
  if (!panel || panel.targetId !== panelTarget.targetId) { panel = await attach(panelTarget.targetId); await sleep(700); }
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), 'scan ready');
  await panel.evaluate('document.fonts.ready');
  await panel.evaluate(`(()=>{if(globalThis.cvFragmentMessages)return;globalThis.cvFragmentMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);cvFragmentMessages.push({request:args[1],response});return response;}catch(error){cvFragmentMessages.push({request:args[1],error:String(error)});throw error;}};globalThis.cvExportTexts=[];const create=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{blob.text().then(text=>cvExportTexts.push(text));return create(blob)};})()`);
  return action('main .scan-button:not(.recovery-scan)', 'scan');
}
async function sourceState() {
  return source.evaluate(() => ({ checked: document.querySelector('#choice').checked, events: [...window.events], submissions: window.submissions, originalNodes: window.originalNodes.every(e => e.isConnected), originalTexts: window.originalNodes.every((e,i) => e.textContent === window.originalTexts[i]) }));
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
    if (selectedCase && selectedCase !== name) continue;
    const record = { name, expectedTotal: variant.total }; receipt.cases.push(record);
    try {
      record.scan = await openFixture(name);
      record.source = await sourceState();
      if (variant.rejectedSources) {
        record.rejectedSources = await source.evaluate(items => items.map(item => ({ ...item, actualText: document.querySelector(item.selector)?.textContent, original: window.originalNodes.includes(document.querySelector(item.selector)) })), variant.rejectedSources);
        check(`${name}: unsupported whole expressions stay exact in their original source nodes`, record.rejectedSources.every(item => item.original && item.actualText === item.text), { sources: record.rejectedSources });
      }
      if (name === 'clipped-duplicate') record.clipping = await source.locator('#screen-reader-copy').evaluate(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { text:e.textContent,position:s.position,width:s.width,height:s.height,overflow:s.overflow,clip:s.clip,rect:{width:r.width,height:r.height},ariaHidden:e.getAttribute('aria-hidden') }; });
      const prices = record.scan.report.financialCommitments;
      record.prices = prices;
      if (variant.rejectedSources) {
        check(`${name}: malformed numeric prefixes contribute nothing while the valid separate charge survives`, prices.length === 1 && prices[0].amountText === '$5/mo' && prices[0].numericValue === 5 && prices[0].includedInTotals && record.scan.report.summary.totalRecurringMonthly === 5 && record.scan.report.summary.totalImmediateDue === 0, { prices, summary: record.scan.report.summary });
      }
      check(`${name}: current total and exact citations respect fragment boundaries`, record.scan.report.summary.totalRecurringMonthly === variant.total && JSON.stringify(prices.map(item=>item.amountText).sort()) === JSON.stringify([...variant.amounts].sort()), { expectedTotal:variant.total, expectedAmounts:variant.amounts, summary:record.scan.report.summary,prices });
      check(`${name}: original nodes, quotes and page choices survive scan`, record.source.originalNodes && record.source.originalTexts && record.source.checked && !record.source.events.length && !record.source.submissions, {state:record.source});
      record.rows = await panel.evaluate(`(()=>{return [...document.querySelectorAll('.receipt-line')].map(row=>({amount:row.querySelector('.receipt-meta strong')?.textContent,quote:row.querySelector('.receipt-source-quote')?.textContent,reason:row.querySelector('.exclusion')?.textContent,separate:Boolean(row.closest('.other-prices')),name:row.querySelector('.source-link')?.getAttribute('aria-label')}))})()`);
      check(`${name}: visible receipt keeps exact cited amount and source quote`, record.rows.length === prices.length && record.rows.every(row=>prices.some(item=>row.amount===item.amountText&&row.quote===item.label&&row.name===`Find on Page: ${item.label}`)), {rows:record.rows});
      if(variant.excluded){const excluded=prices.find(item=>item.amountText===variant.excluded.amount);check(`${name}: future or previous amount remains separately explained`, Boolean(excluded)&&!excluded.includedInTotals&&excluded.exclusionReason===variant.excluded.reason&&record.rows.some(row=>row.amount===excluded.amountText&&row.separate&&row.reason===excluded.exclusionReason),{expected:variant.excluded,excluded});}
      if(['split','control-boundary','old-current','clipped-duplicate'].includes(name) || variant.rejectedSources){
        await screenshot(`${name}-receipt`);
        const sourceImage=await source.screenshot();await writeFile(resolve(work,`${name}-source.png`),sourceImage);receipt.screenshots.push(relative(root,resolve(work,`${name}-source.png`)).replaceAll('\\','/'));
      }
      if(variant.source){
        const desiredAmount=variant.amounts.find(amount=>amount!==variant.excluded?.amount);
        const item=prices.find(item=>item.amountText===desiredAmount);
        if(!item){record.locateUnavailable='The expected citation was omitted from this scan.';check(`${name}: expected citation can be located`,false,{reason:record.locateUnavailable});}
        else{
          const control=await panel.evaluate(`(()=>{const buttons=[...document.querySelectorAll('.source-link')];const index=buttons.findIndex(e=>e.closest('.receipt-line').querySelector('.receipt-meta strong')?.textContent===${JSON.stringify(item.amountText)});if(index<0)throw Error('Source action missing');return{index,height:buttons[index].getBoundingClientRect().height}})()`);
          record.locate=await action('.source-link','locate',control.index);
          record.located=await source.evaluate(({id,selector})=>{const e=document.querySelector('[data-clearview-id="'+id+'"]'),expected=document.querySelector(selector);return{id,tag:e?.tagName,domId:e?.id,text:e?.textContent,outlined:e&&getComputedStyle(e).outlineStyle==='solid',original:window.originalNodes.includes(e),correctScope:e===expected};},{id:item.clearviewId,selector:variant.source});
          check(`${name}: Locate uses original whole-price source and keeps report identity`,control.height>=44&&record.located.outlined&&record.located.original&&record.located.correctScope&&record.locate.reportId===record.scan.reportId&&JSON.stringify(record.locate.report)===JSON.stringify(record.scan.report),{control,located:record.located});
        }
      }
      const exportCount=await panel.evaluate('cvExportTexts.length');await click('.export-button');await until(()=>panel.evaluate(`cvExportTexts.length>${exportCount}`),'report export blob');
      record.export=JSON.parse(await panel.evaluate(`cvExportTexts[${exportCount}]`));
      if (name === 'plain') {
        const scope = 'These checks do not enter shadow roots or embedded frames. Pseudo-elements, background images, and unavailable content also require manual review.';
        check('Export states the actual shadow-root and frame inspection scope', record.export.report?.limitations?.includes(scope), { limitations: record.export.report?.limitations });
      }
      const exported=record.export.report?.financialCommitments??record.export.financialCommitments;
      check(`${name}: exported receipt preserves exact amounts and reasons`,JSON.stringify(exported.map(item=>({amount:item.amountText,label:item.label,included:item.includedInTotals,reason:item.exclusionReason})))===JSON.stringify(prices.map(item=>({amount:item.amountText,label:item.label,included:item.includedInTotals,reason:item.exclusionReason}))),{exported});
      await click('.safe-button:not(.active)');
      await until(() => panel.evaluate(`document.querySelector('#change-review')?.hidden===false`), 'review open');
      record.review = await panel.evaluate(`[...document.querySelectorAll('.repair-option[data-rule="DP-001"] input')].map(e=>({checked:e.checked,disabled:e.disabled}))`);
      record.afterReview = await sourceState();
      if (variant.rejectedSources) {
        record.rejectedSourcesAfterReview = await source.evaluate(items => items.map(item => ({ ...item, actualText: document.querySelector(item.selector)?.textContent, original: window.originalNodes.includes(document.querySelector(item.selector)) })), variant.rejectedSources);
        check(`${name}: source text remains exact through Locate, export and financial review`, JSON.stringify(record.rejectedSourcesAfterReview) === JSON.stringify(record.rejectedSources), { sources: record.rejectedSourcesAfterReview });
      }
      check(`${name}: review leaves financial choice opt-in and applies no change`, record.review.length > 0 && record.review.every(item => !item.checked) && JSON.stringify(record.afterReview) === JSON.stringify(record.source), { review: record.review, source: record.afterReview });
      record.completed = true;
    } catch (error) { record.completed = false; record.error = error.stack; note(`${name}: ${error.stack}`); check(`${name}: controlled journey completed`, false, { error: error.stack }); if (panel) await screenshot(`${name}-failure`, '.panel').catch(() => {}); }
  }
  if (!selectedCase || selectedCase === 'changed-fragment-recovery') {
  const changed = { name: 'changed-fragment-recovery' }; receipt.cases.push(changed);
  try {
    changed.scan = await openFixture('split');
    const price = changed.scan.report.financialCommitments.find(item => item.amountText === '$29.99/mo');
    if (!price) throw new Error('Initial fragmented-price citation missing; cannot exercise stale recovery');
    await source.locator('#change-fragment').click();
    changed.sourceAfterHostChange = await sourceState();
    changed.sourceAmount = await source.locator('#price-a').textContent();
    const index = await panel.evaluate(`([...document.querySelectorAll('.source-link')].findIndex(e=>e.closest('.receipt-line').querySelector('.receipt-meta strong')?.textContent==='$29.99/mo'))`);
    changed.locate = await action('.source-link', 'locate', index, true);
    changed.sourceAfterLocate = await sourceState();
    changed.outline = await source.locator('#price-a').evaluate(e => getComputedStyle(e).outlineStyle);
    check('Changed fragment: old Locate rejects stale evidence without page changes', changed.sourceAmount === '$39.99/mo' && changed.locate.ok === false && changed.locate.code === 'STALE_REPORT' && changed.outline === 'none' && JSON.stringify(changed.sourceAfterLocate) === JSON.stringify(changed.sourceAfterHostChange), { response: changed.locate, source: changed.sourceAfterLocate, outline: changed.outline });
    changed.recovery = await panel.evaluate(`({title:document.querySelector('#receipt-title')?.textContent,reviewAvailable:Boolean(document.querySelector('.safe-button:not(:disabled)')),applyAvailable:Boolean(document.querySelector('.apply-button:not(:disabled)')),sourceEnabled:document.querySelectorAll('.source-link:not(:disabled)').length,rescanEnabled:Boolean(document.querySelector('.recovery-scan:not(:disabled)'))})`);
    check('Changed fragment: historical receipt blocks old source and financial review controls', changed.recovery.title === 'Last-Scanned Amounts' && !changed.recovery.reviewAvailable && !changed.recovery.applyAvailable && changed.recovery.sourceEnabled === 0 && changed.recovery.rescanEnabled, { recovery: changed.recovery });
    await screenshot('changed-fragment-stale', '.summary-card');
    changed.rescan = await action('.recovery-scan', 'scan');
    const refreshedPrice = changed.rescan.report.financialCommitments.find(item => item.amountText === '$39.99/mo');
    check('Changed fragment: explicit rescan replaces the old total and preserves source binding', changed.rescan.report.summary.totalRecurringMonthly === 39.99 && changed.rescan.report.financialCommitments.length === 1 && refreshedPrice?.clearviewId === price.clearviewId && changed.rescan.reportId !== changed.scan.reportId, { reportId: changed.rescan.reportId, price: refreshedPrice, summary: changed.rescan.report.summary });
    await click('.safe-button:not(.active)');
    await until(() => panel.evaluate(`document.querySelector('#change-review')?.hidden===false`), 'fresh review open');
    changed.review = await panel.evaluate(`[...document.querySelectorAll('.repair-option[data-rule="DP-001"] input')].map(e=>({checked:e.checked,disabled:e.disabled}))`);
    changed.finalSource = await sourceState();
    check('Changed fragment: fresh financial review remains opt-in and preserves host choice', changed.review.length > 0 && changed.review.every(item => !item.checked) && changed.finalSource.checked && !changed.finalSource.events.length && !changed.finalSource.submissions && JSON.stringify(changed.finalSource) === JSON.stringify(changed.sourceAfterHostChange), { review: changed.review, source: changed.finalSource });
    changed.completed = true;
  } catch (error) { changed.completed = false; changed.error = error.stack; note(`Changed fragment: ${error.stack}`); check('Changed fragment: controlled recovery completed', false, { error: error.stack }); }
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
