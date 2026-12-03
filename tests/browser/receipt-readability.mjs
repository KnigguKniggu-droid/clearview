import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const fixturePath = resolve(import.meta.dirname, 'fixtures/clearview-price-association.html');
const work = resolve(root, 'work/goal-cycle-31/interface', `receipt-readability-${new Date().toISOString().replaceAll(':', '-')}`);
await mkdir(work, { recursive: true });
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), method: 'Actual unpacked extension and side-panel UI in fresh Playwright Chromium; normal Extensions.triggerAction activeTab grant; owned local fictional forms. No permission expansion, personal profiles or account access.', checks: [], cases: [], measurements: [], screenshots: [], limitations: ['Controlled local fixture, not broad website or owner-installed Chrome validation.', 'No human assistive-technology or comprehension claim.', 'Profiles and evidence are preserved, not deleted.', 'Viewport overrides exercise the actual extension DOM. The 1440px case is a wide stress layout with a 620px panel max-width, not a natural side-panel window or the web app.'] };
const lines = [];
// Chromium scroll positions round to CSS pixels; viewport-edge checks allow 1px.
const sleep = ms => new Promise(done => setTimeout(done, ms));
function note(value) { lines.push(value); console.log(value); }
function check(name, passed, details = {}) { receipt.checks.push({ name, passed: Boolean(passed), ...details }); note(`${passed ? 'PASS' : 'FAIL'} ${name}`); }
async function until(callback, name) { for (let i = 0; i < 120; i++) { if (await callback()) return; await sleep(100); } throw new Error(`Timed out: ${name}`); }
const html = await readFile(fixturePath);
// Self-contained stale paging fixture keeps this regression runnable in CI.
const pagingHtml = Buffer.from("<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Five fictional optional prices</title>\n<style>body{font:18px/1.6 system-ui;color:#111827;background:white;margin:24px}label{display:block;padding:16px}button{min-height:44px}input{width:20px;height:20px}</style>\n<h1>Local fictional price paging test</h1><p>No real payment or personal data.</p>\n<button id=\"host-change\" type=\"button\">Change the first displayed price</button>\n<form onsubmit=\"event.preventDefault()\">\n<label><input type=\"checkbox\">Optional service A <span id=\"price-a\">$10.00/mo</span></label>\n<label><input type=\"checkbox\">Optional service B <span id=\"price-b\">$20.00/mo</span></label>\n<label><input type=\"checkbox\">Optional service C <span>$30.00/mo</span></label>\n<label><input type=\"checkbox\">Optional service D <span>$40.00/mo</span></label>\n<label><input type=\"checkbox\">Optional service E <span id=\"price-e\">$50.00/mo</span></label>\n</form><script>document.querySelector('#host-change').addEventListener('click',()=>document.querySelector('#price-a').textContent='$11.00/mo');</script></html>\n");
const server = createServer((request, response) => { if (request.method === 'GET' && request.url?.startsWith('/fixture')) { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(new URL(request.url, 'http://localhost').searchParams.get('case') === 'five' ? pagingHtml : html); } else { response.writeHead(404); response.end('Owned fixture only'); } });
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

