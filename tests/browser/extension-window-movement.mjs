import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
// Requires a desktop session. Headless Chromium can report multiple focused windows,
// so it cannot establish this window-reveal contract. No user profile is used.
const root = resolve(import.meta.dirname, '../..');
const extensionPath = resolve(root, 'apps/extension/dist');
const stamp = new Date().toISOString().replaceAll(':', '-');
const output = resolve(root, 'work/extension-window-movement', `movement-${stamp}`);
await mkdir(output, {recursive:true});
const receipt = {startedAt:new Date().toISOString(), headed:true, method:'Isolated unpacked Chromium extension with actual toolbar grants and real tabs.move. Fallback sidePanel.open capability rejection is simulated. Local fictional source pages only. Focus means Chrome API window state, not owner OS foreground or human perception.', modes:[], checks:[]};
const sleep = ms => new Promise(done=>setTimeout(done,ms));
function check(name, passed, details={}) { receipt.checks.push({name,passed:!!passed,...details}); console.log(`${passed?'PASS':'FAIL'} ${name}`); }
async function until(fn,label){ for(let i=0;i<120;i++){if(await fn())return;await sleep(100);}throw Error(`Timed out: ${label}`); }
async function attach(session,targetId){
  const {sessionId}=await session.send('Target.attachToTarget',{targetId,flatten:false}); let id=0; const pending=new Map();
  session.on('Target.receivedMessageFromTarget',event=>{if(event.sessionId!==sessionId)return;const msg=JSON.parse(event.message),entry=pending.get(msg.id);if(entry){clearTimeout(entry.timer);pending.delete(msg.id);if(msg.error)entry.reject(Error(msg.error.message));else entry.resolve(msg.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const current=++id;const timer=setTimeout(()=>{pending.delete(current);reject(Error(`Timed out ${method}`));},10000);pending.set(current,{resolve,reject,timer});void session.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:current,method,params})}).catch(reject);});
  await send('Runtime.enable');await send('Page.enable');
  return {send,async evaluate(expression){const value=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(value.exceptionDetails)throw Error(JSON.stringify(value.exceptionDetails));return value.result.value;}};
}
async function click(panel,selector){const point=await panel.evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw Error('Missing button');el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);for(const type of ['mousePressed','mouseReleased'])await panel.send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});}
const panelState=`({url:location.href,source:document.querySelector('.source-name')?.textContent,text:document.body.innerText,restore:document.querySelector('.safe-button')?.textContent,requests:globalThis.movementRequests??[]})`;
async function sourceState(page){return page.locator('[data-clearview-id]').evaluateAll(nodes=>nodes.map(el=>({id:el.getAttribute('data-clearview-id'),style:el.getAttribute('style'),label:el.getAttribute('aria-label'),role:el.getAttribute('role'),tabindex:el.getAttribute('tabindex'),checked:el instanceof HTMLInputElement?el.checked:null})));}
async function instrument(panel){await panel.evaluate(`(()=>{if(globalThis.movementRequests)return;globalThis.movementRequests=[];const original=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{const response=await original(...args);globalThis.movementRequests.push({at:Date.now(),tabId:args[0],action:args[1]?.action,ok:response?.ok,operation:response?.operation});return response;};})()`);}
async function scan(panel){await click(panel,'.scan-button');await until(()=>panel.evaluate(`!!document.querySelector('.safe-button')&&!document.querySelector('.scan-button').disabled`),'scan');if(await panel.evaluate(`!!document.querySelector('.error')`))throw Error(await panel.evaluate(`document.querySelector('.error').textContent`));}
async function apply(panel){await click(panel,'.safe-button');await until(()=>panel.evaluate(`document.querySelector('#change-review')?.hidden===false`),'review');await click(panel,'.apply-button');await until(()=>panel.evaluate(`document.querySelector('.safe-button')?.textContent==='Restore Original Page'&&!document.querySelector('.scan-button').disabled`),'apply');}
for(const mode of ['sidepanel','fallback']){
  const result={mode,observations:[]};receipt.modes.push(result);let context;
  try{
    context=await chromium.launchPersistentContext(resolve(output,`${mode}-profile`),{channel:'chromium',headless:false,viewport:{width:1440,height:1000},args:['--enable-unsafe-extension-debugging',`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
    const session=await context.browser().newBrowserCDPSession();
    result.browser=(await session.send('Browser.getVersion')).product;
    const extension=(await session.send('Extensions.getExtensions')).extensions.find(e=>e.path.toLowerCase()===extensionPath.toLowerCase());
    const worker=context.serviceWorkers().find(w=>w.url().includes(extension.id))??await context.waitForEvent('serviceworker');
    await worker.evaluate(mode=>{globalThis.movementEvents=[];for(const name of ['onActivated','onDetached','onAttached','onRemoved','onUpdated'])chrome.tabs[name].addListener((...args)=>globalThis.movementEvents.push({at:Date.now(),name,args}));if(mode==='fallback')chrome.sidePanel.open=async()=>{throw Error('Controlled unsupported sidepanel');};},mode);
    const source=context.pages()[0]??await context.newPage();await source.goto('http://127.0.0.1:4173/?standalone=medical');await source.locator('input[type=checkbox]').waitFor();
    const sourceInfo=await worker.evaluate(async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});return{id:tab.id,windowId:tab.windowId};});result.source=sourceInfo;
    const other=await worker.evaluate(async original=>{await chrome.tabs.create({windowId:original,url:'http://127.0.0.1:4173/?standalone=telecom',active:false});const other=await chrome.windows.create({url:'http://127.0.0.1:4173/?standalone=telecom',focused:false});return{id:other.id};},sourceInfo.windowId);result.other=other;
    async function focusSource(){await worker.evaluate(async id=>{const tab=await chrome.tabs.update(id,{active:true});await chrome.windows.update(tab.windowId,{focused:true});},sourceInfo.id);}
    async function action(){await focusSource();const all=await session.send('Target.getTargets',{filter:[{type:'tab',exclude:false},{exclude:true}]});const target=all.targetInfos.find(t=>t.url===source.url());if(!target)throw Error('Source target missing');await session.send('Extensions.triggerAction',{id:extension.id,targetId:target.targetId});await sleep(600);}
    async function panelFor(windowId){const targets=(await session.send('Target.getTargets')).targetInfos.filter(t=>t.url.startsWith(`chrome-extension://${extension.id}/index.html`));for(const target of targets){const panel=await attach(session,target.targetId);const current=await panel.evaluate('chrome.windows.getCurrent().then(w=>w.id)');if(mode==='fallback'||current===windowId){await until(()=>panel.evaluate(`!!document.querySelector('.scan-button:not(:disabled)')`),'panelready');await instrument(panel);return panel;}}throw Error('Panel target missing');}
    async function observation(label,panel){let ui;try{ui=await panel.evaluate(panelState);}catch(error){ui={closedOrUnavailable:String(error)};}const windows=await worker.evaluate(async()=>({windows:(await chrome.windows.getAll()).map(w=>({id:w.id,focused:w.focused})),tabs:(await chrome.tabs.query({})).map(t=>({id:t.id,windowId:t.windowId,active:t.active,url:t.url})),events:globalThis.movementEvents}));const state=await sourceState(source);result.observations.push({label,ui,state,...windows});return{ui,state,...windows};}
    async function move(windowId){await worker.evaluate(async({id,windowId})=>{await chrome.tabs.move(id,{windowId,index:-1});await chrome.tabs.update(id,{active:true});}, {id:sourceInfo.id,windowId});await sleep(650);}
    await action();let panel=await panelFor(sourceInfo.windowId);await scan(panel);const original=await sourceState(source);await observation('scanned-original',panel);
    await move(other.id);const scanMoved=await observation('scanned-source-moved-out',panel);check(`${mode}: moved scanned source keeps the intended report binding`,(scanMoved.ui.restore??null)===(mode==='sidepanel'?null:'Review Suggested Changes'));check(`${mode}: moving a scanned source sends no page command`,scanMoved.ui.requests.length===1);check(`${mode}: movement after Scan does not change the source`,JSON.stringify(original)===JSON.stringify(await sourceState(source)));
    await move(sourceInfo.windowId);await action();panel=await panelFor(sourceInfo.windowId);await scan(panel);await apply(panel);const applied=await sourceState(source);check(`${mode}: default repairs preserve the financial choice`,await source.locator('input[type=checkbox]').isChecked());await observation('applied-original',panel);
    await move(other.id);const moved=await observation('applied-source-moved-out',panel);check(`${mode}: moved repaired source keeps the intended Restore binding`,(moved.ui.restore??null)===(mode==='sidepanel'?null:'Restore Original Page'));check(`${mode}: moving a repaired source sends no page command`,moved.ui.requests.length===3);check(`${mode}: movement alone preserves applied source properties`,JSON.stringify(applied)===JSON.stringify(moved.state));
    if(mode==='fallback'){
      // Put the inspector in front, then ask Locate to reveal its source in the other window.
      await worker.evaluate(id=>chrome.windows.update(id,{focused:true}),sourceInfo.windowId);
      await click(panel,'.finding-bottom button');await sleep(800);const located=await observation('locate-moved-source',panel);
      check('fallback: Locate focuses the source window',located.windows.filter(w=>w.focused).length===1&&located.windows.find(w=>w.id===other.id)?.focused,{windows:located.windows});
      const sourceCapture=await context.newCDPSession(source);const sourceShot=await sourceCapture.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(resolve(output,'located-source.png'),Buffer.from(sourceShot.data,'base64'));await sourceCapture.detach();
      check('fallback: Locate targets the bound source',located.ui.requests?.at(-1)?.action==='locate'&&located.ui.requests?.at(-1)?.tabId===sourceInfo.id,{last:located.ui.requests?.at(-1)});
      await sleep(1000);await action();const reopened=await observation('toolbar-reopens-existing-inspector',panel);
      check('fallback: reopening focuses the existing inspector window',reopened.windows.filter(w=>w.focused).length===1&&reopened.windows.find(w=>w.id===sourceInfo.windowId)?.focused,{windows:reopened.windows});
      await panel.evaluate(`document.querySelector('.notice').scrollIntoView({block:'center'})`);
      const shot=await panel.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(resolve(output,'located-inspector.png'),Buffer.from(shot.data,'base64'));
      await click(panel,'.safe-button');await until(()=>panel.evaluate(`document.querySelector('.safe-button')?.textContent==='Review Suggested Changes'&&!document.querySelector('.scan-button').disabled`),'restore movedsource');
      check('fallback: Restore on moved source restores captured properties',JSON.stringify(original)===JSON.stringify(await sourceState(source)));
    }
    await move(sourceInfo.windowId);await action();panel=await panelFor(sourceInfo.windowId);await scan(panel);const returned=await observation('source-returned-and-rescanned',panel);
    if(mode==='sidepanel'){check('sidepanel: rescan recovers Restore after source returns',returned.ui.restore==='Restore Original Page');await click(panel,'.safe-button');await until(()=>panel.evaluate(`document.querySelector('.safe-button')?.textContent==='Review Suggested Changes'&&!document.querySelector('.scan-button').disabled`),'restorereturned');}
    check(`${mode}: final source properties match the original scan`,JSON.stringify(original)===JSON.stringify(await sourceState(source)));
    const final=await observation('final',panel);check(`${mode}: all issued mutations target the medical source`,result.observations.flatMap(o=>o.ui.requests??[]).filter(r=>r.action==='apply'||r.action==='revert').every(r=>r.tabId===sourceInfo.id));
    result.events=final.events;
  }catch(error){result.error=String(error.stack??error);check(`${mode}: probe completed`,false,{error:String(error)});}
  finally{if(context)await context.close();await writeFile(resolve(output,'receipt.json'),JSON.stringify(receipt,null,2));}
}
receipt.status=receipt.checks.every(c=>c.passed)?'PASS':'FAIL';receipt.finishedAt=new Date().toISOString();await writeFile(resolve(output,'receipt.json'),JSON.stringify(receipt,null,2));console.log(`RECEIPT ${output}/receipt.json`);process.exitCode=receipt.status==='PASS'?0:1;
