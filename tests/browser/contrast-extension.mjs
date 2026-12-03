import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from '@playwright/test';

const root=resolve(import.meta.dirname,'../..');
const stamp=new Date().toISOString().replaceAll(':','-');
const output=resolve(root,'test-results',`contrast-extension-${stamp}`);
const profile=resolve(root,'work/contrast-extension',stamp);
const extensionPath=resolve(root,'apps/extension/dist');
const fixture=await readFile(resolve(root,'tests/fixtures/modern-colors.html'));
await mkdir(output,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function bindings(directory,prefix='') {
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    const name=prefix+entry.name,path=resolve(directory,entry.name);
    if(entry.isDirectory())result.push(...await bindings(path,name+'/'));
    else {const data=await readFile(path);result.push({path:name,bytes:data.length,sha256:sha(data)});}
  }
  return result.sort((a,b)=>a.path.localeCompare(b.path));
}
const receipt={startedAt:new Date().toISOString(),status:'RUNNING',method:'Actual unpacked Chromium extension, toolbar action and panel clicks, controlled local HTTP fixture. No public-site changes or host permission expansion.',fixtureSha256:sha(fixture),extensionFiles:await bindings(extensionPath),checks:[]};
const server=createServer((_request,response)=>{response.writeHead(200,{'content-type':'text/html; charset=utf-8'});response.end(fixture);});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin=`http://127.0.0.1:${server.address().port}/`;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,label){const deadline=Date.now()+20000;while(Date.now()<deadline){const result=await fn();if(result)return result;await wait(100);}throw Error(`Timed out: ${label}`);}
async function attach(session,targetId){
  const {sessionId}=await session.send('Target.attachToTarget',{targetId,flatten:false});
  let sequence=0;const pending=new Map();
  session.on('Target.receivedMessageFromTarget',event=>{
    if(event.sessionId!==sessionId)return;
    const message=JSON.parse(event.message),operation=pending.get(message.id);
    if(!operation)return;pending.delete(message.id);clearTimeout(operation.timer);
    if(message.error)operation.reject(Error(message.error.message));else operation.resolve(message.result);
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error(`Protocol timeout: ${method}`));},20000);
    pending.set(id,{resolve,reject,timer});
    session.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})}).catch(error=>{clearTimeout(timer);pending.delete(id);reject(error);});
  });
  await send('Runtime.enable');await send('Page.enable');
  return {send,async evaluate(expression){const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.text);return result.result.value;}};
}
async function click(panel,selector,scroll=true){
  const point=await panel.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)throw Error('Control unavailable');if(${scroll})e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();if(r.height<1||r.width<1)throw Error('Control has no painted bounds');return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await panel.send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
  await panel.send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
}
async function operation(panel,action,selector){
  const start=await panel.evaluate('globalThis.clearviewRecordedMessages.length');
  await click(panel,selector);
  const call=await until(()=>panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${start}).find(call=>call.request.action===${JSON.stringify(action)}&&call.complete)`),`${action} response`);
  assert(!call.error,call.error);
  await until(()=>panel.evaluate("!document.querySelector('.scan-button').disabled"),'panel operation settled');
  return call;
}
function recordPrimaryFrames(selector='.safe-button',phase='apply'){
  const state=globalThis.clearviewPrimaryFrames={running:true,phase,frames:[]};
  function sample(timestamp){
    if(!state.running)return;
    for(const button of document.querySelectorAll(selector)){
      const rect=button.getBoundingClientRect(),style=getComputedStyle(button),text=getComputedStyle(button.querySelector('span')??button);
      state.frames.push({timestamp,phase:state.phase,label:button.textContent.trim(),pressed:button.getAttribute('aria-pressed'),disabled:button.disabled,visible:rect.width>0&&rect.height>0&&rect.right>0&&rect.x<innerWidth&&rect.bottom>0&&rect.y<innerHeight,fullyVisible:rect.width>0&&rect.height>0&&rect.x>=0&&rect.right<=innerWidth&&rect.y>=0&&rect.bottom<=innerHeight,foreground:text.color,background:style.backgroundColor,opacity:style.opacity,backgroundImage:style.backgroundImage,transition:style.transitionProperty});
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}
async function waitForPrimaryFrames(panel,phase,label,{pressed,fullyVisible=false}={}){
  await until(()=>panel.evaluate(`(()=>{const frames=globalThis.clearviewPrimaryFrames.frames.filter(frame=>frame.phase===${JSON.stringify(phase)}&&frame.label===${JSON.stringify(label)}&&!frame.disabled&&frame.${fullyVisible?'fullyVisible':'visible'}&&${pressed===undefined?'true':`frame.pressed===${JSON.stringify(pressed)}`});return frames.length>=6&&frames.at(-1).timestamp-frames[0].timestamp>=220;})()`),`${phase} enabled visible control frames`);
}
function primaryFrameContrast(frames){
  const luminance=value=>{
    const match=value.match(/^rgba?\(([^)]+)\)$/);assert(match,`Unmeasured color: ${value}`);
    const channels=match[1].split(/[,\s/]+/).map(Number);assert(channels.length===3||(channels.length===4&&channels[3]===1),`Nonopaque color: ${value}`);
    return channels.slice(0,3).map(channel=>{const s=channel/255;return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;}).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
  };
  return frames.map(frame=>{
    assert.equal(frame.opacity,'1');assert.equal(frame.backgroundImage,'none');
    const foreground=luminance(frame.foreground),background=luminance(frame.background);
    return {...frame,ratio:(Math.max(foreground,background)+0.05)/(Math.min(foreground,background)+0.05)};
  });
}
let context,panel,page;
try{
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,viewport:{width:1200,height:1000},args:['--enable-unsafe-extension-debugging',`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
  const session=await context.browser().newBrowserCDPSession();
  receipt.browser=(await session.send('Browser.getVersion')).product;
  const extension=(await session.send('Extensions.getExtensions')).extensions.find(item=>item.path.toLowerCase()===extensionPath.toLowerCase());
  assert(extension,'Unpacked extension missing');
  const worker=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker');
  await until(()=>worker.evaluate(()=>chrome.action.onClicked.hasListeners()),'toolbar listener');
  page=context.pages()[0]??await context.newPage();await page.goto(origin,{waitUntil:'load'});
  const styles=()=>page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-sample],#unknown-parent')].map(e=>[e.id,e.getAttribute('style')])));
  const before=await styles();receipt.beforeStyles=before;
  receipt.computed=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-sample]')].map(e=>{const s=getComputedStyle(e);return[e.id,{color:s.color,background:s.backgroundColor,opacity:s.opacity}];})));
  assert(receipt.computed['srgb-dark'].background.startsWith('color('));assert(receipt.computed['oklch-dark'].background.startsWith('oklch('));assert(receipt.computed['modern-foreground'].color.startsWith('color('));
  await page.screenshot({path:resolve(output,'source-before.png'),fullPage:true});
  await page.bringToFront();
  const source=(await session.send('Target.getTargets',{filter:[{type:'tab',exclude:false},{exclude:true}]})).targetInfos.find(item=>item.url===origin);assert(source);
  await session.send('Extensions.triggerAction',{id:extension.id,targetId:source.targetId});
  const target=await until(async()=>(await session.send('Target.getTargets')).targetInfos.find(item=>item.url===`chrome-extension://${extension.id}/index.html`),'panel');
  panel=await attach(session,target.targetId);
  await panel.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  assert.equal(await panel.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),false);
  await until(()=>panel.evaluate("innerWidth>0&&innerHeight>0&&!!document.querySelector('.scan-button:not(:disabled)')"),'painted panel');
  await panel.evaluate('document.fonts.ready.then(()=>true)');
  // Observe actual messages without fabricating or replacing any browser response.
  await panel.evaluate(`(()=>{const send=chrome.tabs.sendMessage.bind(chrome.tabs);globalThis.clearviewRecordedMessages=[];chrome.tabs.sendMessage=async(...args)=>{const call={tabId:args[0],request:structuredClone(args[1]),complete:false};globalThis.clearviewRecordedMessages.push(call);try{const response=await send(...args);call.response=structuredClone(response);call.complete=true;return response;}catch(error){call.error=String(error);call.complete=true;throw error;}};return true;})()`);
  const scanCall=await operation(panel,'scan','.scan-button');
  await until(()=>panel.evaluate("!!document.querySelector('#summary-title')"),'UI scan result');
  assert.equal(await panel.evaluate("document.querySelector('.audit .count').textContent"),'2');
  receipt.checks.push({name:'UI scan shows only two supported failing examples',passed:true});
  const scan=scanCall.response;
  assert(scan.ok);assert.equal(scan.url,origin);assert.equal(scan.report.findings.length,2);
  const targetIds=await page.evaluate(findings=>findings.map(f=>document.querySelector(`[data-clearview-id="${f.clearviewId}"]`)?.id),scan.report.findings);
  assert.deepEqual(targetIds.sort(),['opaque-cover','rgb-fail']);
  assert(scan.report.findings.every(f=>f.ruleId==='WCAG-1.4.3'&&f.isAutoRepairable));
  receipt.report=scan.report;receipt.findingTargetIds=targetIds;
  receipt.checks.push({name:'Unknown backgrounds and foregrounds do not create contrast findings; opaque supported cover still does',passed:true});
  await click(panel,'.safe-button:not(.active)');await until(()=>panel.evaluate("document.querySelector('#change-review')?.hidden===false"),'explicit review');
  await page.locator('#rgb-fail').evaluate(e=>{e.style.backgroundColor='color(srgb 1 1 1)';});
  const changed=await styles();
  const rejected=await operation(panel,'apply','.apply-button');
  assert.equal(rejected.tabId,scanCall.tabId);
  assert.equal(rejected.request.reportId,scan.reportId);assert.equal(rejected.request.documentToken,scan.documentToken);
  assert.equal(rejected.response.ok,false);assert.equal(rejected.response.code,'STALE_REPORT');
  await until(()=>panel.evaluate("!!document.querySelector('.error')"),'stale message visible');
  assert.deepEqual(await styles(),changed);receipt.staleMessage=await panel.evaluate("document.querySelector('.error').textContent");
  receipt.checks.push({name:'A reviewed known color becoming unknown rejects Apply without source style changes',passed:true});
  await page.locator('#rgb-fail').evaluate((e,style)=>e.setAttribute('style',style),before['rgb-fail']);
  const rescanned=await operation(panel,'scan','.scan-button');assert.equal(rescanned.tabId,scanCall.tabId);assert(rescanned.response.ok);assert.notEqual(rescanned.response.reportId,scan.reportId);assert.equal(rescanned.response.url,origin);
  await until(()=>panel.evaluate("!document.querySelector('.error')"),'rescan after source recovery');
  await panel.evaluate(`(${recordPrimaryFrames.toString()})('.filters button','select-money')`);
  for(const [phase,filter,label] of [['select-money','money','Charges & choices'],['select-all','all','All issues']]){
    await panel.evaluate(`globalThis.clearviewPrimaryFrames.phase=${JSON.stringify(phase)}`);
    await click(panel,`.filters button[data-filter="${filter}"]`);
    await waitForPrimaryFrames(panel,phase,label,{pressed:'true',fullyVisible:true});
    assert.equal(await panel.evaluate(`document.querySelector('.filters button[data-filter="${filter}"]').getAttribute('aria-pressed')`),'true');
  }
  receipt.controlTransitionFrames=primaryFrameContrast(await panel.evaluate('(globalThis.clearviewPrimaryFrames.running=false,globalThis.clearviewPrimaryFrames.frames)'));
  assert.deepEqual(await styles(),before);
  await click(panel,'.safe-button:not(.active)');await until(()=>panel.evaluate("document.querySelector('#change-review')?.hidden===false"),'fresh explicit review');
  receipt.reviewSelections={before:await panel.evaluate('[...document.querySelectorAll(".repair-option input")].map(e=>e.checked)')};
  while(await panel.evaluate('!!document.querySelector(".repair-option input:checked")'))await click(panel,'.repair-option input:checked');
  assert.equal(await panel.evaluate('document.querySelector(".apply-button").disabled'),true);
  receipt.reviewSelections.none=await panel.evaluate('[...document.querySelectorAll(".repair-option input")].map(e=>e.checked)');
  assert(receipt.reviewSelections.none.every(checked=>!checked));
  await wait(240);
  const choiceSelector=await panel.evaluate(`(()=>{const input=[...document.querySelectorAll('.repair-option:not([data-rule="DP-001"]) input')].at(-1);if(!input?.id)throw Error('Nonfinancial choice unavailable');return '#'+CSS.escape(input.id);})()`);
  receipt.applyEnableGeometry=await panel.evaluate(`(()=>{const input=document.querySelector(${JSON.stringify(choiceSelector)});if(!input||input.checked)throw Error('Nonfinancial choice unavailable');input.closest('label').scrollIntoView({block:'start',behavior:'instant'});const a=document.querySelector('.apply-button'),i=input.getBoundingClientRect(),r=a.getBoundingClientRect();return{inputVisible:i.x>=0&&i.right<=innerWidth&&i.y>=0&&i.bottom<=innerHeight,applyVisible:r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight,rule:input.closest('label').dataset.rule,disabled:a.disabled,background:getComputedStyle(a).backgroundColor};})()`);
  assert(receipt.applyEnableGeometry.inputVisible&&receipt.applyEnableGeometry.applyVisible&&receipt.applyEnableGeometry.disabled);
  assert.notEqual(receipt.applyEnableGeometry.rule,'DP-001');
  await panel.evaluate(`(${recordPrimaryFrames.toString()})('.apply-button','enable-apply')`);
  await click(panel,choiceSelector,false);
  await waitForPrimaryFrames(panel,'enable-apply','Apply Selected Changes',{fullyVisible:true});
  receipt.controlTransitionFrames.push(...primaryFrameContrast(await panel.evaluate('(globalThis.clearviewPrimaryFrames.running=false,globalThis.clearviewPrimaryFrames.frames)')));
  receipt.reviewSelections.one=await panel.evaluate('[...document.querySelectorAll(".repair-option input")].map(e=>e.checked)');
  assert.equal(receipt.reviewSelections.one.filter(Boolean).length,1);assert.deepEqual(await styles(),before);
  const controlChecks=[];
  for(const [phase,label,pressed] of [['select-money','Charges & choices','true'],['select-money','All issues','false'],['select-all','All issues','true'],['select-all','Charges & choices','false'],['enable-apply','Apply Selected Changes',null]]){
    const frames=receipt.controlTransitionFrames.filter(frame=>frame.phase===phase&&frame.label===label&&frame.pressed===pressed&&!frame.disabled&&frame.fullyVisible);
    assert(frames.length>=6&&frames.at(-1).timestamp-frames[0].timestamp>=220,`Insufficient fully visible frame coverage: ${phase} ${label}`);
    const minimum=Math.min(...frames.map(frame=>frame.ratio));
    controlChecks.push({name:`Enabled fully visible ${label} stays at7:1 through ${phase}`,frames:frames.length,duration:frames.at(-1).timestamp-frames[0].timestamp,minimum,passed:minimum>=7});
  }
  receipt.checks.push(...controlChecks);
  assert(controlChecks.every(check=>check.passed),JSON.stringify(controlChecks.filter(check=>!check.passed)));
  while(await panel.evaluate('!!document.querySelector(".repair-option input:not(:checked)")'))await click(panel,'.repair-option input:not(:checked)');
  await panel.evaluate(`(${recordPrimaryFrames.toString()})()`);
  const appliedCall=await operation(panel,'apply','.apply-button');assert.equal(appliedCall.tabId,scanCall.tabId);assert.equal(appliedCall.request.reportId,rescanned.response.reportId);assert.equal(appliedCall.request.documentToken,rescanned.response.documentToken);assert(appliedCall.response.ok,JSON.stringify(appliedCall.response));
  assert.equal(appliedCall.response.operation.applied,2);assert.equal(appliedCall.response.operation.skipped,0);assert.equal(appliedCall.response.operation.conflicted,0);
  await until(()=>panel.evaluate("!!document.querySelector('.safe-button.active:not(:disabled)')"),'selected known repairs');
  await panel.evaluate("document.querySelector('.safe-button.active').scrollIntoView({block:'center',behavior:'instant'})");
  await waitForPrimaryFrames(panel,'apply','Restore Original Page');
  const applied=await styles();
  for(const id of Object.keys(before).filter(id=>!['rgb-fail','opaque-cover'].includes(id)))assert.equal(applied[id],before[id],`Unselected or unknown sample changed: ${id}`);
  assert.notEqual(applied['rgb-fail'],before['rgb-fail']);assert.notEqual(applied['opaque-cover'],before['opaque-cover']);
  receipt.appliedStyles=applied;
  await page.screenshot({path:resolve(output,'source-applied.png'),fullPage:true});
  const appliedFrame=await panel.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(resolve(output,'panel-applied.png'),Buffer.from(appliedFrame.data,'base64'));
  receipt.checks.push({name:'Explicit Apply changes only the two supported failing examples',passed:true});
  await panel.evaluate("globalThis.clearviewPrimaryFrames.phase='restore'");
  const restored=await operation(panel,'revert','.safe-button.active');assert.equal(restored.tabId,scanCall.tabId);assert(restored.response.ok);assert.equal(restored.response.operation.restored,2);assert.equal(restored.response.operation.conflicted,0);assert.equal(restored.response.operation.detached,0);
  await until(()=>panel.evaluate("!!document.querySelector('.safe-button:not(.active):not(:disabled)')"),'Restore');
  assert.deepEqual(await styles(),before);receipt.restoredStyles=await styles();
  receipt.checks.push({name:'Restore returns every sample and the ancestor to exact original inline styles',passed:true});
  await waitForPrimaryFrames(panel,'restore','Review Suggested Changes');
  receipt.primaryActionFrames=primaryFrameContrast(await panel.evaluate('(globalThis.clearviewPrimaryFrames.running=false,globalThis.clearviewPrimaryFrames.frames)'));
  for(const [phase,label] of [['apply','Restore Original Page'],['restore','Review Suggested Changes']]){
    const frames=receipt.primaryActionFrames.filter(frame=>frame.phase===phase&&frame.label===label&&!frame.disabled&&frame.visible);
    assert(frames.length>=6&&frames.at(-1).timestamp-frames[0].timestamp>=220,'Insufficient normal-motion primary frame coverage');
    const minimum=Math.min(...frames.map(frame=>frame.ratio));
    receipt.checks.push({name:`Enabled visible ${label} stays at7:1 through ${phase} render frames`,frames:frames.length,duration:frames.at(-1).timestamp-frames[0].timestamp,minimum,passed:minimum>=7});
    assert(minimum>=7,`${phase} primary text contrast dipped to ${minimum}:1`);
  }
  await panel.send('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false});
  await panel.evaluate("document.querySelector('.finding').scrollIntoView({block:'start',behavior:'instant'});new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
  receipt.narrowLayout=await panel.evaluate("({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,sourceButtons:[...document.querySelectorAll('.finding button')].filter(e=>e.textContent.includes('Find on Page')).map(e=>({height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width}))})");
  assert.equal(receipt.narrowLayout.overflow,false);assert(receipt.narrowLayout.sourceButtons.length===2&&receipt.narrowLayout.sourceButtons.every(button=>button.height>=44));
  const frame=await panel.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(resolve(output,'panel-320.png'),Buffer.from(frame.data,'base64'));
  await click(panel,'.safe-button:not(.active)');await until(()=>panel.evaluate("document.querySelector('#change-review')?.hidden===false"),'second explicit review');
  const secondApply=await operation(panel,'apply','.apply-button');assert(secondApply.response.ok);assert.equal(secondApply.response.operation.applied,2);assert.equal(secondApply.response.operation.conflicted,0);
  await page.locator('#rgb-fail').evaluate(e=>e.style.setProperty('color','rgb(7, 35, 56)','important'));
  const hostChanged=await styles();
  const conflictRestore=await operation(panel,'revert','.safe-button.active');assert(conflictRestore.response.ok);assert.equal(conflictRestore.response.operation.restored,1);assert.equal(conflictRestore.response.operation.conflicted,1);assert.equal(conflictRestore.response.operation.detached,0);
  const conflictResult=await styles();assert.equal(conflictResult['rgb-fail'],hostChanged['rgb-fail']);
  for(const id of Object.keys(before).filter(id=>id!=='rgb-fail'))assert.equal(conflictResult[id],before[id]);
  receipt.conflictStyles=conflictResult;receipt.checks.push({name:'Restore preserves the complete later host-edited style while exactly restoring the still-owned target',passed:true});
  assert.deepEqual(await bindings(extensionPath),receipt.extensionFiles);
  receipt.messages=await panel.evaluate('globalThis.clearviewRecordedMessages');receipt.status='PASS';
}catch(error){
  receipt.status='FAIL';receipt.error=error.stack;process.exitCode=1;
  if(panel)try{receipt.failurePanel=await panel.evaluate('document.body.innerText');receipt.messages=await panel.evaluate('globalThis.clearviewRecordedMessages');const frame=await panel.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(resolve(output,'failure-panel.png'),Buffer.from(frame.data,'base64'));}catch(diagnostic){receipt.diagnosticError=String(diagnostic);}
  if(page)try{receipt.failureStyles=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-sample],#unknown-parent')].map(e=>[e.id,e.getAttribute('style')])));}catch{/* Preserve the original failure if the page has closed. */}
  if(page)try{receipt.failureCssom=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-sample],#unknown-parent')].map(e=>[e.id,{cssText:e.style.cssText,properties:[...e.style].map(name=>({name,value:e.style.getPropertyValue(name),priority:e.style.getPropertyPriority(name)}))}])));}catch{/* Preserve the original failure. */}
}
finally{
  if(context)await context.close();await new Promise(resolve=>server.close(resolve));
  receipt.finishedAt=new Date().toISOString();await writeFile(resolve(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify({status:receipt.status,checks:receipt.checks.length,receipt:relative(root,resolve(output,'receipt.json')).replaceAll('\\','/'),error:receipt.error}));
}
