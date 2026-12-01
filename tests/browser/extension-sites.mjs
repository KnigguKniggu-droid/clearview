import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// One navigation per site. Scan assigns source IDs; Locate briefly highlights.
// No Apply/Restore, repairs, transactions, submissions or permission changes.
// Detector observations are not independently verified accessibility defects.
const root = resolve(import.meta.dirname, '../..');
const output = resolve(root, process.env.CLEARVIEW_SITES_OUTPUT ?? 'work/extension-sites', new Date().toISOString().replaceAll(':', '-'));
const extensionPath = resolve(root, 'apps/extension/dist');
const requestedBuild = process.env.CLEARVIEW_EXPECTED_BUILD;
const urls = ['https://www.nhs.uk/', 'https://www.gov.uk/', 'https://www.bestbuy.com/', 'https://en.wikipedia.org/wiki/Web_accessibility', 'https://www.w3.org/WAI/demos/bad/after/home.html', 'https://www.w3.org/WAI/demos/bad/before/home.html'];
const receipt = {
  startedAt: new Date().toISOString(), requestedBuild: requestedBuild ?? null, status: 'INCOMPLETE',
  method: 'Unchanged unpacked extension in owned isolated Chromium. Actual toolbar and panel clicks through CDP. One navigation per site. Scan assigns IDs; Locate adds a temporary highlight. No repairs, transactions, form submissions or permission changes.',
  limitations: ['Public content and availability can change.', 'Findings are not certified defects or a complete accessibility audit.', 'Headless isolated Chromium does not test the owner browser or assistive-technology speech.'],
  sites: urls.map((url, index) => ({ index: index + 1, url, status: 'NOT_ATTEMPTED', navigationAttempts: 0, artifacts: {} }))
};
await mkdir(output, { recursive: true });
const wait = ms => new Promise(done => setTimeout(done, ms));
const errorDetails = error => ({ name: error.name, message: error.message, stack: error.stack });
async function bindings(directory, prefix = '') {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name, path = resolve(directory, entry.name);
    if (entry.isDirectory()) result.push(...await bindings(path, name + '/'));
    else { const bytes = await readFile(path); result.push({ path: name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }); }
  }
  return result.sort((a, b) => a.path.localeCompare(b.path));
}
async function until(fn, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) { const result = await fn(); if (result) return result; await wait(75); }
  throw new Error(`Timed out: ${label}`);
}
let context, session, panel;
const detach = [];
async function attach(targetId) {
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: false });
  let sequence = 0;
  const pending = new Map();
  const listener = event => {
    if (event.sessionId !== sessionId) return;
    const message = JSON.parse(event.message), task = pending.get(message.id);
    if (!task) return;
    pending.delete(message.id); clearTimeout(task.timer);
    if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
  };
  session.on('Target.receivedMessageFromTarget', listener);
  detach.push(() => {
    session.off('Target.receivedMessageFromTarget', listener);
    for (const task of pending.values()) { clearTimeout(task.timer); task.reject(new Error('Harness closed')); }
    pending.clear();
  });
  const send = (method, params = {}) => new Promise((resolveTask, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Panel CDP timeout: ${method}`)); }, 25000);
    pending.set(id, { resolve: resolveTask, reject, timer });
    session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(id); reject(error); });
  });
  await send('Runtime.enable'); await send('Page.enable');
  return { targetId, send, async evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  } };
}
async function click(selector) {
  const point = await panel.evaluate(`(() => {
    const e = document.querySelector(${JSON.stringify(selector)});
    if (!e || e.disabled) throw new Error('Required enabled control is missing: ' + ${JSON.stringify(selector)});
    e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect();
    if (!r.width || !r.height) throw new Error('Control has no visible geometry');
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function panelImage(path) {
  const image = await panel.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path, Buffer.from(image.data, 'base64'));
}
async function recordMessages() {
  // Observe actual requests; return the same actual responses without mocking.
  // Keep one wrapper when the browser reuses the sidepanel document.
  await panel.evaluate(`(() => {
    if (globalThis.clearviewRecordedMessages) return;
    const send = chrome.tabs.sendMessage.bind(chrome.tabs);
    globalThis.clearviewRecordedMessages = [];
    chrome.tabs.sendMessage = async (...args) => {
      const call = {tabId:args[0],request:structuredClone(args[1]),startedAt:new Date().toISOString(),complete:false};
      globalThis.clearviewRecordedMessages.push(call);
      try { const response = await send(...args); call.response = structuredClone(response); call.complete = true; return response; }
      catch (error) { call.error = String(error); call.complete = true; throw error; }
    };
  })()`);
}
function assertIdentity(call, result, scan) {
  assert.equal(call.tabId, result.chromeTabId, 'Request must target the exact numeric Chrome tab');
  assert.equal(call.response?.url, result.finalUrl, 'Response must match the exact final URL');
  assert.equal(typeof call.response.documentToken, 'string'); assert.ok(call.response.documentToken);
  assert.equal(typeof call.response.reportId, 'string'); assert.ok(call.response.reportId);
  if (scan) {
    assert.equal(call.request.documentToken, scan.documentToken); assert.equal(call.request.reportId, scan.reportId);
    assert.equal(call.response.documentToken, scan.documentToken); assert.equal(call.response.reportId, scan.reportId);
  }
}
try {
  receipt.distBefore = await bindings(extensionPath);
  assert.equal(receipt.distBefore.length, 25, 'Expected all 25 frozen dist files');
  const manifest = JSON.parse(await readFile(resolve(extensionPath, 'manifest.json'), 'utf8'));
  receipt.manifest = { versionName: manifest.version_name, permissions: manifest.permissions, hostPermissions: manifest.host_permissions ?? [] };
  const manifestBuild = /\((cv-[a-f0-9]+)\)$/.exec(manifest.version_name ?? '')?.[1];
  assert.ok(manifestBuild, 'Dist manifest version_name has no ClearView build fingerprint');
  receipt.expectedBuild = requestedBuild ?? manifestBuild;
  receipt.buildPinSource = requestedBuild ? 'environment' : 'dist-manifest';
  assert.equal(manifestBuild, receipt.expectedBuild, 'Unexpected extension build');
  context = await chromium.launchPersistentContext(resolve(output, 'profile'), {
    channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 },
    args: ['--enable-unsafe-extension-debugging', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });
  session = await context.browser().newBrowserCDPSession();
  receipt.browser = (await session.send('Browser.getVersion')).product;
  const extension = (await session.send('Extensions.getExtensions')).extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  assert.ok(extension, 'Unpacked extension is missing'); receipt.extensionId = extension.id;
  const isWorker = worker => worker.url() === `chrome-extension://${extension.id}/background.js`;
  const worker = context.serviceWorkers().find(isWorker) ?? await context.waitForEvent('serviceworker', { predicate: isWorker, timeout: 12000 });
  await until(async () => {
    receipt.readiness = await worker.evaluate(() => ({ url: location.href, hasToolbarListener: chrome.action.onClicked.hasListeners(), build: chrome.runtime.getManifest().version_name }));
    return receipt.readiness.hasToolbarListener;
  }, 'installed extension toolbar listener readiness');
  assert.equal(receipt.readiness.build, manifest.version_name);
  const page = context.pages()[0] ?? await context.newPage();
  const documentTokens = new Set(), reportIds = new Set();
  for (const result of receipt.sites) {
    const directory = resolve(output, `site-${result.index}`); await mkdir(directory);
    let stage = 'navigation', messageStart;
    result.status = 'PENDING';
    try {
      result.navigationAttempts++;
      const navigation = await page.goto(result.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      result.finalUrl = page.url(); result.httpStatus = navigation?.status() ?? null;
      if (result.httpStatus >= 400) throw new Error(`Source HTTP ${result.httpStatus}`);
      await page.locator('body').waitFor({ timeout: 10000 });
      const availability = await page.evaluate(() => ({ title: document.title, heading: document.querySelector('h1')?.textContent ?? '', excerpt: document.body.innerText.slice(0, 1600) }));
      result.availability = availability;
      const challenge = /^(access denied|just a moment|attention required|robot or human|pardon our interruption|verify (you are|that you are) human)/i.test(availability.title.trim()) || /^(access denied|verify (you are|that you are) human|checking your browser|are you a human)/i.test(availability.heading.trim());
      if (challenge) throw new Error(`Source challenge page: ${availability.title} / ${availability.heading}`);
      stage = 'extension';
      await page.bringToFront();
      const tabs = await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
      const targetTab = tabs.targetInfos.find(item => item.url === result.finalUrl);
      assert.ok(targetTab, 'Source browser target is unavailable'); result.sourceTargetId = targetTab.targetId;
      await session.send('Extensions.triggerAction', { id: extension.id, targetId: targetTab.targetId });
      const sourceTabs = await worker.evaluate(async url => (await chrome.tabs.query({})).filter(tab => tab.url === url).map(tab => ({ id: tab.id, windowId: tab.windowId, url: tab.url, active: tab.active })), result.finalUrl);
      assert.equal(sourceTabs.length, 1, 'One exact Chrome source tab must match');
      result.chromeTabId = sourceTabs[0].id; result.sourceTab = sourceTabs[0];
      assert.equal(typeof result.chromeTabId, 'number'); assert.ok(Number.isInteger(result.chromeTabId));
      const target = await until(async () => (await session.send('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${extension.id}/index.html`), 'sidepanel');
      if (panel?.targetId !== target.targetId) panel = await attach(target.targetId);
      await recordMessages();
      messageStart = await panel.evaluate('globalThis.clearviewRecordedMessages.length');
      await until(() => panel.evaluate("!!document.querySelector('.scan-button:not(:disabled)') && !document.querySelector('#summary-title')"), 'new source clears previous report');
      result.previousReportCleared = true;
      const start = Date.now(); await click('.scan-button');
      await until(() => panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${messageStart}).some(call => call.request.action === 'scan' && call.complete) || !!document.querySelector('.error')`), 'scan response or error');
      const scanCall = await panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${messageStart}).find(call => call.request.action === 'scan' && call.complete)`);
      if (!scanCall) throw new Error(await panel.evaluate("document.querySelector('.error')?.textContent || 'No scan request was dispatched'"));
      if (scanCall.error || !scanCall.response?.ok) throw new Error(scanCall.error ?? scanCall.response?.error ?? 'Invalid scan response');
      assertIdentity(scanCall, result);
      const scan = scanCall.response;
      result.documentToken = scan.documentToken; result.reportId = scan.reportId;
      assert.ok(!documentTokens.has(scan.documentToken), 'Navigation must create a fresh document identity');
      assert.ok(!reportIds.has(scan.reportId), 'Navigation must create a fresh report identity');
      documentTokens.add(scan.documentToken); reportIds.add(scan.reportId); result.freshIdentity = true;
      await writeFile(resolve(directory, 'scan-response.json'), JSON.stringify(scan, null, 2));
      result.artifacts.scanResponse = `site-${result.index}/scan-response.json`;
      await until(() => panel.evaluate("!!document.querySelector('#summary-title') || !!document.querySelector('.error')"), 'rendered scan result');
      result.observedScanMilliseconds = Date.now() - start;
      result.ui = await panel.evaluate(`({inspectedHost:document.querySelector('.host')?.textContent,summary:document.querySelector('#summary-title')?.textContent,totalFindings:Number(document.querySelector('.audit .count')?.textContent),displayedFindings:document.querySelectorAll('.finding').length,error:document.querySelector('.error')?.textContent})`);
      if (result.ui.error) throw new Error(result.ui.error);
      assert.equal(result.ui.inspectedHost, new URL(result.finalUrl).hostname);
      assert.equal(result.ui.totalFindings, scan.report.summary.totalFindings);
      assert.ok(result.ui.displayedFindings <= 12, 'Finding page exceeded its render bound');
      assert.equal(page.url(), result.finalUrl, 'Source navigated during scan');
      assert.equal((await worker.evaluate(id => chrome.tabs.get(id), result.chromeTabId)).url, result.finalUrl, 'Chrome source changed after scan');
      result.counts = { findings: scan.report.findings.length, financialCommitments: scan.report.financialCommitments.length, immediate: scan.report.summary.totalImmediateDue, monthly: scan.report.summary.totalRecurringMonthly };
      await page.screenshot({ path: resolve(directory, 'source-scan.png'), timeout: 15000 });
      await panelImage(resolve(directory, 'panel-scan.png'));
      result.artifacts.sourceScan = `site-${result.index}/source-scan.png`; result.artifacts.panelScan = `site-${result.index}/panel-scan.png`;
      const selector = '.source-link:not(:disabled), .finding-bottom button:not(:disabled)';
      const locateControl = await panel.evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});return e ? {text:e.textContent,label:e.getAttribute('aria-label')} : null})()`);
      if (!locateControl) result.locate = { status: 'N/A', reason: 'No enabled actual Find on Page control in the rendered report' };
      else {
        stage = 'locate';
        const locateStart = await panel.evaluate('globalThis.clearviewRecordedMessages.length');
        await click(selector);
        const locate = await until(() => panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${locateStart}).find(call => call.request.action === 'locate' && call.complete)`), 'Locate request/response');
        result.locate = { control: locateControl, request: locate.request, responseOk: locate.response?.ok, code: locate.response?.code, error: locate.error ?? locate.response?.error };
        if (locate.error || !locate.response?.ok) {
          if (['STALE_REPORT', 'PAGE_CHANGED'].includes(locate.response?.code)) result.unverifiedReason = 'Locate returned STALE_REPORT/PAGE_CHANGED; source delta was not isolated; no rescan attempted';
          throw new Error(locate.error ?? locate.response?.error ?? 'Invalid Locate response');
        }
        assertIdentity(locate, result, scan);
        const id = locate.request.clearviewId;
        assert.ok([...scan.report.findings, ...scan.report.financialCommitments].some(item => item.clearviewId === id), 'Locate ID must belong to this exact scan');
        const highlight = await page.evaluate(clearviewId => {
          const matches = [...document.querySelectorAll('[data-clearview-id]')].filter(element => element.getAttribute('data-clearview-id') === clearviewId);
          const element = matches[0], style = element && getComputedStyle(element), rect = element?.getBoundingClientRect();
          return { url: location.href, matches: matches.length, tag: element?.tagName, text: element?.textContent?.slice(0, 600), inlineOutline: element?.style.outline, priority: element?.style.getPropertyPriority('outline'), outlineWidth: style?.outlineWidth, outlineStyle: style?.outlineStyle, outlineColor: style?.outlineColor, rect: rect?.toJSON() };
        }, id);
        result.locate.highlight = highlight;
        assert.equal(highlight.url, result.finalUrl); assert.equal(highlight.matches, 1);
        assert.equal(highlight.priority, 'important'); assert.equal(highlight.outlineWidth, '3px');
        assert.equal(highlight.outlineStyle, 'solid'); assert.equal(highlight.outlineColor, 'rgb(239, 68, 68)');
        assert.equal((await worker.evaluate(id => chrome.tabs.get(id), result.chromeTabId)).url, result.finalUrl);
        await page.screenshot({ path: resolve(directory, 'source-locate.png'), timeout: 15000 });
        await panelImage(resolve(directory, 'panel-locate.png'));
        result.artifacts.sourceLocate = `site-${result.index}/source-locate.png`; result.artifacts.panelLocate = `site-${result.index}/panel-locate.png`;
        result.locate.status = 'PASS';
      }
      result.status = 'PASS';
    } catch (error) {
      result.status = stage === 'navigation' ? 'UNAVAILABLE' : result.unverifiedReason ? 'NOT_VERIFIED' : 'FAIL';
      result.failureStage = stage; result.error = errorDetails(error); result.finalUrl ??= page.url();
      try { await page.screenshot({ path: resolve(directory, 'source-at-failure.png'), timeout: 10000 }); result.artifacts.sourceFailure = `site-${result.index}/source-at-failure.png`; } catch (captureError) { result.sourceCaptureError = errorDetails(captureError); }
      if (stage !== 'navigation' && panel) {
        try { await panelImage(resolve(directory, 'panel-at-failure.png')); result.artifacts.panelFailure = `site-${result.index}/panel-at-failure.png`; } catch (captureError) { result.panelCaptureError = errorDetails(captureError); }
      }
    } finally {
      if (messageStart !== undefined) {
        try {
          const messages = await panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${messageStart})`);
          await writeFile(resolve(directory, 'messages.json'), JSON.stringify(messages, null, 2));
          result.artifacts.messages = `site-${result.index}/messages.json`;
          result.dispatchedActions = messages.map(call => call.request.action);
          assert.ok(messages.every(call => ['scan', 'locate'].includes(call.request.action)), 'Unexpected mutation request');
        } catch (error) { result.status = 'FAIL'; result.messageEvidenceError = errorDetails(error); }
      }
      await writeFile(resolve(directory, 'result.json'), JSON.stringify(result, null, 2));
      console.log(JSON.stringify({ index: result.index, url: result.url, status: result.status, counts: result.counts, locate: result.locate?.status, error: result.error?.message }));
    }
  }
} catch (error) { receipt.setupError = errorDetails(error); }
finally {
  for (const close of detach) close();
  await context?.close().catch(error => { receipt.closeError = errorDetails(error); });
  try {
    receipt.distAfter = await bindings(extensionPath);
    assert.deepEqual(receipt.distAfter, receipt.distBefore, 'Frozen dist changed during verification');
    receipt.distUnchanged = true;
  } catch (error) { receipt.distUnchanged = false; receipt.distError = errorDetails(error); }
  receipt.counts = Object.fromEntries(['PASS', 'UNAVAILABLE', 'NOT_VERIFIED', 'FAIL', 'NOT_ATTEMPTED'].map(status => [status, receipt.sites.filter(site => site.status === status).length]));
  receipt.status = !receipt.setupError && !receipt.closeError && receipt.distUnchanged && receipt.counts.PASS === urls.length ? 'PASS' : 'INCOMPLETE';
  receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(output, 'receipt.json'), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify({ status: receipt.status, counts: receipt.counts, distUnchanged: receipt.distUnchanged, setupError: receipt.setupError?.message }));
  console.log(`Evidence: ${output}`);
}
if (receipt.status !== 'PASS') process.exitCode = 1;
