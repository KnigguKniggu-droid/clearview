import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { extensionIdentity, readExtensionFiles } from '../../scripts/extension-identity.mjs';
import { projectLocateStale } from '../../scripts/locate-diagnostic.mjs';

// One navigation per site. Scan assigns source IDs; Locate briefly highlights.
// No Apply/Restore, repairs, transactions, submissions or permission changes.
// Detector observations are not independently verified accessibility defects.
const root = resolve(import.meta.dirname, '../..');
const output = resolve(root, process.env.CLEARVIEW_SITES_OUTPUT ?? 'work/extension-sites', new Date().toISOString().replaceAll(':', '-'));
const extensionPath = resolve(root, 'apps/extension/dist');
const requestedBuild = process.env.CLEARVIEW_EXPECTED_BUILD;
const limits = {
  totalMs: 600000, siteMs: 90000, operationMs: 25000, closeMs: 15000,
  jsonFileBytes: 4 * 1024 * 1024, jsonTotalBytes: 24 * 1024 * 1024, jsonFinalReserveBytes: 4 * 1024 * 1024,
  pngFileBytes: 4 * 1024 * 1024, pngTotalBytes: 32 * 1024 * 1024,
  locateSourceIds: 4096, locateEvents: 64, locateObservationMs: 4500
};
const totalDeadline = Date.now() + limits.totalMs;
let siteDeadline = Infinity, deadlineAborted = false;
const evidenceBytes = { json: 0, png: 0 };
function harnessError(code, message) { const error = new Error(message); error.code = code; return error; }
async function bounded(run, label, milliseconds = limits.operationMs, cleanup = false) {
  if (!cleanup && deadlineAborted) throw harnessError('HARNESS_DEADLINE', 'Further browser operations stopped after a deadline');
  const remaining = cleanup ? milliseconds : Math.min(milliseconds, totalDeadline - Date.now(), siteDeadline - Date.now());
  if (remaining <= 0) { deadlineAborted = true; throw harnessError('HARNESS_DEADLINE', 'Deadline reached before ' + label); }
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(run),
      new Promise((_, reject) => { timer = setTimeout(() => {
        deadlineAborted = true; reject(harnessError('HARNESS_DEADLINE', 'Deadline reached during ' + label));
      }, remaining); })
    ]);
  } finally { clearTimeout(timer); }
}
async function jsonFile(path, value, finalEvidence = false) {
  const bytes = Buffer.from(JSON.stringify(value, null, 2));
  const totalLimit = limits.jsonTotalBytes - (finalEvidence ? 0 : limits.jsonFinalReserveBytes);
  if (bytes.length > limits.jsonFileBytes || evidenceBytes.json + bytes.length > totalLimit) {
    throw harnessError('HARNESS_EVIDENCE_LIMIT', 'JSON evidence refused: ' + bytes.length + ' bytes; accumulated ' + evidenceBytes.json);
  }
  await bounded(() => writeFile(path, bytes, { flag: 'wx' }), 'write JSON evidence', limits.operationMs, true);
  evidenceBytes.json += bytes.length;
}
async function pngFile(path, bytes) {
  if (bytes.length > limits.pngFileBytes || evidenceBytes.png + bytes.length > limits.pngTotalBytes) {
    throw harnessError('HARNESS_EVIDENCE_LIMIT', 'PNG evidence refused: ' + bytes.length + ' bytes; accumulated ' + evidenceBytes.png);
  }
  await bounded(() => writeFile(path, bytes, { flag: 'wx' }), 'write PNG evidence');
  evidenceBytes.png += bytes.length;
}
async function sourceImage(page, path, timeout = 15000) {
  const bytes = await bounded(() => page.screenshot({ caret: 'initial', fullPage: false, timeout }), 'source screenshot', timeout);
  await pngFile(path, bytes);
}
function browserSend(method, params) { return bounded(() => session.send(method, params), 'browser CDP ' + method); }
function sourceEvaluate(page, fn, argument) { return bounded(() => page.evaluate(fn, argument), 'source evaluation'); }
function workerEvaluate(worker, fn, argument) { return bounded(() => worker.evaluate(fn, argument), 'worker evaluation'); }
const urls = ['https://www.nhs.uk/', 'https://www.gov.uk/', 'https://en.wikipedia.org/wiki/Web_accessibility', 'https://www.w3.org/WAI/demos/bad/after/home.html', 'https://www.w3.org/WAI/demos/bad/before/home.html', 'https://www.bestbuy.com/'];
const receipt = {
  startedAt: new Date().toISOString(), requestedBuild: requestedBuild ?? null, status: 'INCOMPLETE',
  method: 'Unchanged unpacked extension in owned isolated Chromium. Actual toolbar and panel clicks through CDP. One navigation per site. Scan assigns IDs; Locate adds a temporary highlight. No repairs, transactions, form submissions or permission changes.',
  limits,
  limitations: ['Public content and availability can change.', 'Findings are not certified defects or a complete accessibility audit.', 'Headless isolated Chromium does not test the owner browser or assistive-technology speech.', 'JSON/PNG files have explicit byte caps. Public-page memory, temporary CDP/serialization allocations and the private browser profile do not have byte caps.', 'A Promise deadline stops subsequent browser actions but cannot cancel an already dispatched operation. The CI step timeout remains the hard process deadline.', 'No repair request is dispatched. Public pages can change their own content or choices. A conflicting or replaced Locate target is not independently verified.'],
  sites: urls.map((url, index) => ({ index: index + 1, url, status: 'NOT_ATTEMPTED', navigationAttempts: 0, artifacts: {} }))
};
await mkdir(output, { recursive: true });
const wait = ms => new Promise(done => setTimeout(done, ms));
const errorDetails = error => ({ name: error.name, message: error.message, stack: error.stack, code: error.code ?? null });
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
  while (Date.now() < deadline) { const result = await bounded(fn, label, deadline - Date.now()); if (result) return result; await wait(75); }
  throw new Error(`Timed out: ${label}`);
}
let context, session, panel;
const detach = [];
async function attach(targetId) {
  const { sessionId } = await browserSend('Target.attachToTarget', { targetId, flatten: false });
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
  const send = (method, params = {}) => bounded(() => new Promise((resolveTask, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Panel CDP timeout: ${method}`)); }, 25000);
    pending.set(id, { resolve: resolveTask, reject, timer });
    browserSend('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => { clearTimeout(timer); pending.delete(id); reject(error); });
  }), 'panel CDP ' + method);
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
  if (image.data.length > Math.ceil(limits.pngFileBytes / 3) * 4) throw harnessError('HARNESS_EVIDENCE_LIMIT', 'Panel PNG exceeds its encoded byte cap');
  await pngFile(path, Buffer.from(image.data, 'base64'));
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
  const identityFiles = await readExtensionFiles(extensionPath);
  receipt.identityInputs = Object.entries(identityFiles).map(([path, bytes]) => ({
    path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')
  })).sort((a, b) => a.path.localeCompare(b.path));
  assert.deepEqual(receipt.identityInputs, receipt.distBefore, 'Extension identity inputs differ from the frozen dist inventory');
  receipt.identityInputsMatchDistBefore = true;
  receipt.extensionIdentity = extensionIdentity(identityFiles, { requireStamp: true });
  const manifest = JSON.parse(identityFiles['manifest.json'].toString('utf8'));
  receipt.manifest = { versionName: manifest.version_name, permissions: manifest.permissions, hostPermissions: manifest.host_permissions ?? [] };
  assert.deepEqual([...(manifest.permissions ?? [])].sort(), ['activeTab', 'scripting', 'sidePanel']);
  assert.deepEqual(manifest.host_permissions ?? [], [], 'Production extension must not have host permissions');
  assert.deepEqual(manifest.optional_permissions ?? [], [], 'Production extension must not add optional permissions');
  assert.deepEqual(manifest.optional_host_permissions ?? [], [], 'Production extension must not add optional host permissions');
  receipt.expectedBuild = requestedBuild ?? receipt.extensionIdentity.buildId;
  receipt.buildPinSource = requestedBuild !== undefined ? 'environment' : 'computed-payload';
  assert.equal(receipt.extensionIdentity.buildId, receipt.expectedBuild, 'Unexpected extension build');
  context = await bounded(() => chromium.launchPersistentContext(resolve(output, 'profile'), {
    channel: 'chromium', headless: true, timeout: 45000, viewport: { width: 1440, height: 1000 },
    args: ['--enable-unsafe-extension-debugging', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  }), 'launch owned Chromium', 45000);
  session = await bounded(() => context.browser().newBrowserCDPSession(), 'browser CDP session');
  receipt.browser = (await browserSend('Browser.getVersion')).product;
  const extension = (await browserSend('Extensions.getExtensions')).extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  assert.ok(extension, 'Unpacked extension is missing'); receipt.extensionId = extension.id;
  const isWorker = worker => worker.url() === `chrome-extension://${extension.id}/background.js`;
  const worker = context.serviceWorkers().find(isWorker) ?? await bounded(() => context.waitForEvent('serviceworker', { predicate: isWorker, timeout: 12000 }), 'extension service worker', 12000);
  await until(async () => {
    receipt.readiness = await workerEvaluate(worker, () => ({ url: location.href, hasToolbarListener: chrome.action.onClicked.hasListeners(), build: chrome.runtime.getManifest().version_name }));
    return receipt.readiness.hasToolbarListener;
  }, 'installed extension toolbar listener readiness');
  assert.equal(receipt.readiness.build, manifest.version_name);
  const page = context.pages()[0] ?? await bounded(() => context.newPage(), 'source page');
  const documentTokens = new Set(), reportIds = new Set();
  for (const result of receipt.sites) {
    if (deadlineAborted || Date.now() >= totalDeadline) { receipt.deadlineStop = true; break; }
    siteDeadline = Date.now() + limits.siteMs;
    const directory = resolve(output, `site-${result.index}`); await mkdir(directory);
    let stage = 'navigation', messageStart;
    result.status = 'PENDING';
    try {
      result.navigationAttempts++;
      const navigation = await bounded(() => page.goto(result.url, { waitUntil: 'domcontentloaded', timeout: 30000 }), 'one source navigation', 30000);
      result.finalUrl = page.url(); result.httpStatus = navigation?.status() ?? null;
      if (result.httpStatus >= 400) throw new Error(`Source HTTP ${result.httpStatus}`);
      await bounded(() => page.locator('body').waitFor({ timeout: 10000 }), 'source body', 10000);
      const availability = await sourceEvaluate(page, () => ({ title: document.title, heading: document.querySelector('h1')?.textContent ?? '', excerpt: document.body.innerText.slice(0, 1600) }));
      result.availability = availability;
      const challenge = /^(access denied|just a moment|attention required|robot or human|pardon our interruption|verify (you are|that you are) human)/i.test(availability.title.trim()) || /^(access denied|verify (you are|that you are) human|checking your browser|are you a human)/i.test(availability.heading.trim());
      if (challenge) throw new Error(`Source challenge page: ${availability.title} / ${availability.heading}`);
      stage = 'extension';
      await bounded(() => page.bringToFront(), 'activate source page');
      const tabs = await browserSend('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
      const targetTab = tabs.targetInfos.find(item => item.url === result.finalUrl);
      assert.ok(targetTab, 'Source browser target is unavailable'); result.sourceTargetId = targetTab.targetId;
      await browserSend('Extensions.triggerAction', { id: extension.id, targetId: targetTab.targetId });
      const sourceTabs = await workerEvaluate(worker, async url => (await chrome.tabs.query({})).filter(tab => tab.url === url).map(tab => ({ id: tab.id, windowId: tab.windowId, url: tab.url, active: tab.active })), result.finalUrl);
      assert.equal(sourceTabs.length, 1, 'One exact Chrome source tab must match');
      result.chromeTabId = sourceTabs[0].id; result.sourceTab = sourceTabs[0];
      assert.equal(typeof result.chromeTabId, 'number'); assert.ok(Number.isInteger(result.chromeTabId));
      const target = await until(async () => (await browserSend('Target.getTargets')).targetInfos.find(item => item.url === `chrome-extension://${extension.id}/index.html`), 'sidepanel');
      if (panel?.targetId !== target.targetId) panel = await attach(target.targetId);
      await recordMessages();
      messageStart = await panel.evaluate('globalThis.clearviewRecordedMessages.length');
      await until(() => panel.evaluate("!!document.querySelector('.scan-button:not(:disabled)') && !document.querySelector('#summary-title')"), 'new source clears previous report');
      result.previousReportCleared = true;
      stage = 'readiness';
      const readinessStart = Date.now();
      result.scanReadiness = { samples: 0, elapsedMilliseconds: 0, initial: null, last: null };
      try {
        await until(async () => {
          const tab = await workerEvaluate(worker, id => chrome.tabs.get(id), result.chromeTabId);
          const sourceDocument = await sourceEvaluate(page, () => ({ url: location.href, readyState: document.readyState, timeOrigin: performance.timeOrigin }));
          const snapshot = { tab: { id: tab.id, url: tab.url, status: tab.status }, document: sourceDocument };
          result.scanReadiness.samples++;
          result.scanReadiness.initial ??= snapshot;
          result.scanReadiness.last = snapshot;
          assert.equal(tab.id, result.chromeTabId, 'Readiness must refer to the exact numeric source tab');
          assert.equal(tab.url, result.finalUrl, 'Chrome source changed before Scan');
          assert.equal(sourceDocument.url, result.finalUrl, 'Source document changed before Scan');
          return tab.status === 'complete' && sourceDocument.readyState === 'complete';
        }, 'exact source finishes loading before the single Scan');
      } finally { result.scanReadiness.elapsedMilliseconds = Date.now() - readinessStart; }
      stage = 'extension';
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
      await jsonFile(resolve(directory, 'scan-response.json'), scan);
      result.artifacts.scanResponse = `site-${result.index}/scan-response.json`;
      await until(() => panel.evaluate("!!document.querySelector('#summary-title') || !!document.querySelector('.error')"), 'rendered scan result');
      result.observedScanMilliseconds = Date.now() - start;
      result.ui = await panel.evaluate(`({inspectedHost:document.querySelector('.host')?.textContent,summary:document.querySelector('#summary-title')?.textContent,totalFindings:Number(document.querySelector('.audit .count')?.textContent),displayedFindings:document.querySelectorAll('.finding').length,error:document.querySelector('.error')?.textContent})`);
      if (result.ui.error) throw new Error(result.ui.error);
      assert.equal(result.ui.inspectedHost, new URL(result.finalUrl).hostname);
      assert.equal(result.ui.totalFindings, scan.report.summary.totalFindings);
      assert.ok(result.ui.displayedFindings <= 12, 'Finding page exceeded its render bound');
      assert.equal(page.url(), result.finalUrl, 'Source navigated during scan');
      assert.equal((await workerEvaluate(worker, id => chrome.tabs.get(id), result.chromeTabId)).url, result.finalUrl, 'Chrome source changed after scan');
      result.counts = { findings: scan.report.findings.length, financialCommitments: scan.report.financialCommitments.length, immediate: scan.report.summary.totalImmediateDue, monthly: scan.report.summary.totalRecurringMonthly };
      await sourceImage(page, resolve(directory, 'source-scan.png'));
      await panelImage(resolve(directory, 'panel-scan.png'));
      result.artifacts.sourceScan = `site-${result.index}/source-scan.png`; result.artifacts.panelScan = `site-${result.index}/panel-scan.png`;
      const selector = '.source-link:not(:disabled), .finding-bottom button:not(:disabled)';
      const locateControl = await panel.evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});return e ? {text:e.textContent,label:e.getAttribute('aria-label')} : null})()`);
      if (!locateControl) result.locate = { status: 'N/A', reason: 'No enabled actual Find on Page control in the rendered report' };
      else {
        stage = 'locate';
        const locateStart = await panel.evaluate('globalThis.clearviewRecordedMessages.length');
        const ids = [...new Set([...scan.report.findings, ...scan.report.financialCommitments].map(item => item.clearviewId))];
        if (ids.length > limits.locateSourceIds) throw harnessError('HARNESS_EVIDENCE_LIMIT', 'Too many scanned sources for bounded Locate observation: ' + ids.length);
        result.locate = { control: locateControl, status: 'PENDING' };
        const observerStart = await sourceEvaluate(page, ({ ids, maximumEvents, maximumSources }) => {
          if (globalThis.clearviewSitesLocateObserver) throw new Error('Previous harness Locate observer remains');
          const allowed = new Set(ids), byId = new Map(), byNode = new Map(), events = [];
          let mutations = 0, overflow = false;
          for (const element of document.querySelectorAll('[data-clearview-id]')) {
            const id = element.getAttribute('data-clearview-id');
            if (!allowed.has(id)) continue;
            if (byNode.size >= maximumSources) return { limit: 'Too many matching source elements', maximumSources };
            const entry = { id, element, originalStyle: element.getAttribute('style') };
            byNode.set(element, entry);
            if (!byId.has(id)) byId.set(id, []);
            byId.get(id).push(entry);
          }
          const observer = new MutationObserver(records => {
            for (const record of records) {
              const entry = byNode.get(record.target);
              if (!entry) continue;
              mutations++;
              if (events.length >= maximumEvents) { overflow = true; observer.disconnect(); break; }
              const element = entry.element, computed = getComputedStyle(element);
              events.push({
                id: entry.id, currentId: element.getAttribute('data-clearview-id'), connected: element.isConnected,
                oldStyle: record.oldValue, style: element.getAttribute('style'),
                outlineWidth: element.style.outlineWidth, outlineStyle: element.style.outlineStyle,
                outlineColor: element.style.outlineColor, outlineOffset: element.style.outlineOffset,
                computedOutlineWidth: computed.outlineWidth, computedOutlineStyle: computed.outlineStyle, computedOutlineColor: computed.outlineColor,
                priority: element.style.getPropertyPriority('outline')
              });
            }
          });
          const contextFor = element => {
            if (element === document.body || element === document.documentElement) return { diagnosticOnly: true, contentOmittedReason: 'Full-document container' };
            const snapshot = node => {
              const computed = getComputedStyle(node), styles = {}, truncatedStyleProperties = [];
              for (const property of ['fontSize', 'textIndent', 'clip', 'clipPath', 'overflow', 'color', 'backgroundColor']) {
                const value = computed[property];
                styles[property] = value.slice(0, 512);
                if (value.length > 512) truncatedStyleProperties.push(property);
              }
              const excluded = 'input,textarea,select,option,script,style,template,[value],[contenteditable]:not([contenteditable="false"])';
              const omitted = node === document.body || node === document.documentElement ? 'Full-document container' : node.isContentEditable || node.matches(excluded) || node.querySelector(excluded) ? 'Subtree may contain form values or non-page-text content' : null;
              const text = omitted ? null : node.textContent ?? '';
              return { tag: node.tagName, styles, truncatedStyleProperties, rect: node.getBoundingClientRect().toJSON(), text: text?.slice(0, 512) ?? null, textTruncated: text !== null && text.length > 512, contentOmittedReason: omitted };
            };
            const target = snapshot(element), html = target.contentOmittedReason ? null : element.outerHTML;
            return {
              diagnosticOnly: true, target,
              outerHTML: html?.slice(0, 8192) ?? null, outerHTMLTruncated: html !== null && html.length > 8192,
              directChildCount: element.children.length, childrenTruncated: element.children.length > 8,
              children: Array.from({ length: Math.min(element.children.length, 8) }, (_, index) => ({ index, ...snapshot(element.children[index]) }))
            };
          };
          const read = (id, includeEvents = false) => {
            const entries = byId.get(id) ?? [], entry = entries[0], element = entry?.element;
            const current = id === null ? [] : [...document.querySelectorAll('[data-clearview-id]')].filter(node => node.getAttribute('data-clearview-id') === id);
            const pulseObserved = events.some(event => event.id === id && event.currentId === id && event.connected && event.outlineWidth === '3px' && event.outlineStyle === 'solid' && event.outlineColor === 'rgb(239, 68, 68)' && event.outlineOffset === '4px' && event.priority === 'important' && event.computedOutlineWidth === '3px' && event.computedOutlineStyle === 'solid' && event.computedOutlineColor === 'rgb(239, 68, 68)');
            let context;
            if (includeEvents && entries.length === 1 && current.length === 1 && current[0] === element && element.isConnected) {
              try { context = contextFor(element); }
              catch (error) { context = { diagnosticOnly: true, error: String(error) }; }
            }
            return {
              url: location.href, timeOrigin: performance.timeOrigin, requestedId: id,
              initialMatches: entries.length, currentMatches: current.length,
              sameElement: entries.length === 1 && current.length === 1 && current[0] === element && element.isConnected,
              tag: element?.tagName ?? null, currentId: element?.getAttribute('data-clearview-id') ?? null,
              originalStyle: entry?.originalStyle ?? null, finalStyle: element?.getAttribute('style') ?? null,
              styleRestored: !!entry && element.getAttribute('style') === entry.originalStyle,
              pulseObserved, mutations, overflow, events: includeEvents ? events : undefined, context
            };
          };
          globalThis.clearviewSitesLocateObserver = { read, disconnect: () => observer.disconnect() };
          for (const element of byNode.keys()) observer.observe(element, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
          return {
            url: location.href, timeOrigin: performance.timeOrigin, requestedSources: ids.length, observedNodes: byNode.size,
            missingIds: ids.filter(id => !byId.has(id)),
            duplicateIds: [...byId].filter(([, entries]) => entries.length !== 1).map(([id]) => id)
          };
        }, { ids, maximumEvents: limits.locateEvents, maximumSources: limits.locateSourceIds });
        result.locate.observerStart = observerStart;
        if (observerStart.limit) throw harnessError('HARNESS_EVIDENCE_LIMIT', observerStart.limit);
        let locate;
        try {
          await click(selector);
          locate = await until(() => panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${locateStart}).find(call => call.request.action === 'locate' && call.complete)`), 'Locate request/response');
          Object.assign(result.locate, { request: locate.request, responseOk: locate.response?.ok, code: locate.response?.code, error: locate.error ?? locate.response?.error });
          // A bound category is diagnostic-only. Keep the raw error and refusal;
          // it does not establish a cause or turn NOT_VERIFIED into success.
          const staleDiagnostic = projectLocateStale({ call: locate, scanCall, sourceTabId: result.chromeTabId });
          if (staleDiagnostic) result.locate.staleDiagnostic = staleDiagnostic;
          if (locate.error || !locate.response?.ok) {
            if (['STALE_REPORT', 'PAGE_CHANGED'].includes(locate.response?.code)) result.unverifiedReason = 'Locate returned STALE_REPORT/PAGE_CHANGED; source delta was not isolated; no rescan attempted';
            throw new Error(locate.error ?? locate.response?.error ?? 'Invalid Locate response');
          }
          assertIdentity(locate, result, scan);
          const id = locate.request.clearviewId;
          assert.ok(ids.includes(id), 'Locate ID must belong to this exact scan');
          const observeUntil = Date.now() + limits.locateObservationMs;
          while (Date.now() < observeUntil) {
            const state = await sourceEvaluate(page, id => globalThis.clearviewSitesLocateObserver?.read(id) ?? { missingObserver: true }, id);
            if (state.missingObserver || state.overflow || !state.sameElement || (state.pulseObserved && state.styleRestored)) break;
            await wait(75);
          }
        } finally {
          try {
            result.locate.observation = await sourceEvaluate(page, id => {
              const observer = globalThis.clearviewSitesLocateObserver;
              if (!observer) return { missingObserver: true, url: location.href, timeOrigin: performance.timeOrigin };
              observer.disconnect();
              const observation = observer.read(id, true);
              delete globalThis.clearviewSitesLocateObserver;
              return observation;
            }, locate?.request.clearviewId ?? null);
          } catch (error) {
            result.locate.observerReadError = errorDetails(error);
            result.unverifiedReason ??= 'Locate observation could not be retained; no retry or source edit attempted';
          }
        }
        const observed = result.locate.observation;
        if (!observed || observed.missingObserver || observed.overflow || !observed.sameElement || !observed.styleRestored || observed.url !== observerStart.url || observed.timeOrigin !== observerStart.timeOrigin) {
          result.unverifiedReason = 'Locate source or style did not remain exactly verifiable, or observation was incomplete. Public host changes and cleanup defects were not isolated; no source style was overwritten.';
          throw new Error(result.unverifiedReason);
        }
        assert.equal(observed.url, result.finalUrl);
        assert.ok(observed.pulseObserved, 'No source-bound Locate highlight was observed');
        assert.equal(observed.events.length, observed.mutations, 'Locate event history was incomplete');
        assert.equal((await workerEvaluate(worker, id => chrome.tabs.get(id), result.chromeTabId)).url, result.finalUrl);
        await sourceImage(page, resolve(directory, 'source-locate.png'));
        await panelImage(resolve(directory, 'panel-locate.png'));
        result.artifacts.sourceLocate = `site-${result.index}/source-locate.png`; result.artifacts.panelLocate = `site-${result.index}/panel-locate.png`;
        result.locate.screenshotTiming = 'After exact source-style cleanup; the pulse is evidenced by the mutation history, not this screenshot.';
        result.locate.status = 'PASS';
      }
      result.status = 'PASS';
    } catch (error) {
      if (['HARNESS_DEADLINE', 'HARNESS_EVIDENCE_LIMIT'].includes(error.code)) result.unverifiedReason ??= error.message;
      result.status = stage === 'navigation' ? 'UNAVAILABLE' : result.unverifiedReason ? 'NOT_VERIFIED' : 'FAIL';
      if (stage === 'locate' && result.locate) result.locate.status = result.status;
      result.failureStage = stage; result.error = errorDetails(error); result.finalUrl ??= page.url();
      try { await sourceImage(page, resolve(directory, 'source-at-failure.png'), 10000); result.artifacts.sourceFailure = `site-${result.index}/source-at-failure.png`; } catch (captureError) { result.sourceCaptureError = errorDetails(captureError); }
      if (stage !== 'navigation' && panel) {
        try { await panelImage(resolve(directory, 'panel-at-failure.png')); result.artifacts.panelFailure = `site-${result.index}/panel-at-failure.png`; } catch (captureError) { result.panelCaptureError = errorDetails(captureError); }
      }
    } finally {
      if (messageStart !== undefined) {
        try {
          const messages = await panel.evaluate(`globalThis.clearviewRecordedMessages.slice(${messageStart})`);
          await jsonFile(resolve(directory, 'messages.json'), messages);
          result.artifacts.messages = `site-${result.index}/messages.json`;
          result.dispatchedActions = messages.map(call => call.request.action);
          assert.ok(messages.every(call => ['scan', 'locate'].includes(call.request.action)), 'Unexpected mutation request');
        } catch (error) {
          result.status = ['HARNESS_DEADLINE', 'HARNESS_EVIDENCE_LIMIT'].includes(error.code) ? 'NOT_VERIFIED' : 'FAIL';
          result.messageEvidenceError = errorDetails(error);
        }
      }
      await jsonFile(resolve(directory, 'result.json'), result);
      console.log(JSON.stringify({ index: result.index, url: result.url, status: result.status, counts: result.counts, locate: result.locate?.status, error: result.error?.message }));
    }
  }
} catch (error) { receipt.setupError = errorDetails(error); }
finally {
  for (const close of detach) close();
  siteDeadline = Infinity;
  if (context) await bounded(() => context.close(), 'close owned Chromium', limits.closeMs, true).catch(error => { receipt.closeError = errorDetails(error); });
  try {
    receipt.distAfter = await bindings(extensionPath);
    assert.deepEqual(receipt.distAfter, receipt.distBefore, 'Frozen dist changed during verification');
    receipt.distUnchanged = true;
  } catch (error) { receipt.distUnchanged = false; receipt.distError = errorDetails(error); }
  receipt.counts = Object.fromEntries(['PASS', 'UNAVAILABLE', 'NOT_VERIFIED', 'FAIL', 'NOT_ATTEMPTED'].map(status => [status, receipt.sites.filter(site => site.status === status).length]));
  receipt.status = !receipt.setupError && !receipt.closeError && !deadlineAborted && receipt.distUnchanged && receipt.counts.PASS === urls.length ? 'PASS' : 'INCOMPLETE';
  receipt.deadlineAborted = deadlineAborted;
  receipt.evidenceBytesBeforeReceipt = { ...evidenceBytes };
  receipt.finishedAt = new Date().toISOString();
  await jsonFile(resolve(output, 'receipt.json'), receipt, true);
  console.log(JSON.stringify({ status: receipt.status, counts: receipt.counts, distUnchanged: receipt.distUnchanged, setupError: receipt.setupError?.message }));
  console.log(`Evidence: ${output}`);
}
if (receipt.status !== 'PASS') process.exitCode = 1;
