import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Read-only public-site smoke matrix. No apply/revert, form submissions, or
// permission expansion. Dynamic findings are observations, not verified defects.
const root = resolve(import.meta.dirname, '../..');
const output = resolve(root, 'work/extension-sites', new Date().toISOString().replaceAll(':', '-'));
await mkdir(output, { recursive: true });
const extensionPath = resolve(root, 'apps/extension/dist');
const context = await chromium.launchPersistentContext(resolve(output, 'profile'), {
  channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 },
  args: ['--enable-unsafe-extension-debugging', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
});
const receipt = { method: 'Real unpacked extension in isolated Chromium; actual toolbar gesture via CDP. Read-only scans. No mutations or host-permission changes.', sites: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(fn, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) { const result = await fn(); if (result) return result; await wait(100); }
  throw new Error(`Timed out: ${label}`);
}
async function attach(session, targetId) {
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: false });
  let sequence = 0;
  const pending = new Map();
  session.on('Target.receivedMessageFromTarget', event => {
    if (event.sessionId !== sessionId) return;
    const message = JSON.parse(event.message);
    const operation = pending.get(message.id);
    if (!operation) return;
    pending.delete(message.id); clearTimeout(operation.timer);
    if (message.error) operation.reject(new Error(message.error.message)); else operation.resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Protocol timeout: ${method}`)); }, 25000);
    pending.set(id, { resolve, reject, timer });
    session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(id); reject(error); });
  });
  await send('Runtime.enable');
  return { send, async evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  } };
}
try {
  const session = await context.browser().newBrowserCDPSession();
  receipt.browser = (await session.send('Browser.getVersion')).product;
  const extension = (await session.send('Extensions.getExtensions')).extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('Unpacked extension is missing.');
  const page = context.pages()[0] ?? await context.newPage();
  let panel;
  let attachedId;
  for (const url of ['https://www.nhs.uk/', 'https://www.gov.uk/', 'https://www.bestbuy.com/', 'https://en.wikipedia.org/wiki/Web_accessibility', 'https://www.w3.org/WAI/demos/bad/after/home.html']) {
    const result = { url, status: 'PENDING' };
    receipt.sites.push(result);
    try {
      const navigation = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      result.httpStatus = navigation?.status();
      if (result.httpStatus >= 400) throw new Error(`Source HTTP ${result.httpStatus}`);
      await page.locator('body').waitFor();
      await page.bringToFront();
      const tabs = await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
      const tab = tabs.targetInfos.find(item => item.url === page.url());
      if (!tab) throw new Error('Source browser target is unavailable.');
      await session.send('Extensions.triggerAction', { id: extension.id, targetId: tab.targetId });
      const target = await until(async () => (await session.send('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${extension.id}/index.html`), 'sidepanel');
      if (attachedId !== target.targetId) { panel = await attach(session, target.targetId); attachedId = target.targetId; }
      await until(() => panel.evaluate("!!document.querySelector('.scan-button:not(:disabled)') && !document.querySelector('#summary-title')"), 'new source clears previous report');
      const point = await panel.evaluate("(()=>{const e=document.querySelector('.scan-button');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
      const start = Date.now();
      await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
      await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
      await until(() => panel.evaluate("!!document.querySelector('#summary-title') || !!document.querySelector('.error')"), 'scan response');
      result.observedScanMilliseconds = Date.now() - start;
      Object.assign(result, await panel.evaluate(`({
        inspectedHost:document.querySelector('.host')?.textContent,
        summary:document.querySelector('#summary-title')?.textContent,
        totalFindings:Number(document.querySelector('.audit .count')?.textContent),
        displayedFindings:document.querySelectorAll('.finding').length,
        categories:Array.from(document.querySelectorAll('.review-summary div')).map(e=>e.textContent),
        groups:Array.from(document.querySelectorAll('.finding-group-heading')).map(e=>e.textContent),
        error:document.querySelector('.error')?.textContent
      })`));
      if (result.error) throw new Error(result.error);
      if (result.inspectedHost !== new URL(page.url()).hostname) throw new Error('Report source does not match the actual page.');
      if (result.displayedFindings > 12) throw new Error('Finding page exceeded its render bound.');
      result.status = 'PASS';
    } catch (error) { result.status = 'FAIL'; result.error = error.message; }
    console.log(JSON.stringify(result));
  }
  receipt.status = receipt.sites.every(site => site.status === 'PASS') ? 'PASS' : 'INCOMPLETE';
} finally {
  await writeFile(resolve(output, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(`Evidence: ${output}`);
  await context.close();
}
if (receipt.status !== 'PASS') process.exitCode = 1;
