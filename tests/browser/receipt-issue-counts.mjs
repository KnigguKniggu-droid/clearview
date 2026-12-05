import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const work = resolve(root, 'work/goal-cycle-38/browser', `issue-counts-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), method: 'Actual unpacked extension and side-panel UI in fresh Playwright Chromium; normal Extensions.triggerAction activeTab grant; owned local fictional forms. No permission expansion, personal profiles or account access.', checks: [], cases: [], screenshots: [], limitations: ['Controlled local fixture, not broad website or owner-installed Chrome validation.', 'No human assistive-technology or comprehension claim.', 'Profiles and evidence are preserved, not deleted.'] };
const lines = [];
const startedAtMs = Date.now();
receipt.startup = { events: [] };
const observeStartup = (stage, details = {}) => receipt.startup.events.push({ stage, elapsedMs: Date.now() - startedAtMs, ...details });
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { lines.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
async function until(callback, name) { for (let i = 0; i < 120; i++) { if (await callback()) return; await sleep(100); } throw new Error(`Timed out: ${name}`); }
const variants = {
  'zero-with-charge': { markup:'<p data-charge>Monthly service <span id="price">$55.00/mo</span></p>', issues:0, monthly:55, prices:1 },
  empty: { markup:'<p>This owned page has no charges or interactive controls.</p>',issues:0,monthly:0,prices:0 },
  single: { markup:'<label><input id="a" type="checkbox" checked>Optional monthly membership <span id="price">$29.99/mo</span></label>',issues:1,monthly:29.99,prices:1 },
  plural: { markup:'<label><input id="a" type="checkbox" checked>Optional monthly membership A <span id="price">$10.00/mo</span></label><label><input id="b" type="checkbox" checked>Optional monthly membership B <span id="price-b">$20.00/mo</span></label>',issues:2,monthly:30,prices:2 },
};
function fixture(kind) {
 const v=variants[kind];
 return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Owned issue-count clarity fixture</title><style>body{font:18px/1.6 system-ui;color:#111827;background:white;margin:24px}main{max-width:900px}p,label{padding:16px;display:block}input{width:22px;height:22px}</style><main><h1>Owned issue-count clarity fixture</h1><p>No transaction or personal data.</p>${v.markup}</main><script>window.originalPrice=document.querySelector('#price');window.originalMarkup=document.querySelector('main').textContent;window.events=[];for(const input of document.querySelectorAll('input'))for(const type of ['input','change'])input.addEventListener(type,e=>events.push({id:e.target.id,type:e.type,checked:e.target.checked}));</script></html>`;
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
  const count = await panel.evaluate('cvIssueMessages.length');
  await click(selector, index);
  await until(() => panel.evaluate(`cvIssueMessages.slice(${count}).some(x=>x.request.action===${JSON.stringify(kind)})`), `${kind} reply`);
  await until(() => panel.evaluate(`Boolean(document.querySelector('main .scan-button:not(:disabled)'))`), `${kind} UI settled`);
  const message = await panel.evaluate(`cvIssueMessages.slice(${count}).find(x=>x.request.action===${JSON.stringify(kind)})`);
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
  await panel.evaluate(`(()=>{if(globalThis.cvIssueMessages)return;globalThis.cvIssueMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);cvIssueMessages.push({request:args[1],response});return response;}catch(error){cvIssueMessages.push({request:args[1],error:String(error)});throw error;}};globalThis.cvExportTexts=[];const create=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{blob.text().then(text=>cvExportTexts.push(text));return create(blob)};})()`);
  return action('main .scan-button:not(.recovery-scan)', 'scan');
}
async function sourceState() {
 return source.evaluate(()=>({sourceUrl:location.href,states:[...document.querySelectorAll('input')].map(e=>({id:e.id,checked:e.checked})),events:[...window.events],text:document.querySelector('main').textContent,originalText:document.querySelector('main').textContent===originalMarkup,originalPrice:document.querySelector('#price')===originalPrice}));
}
async function keyboard(selector,key='Enter') {
 await panel.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
 const params={key,code:key,windowsVirtualKeyCode:key==='Enter'?13:9,...(key==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})};
 await panel.send('Input.dispatchKeyEvent',{type:'keyDown',...params});
 await panel.send('Input.dispatchKeyEvent',{type:'keyUp',...params});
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
  for (const [name,v] of Object.entries(variants)) {
   const record={name};receipt.cases.push(record);
   try {
    record.scan=await openFixture(name);record.source=await sourceState();
    const report=record.scan.report;
    check(`${name}: findings and financial results retain distinct meanings`,report.findings.length===v.issues&&report.financialCommitments.length===v.prices&&report.summary.totalRecurringMonthly===v.monthly,{summary:report.summary,findings:report.findings,prices:report.financialCommitments});
    check(`${name}: Scan preserves original source and choices without events`,record.source.originalText&&record.source.originalPrice&&record.source.states.every(x=>x.checked)&&record.source.events.length===0,{source:record.source});
    record.copy=await panel.evaluate(`({hero:document.querySelector('#summary-title')?.textContent,heroCount:document.querySelectorAll('#summary-title').length,notice:document.querySelector('.notice')?.textContent,section:document.querySelector('#audit-title')?.textContent,all:document.querySelector('[data-filter="all"]')?.textContent,count:document.querySelector('.finding-count')?.textContent,empty:document.querySelector('.finding-list .empty p')?.textContent,scope:document.querySelector('.action-scope')?.textContent,categoryLabels:[...document.querySelectorAll('.review-summary dt')].map(e=>e.textContent),categoryCounts:[...document.querySelectorAll('.review-summary dd')].map(e=>Number(e.textContent))})`);
    const noun=v.issues===1?'issue':'issues';
    check(`${name}: one summary heading keeps the exact issue count and Scan status confirms no changes`,record.copy.heroCount===1&&record.copy.hero===(v.issues?`${v.issues} possible ${noun} to review`:'No issues found in these checks')&&record.copy.notice==='Scan complete. Scanning did not apply changes.',{copy:record.copy});
    check(`${name}: findings section and filter use issue labels`,record.copy.section==='Issues to review'&&record.copy.all==='All issues'&&record.copy.count===`Showing ${v.issues} of ${v.issues} ${noun}`,{copy:record.copy});
    if(!v.issues)check(`${name}: zero-result scope avoids asserting undetected remaining issues`,record.copy.scope==='No supported local changes in this report. Check the page and final terms yourself.',{scope:record.copy.scope});
    else check(`${name}: category labels retain correct issue counts`,JSON.stringify(record.copy.categoryLabels)===JSON.stringify(['Charges & choices','Reading & controls'])&&JSON.stringify(record.copy.categoryCounts)===JSON.stringify([v.issues,0]),{labels:record.copy.categoryLabels,counts:record.copy.categoryCounts});
    record.layout=await panel.evaluate(`(()=>{const targets=[...document.querySelectorAll('.filters button,.source-link')].filter(e=>e.getClientRects().length);return{viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,targets:targets.map(e=>{const r=e.getBoundingClientRect();return{text:e.textContent,height:r.height,left:r.left,right:r.right,clientWidth:e.clientWidth,scrollWidth:e.scrollWidth}}),hero:document.querySelector('#summary-title')?.getBoundingClientRect().toJSON()}})()`);
    check(`${name}: narrow panel labels wrap and source/filter controls stay usable`,record.layout.viewport<=400&&record.layout.documentWidth<=record.layout.viewport+1&&record.layout.targets.every(e=>e.height>=44&&e.left>=0&&e.right<=record.layout.viewport+1&&e.scrollWidth<=e.clientWidth),{layout:record.layout});
    if(name==='zero-with-charge'||name==='single')await screenshot(`${name}-summary`,'.summary-card');
    if(v.prices){
     const price=report.financialCommitments[0];
     const before=await panel.evaluate('cvIssueMessages.length');await keyboard('.receipt-line .source-link');
     await until(()=>panel.evaluate(`cvIssueMessages.slice(${before}).some(x=>x.request.action==='locate')`),'keyboard Locate');
     record.locate=await panel.evaluate(`cvIssueMessages.slice(${before}).find(x=>x.request.action==='locate').response`);
     record.located=await source.locator('#price').evaluate(e=>({id:e.getAttribute('data-clearview-id'),original:e===originalPrice,outlined:getComputedStyle(e).outlineStyle==='solid'}));
     check(`${name}: keyboard Locate keeps original charge source and report identity`,record.locate?.ok&&record.locate.reportId===record.scan.reportId&&record.located.id===price.clearviewId&&record.located.original&&record.located.outlined&&JSON.stringify(record.locate.report)===JSON.stringify(report),{located:record.located});
    }else check('Genuinely empty receipt retains the not-free qualification',await panel.evaluate(`document.querySelector('.empty-line')?.textContent.includes('This does not mean the page is free.')`));
    if(name==='zero-with-charge')await screenshot('zero-with-charge-receipt','.receipt');
    if(name==='single'){
     await keyboard('[data-filter="readability"]');
     record.filtered=await panel.evaluate(`({hero:document.querySelector('#summary-title').textContent,empty:document.querySelector('.finding-list .empty p')?.textContent,explanation:document.querySelector('.finding-list .empty span')?.textContent,count:document.querySelector('.finding-count').textContent,active:document.activeElement?.getAttribute('data-filter'),pressed:document.querySelector('[data-filter="readability"]')?.getAttribute('aria-pressed')})`);
     check('Empty filtered view stays distinct from the whole-report issue count',record.filtered.hero==='1 possible issue to review'&&record.filtered.empty==='No matching issues in this view.'&&record.filtered.explanation?.includes('Choose All issues to return to the full review.')&&record.filtered.count==='Showing 0 of 0 issues'&&record.filtered.pressed==='true'&&record.filtered.active==='readability',{filtered:record.filtered});
     await screenshot('single-empty-filter','.audit');
     await keyboard('[data-filter="all"]');
     record.returned=await panel.evaluate(`({count:document.querySelector('.finding-count').textContent,pressed:document.querySelector('[data-filter="all"]').getAttribute('aria-pressed'),active:document.activeElement?.getAttribute('data-filter')})`);
     check('Keyboard All issues restores the complete issue list',record.returned.count==='Showing 1 of 1 issue'&&record.returned.pressed==='true'&&record.returned.active==='all',{returned:record.returned});
    }
    record.after=await sourceState();check(`${name}: review-only navigation preserves source state`,JSON.stringify(record.after)===JSON.stringify(record.source),{source:record.after});
    record.completed=true;
   }catch(error){record.completed=false;record.error=error.stack;note(`${name}: ${error.stack}`);check(`${name}: controlled journey completed`,false,{error:error.stack});}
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