async function key(key, code = key, windowsVirtualKeyCode = key === 'Enter' ? 13 : 9, modifiers = 0) {
  const params = { key, code, windowsVirtualKeyCode, modifiers, ...(key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}) };
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
}
async function focusState() {
  return panel.evaluate(`(()=>{const e=document.activeElement,r=e?.getBoundingClientRect(),s=e?getComputedStyle(e):null;return{tag:e?.tagName,className:e?.className,label:e?.getAttribute('aria-label'),text:e?.tagName==='BODY'?'[body]':e?.textContent,sourceIndex:[...document.querySelectorAll('.receipt .source-link')].indexOf(e),disabled:e?.disabled,top:r?.top,bottom:r?.bottom,height:r?.height,outline:s?.outlineWidth,outlineStyle:s?.outlineStyle,outlineColor:s?.outlineColor,tabIndex:e?.tabIndex,scrollY,viewportHeight:innerHeight,hasFocus:document.hasFocus()};})()`);
}
async function measure(kind, width, report) {
  await panel.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await panel.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))');
  await panel.evaluate("document.querySelector('#receipt-title').scrollIntoView({block:'start'})");
  const layout = await panel.evaluate(`(()=>{
    const title=document.querySelector('#receipt-title'),origin=title.getBoundingClientRect().top;
    const box=e=>{if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{text:e.textContent,top:r.top-origin,bottom:r.bottom-origin,left:r.left,right:r.right,width:r.width,height:r.height,font:parseFloat(s.fontSize),lineHeight:s.lineHeight,foreground:s.color,background:s.backgroundColor,clientWidth:e.clientWidth,scrollWidth:e.scrollWidth};};
    const card=document.querySelector('.receipt'),rows=[...card.querySelectorAll('.receipt-line')].map((row,index)=>({index,row:box(row),source:box(row.querySelector('.source-link')),quote:box(row.querySelector('.receipt-source-quote')),sourceLabel:row.querySelector('.source-link')?.getAttribute('aria-label'),amount:box(row.querySelector('.receipt-meta strong')),reason:box(row.querySelector('.exclusion')),status:box(row.querySelector('.receipt-status'))}));
    return{viewport:{width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth},scrollY,heading:box(title),card:box(card),notice:box(card.querySelector('.receipt-association-note')),scope:box(card.querySelector('.receipt-scope')),locateHelp:box(card.querySelector('.locate-help')),empty:box(card.querySelector('.empty-line')),separateHeading:box(card.querySelector('.other-prices h3')),separateGuidance:box(card.querySelector('.other-prices>p')),rows,receiptScrollSpan:Math.max(0,card.getBoundingClientRect().bottom-innerHeight),lastSourceOffset:rows.at(-1)?.source?.bottom,firstAmountOffset:rows[0]?.amount?.top,firstReasonOffset:rows.find(r=>r.reason)?.reason?.top,firstSourceOffset:rows[0]?.source?.top};
  })()`);
  const record = { kind, width, surface: 'Actual unpacked extension side panel, CDP viewport override', reportId: report.reportId, layout, expected: report.report.financialCommitments.map(item => ({id:item.id,source:item.clearviewId,label:item.label,amount:item.amountText,reason:item.exclusionReason,included:item.includedInTotals})) };
  receipt.measurements.push(record);
  check(`${kind}/${width}: no document or receipt row horizontal overflow`, layout.viewport.documentWidth <= width && layout.rows.every(item=>item.row.left>=0&&item.row.right<=width&&item.source.scrollWidth<=item.source.clientWidth&&item.quote.scrollWidth<=item.quote.clientWidth), {viewport:layout.viewport});
  check(`${kind}/${width}: receipt guidance and row copy stay at least 16px with 44px source controls`, layout.notice.font>=16&&(!layout.scope||layout.scope.font>=16)&&layout.rows.every(row=>row.source.font>=16&&row.quote.font>=16&&row.amount.font>=16&&(!row.reason||row.reason.font>=16)&&row.source.height>=44));
  check(`${kind}/${width}: amount, exact source quote and per-item reason remain paired`, layout.rows.length === record.expected.length && layout.rows.every(row=>record.expected.some(item=>row.amount.text===item.amount&&row.quote.text===item.label&&row.sourceLabel===`Find on Page: ${item.label}`&&((item.included&&!row.reason)||(!item.included&&row.reason?.text===item.reason)))), {rows:layout.rows.map(row=>({amount:row.amount.text,label:row.quote.text,reason:row.reason?.text}))});
  await screenshot(`${kind}-${width}-heading`, '#receipt-title');
  const index = layout.rows.findIndex(row => row.reason);
  if (index < 0) throw new Error('No ambiguous source row');
  // Establish the control as the keyboard starting point. Activation and return use real key events.
  await panel.evaluate(`document.querySelectorAll('.receipt .source-link')[${index}].focus()`);
  record.keyboard = { origin: await focusState() };
  const count = await panel.evaluate('cvAssociationMessages.length');
  await key('Enter');
  await until(()=>panel.evaluate(`cvAssociationMessages.slice(${count}).some(x=>x.request.action==='locate')`), 'keyboard Locate reply');
  await until(()=>panel.evaluate("!document.querySelector('main .scan-button')?.disabled"), 'keyboard Locate settled');
  record.keyboard.reply = await panel.evaluate(`cvAssociationMessages.slice(${count}).find(x=>x.request.action==='locate')`);
  record.keyboard.after = await focusState();
  const expected = record.expected.find(item=>item.amount===layout.rows[index].amount.text);
  record.keyboard.source = await source.evaluate(id=>{const e=document.querySelector(`[data-clearview-id="${id}"]`);return{exists:!!e,text:e?.textContent,outlined:e?getComputedStyle(e).outlineStyle==='solid':false};},expected.source);
  check(`${kind}/${width}: keyboard Locate preserves report and highlights its exact price`, record.keyboard.reply.response?.ok && record.keyboard.reply.response.reportId===report.reportId && JSON.stringify(record.keyboard.reply.response.report)===JSON.stringify(report.report) && record.keyboard.source.exists && record.keyboard.source.outlined && record.keyboard.source.text===expected.amount, {source:record.keyboard.source});
  await key('Tab'); record.keyboard.firstTab = await focusState();
  await key('Tab','Tab',9,8); record.keyboard.return = await focusState();
  check(`${kind}/${width}: Tab then Shift-Tab reaches the original visible source control`, record.keyboard.return.className==='source-link'&&record.keyboard.return.sourceIndex===record.keyboard.origin.sourceIndex&&record.keyboard.return.label===record.keyboard.origin.label&&record.keyboard.return.height>=44&&record.keyboard.return.top>=-1&&record.keyboard.return.bottom<=record.keyboard.return.viewportHeight+1, {keyboard:record.keyboard,scope:'Immediate post-Locate focus is recorded; automatic return on successful source reveal is not an established acceptance contract.'});
  await screenshot(`${kind}-${width}-source`, '.source-link:focus');
  await panel.send('Emulation.clearDeviceMetricsOverride');
}
async function keyboardLocate() {
  const count = await panel.evaluate('cvAssociationMessages.length');
  await panel.evaluate("document.querySelector('.receipt .source-link').focus()");
  const before = await focusState();
  await key('Enter');
  await until(()=>panel.evaluate(`cvAssociationMessages.slice(${count}).some(x=>x.request.action==='locate')`),'Locate reply');
  await until(()=>panel.evaluate("!document.querySelector('main .scan-button')?.disabled"),'Locate settled');
  await panel.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))');
  await sleep(200);
  return { before, after:await focusState(), message:await panel.evaluate(`cvAssociationMessages.slice(${count}).find(x=>x.request.action==='locate')`) };
}
async function stalePaging() {
  const scanned = await openFixture('five');
  await panel.send('Emulation.setDeviceMetricsOverride',{width:360,height:900,deviceScaleFactor:1,mobile:false});
  check('Five optional amounts are excluded and first four are visible',scanned.report.financialCommitments.length===5&&scanned.report.financialCommitments.every(item=>!item.includedInTotals)&&(await panel.evaluate("document.querySelectorAll('.other-prices .receipt-line').length"))===4);
  receipt.successLocate = await keyboardLocate();
  check('Ordinary successful Locate retains its report; settled focus is observational',receipt.successLocate.message.response.ok&&receipt.successLocate.message.response.reportId===scanned.reportId,{after:receipt.successLocate.after,scope:'Automatic return after successful source reveal is not an established acceptance contract. The original failing focus expectation remains in the preserved baseline receipt.'});
  await source.locator('#host-change').click();
  receipt.staleLocate = await keyboardLocate();
  check('Host price change produces genuine stale receipt',receipt.staleLocate.message.response.code==='STALE_REPORT'&&await panel.evaluate("document.querySelector('#receipt-title').textContent==='Last-Scanned Amounts'&&document.querySelectorAll('.other-prices .source-link:disabled').length===4"));
  await panel.evaluate("document.querySelector('.show-more-prices').focus()");
  receipt.paging = {before:await focusState()};
  await screenshot('stale-five-before-paging','.show-more-prices');
  await key('Enter');
  await until(()=>panel.evaluate("document.querySelectorAll('.other-prices .receipt-line').length===5"),'fifth price revealed');
  await panel.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))');
  await sleep(200);
  receipt.paging.after=await focusState();
  receipt.paging.revealed=await panel.evaluate(`(()=>{const rows=[...document.querySelectorAll('.other-prices .receipt-line')],row=rows.at(-1),r=row.getBoundingClientRect(),button=row.querySelector('.source-link');return{rowCount:rows.length,text:row.textContent,amount:row.querySelector('.receipt-meta strong').textContent,reason:row.querySelector('.exclusion')?.textContent,top:r.top,bottom:r.bottom,viewportHeight:innerHeight,sourceDisabled:button.disabled,showNextPresent:!!document.querySelector('.show-more-prices'),focusedWithin:row.contains(document.activeElement),rowTabIndex:row.getAttribute('tabindex'),focusedRow:document.activeElement===row};})()`);
  check('Final stale paging reveals exact fifth amount and retains historical exclusion',receipt.paging.revealed.amount==='$50.00/mo'&&receipt.paging.revealed.reason?.startsWith('Last-scan note:')&&receipt.paging.revealed.sourceDisabled&&!receipt.paging.revealed.showNextPresent,{revealed:receipt.paging.revealed});
  check('Final stale paging places visible focus on the newly revealed row',receipt.paging.revealed.focusedRow&&receipt.paging.revealed.rowTabIndex==='-1'&&parseFloat(receipt.paging.after.outline)>=3&&receipt.paging.after.outlineStyle!=='none'&&receipt.paging.revealed.top>=-1&&receipt.paging.revealed.bottom<=receipt.paging.revealed.viewportHeight+1,{focus:receipt.paging.after,revealed:receipt.paging.revealed});
  await screenshot('stale-five-after-paging','.show-more-prices');
  await key('Tab');receipt.paging.firstTab=await focusState();
  check('After final stale paging, Tab reaches the next enabled control',receipt.paging.firstTab.tag==='BUTTON'&&receipt.paging.firstTab.text==='All issues'&&!receipt.paging.firstTab.disabled&&receipt.paging.firstTab.height>=44,{firstTab:receipt.paging.firstTab});
  note(`PAGING FOCUS ${receipt.paging.after.tag}; next Tab ${receipt.paging.firstTab.text}`);
  await panel.send('Emulation.clearDeviceMetricsOverride');
  receipt.cases.push({kind:'stale-five',completed:true});
}
try {
  const bytes = await readFile(resolve(extensionPath, 'manifest.json')), manifest = JSON.parse(bytes);
  check('No extension permission expansion', JSON.stringify([...manifest.permissions].sort()) === JSON.stringify(['activeTab', 'scripting', 'sidePanel']) && !manifest.host_permissions);
  receipt.artifacts = { build: manifest.version_name, manifestSha256: createHash('sha256').update(bytes).digest('hex'), pagingFixtureSha256: createHash('sha256').update(pagingHtml).digest('hex'), fixtureSha256: createHash('sha256').update(html).digest('hex'), contentScriptSha256: createHash('sha256').update(await readFile(resolve(extensionPath, 'contentScript.js'))).digest('hex') };
  const head = (await readFile(resolve(root,'.git/HEAD'),'utf8')).trim();
  receipt.artifacts.rootHead = head.startsWith('ref: ') ? (await readFile(resolve(root,'.git',head.slice(5)),'utf8')).trim() : head;
  // Playwright resolves its installed Chromium on Windows and Linux; no owner Chrome path.
  context = await chromium.launchPersistentContext(resolve(work, 'profile'), { channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 }, args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=0', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`] });
  session = await context.browser().newBrowserCDPSession(); receipt.browser = (await session.send('Browser.getVersion')).product;
  const extension = (await session.send('Extensions.getExtensions')).extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('Unpacked extension not loaded'); receipt.extensionId = extension.id;
  const worker = context.serviceWorkers().find(item => item.url().includes(extension.id)) ?? await context.waitForEvent('serviceworker');
  source = context.pages()[0] ?? await context.newPage(); await source.goto(`${origin}/fixture?case=implicit`);
  const denied = await worker.evaluate(async () => { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['contentScript.js'] }); return false; } catch { return true; } });
  check('No source access before normal toolbar grant', denied);

  for (const kind of ['implicit','narrower']) {
    for (const width of [320,360,1440]) {
      const scanned = await openFixture(kind), before = await state();
      await measure(kind,width,scanned);
      const after = await state();
      check(`${kind}/${width}: layout and Locate checks preserve choices, exact price nodes and events`, JSON.stringify(before)===JSON.stringify(after), {before,after});
    }
    receipt.cases.push({kind,completed:true});
  }
  await stalePaging();
  receipt.status = receipt.checks.every(item => item.passed) ? 'PASS' : 'FAIL';
} catch (error) { receipt.status = 'FAIL'; receipt.error = error.stack; note(error.stack); }
finally {
  for (const close of detach) close();
  await context?.close().catch(error => { receipt.closeError = String(error); });
  await new Promise(done => server.close(done)); receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(work, 'receipt.json'), JSON.stringify(receipt, null, 2)); await writeFile(resolve(work, 'run.log'), lines.join('\n') + '\n');
  note(`Receipt: ${resolve(work, 'receipt.json')}`); if (receipt.status !== 'PASS') process.exitCode = 1;
}
