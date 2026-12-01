import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
const root=resolve(import.meta.dirname,'../..');
const extensionPath=resolve(root,'apps/extension/dist');
const work=resolve(root,'work/browser-extension-receipt-zoom',new Date().toISOString().replaceAll(':','-'));
await mkdir(work,{recursive:true});
const receipt={status:'RUNNING',startedAt:new Date().toISOString(),method:'Fresh isolated Chromium profiles, viewport:null, real window size. Actual chrome.tabs.setZoom/getZoom on source-bound fallback inspector tabs. Normal toolbar activeTab grant. Only side-panel capability failure is simulated to select the existing fallback path.',checks:[],cases:[],screenshots:[],limits:['Headless Chromium native tab zoom is not owner-installed Chrome or the Codex shell.','Docked panel zoom is not inferred from tab zoom.','No viewport/deviceScaleFactor override, CSS zoom, permission expansion, real transaction, or owner profile.','Human assistive-technology and comprehension are UNKNOWN.']};
const lines=[];
const selectedCase=process.argv.find(value=>value.startsWith('--case='))?.slice(7);
let context,session,worker,source,inspector;
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
function log(message){lines.push(message);console.log(message);}
function check(name,passed,details={}){receipt.checks.push({name,passed:!!passed,...details});log(`${passed?'PASS':'FAIL'} ${name}`);}
async function until(callback,label){for(let i=0;i<120;i++){if(await callback())return;await sleep(100);}throw Error(`Timed out: ${label}`);}
const fixtures={large:{due:'19,999,999.98',monthly:'9,999,999.99',dueValue:19999999.98,monthlyValue:9999999.99},boundary:{due:'1,000,000,000,000.00',monthly:'1,000,000,000,000.00',dueValue:1000000000000,monthlyValue:1000000000000}};
const server=createServer((req,res)=>{const kind=new URL(req.url,'http://localhost').searchParams.get('case')??'large',item=fixtures[kind];if(!item){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Fictional large price audit</title><style>body{font:18px/1.6 system-ui;color:#111827;background:white;margin:24px}p{padding:16px}</style><h1>Fictional large price audit</h1><p>No transaction is available.</p><p data-charge>One-time charge <span id="due">$${item.due}</span></p><p data-charge>Monthly service <span id="monthly">$${item.monthly}/mo</span></p></html>`);});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin=`http://127.0.0.1:${server.address().port}`;
async function launch(name){
 context=await chromium.launchPersistentContext(resolve(work,name),{channel:'chromium',headless:true,viewport:null,args:['--window-size=1280,1000','--enable-unsafe-extension-debugging','--remote-debugging-port=0',`--disable-extensions-except=${extensionPath}`,`--load-extension=${extensionPath}`]});
 session=await context.browser().newBrowserCDPSession();
 const extension=(await session.send('Extensions.getExtensions')).extensions.find(item=>item.path.toLowerCase()===extensionPath.toLowerCase());
 if(!extension)throw Error('Unpacked extension missing');
 receipt.extensionId=extension.id;receipt.browser=(await session.send('Browser.getVersion')).product;
 worker=context.serviceWorkers().find(item=>item.url().startsWith(`chrome-extension://${extension.id}/`))??await context.waitForEvent('serviceworker');
 source=context.pages()[0]??await context.newPage();
}
async function toolbar(){await source.bringToFront();const targets=(await session.send('Target.getTargets',{filter:[{type:'tab',exclude:false},{exclude:true}]})).targetInfos;const target=targets.find(t=>t.url===source.url());if(!target)throw Error('Source target missing');await session.send('Extensions.triggerAction',{id:receipt.extensionId,targetId:target.targetId});}
async function shot(page,name,selector){
 await page.bringToFront();if(selector)await page.locator(selector).scrollIntoViewIfNeeded();
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 const cdp=await context.newCDPSession(page);const image=await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await cdp.detach();
 const path=resolve(work,`${name}.png`);await writeFile(path,Buffer.from(image.data,'base64'));receipt.screenshots.push(relative(root,path).replaceAll('\\','/'));
}
async function instrument(page){await page.evaluate(()=>{if(globalThis.zoomMessages)return;globalThis.zoomMessages=[];const send=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=async(...args)=>{try{const response=await send(...args);zoomMessages.push({request:args[1],response});return response;}catch(error){zoomMessages.push({request:args[1],error:String(error)});throw error;}};});}
async function operation(selector,action,keyboard=false){
 const count=await inspector.evaluate(()=>zoomMessages.length);
 if(keyboard){await inspector.locator(selector).focus();await inspector.keyboard.press('Enter');}else await inspector.locator(selector).click();
 await until(()=>inspector.evaluate(({count,action})=>zoomMessages.slice(count).some(x=>x.request.action===action),{count,action}),`${action} reply`);
 const message=await inspector.evaluate(({count,action})=>zoomMessages.slice(count).find(x=>x.request.action===action),{count,action});
 (receipt.operations??=[]).push(message);
 await until(()=>inspector.locator('main .scan-button:not(.recovery-scan)').isEnabled(),`${action} settled`);
 if(!message.response?.ok){const error=Error(`${action}: ${message.response?.code??message.error}: ${message.response?.error??''}`);error.response=message.response;throw error;}
 return message.response;
}
try {
 const manifestBytes=await readFile(resolve(extensionPath,'manifest.json')),manifest=JSON.parse(manifestBytes);receipt.artifacts={build:manifest.version_name,manifestSha256:createHash('sha256').update(manifestBytes).digest('hex')};
 check('Extension permissions remain unchanged',JSON.stringify([...manifest.permissions].sort())===JSON.stringify(['activeTab','scripting','sidePanel'])&&!manifest.host_permissions);
 await launch('profile');await worker.evaluate(()=>{chrome.sidePanel.open=async()=>{throw Error('ISOLATED TEST CAPABILITY FAILURE: use existing fallback');};});
 for(const kind of ['large','boundary'])for(const spacing of [false,true])for(const factor of [2,4]){
  const record={name:`${kind}-${factor*100}percent${spacing?'-spacing':''}`,kind,factor,spacing,expected:fixtures[kind]};if(selectedCase&&record.name!==selectedCase)continue;receipt.cases.push(record);
  try{
   await source.goto(`${origin}/?case=${kind}`);await source.locator('#due').waitFor();await toolbar();
   await until(()=>context.pages().some(p=>p.url().startsWith(`chrome-extension://${receipt.extensionId}/index.html?targetTabId=`)),'fallback inspector');
   inspector=context.pages().find(p=>p.url().startsWith(`chrome-extension://${receipt.extensionId}/index.html?targetTabId=`));
   await until(()=>inspector.locator('.scan-button:not(.recovery-scan)').isEnabled(),'scan ready');await instrument(inspector);
   const tab=await inspector.evaluate(()=>chrome.tabs.getCurrent()),sourceId=Number(new URL(inspector.url()).searchParams.get('targetTabId'));
   record.zoom=await worker.evaluate(async({id,sourceId,factor})=>{await chrome.tabs.setZoomSettings(id,{mode:'automatic',scope:'per-tab'});await chrome.tabs.setZoom(id,factor);return{inspector:await chrome.tabs.getZoom(id),source:await chrome.tabs.getZoom(sourceId),settings:await chrome.tabs.getZoomSettings(id)};},{id:tab.id,sourceId,factor});
   await until(()=>inspector.evaluate(factor=>Math.abs(devicePixelRatio-factor)<0.01,factor),'actual zoom DPR');
   await inspector.evaluate(()=>document.querySelector('#receipt-zoom-spacing')?.remove());
   if(spacing)await inspector.evaluate(()=>{const style=document.createElement('style');style.id='receipt-zoom-spacing';style.textContent='.panel, .panel * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } .panel p { margin-block-end: 2em !important; }';document.head.append(style);});
   record.scan=await operation('.scan-button:not(.recovery-scan)','scan',true);
   check(`${record.name}: analyzer accepts the exact intended totals`,record.scan.report.summary.totalImmediateDue===fixtures[kind].dueValue&&record.scan.report.summary.totalRecurringMonthly===fixtures[kind].monthlyValue&&record.scan.report.financialCommitments.length===2,{summary:record.scan.report.summary,prices:record.scan.report.financialCommitments});
   record.sourceRows=await inspector.locator('.receipt-line').evaluateAll(rows=>rows.map(row=>({quote:row.querySelector('.source-link span')?.textContent,sourceName:row.querySelector('.source-link')?.getAttribute('aria-label'),amount:row.querySelector('.receipt-meta strong')?.textContent})));
   check(`${record.name}: source quote, amount and source action remain exact`,record.sourceRows.length===2&&record.sourceRows.every(row=>record.scan.report.financialCommitments.some(item=>row.quote===item.label&&row.sourceName===`Find on Page: ${item.label}`&&row.amount===item.amountText)),{rows:record.sourceRows});
   await inspector.locator('.totals').evaluate(e=>e.scrollIntoView({block:'start'}));
   record.layout=await inspector.evaluate(()=>{
    const amountGeometry=e=>{
     const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),chars=[];let node;
     while((node=walker.nextNode()))for(let i=0;i<node.length;i++){const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);const r=range.getBoundingClientRect();chars.push({char:node.textContent[i],left:r.left,right:r.right,top:r.top,bottom:r.bottom,font:parseFloat(getComputedStyle(node.parentElement).fontSize)});}
     const lines=[];for(const c of chars){let line=lines.find(l=>Math.abs(l.top-c.top)<1);if(!line){line={top:c.top,text:''};lines.push(line);}line.text+=c.char;}
     const r=e.getBoundingClientRect(),first=document.createTreeWalker(e,NodeFilter.SHOW_TEXT).nextNode(),style=getComputedStyle(first.parentElement);
     return{text:e.textContent,font:style.fontSize,lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing,whiteSpace:style.whiteSpace,overflowWrap:style.overflowWrap,left:r.left,right:r.right,width:r.width,height:r.height,lines,chars};
    };
    return{width:innerWidth,height:innerHeight,dpr:devicePixelRatio,documentWidth:document.documentElement.scrollWidth,
     overflowElements:[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return{tag:e.tagName,className:e.className,text:e.textContent?.slice(0,120),left:r.left,right:r.right,width:r.width};}).filter(e=>e.left< -1||e.right>innerWidth+1),
     totals:[...document.querySelectorAll('.totals strong')].map(amountGeometry),sourceAmounts:[...document.querySelectorAll('.receipt-meta strong')].map(amountGeometry)};
   });
   check(`${record.name}: real browser zoom and no horizontal overflow`,Math.abs(record.zoom.inspector-factor)<0.000001&&record.zoom.source===1&&record.zoom.settings.scope==='per-tab'&&record.layout.dpr===factor&&record.layout.documentWidth<=record.layout.width+1,{zoom:record.zoom,viewport:{width:record.layout.width,height:record.layout.height,dpr:record.layout.dpr}});
   const expectedText=[`$${fixtures[kind].due}`,`$${fixtures[kind].monthly}`];
   const inspectGroups=(total,expected)=>{
    const groups=expected.split(',').map((group,i,array)=>group+(i<array.length-1?',':''));let start=0;
    return{text:total.text,exact:total.text===expected,font:total.font,lines:total.lines,groups:groups.map(text=>{const chars=total.chars.slice(start,start+text.length);start+=text.length;return{text,minFont:Math.min(...chars.map(c=>c.font)),sameLine:chars.length===text.length&&chars.every(c=>Math.abs(c.top-chars[0].top)<1),inBounds:chars.every(c=>c.left>=total.left-1&&c.right<=total.right+1)};})};
   };
   record.groupChecks=record.layout.totals.map((total,index)=>inspectGroups(total,expectedText[index]));
   record.sourceGroupChecks=record.layout.sourceAmounts.map(total=>inspectGroups(total,record.scan.report.financialCommitments.find(item=>item.amountText===total.text)?.amountText??''));
   check(`${record.name}: source amounts preserve complete decimal and cadence groups`,record.sourceGroupChecks.length===2&&record.sourceGroupChecks.every(t=>t.exact&&t.groups.every(g=>g.sameLine&&g.inBounds&&g.minFont>=16)),{amounts:record.sourceGroupChecks});
   check(`${record.name}: exact amounts wrap only between groups and preserve final decimals`,record.groupChecks.length===2&&record.groupChecks.every(t=>t.exact&&parseFloat(t.font)>=16&&t.groups.every(g=>g.sameLine&&g.inBounds&&g.minFont>=16)),{totals:record.groupChecks});
   if(spacing)check(`${record.name}: requested text spacing is actually applied`,record.layout.totals.every(t=>Math.abs(parseFloat(t.letterSpacing)-parseFloat(t.font)*.12)<.02&&Math.abs(parseFloat(t.wordSpacing)-parseFloat(t.font)*.16)<.02&&Math.abs(parseFloat(t.lineHeight)-parseFloat(t.font)*1.5)<.02),{styles:record.layout.totals.map(t=>({font:t.font,lineHeight:t.lineHeight,letterSpacing:t.letterSpacing,wordSpacing:t.wordSpacing}))});
   await shot(inspector,`${record.name}-totals`,'.totals');if(record.layout.documentWidth>record.layout.width+1||(kind==='boundary'&&spacing&&factor===4))await shot(inspector,`${record.name}-source-amount`,'.receipt-line:last-child');record.completed=true;
  }catch(error){record.completed=false;record.error=error.stack;check(`${record.name}: measurement completed`,false,{error:error.stack});}
 }
 if(!selectedCase)for(const kind of ['large','boundary'])for(const spacing of [false,true]){
  const pair=receipt.cases.filter(c=>c.kind===kind&&c.spacing===spacing);
  check(`${kind}${spacing?'-spacing':''}: computed CSS font size stays stable across true zoom`,pair.length===2&&pair.every(c=>c.completed)&&JSON.stringify(pair[0].layout.totals.map(t=>t.font))===JSON.stringify(pair[1].layout.totals.map(t=>t.font)),{fonts:pair.map(c=>({factor:c.factor,fonts:c.layout?.totals.map(t=>t.font)}))});
 }
 receipt.status=receipt.checks.every(c=>c.passed)?'PASS':'FAIL';
}catch(error){receipt.status='FAIL';receipt.error=error.stack;log(error.stack);}
finally{await context?.close().catch(error=>receipt.closeError=String(error));await new Promise(done=>server.close(done));receipt.finishedAt=new Date().toISOString();await writeFile(resolve(work,'receipt.json'),JSON.stringify(receipt,null,2));await writeFile(resolve(work,'run.log'),lines.join('\n')+'\n');log(`Receipt: ${resolve(work,'receipt.json')}`);if(receipt.status!=='PASS')process.exitCode=1;}
