import { chromium } from '@playwright/test';
import axe from 'axe-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';

const args = process.argv.slice(2);
if (args.length > 1 || args.some(arg => !['--help-only', '--focus-only'].includes(arg))) throw new Error('Usage: extension-runtime.mjs [--help-only | --focus-only]');
const helpOnly = args[0] === '--help-only';
const focusOnly = args[0] === '--focus-only';
const scope = focusOnly ? 'focus-only' : helpOnly ? 'help-only' : 'full-runtime';
const root = resolve(import.meta.dirname, '../..');
const evidence = resolve(root, 'docs/evidence', `${focusOnly ? 'extension-focus' : helpOnly ? 'extension-help' : 'extension-runtime'}-${new Date().toISOString().replaceAll(':', '-')}`);
const work = resolve(root, focusOnly ? 'work/extension-focus' : helpOnly ? 'work/extension-help' : 'work/extension');
await mkdir(evidence, { recursive: true });
await mkdir(work, { recursive: true });
const extensionPath = resolve(root, 'apps/extension/dist');
const context = await chromium.launchPersistentContext(resolve(work, `browser-profile-${Date.now()}`), {
  channel: 'chromium', headless: true, viewport: { width: 1440, height: 1000 },
  args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=9551', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
});
const receipt = { scope, method: 'Real unpacked Chromium extension; CDP Extensions.triggerAction invokes the toolbar action. No host permission changes.', checks: [], screenshots: [] };
async function saveReceipt() {
  const checkedAt = new Date().toISOString();
  await writeFile(resolve(work, `runtime-${checkedAt.replaceAll(':', '-')}.json`), JSON.stringify({ checkedAt, ...receipt }, null, 2));
  const summary = JSON.stringify({
    checkedAt, scope, status: receipt.status, browser: receipt.browser, method: receipt.method,
    checks: receipt.checks, error: receipt.error,
    ...(focusOnly ? { focusScope: receipt.focusScope, focusCases: receipt.focusCases } : {}),
    screenshots: receipt.screenshots.filter(path => !path.includes('failure')).map(path => relative(root, path).replaceAll('\\', '/'))
  }, null, 2);
  await writeFile(resolve(evidence, 'receipt.json'), summary);
  if (receipt.status === 'PASS' && !helpOnly && !focusOnly) await writeFile(resolve(root, 'docs/evidence/extension-browser-receipt.json'), summary);
}
const contrastResultExpression = `axe.run(document,{runOnly:{type:'rule',values:['color-contrast']}}).then(result=>({
  violations:result.violations.map(rule=>({id:rule.id,nodes:rule.nodes.map(node=>({target:node.target,summary:node.failureSummary,data:node.any.map(check=>check.data)}))})),
  incomplete:result.incomplete.map(rule=>({id:rule.id,nodes:rule.nodes.map(node=>({target:node.target,data:node.any.map(check=>check.data)}))})),
  thresholds:[...new Set(result.passes.flatMap(rule=>rule.nodes.flatMap(node=>node.any.map(check=>check.data?.expectedContrastRatio))).filter(Boolean))],
  measuredPasses:result.passes.flatMap(rule=>rule.nodes.flatMap(node=>node.any.map(check=>check.data?.contrastRatio))).filter(value=>typeof value==='number').length
}))`;
let currentPanel;
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
async function attach(session, targetId) {
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: false });
  let id = 0;
  const pending = new Map();
  session.on('Target.receivedMessageFromTarget', event => {
    if (event.sessionId !== sessionId) return;
    const message = JSON.parse(event.message);
    const waiter = pending.get(message.id);
    if (waiter) {
      pending.delete(message.id);
      clearTimeout(waiter.timer);
      if (message.error) waiter.reject(new Error(message.error.message));
      else waiter.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') receipt.checks.push({ name: 'Panel runtime exception', error: message.params.exceptionDetails.text });
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const current = ++id;
    const timer = setTimeout(() => { pending.delete(current); reject(new Error(`Timed out: ${method}`)); }, 20000);
    pending.set(current, { resolve, reject, timer });
    void session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: current, method, params }) }).catch(reject);
  });
  await send('Runtime.enable');
  await send('Page.enable');
  return {
    send,
    async evaluate(expression) { const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (response.exceptionDetails) throw new Error(response.exceptionDetails.text); return response.result.value; },
    async screenshot(path) { const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(path, Buffer.from(result.data, 'base64')); receipt.screenshots.push(path); }
  };
}
async function until(callback, label) { for (let count = 0; count < 100; count++) { if (await callback()) return; await sleep(100); } throw new Error(`Timed out waiting for ${label}`); }
async function click(panel, selector) {
  const point = await panel.evaluate(`(()=>{const element=document.querySelector(${JSON.stringify(selector)});if(!element)throw Error('Missing button');element.scrollIntoView({block:'center'});const r=element.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function openReview(panel) {
  await click(panel, '.safe-button:not(.active)');
  await until(() => panel.evaluate(`document.querySelector('#change-review')?.hidden === false`), 'explicit change review');
}
async function applyReviewed(panel) {
  await openReview(panel);
  await click(panel, '.apply-button');
}
function evaluateReadingPosition(before, after) {
  const result = { passed: false, tolerancePx: 2, failures: [], anchors: [], rawScrollDelta: null };
  const fail = message => { result.failures.push(message); };
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const close = (left, right, tolerance = 0.05) => Math.abs(left - right) <= tolerance;
  const validFrame = value => value && finite(value.timeOrigin) && value.timeOrigin > 0 && finite(value.atMs) &&
    finite(value.captureAtMs) && value.captureAtMs >= 0 && value.captureAtMs <= value.atMs &&
    finite(value.scrollX) && finite(value.scrollY) && finite(value.documentHeight) && value.documentHeight > 0 &&
    finite(value.documentWidth) && value.documentWidth > 0 && Array.isArray(value.viewport) && value.viewport.length === 2 &&
    value.viewport.every(size => finite(size) && size > 0);
  if (!validFrame(before) || !validFrame(after)) {
    fail('Missing or nonfinite document, viewport, capture or scroll geometry');
    return result;
  }
  result.rawScrollDelta = { x: after.scrollX - before.scrollX, y: after.scrollY - before.scrollY };
  if (before.timeOrigin !== after.timeOrigin || before.captureAtMs !== after.captureAtMs || after.atMs < before.atMs)
    fail('Document or original capture identity changed');
  if (before.viewport.some((size, index) => size !== after.viewport[index])) fail('Viewport changed');
  if (before.anchorsAvailable !== true || after.anchorsAvailable !== true || !Array.isArray(before.anchors) ||
      !Array.isArray(after.anchors) || before.anchors.length < 1 || before.anchors.length > 3 ||
      before.anchors.length !== after.anchors.length) {
    fail('Original visible anchors are missing or their count changed');
    return result;
  }
  const rectKeys = ['top', 'bottom', 'left', 'right', 'width', 'height', 'documentTop'];
  const validRect = box => box && rectKeys.every(key => finite(box[key])) && box.width > 0 && box.height > 0 &&
    close(box.right - box.left, box.width) && close(box.bottom - box.top, box.height);
  const visible = (box, viewport) => box.bottom > 0 && box.top < viewport[1] && box.right > 0 && box.left < viewport[0];
  const sameOriginal = (left, right) => left?.connected === true && right?.connected === true &&
    left.text === right.text && rectKeys.every(key => left[key] === right[key]);
  const ids = new Set();
  for (let index = 0; index < before.anchors.length; index++) {
    const prior = before.anchors[index], current = after.anchors[index];
    const label = 'Anchor ' + index + ': ';
    if (!prior || !current || prior.anchorId !== 'anchor-' + index || current.anchorId !== prior.anchorId ||
        ids.has(prior.anchorId) || typeof prior.selector !== 'string' || !prior.selector ||
        prior.selector !== current.selector) {
      fail(label + 'retained node identity changed');
      continue;
    }
    ids.add(prior.anchorId);
    const original = prior.before, initial = prior.after, final = current.after;
    if (!validRect(original) || !validRect(initial) || !validRect(current.before) || !validRect(final)) {
      fail(label + 'missing, nonfinite or incoherent rectangle');
      continue;
    }
    if (!sameOriginal(original, current.before)) fail(label + 'original capture was replaced');
    if (original.connected !== true || initial.connected !== true || final.connected !== true)
      fail(label + 'original node is disconnected');
    if (typeof original.text !== 'string' || !original.text.trim() || initial.text !== original.text || final.text !== original.text)
      fail(label + 'original readable text changed or is empty');
    if (!visible(original, before.viewport) || !visible(initial, before.viewport) || !visible(final, after.viewport))
      fail(label + 'original or final node is not visible');
    if (!close(initial.documentTop, initial.top + before.scrollY) || !close(final.documentTop, final.top + after.scrollY))
      fail(label + 'document and viewport coordinates disagree');
    const delta = Object.fromEntries(rectKeys.map(key => [key, final[key] - initial[key]]));
    const vertical = Math.max(...['top', 'bottom', 'height'].map(key => Math.abs(delta[key])));
    const horizontal = Math.max(...['left', 'right', 'width'].map(key => Math.abs(delta[key])));
    result.anchors.push({ anchorId: prior.anchorId, selector: prior.selector, text: original.text, delta,
      maxVerticalDisplacementPx: vertical, maxHorizontalDisplacementPx: horizontal });
    if (vertical > result.tolerancePx || horizontal > result.tolerancePx)
      fail(label + 'visible rectangle moved or changed by more than 2px');
  }
  result.passed = result.failures.length === 0;
  return result;
}

async function runFocusCases(panel, page, extensionId, sourceTabId) {
  receipt.focusCases = [];
  receipt.focusScope = 'Native disabled-control focus and input; genuine Scan replies; injected one-shot pre-dispatch lookup rejection. Not a Chrome outage reproduction or timeout test.';
  const readSource = () => page.evaluate(() => ({
    url: location.href, timeOrigin: performance.timeOrigin, events: globalThis.cvFocusSourceEvents,
    fields: [...document.querySelectorAll('input,[data-charge],[data-receipt-total],[data-clickable]')].map(node => ({
      text: node.textContent, checked: node instanceof HTMLInputElement ? node.checked : null,
      value: node instanceof HTMLInputElement ? node.value : null,
      attributes: [...node.attributes].filter(attribute => attribute.name !== 'data-clearview-id').map(attribute => [attribute.name, attribute.value]),
    })),
    charges: document.querySelectorAll('[data-charge]').length, totals: document.querySelectorAll('[data-receipt-total]').length,
    badges: document.querySelectorAll('[data-clearview-badge]').length,
  }));
  const readReport = () => panel.evaluate("({heading:document.querySelector('#summary-title')?.textContent,totals:[...document.querySelectorAll('.totals strong')].map(node=>node.textContent),operation:document.querySelector('.operation-result')?.textContent,applied:!!document.querySelector('.safe-button.active'),choices:[...document.querySelectorAll('#change-review input')].map(node=>({id:node.id,checked:node.checked}))})");
  async function key(name) {
    const code = { Enter: 13, Tab: 9, PageDown: 34 }[name];
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code,
      ...(name === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}) });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
  }
  async function settle() {
    await sleep(200);
    let previous, stable = 0;
    await until(async () => {
      const value = await panel.evaluate('JSON.stringify([scrollX,scrollY])');
      stable = value === previous ? stable + 1 : 0;
      previous = value;
      return stable >= 2;
    }, 'native viewport settled');
  }
  async function installHook(lookup) {
    await panel.evaluate('(' + function (lookup, sourceId) {
      if (globalThis.cvFocusProbe) throw Error('Previous focus hook was not cleaned up');
      const original = { send: chrome.tabs.sendMessage, query: chrome.tabs.query, get: chrome.tabs.get, execute: chrome.scripting.executeScript };
      let scanArmed = false, lookupArmed = false, heldScan, heldLookup, restored = false;
      const probe = { messages: [], injections: [], lookups: [], inputs: [], inputOverflow: false, trigger: null, keptFocus: null, anchors: [], anchorCaptureAtMs: null };
      const observedEvents = ['keydown', 'keyup', 'wheel', 'focusin', 'focusout'];
      const input = event => {
        if (probe.inputs.length >= 64) { probe.inputOverflow = true; return; }
        probe.inputs.push({ type: event.type, key: event.key, deltaY: event.deltaY, trusted: event.isTrusted,
          atMs: performance.now(), timeOrigin: performance.timeOrigin, targetTag: event.target?.tagName, targetId: event.target?.id,
          targetIsTrigger: event.target === probe.trigger, targetIsBody: event.target === document.body || event.target === document.documentElement,
          activeTag: document.activeElement?.tagName, documentFocused: document.hasFocus() });
      };
      for (const name of observedEvents) document.addEventListener(name, input, true);
      chrome.tabs.sendMessage = async function (...args) {
        const hold = scanArmed && args[1]?.action === 'scan';
        if (hold) scanArmed = false;
        const item = { tabId: args[0], action: args[1]?.action, documentToken: args[1]?.documentToken, reportId: args[1]?.reportId };
        probe.messages.push(item);
        const response = await Reflect.apply(original.send, this, args);
        item.reply = { ok: response?.ok, code: response?.code, reportId: response?.reportId, documentToken: response?.documentToken,
          source: response?.url, safeModeActive: response?.report?.safeModeActive };
        if (hold && !restored) return new Promise(resolve => { heldScan = { response, resolve, atMs: performance.now() }; });
        return response;
      };
      chrome.scripting.executeScript = function (...args) {
        probe.injections.push(args[0]?.target?.tabId);
        return Reflect.apply(original.execute, this, args);
      };
      for (const method of ['query', 'get']) chrome.tabs[method] = function (...args) {
        const relevant = method === lookup && (method === 'get' ? args[0] === sourceId : args[0]?.active === true && args[0]?.currentWindow === true);
        if (lookupArmed && relevant) {
          lookupArmed = false;
          probe.lookups.push({ method, args, atMs: performance.now() });
          return new Promise((_resolve, reject) => { heldLookup = { reject, atMs: performance.now() }; });
        }
        return Reflect.apply(original[method], this, args);
      };
      probe.arm = kind => {
        if (scanArmed || lookupArmed || heldScan || heldLookup) throw Error('Already holding an operation');
        probe.messages.length = 0; probe.injections.length = 0; probe.inputs.length = 0;
        probe.inputOverflow = false; probe.armedAtMs = performance.now(); probe.anchors = []; probe.anchorCaptureAtMs = null;
        scanArmed = kind === 'scan'; lookupArmed = kind === 'lookup';
      };
      probe.ready = kind => !!(kind === 'scan' ? heldScan : heldLookup);
      probe.finish = kind => {
        if (kind === 'scan') {
          if (!heldScan) throw Error('No genuine Scan reply held');
          const value = heldScan; heldScan = null; value.resolve(value.response);
        } else {
          if (!heldLookup) throw Error('No lookup held');
          const value = heldLookup; heldLookup = null; value.reject(Error('Injected initial lookup rejection before dispatch.'));
        }
      };
      probe.snapshot = () => {
        const active = document.activeElement;
        return { tag: active?.tagName, id: active?.id, className: active?.className, body: active === document.body || active === document.documentElement,
          triggerFocused: active === probe.trigger, triggerConnected: !!probe.trigger?.isConnected, triggerDisabled: !!probe.trigger?.disabled,
          sameAttention: active === probe.keptFocus, summaryFocused: active === document.querySelector('#summary-title'),
          scrollX, scrollY, viewport: [innerWidth, innerHeight], documentFocused: document.hasFocus(),
          busy: !!document.querySelector('main .scan-button:disabled'), error: document.querySelector('.error')?.textContent ?? null,
          atMs: performance.now(), timeOrigin: performance.timeOrigin, armedAtMs: probe.armedAtMs,
          heldScan: !!heldScan, heldLookup: !!heldLookup, heldAtMs: heldScan?.atMs ?? heldLookup?.atMs ?? null,
          messages: probe.messages, injections: probe.injections, lookups: probe.lookups, inputs: probe.inputs, inputOverflow: probe.inputOverflow };
      };
      const geometry = node => {
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        return { connected: node.isConnected, text: node.textContent, top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
          width: rect.width, height: rect.height, documentTop: rect.top + scrollY };
      };
      probe.captureAnchors = () => {
        if (probe.anchorCaptureAtMs !== null) throw Error('Original reading anchors must not be recaptured');
        probe.anchorCaptureAtMs = performance.now();
        // Keep the same node references across completion. Do not scroll or replace
        // a missing/changed anchor to manufacture apparent reading-position stability.
        const selectors = ['.summary-card .review-summary dt'];
        if (!document.querySelector('.recovery-scan')) selectors.push('.summary-card .safe-button span',
          '.summary-card .action-scope', '.summary-card .first-step', '#summary-title', '.summary-card > p:first-of-type');
        const seen = new Set();
        probe.anchors = [];
        for (const selector of selectors) for (const node of document.querySelectorAll(selector)) {
          if (seen.has(node) || probe.anchors.length >= 3) continue;
          seen.add(node);
          const before = geometry(node);
          if (before.width > 0 && before.height > 0 && before.bottom > 0 && before.top < innerHeight &&
              before.right > 0 && before.left < innerWidth) probe.anchors.push({ node, anchorId: 'anchor-' + probe.anchors.length, selector, before });
        }
        return probe.geometry();
      };
      probe.geometry = () => ({
        atMs: performance.now(), timeOrigin: performance.timeOrigin, scrollX, scrollY, viewport: [innerWidth, innerHeight],
        documentHeight: document.documentElement.scrollHeight, documentWidth: document.documentElement.scrollWidth,
        captureAtMs: probe.anchorCaptureAtMs, anchorsAvailable: probe.anchors.length > 0,
        anchors: probe.anchors.map(({ node, anchorId, selector, before }) => {
          const after = geometry(node);
          return { anchorId, selector, before, after, textUnchanged: before.text === after.text,
            viewportTopDelta: after.top - before.top, documentTopDelta: after.documentTop - before.documentTop };
        }),
        notice: geometry(document.querySelector('.notice')), snapshot: geometry(document.querySelector('.scan-snapshot')),
        summary: geometry(document.querySelector('.summary-card')),
      });
      probe.restore = () => {
        restored = true; scanArmed = false; lookupArmed = false;
        chrome.tabs.sendMessage = original.send; chrome.tabs.query = original.query; chrome.tabs.get = original.get;
        chrome.scripting.executeScript = original.execute;
        for (const name of observedEvents) document.removeEventListener(name, input, true);
        if (heldScan) { const value = heldScan; heldScan = null; value.resolve(value.response); }
        if (heldLookup) { const value = heldLookup; heldLookup = null; value.reject(Error('Injected lookup cleanup before dispatch.')); }
        delete globalThis.cvFocusProbe;
      };
      globalThis.cvFocusProbe = probe;
    }.toString() + ')(' + JSON.stringify(lookup) + ',' + sourceTabId + ')');
  }
  async function setup(lookup, width) {
    await page.reload({ waitUntil: 'load' });
    await page.locator('input[type=checkbox]').waitFor();
    await page.evaluate(() => {
      globalThis.cvFocusSourceEvents = [];
      for (const name of ['input', 'change', 'submit']) document.addEventListener(name, event => {
        globalThis.cvFocusSourceEvents.push({ type: name, name: event.target?.getAttribute('name') });
      }, true);
    });
    const previousDocument = await panel.evaluate('performance.timeOrigin');
    await panel.send('Page.navigate', { url: 'chrome-extension://' + extensionId + '/index.html' + (lookup === 'get' ? '?targetTabId=' + sourceTabId : '') });
    await until(() => panel.evaluate("performance.timeOrigin!==" + previousDocument + " && document.readyState==='complete' && !!document.querySelector('main .scan-button:not(:disabled)')").catch(() => false), 'fresh inspector document ready');
    await panel.evaluate('document.fonts.ready');
    await panel.send('Emulation.setDeviceMetricsOverride', { width, height: 568, deviceScaleFactor: 1, mobile: false });
    await installHook(lookup);
    await click(panel, 'main .scan-button:not(.recovery-scan)');
    await until(() => panel.evaluate("!!document.querySelector('.safe-button:not(:disabled)') && !document.querySelector('.error')"), 'genuine seed report');
    const seed = await panel.evaluate("cvFocusProbe.messages.find(item=>item.action==='scan')");
    if (!seed?.reply?.ok || !seed.reply.documentToken || !seed.reply.reportId || seed.tabId !== sourceTabId) throw Error('A genuine source-bound report is required');
    const report = await readReport(), source = await readSource();
    if (JSON.stringify(report.totals) !== JSON.stringify(['$334.00', '$29.99']) || source.charges !== 3 || source.totals !== 2) throw Error('Genuine seed must identify the known medical amounts and all three charges/two source totals.');
    return { ...seed, totals: report.totals, sourceChargeCount: source.charges, sourceTotalCount: source.totals };
  }
  async function begin(selector, kind, record) {
    await panel.evaluate('cvFocusProbe.arm(' + JSON.stringify(kind) + ')');
    record.initiation = await panel.evaluate('(()=>{const p=cvFocusProbe;p.trigger=document.querySelector(' + JSON.stringify(selector) + ");if(!p.trigger||p.trigger.disabled)throw Error('Trigger unavailable');p.trigger.focus();return {timeOrigin:performance.timeOrigin,atMs:performance.now(),documentFocused:document.hasFocus(),triggerFocused:document.activeElement===p.trigger,tag:document.activeElement?.tagName,triggerDisabled:p.trigger.disabled};})()");
    if (!record.initiation.documentFocused || !record.initiation.triggerFocused) throw Object.assign(Error('Native trigger initiation requires an actually focused panel document.'), { code: 'NATIVE_SETUP_UNMET' });
    await key('Enter');
    await until(() => panel.evaluate('cvFocusProbe.ready(' + JSON.stringify(kind) + ') && cvFocusProbe.trigger.disabled'), 'held operation with disabled native trigger');
    const observation = record.bodyObservation = { intervalMs: 50, limitMs: 1000, samples: [] };
    const started = performance.now();
    // Observe native lifecycle progress only. No focus, blur, input, layout write,
    // command retry or promise release is allowed inside this bounded window.
    while (true) {
      const state = await panel.evaluate('cvFocusProbe.snapshot()');
      observation.samples.push(state);
      observation.elapsedMs = performance.now() - started;
      const unexpectedAttention = state.inputs.some(event =>
        event.type === 'wheel' || (['keydown', 'keyup'].includes(event.type) && event.key !== 'Enter') ||
        (event.type === 'focusin' && !event.targetIsTrigger && !event.targetIsBody));
      if (!state.documentFocused || !state.triggerConnected || !state.triggerDisabled || !state.busy ||
          state.timeOrigin !== record.initiation.timeOrigin || !(kind === 'scan' ? state.heldScan : state.heldLookup) ||
          state.inputOverflow || unexpectedAttention || (!state.body && !state.triggerFocused)) {
        throw Object.assign(Error('Native disabled-trigger observation lost its original request/document/attention.'), { code: 'NATIVE_SETUP_UNMET' });
      }
      if (state.body && observation.elapsedMs <= observation.limitMs) return state;
      if (observation.elapsedMs >= observation.limitMs) break;
      await sleep(Math.min(observation.intervalMs, observation.limitMs - observation.elapsedMs));
    }
    throw Object.assign(Error('Native disabled-trigger BODY focus was not observed within 1000ms.'), { code: 'NATIVE_SETUP_UNMET' });
  }
  async function moveAttention(movement) {
    if (movement === 'Tab' || movement === 'PageDown') {
      await key(movement);
      await until(() => panel.evaluate("cvFocusProbe.inputs.some(event=>event.type==='keydown'&&event.key===" + JSON.stringify(movement) + "&&event.trusted)"), 'trusted navigation key');
    } else if (movement === 'wheel' || movement === 'zero-wheel') {
      const point = await panel.evaluate('({x:innerWidth-24,y:Math.min(240,innerHeight-24)})');
      await panel.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...point, deltaX: 0, deltaY: movement === 'wheel' ? 240 : 0 });
      await until(() => panel.evaluate("cvFocusProbe.inputs.some(event=>event.type==='wheel'&&event.trusted)"), 'trusted wheel delivery');
    }
    await settle();
    return panel.evaluate('(()=>{cvFocusProbe.keptFocus=document.activeElement;return cvFocusProbe.snapshot();})()');
  }
  function check(record, name, condition) {
    record.assertions.push({ name, passed: !!condition });
    if (!condition) throw Error(name);
  }
  async function runCase(name, operation) {
    const record = { name, status: 'RUNNING', assertions: [] };
    receipt.focusCases.push(record);
    try { await operation(record); record.status = 'PASS'; }
    catch (error) {
      record.status = 'FAIL'; record.error = error.message; record.failureKind = error.code ?? 'ASSERTION_OR_RUNTIME';
      record.failureState = await panel.evaluate('globalThis.cvFocusProbe?.snapshot()').catch(() => null);
    } finally {
      try { await panel.screenshot(resolve(evidence, name + '.png')); }
      catch (error) { record.status = 'FAIL'; record.screenshotError = error.message; }
      try {
        await panel.evaluate('globalThis.cvFocusProbe?.restore()');
        record.cleanup = await panel.evaluate('typeof globalThis.cvFocusProbe==="undefined"');
        if (!record.cleanup) throw Error('Hook cleanup did not complete');
      } catch (error) { record.status = 'FAIL'; record.cleanupError = error.message; }
    }
    console.log(JSON.stringify({ focusCase: name, status: record.status, error: record.error }));
    await saveReceipt();
  }
  for (const trigger of ['scan', 'rescan']) for (const movement of ['retained', 'zero-wheel', 'wheel', 'PageDown']) {
    await runCase(trigger + '-' + movement, async record => {
      record.seed = await setup('query', movement === 'retained' ? 620 : movement === 'PageDown' ? 420 : 320);
      if (trigger === 'rescan') {
        // Real source drift yields a real STALE_REPORT refusal. No response is fabricated.
        await page.locator('[data-testid="facility-fee"]').evaluate(node => { node.textContent = 'Administrative Facility Fee: $149.01'; });
        await click(panel, '.source-link');
        await until(() => panel.evaluate("!!document.querySelector('.recovery-scan:not(:disabled)')"), 'genuine stale report recovery control');
        record.staleReply = await panel.evaluate("cvFocusProbe.messages.find(item=>item.action==='locate')");
        check(record, 'Real Locate refused the changed source', record.staleReply?.reply?.ok === false && record.staleReply.reply.code === 'STALE_REPORT');
      }
      record.sourceBefore = await readSource();
      record.disabled = await begin(trigger === 'rescan' ? '.recovery-scan' : 'main .scan-button:not(.recovery-scan)', 'scan', record);
      record.beforeRelease = await moveAttention(movement);
      const cancelled = movement === 'wheel' || movement === 'PageDown';
      if (cancelled) {
        record.geometryBefore = await panel.evaluate('cvFocusProbe.captureAnchors()');
        record.preReleaseScreenshot = resolve(evidence, record.name + '-before-release.png');
        await panel.screenshot(record.preReleaseScreenshot);
        record.afterPreReleaseCapture = await panel.evaluate('cvFocusProbe.snapshot()');
      }
      check(record, 'Scrolling leaves native BODY focus', !cancelled || record.beforeRelease.body);
      check(record, 'Nonzero native input actually scrolls', !cancelled || record.beforeRelease.scrollY > record.disabled.scrollY + 1);
      await panel.evaluate("cvFocusProbe.finish('scan')");
      await until(() => panel.evaluate("!!document.querySelector('.safe-button:not(:disabled)') && !document.querySelector('.error') && !document.querySelector('.recovery-scan')"), 'held genuine scan completes');
      await settle();
      record.after = await panel.evaluate('cvFocusProbe.snapshot()');
      if (cancelled) record.geometryAfter = await panel.evaluate('cvFocusProbe.geometry()');
      record.sourceAfter = await readSource();
      check(record, 'Focus respects current attention', cancelled ? record.after.sameAttention && record.after.body : record.after.summaryFocused);
      check(record, 'Exactly one genuine Scan and no page-change command', record.after.messages.length === 1 && record.after.messages[0].action === 'scan' && record.after.messages[0].reply?.ok === true);
      check(record, 'Scan preserves source choices, totals and repair state', JSON.stringify(record.sourceAfter) === JSON.stringify(record.sourceBefore));
      if (cancelled) {
        record.readingPosition = evaluateReadingPosition(record.geometryBefore, record.geometryAfter);
        check(record, 'Cancelled recovery preserves the same visible reading anchors', record.readingPosition.passed);
      }
    });
  }
  for (const action of ['apply', 'revert']) for (const lookup of ['query', 'get']) for (const movement of ['retained', 'Tab', 'wheel', 'source']) {
    await runCase(action + '-' + lookup + '-' + movement, async record => {
      record.seed = await setup(lookup, 420);
      await openReview(panel);
      const choices = await panel.evaluate("({financial:[...document.querySelectorAll('[data-rule=\"DP-001\"] input')].map(node=>node.checked),selected:[...document.querySelectorAll('#change-review input:checked')].length})");
      check(record, 'Financial removals stay default-off; readability choices exist', choices.financial.length > 0 && choices.financial.every(value => !value) && choices.selected > 0);
      if (action === 'revert') {
        await click(panel, '.apply-button');
        await until(() => panel.evaluate("!!document.querySelector('.safe-button.active:not(:disabled)')"), 'explicitly reviewed readability Apply');
        record.restoreSetup = await panel.evaluate("cvFocusProbe.messages.find(item=>item.action==='apply')");
        check(record, 'Restore setup used a genuine successful Apply', record.restoreSetup?.reply?.ok === true && record.restoreSetup.reply.safeModeActive === true);
        check(record, 'Restore setup kept the source add-on selected', await page.locator('input[type=checkbox]').isChecked());
      }
      record.sourceBefore = await readSource();
      record.reportBefore = await readReport();
      record.disabled = await begin(action === 'apply' ? '.apply-button' : '.safe-button.active', 'lookup', record);
      if (movement === 'source') {
        await page.reload({ waitUntil: 'load' });
        await until(() => panel.evaluate("!cvFocusProbe.trigger.isConnected && !document.querySelector('#summary-title') && !!document.querySelector('main .scan-button:not(:disabled)')"), 'real source navigation invalidates the report');
        record.sourceAfterNavigation = await readSource();
      }
      record.beforeRelease = await moveAttention(movement);
      check(record, 'Tab moves to another connected control', movement !== 'Tab' || !record.beforeRelease.body && !record.beforeRelease.triggerFocused);
      await panel.evaluate("cvFocusProbe.finish('lookup')");
      if (movement !== 'source') await until(() => panel.evaluate("!!document.querySelector('.error') && !cvFocusProbe.trigger.disabled"), 'known initial lookup error');
      await settle();
      record.after = await panel.evaluate('cvFocusProbe.snapshot()');
      record.reportAfter = await readReport();
      record.sourceAfter = await readSource();
      check(record, 'One initial lookup was rejected without dispatch or injection', record.after.lookups.length === 1 && record.after.lookups[0].method === lookup && record.after.messages.length === 0 && record.after.injections.length === 0);
      if (movement === 'source') {
        check(record, 'Late rejection cannot restore the old trigger or report', !record.after.triggerConnected && !record.after.triggerFocused && !record.reportAfter.heading && !record.after.error);
        check(record, 'Late rejection leaves the new source unchanged', JSON.stringify(record.sourceAfter) === JSON.stringify(record.sourceAfterNavigation));
      } else {
        check(record, 'Lookup error remains visible', !!record.after.error?.includes(lookup === 'get' ? 'could not reach the original page' : 'Injected initial lookup rejection'));
        check(record, 'Exact original trigger recovers only with retained attention', movement === 'retained'
          ? record.after.triggerFocused && record.after.triggerConnected && !record.after.triggerDisabled
          : record.after.sameAttention && !record.after.triggerFocused);
        check(record, 'Failed lookup preserves review choices, totals and applied record', JSON.stringify(record.reportAfter) === JSON.stringify(record.reportBefore));
        check(record, 'Failed lookup leaves the source unchanged', JSON.stringify(record.sourceAfter) === JSON.stringify(record.sourceBefore));
      }
    });
  }
  const failures = receipt.focusCases.filter(record => record.status !== 'PASS');
  receipt.checks.push({ name: 'Focused native cases', total: receipt.focusCases.length, failed: failures.length, passed: failures.length === 0 });
  if (failures.length) throw Error(failures.length + ' focused native cases failed; every case and cleanup is recorded.');
  if (receipt.checks.some(check => check.name === 'Panel runtime exception')) throw Error('Panel runtime exception during focused native cases.');
}

async function runRuntime() {
try {
  const browser = context.browser();
  const browserSession = await browser.newBrowserCDPSession();
  const info = await browserSession.send('Browser.getVersion');
  receipt.browser = info.product;
  const extensions = await browserSession.send('Extensions.getExtensions');
  receipt.extensions = extensions.extensions;
  const extension = extensions.extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('The unpacked extension was not loaded.');
  const worker = context.serviceWorkers().find(item => item.url().includes(extension.id)) ?? await context.waitForEvent('serviceworker');
  await worker.evaluate(() => chrome.action.onClicked.addListener(tab => { globalThis.clearviewTestActionTab = tab; }));
  const page = context.pages()[0] ?? await context.newPage();
  await page.goto('http://127.0.0.1:4173/?standalone=medical');
  await page.locator('input[type=checkbox]').waitFor();
  const pageSession = await context.newCDPSession(page);
  const { targetInfo } = await pageSession.send('Target.getTargetInfo');
  const beforeAccess = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['contentScript.js'] }); return { denied: false }; }
    catch (error) { return { denied: true, error: error.message }; }
  });
  receipt.checks.push({ name: 'No page access before toolbar action', ...beforeAccess });
  if (!beforeAccess.denied) throw new Error('Unexpected page access before toolbar action.');
  const tabTargets = await browserSession.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
  const tabTarget = tabTargets.targetInfos.find(item => item.url === page.url()) ?? tabTargets.targetInfos[0];
  await browserSession.send('Extensions.triggerAction', { id: extension.id, targetId: tabTarget?.targetId ?? targetInfo.targetId });
  await new Promise(resolve => setTimeout(resolve, 700));
  const targets = await browserSession.send('Target.getTargets');
  receipt.targetsAfterAction = targets.targetInfos.map(item => ({ id: item.targetId, type: item.type, url: item.url }));
  receipt.pagesAfterAction = context.pages().map(item => item.url());
  const panelTarget = targets.targetInfos.find(item => item.url === `chrome-extension://${extension.id}/index.html`);
  if (!panelTarget) throw new Error('Toolbar action did not create the sidepanel.');
  const panel = await attach(browserSession, panelTarget.targetId);
  currentPanel = panel;
  receipt.afterActionAccess = await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    try { await chrome.scripting.executeScript({ target: { tabId: tabs[0].id }, files: ['contentScript.js'] }); return { tabs, permitted: true, actionTab: globalThis.clearviewTestActionTab }; }
    catch (error) { return { tabs, permitted: false, error: error.message, actionTab: globalThis.clearviewTestActionTab }; }
  });
  receipt.panelTabs = await panel.evaluate('chrome.tabs.query({active:true,currentWindow:true})');
  await until(() => panel.evaluate(`Boolean(document.querySelector('.scan-button:not(:disabled)'))`), 'panel ready');
  await panel.evaluate('document.fonts.ready');
  // This branch must precede help-only's early return and the full-runtime path.
  if (focusOnly) {
    const sourceTabId = receipt.afterActionAccess.actionTab?.id;
    if (!Number.isInteger(sourceTabId) || !receipt.afterActionAccess.permitted) throw Error('Focused native cases require genuine toolbar-granted source access.');
    await runFocusCases(panel, page, extension.id, sourceTabId);
    receipt.status = 'PASS';
    await saveReceipt();
    return;
  }
  let helpSourceBefore;
  if (helpOnly) {
    helpSourceBefore = await page.evaluate(() => ({ url: location.href, timeOrigin: performance.timeOrigin,
      sourceIds: document.querySelectorAll('[data-clearview-id]').length, badges: document.querySelectorAll('[data-clearview-badge]').length,
      checked: document.querySelector('input[type=checkbox]').checked, label: document.querySelector('input[placeholder]').getAttribute('aria-label') }));
    if (helpSourceBefore.sourceIds || helpSourceBefore.badges) throw new Error('Help-only scope requires an unscanned source.');
    await panel.evaluate(`(() => {
      const original=chrome.tabs.sendMessage;
      globalThis.clearviewHelpMessages={actions:[],overflow:false};
      chrome.tabs.sendMessage=function(...args) {
        if(clearviewHelpMessages.actions.length<32)clearviewHelpMessages.actions.push(args[1]?.action??null);else clearviewHelpMessages.overflow=true;
        return Reflect.apply(original,this,args);
      };
    })()`);
  }
  await panel.evaluate(axe.source);
  // The product requires 7:1 for all panel text, including large headings.
  await panel.evaluate(`axe.configure({checks:[{id:'color-contrast',options:{ignoreUnicode:true,ignoreLength:false,ignorePseudo:false,boldValue:700,boldTextPt:14,largeTextPt:18,contrastRatio:{normal:{expected:7},large:{expected:7}},pseudoSizeThreshold:.25,shadowOutlineEmMax:.1,textStrokeEmMin:.03}}]})`);
  const thresholdControls = await panel.evaluate(`(async()=>{
    const controls=[];
    for(const sample of [{label:'normal below7',color:'#666666',size:16,bold:false},{label:'large below7',color:'#666666',size:28,bold:true},{label:'high contrast',color:'#111827',size:16,bold:false}]){
      const node=document.createElement('div');
      node.style.cssText='position:relative;padding:12px;background:#fff;color:'+sample.color+';font-size:'+sample.size+'px;font-weight:'+(sample.bold?700:400);
      node.textContent='Contrast threshold verification sample';document.body.append(node);
      try{
        const result=await axe.run(node,{runOnly:{type:'rule',values:['color-contrast']}});
        controls.push({label:sample.label,violations:result.violations.length,incomplete:result.incomplete.length,data:[...result.violations,...result.passes].flatMap(rule=>rule.nodes.flatMap(item=>item.any.map(check=>check.data))).filter(Boolean)});
      }finally{node.remove()}
    }
    return controls;
  })()`);
  if(thresholdControls.some((control,index)=>control.incomplete || control.violations !== (index<2?1:0) || !control.data.some(data=>data.expectedContrastRatio==='7:1'))) throw new Error(`7:1 threshold controls failed: ${JSON.stringify(thresholdControls)}`);
  receipt.checks.push({name:'Contrast threshold validated by normal/large 5.74:1 failures and a high-contrast control',controls:thresholdControls,passed:true});
  const initialContrast = await panel.evaluate(contrastResultExpression);
  receipt.checks.push({ name: 'Initial instructions text contrast at 7:1 threshold', ...initialContrast });
  if (initialContrast.violations.length || initialContrast.incomplete.length || initialContrast.thresholds.join() !== '7:1') throw new Error('Initial instructions need contrast review.');
  for (const width of [320, 420, 620]) {
    await panel.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await panel.evaluate('window.scrollTo(0,0)');
    if (await panel.evaluate(`document.querySelector('.how-to-help').open`)) throw new Error('Initial panel capture requires closed help.');
    await panel.screenshot(resolve(evidence, `extension-panel-initial-${width}.png`));
    await panel.evaluate("document.querySelector('.scan-button').focus()");
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    const helpKeyboardFocus = await panel.evaluate(`(() => {
      const summary=document.querySelector('.how-to-help summary'), style=getComputedStyle(summary), box=summary.getBoundingClientRect();
      return {focused:document.activeElement===summary,outlineWidth:style.outlineWidth,outlineStyle:style.outlineStyle,width:box.width,height:box.height};
    })()`);
    if (!helpKeyboardFocus.focused || helpKeyboardFocus.outlineWidth !== '3px' || helpKeyboardFocus.outlineStyle !== 'solid' || helpKeyboardFocus.width < 44 || helpKeyboardFocus.height < 44) throw new Error('Tab must reach visible, usable Help: ' + JSON.stringify(helpKeyboardFocus));
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await until(() => panel.evaluate(`document.querySelector('.how-to-help').open`), 'help opened by keyboard');
    const buildLabel = await panel.evaluate(`(() => { const node=document.querySelector('[data-testid="installed-build-id"]'); const range=document.createRange(); range.selectNodeContents(node); const boxes=[...range.getClientRects()]; return {text:node.textContent,versionName:chrome.runtime.getManifest().version_name,font:parseFloat(getComputedStyle(node).fontSize),lines:boxes.length,inside:boxes.every(box=>box.left>=0&&box.right<=document.documentElement.clientWidth)}; })()`);
    if (!/^cv-[a-f0-9]{16}$/.test(buildLabel.text) || !buildLabel.versionName.endsWith(`(${buildLabel.text})`) || buildLabel.font < 14 || buildLabel.lines !== 1 || !buildLabel.inside) throw new Error('Installed build identifier must match the running manifest and fit: ' + JSON.stringify(buildLabel));
    receipt.checks.push({name:`Installed build matches the running manifest and stays together at ${width}px`,...buildLabel,passed:true});
    const helpLayout = await panel.evaluate(`({open:document.querySelector('.how-to-help').open,viewport:innerWidth,content:document.documentElement.scrollWidth,font:parseFloat(getComputedStyle(document.querySelector('.help-content p')).fontSize),report:!!document.querySelector('.summary-card')})`);
    const helpContrast = await panel.evaluate(contrastResultExpression);
    if (!helpLayout.open || helpLayout.content > helpLayout.viewport || helpLayout.font < 16 || helpLayout.report || helpContrast.violations.length || helpContrast.incomplete.length) throw new Error('First-use help failed: ' + JSON.stringify({helpLayout,helpContrast}));
    const helpCheck = {name:`Expanded first-use help at ${width}px fits, uses16px text, passes7:1 and does not scan`,...helpLayout,...helpContrast,keyboardFocus:helpKeyboardFocus,keyboardClosed:false,passed:false};
    receipt.checks.push(helpCheck);
    await panel.screenshot(resolve(evidence, `extension-help-${width}.png`));
    await panel.evaluate(`document.querySelector('.help-content .installed-build').scrollIntoView({block:'center'})`);
    const supportDetails = await panel.evaluate(`(() => {
      const paragraph=document.querySelector('.help-content .installed-build'), id=paragraph.querySelector('[data-testid="installed-build-id"]');
      const range=document.createRange(); range.selectNodeContents(paragraph);
      const textBoxes=[...range.getClientRects()].map(box=>box.toJSON());
      const paragraphBox=paragraph.getBoundingClientRect().toJSON(), idBox=id.getBoundingClientRect().toJSON();
      const viewport={width:document.documentElement.clientWidth,height:innerHeight}, scroll={x:scrollX,y:scrollY};
      const inside=box=>[box.left,box.right,box.top,box.bottom,box.width,box.height].every(Number.isFinite)&&box.width>0&&box.height>0&&box.left>=0&&box.right<=viewport.width&&box.top>=0&&box.bottom<=viewport.height;
      return {paragraph:paragraphBox,id:idBox,textBoxes,viewport,scroll,text:id.textContent,open:document.querySelector('.how-to-help').open,report:!!document.querySelector('.summary-card'),fullyInside:inside(paragraphBox)&&inside(idBox)&&textBoxes.length>0&&textBoxes.every(inside)};
    })()`);
    if (!supportDetails.open || !supportDetails.fullyInside || supportDetails.text !== buildLabel.text || supportDetails.report) throw new Error('Scrolled support details must be fully visible without scanning: ' + JSON.stringify(supportDetails));
    receipt.checks.push({name:`Support build paragraph and identifier are fully inside the scrolled ${width}px viewport`,...supportDetails,passed:true});
    await panel.screenshot(resolve(evidence, `extension-support-details-${width}.png`));
    if (!await panel.evaluate("document.activeElement?.matches('.how-to-help summary')")) throw new Error('Help lost keyboard focus during its reading checks.');
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await until(() => panel.evaluate(`!document.querySelector('.how-to-help').open`), 'help closed by keyboard');
    helpCheck.keyboardClosed = true;
    helpCheck.passed = true;
    await panel.evaluate('window.scrollTo(0,0)');
    await until(() => panel.evaluate('scrollX===0 && scrollY===0'), 'initial panel scroll position restored');
  }
  if (helpOnly) {
    const messages = await panel.evaluate('clearviewHelpMessages');
    const ui = await panel.evaluate(`({helpOpen:document.querySelector('.how-to-help').open,report:!!document.querySelector('.summary-card'),scanEnabled:!document.querySelector('.scan-button').disabled})`);
    const sourceAfter = await page.evaluate(() => ({ url: location.href, timeOrigin: performance.timeOrigin,
      sourceIds: document.querySelectorAll('[data-clearview-id]').length, badges: document.querySelectorAll('[data-clearview-badge]').length,
      checked: document.querySelector('input[type=checkbox]').checked, label: document.querySelector('input[placeholder]').getAttribute('aria-label') }));
    receipt.checks.push({name:'Help-only interactions send no page command and preserve the unscanned source',messages,ui,sourceBefore:helpSourceBefore,sourceAfter,
      passed:messages.actions.length===0&&!messages.overflow&&!ui.helpOpen&&!ui.report&&ui.scanEnabled&&JSON.stringify(sourceAfter)===JSON.stringify(helpSourceBefore)});
    if (!receipt.checks.at(-1).passed || receipt.screenshots.length !== 9) throw new Error('Help-only scope changed the source, dispatched a command, or missed a required capture.');
    if (receipt.checks.some(check => check.name === 'Panel runtime exception')) throw new Error('Extension panel emitted a runtime exception.');
    receipt.status = 'PASS';
    console.log(JSON.stringify({scope,status:receipt.status,checks:receipt.checks},null,2));
    await saveReceipt();
    return; // The runner's finally still closes the owned browser context.
  }
  await click(panel, '.scan-button');
  await until(() => panel.evaluate(`Boolean(document.querySelector('.safe-button'))`), 'local report');
  const localBefore = await panel.evaluate(`({totals:Array.from(document.querySelectorAll('.totals strong')).map(e=>e.textContent), findings:document.querySelector('.count')?.textContent,error:document.querySelector('.error')?.textContent})`);
  receipt.checks.push({ name: 'Local medical report through real sidepanel', ...localBefore });
  if (localBefore.totals.join('|') !== '$334.00|$29.99') throw new Error(`Unexpected local receipt: ${JSON.stringify(localBefore)}`);
  const reviewClosed = await panel.evaluate(`document.querySelector('#change-review')?.hidden && document.querySelector('.safe-button')?.textContent === 'Review Suggested Changes'`);
  if (!reviewClosed) throw new Error('The review should start closed behind the explicitly named review action.');
  const sourceBeforeReview = await page.locator('body').evaluate(element => ({ badges: element.querySelectorAll('[data-clearview-badge]').length, checked: element.querySelector('input[type=checkbox]').checked, label: element.querySelector('input[placeholder]').getAttribute('aria-label') }));
  await panel.evaluate("document.querySelector('.scan-button').focus()");
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  if (!await panel.evaluate("document.activeElement?.matches('.how-to-help summary')")) throw new Error('Keyboard traversal did not reach persistent help.');
  for (const expected of [true, false]) {
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await until(() => panel.evaluate(`document.querySelector('.how-to-help').open === ${expected}`), 'keyboard help toggle');
  }
  const sourceAfterHelp = await page.locator('body').evaluate(element => ({ badges: element.querySelectorAll('[data-clearview-badge]').length, checked: element.querySelector('input[type=checkbox]').checked, label: element.querySelector('input[placeholder]').getAttribute('aria-label') }));
  if (JSON.stringify(sourceBeforeReview) !== JSON.stringify(sourceAfterHelp)) throw new Error('Opening help changed the source.');
  receipt.checks.push({name:'Keyboard help disclosure preserves the source page and scan',passed:true});
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  const reviewFocused = await panel.evaluate("document.activeElement?.classList.contains('safe-button')");
  if (!reviewFocused) throw new Error('Keyboard traversal did not reach the review action.');
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await until(() => panel.evaluate(`document.activeElement?.id === 'change-review'`), 'keyboard review focus');
  const keyboardReview = await panel.evaluate("({id:document.activeElement?.id,outline:getComputedStyle(document.activeElement).outlineWidth,hidden:document.querySelector('#change-review').hidden,applyText:document.querySelector('.apply-button')?.textContent})");
  const sourceAfterReview = await page.locator('body').evaluate(element => ({ badges: element.querySelectorAll('[data-clearview-badge]').length, checked: element.querySelector('input[type=checkbox]').checked, label: element.querySelector('input[placeholder]').getAttribute('aria-label') }));
  if (keyboardReview.id !== 'change-review' || keyboardReview.outline !== '3px' || keyboardReview.hidden || keyboardReview.applyText !== 'Apply Selected Changes' || JSON.stringify(sourceBeforeReview) !== JSON.stringify(sourceAfterReview)) throw new Error(`Review did not focus without applying: ${JSON.stringify({ keyboardReview, sourceBeforeReview, sourceAfterReview })}`);
  receipt.checks.push({ name: 'Native Tab and Enter open the focused review without changing the page', ...keyboardReview, sourceBeforeReview, sourceAfterReview, passed: true });
  await click(panel, '.cancel-review');
  await until(() => panel.evaluate(`document.querySelector('#change-review').hidden && document.activeElement?.classList.contains('safe-button')`), 'cancel returns to overview and focus');
  const sourceAfterCancel = await page.locator('body').evaluate(element => ({ badges: element.querySelectorAll('[data-clearview-badge]').length, checked: element.querySelector('input[type=checkbox]').checked, label: element.querySelector('input[placeholder]').getAttribute('aria-label') }));
  if (JSON.stringify(sourceBeforeReview) !== JSON.stringify(sourceAfterCancel)) throw new Error('Cancel Review changed the page.');
  receipt.checks.push({name:'Cancel Review returns focus without applying or changing the page',passed:true});
  await openReview(panel);
  for (const width of [320, 420, 620]) {
    await panel.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await panel.evaluate('window.scrollTo(0,0)');
    await panel.screenshot(resolve(evidence, `extension-panel-${width}.png`));
    const layout = await panel.evaluate('({viewport:innerWidth,content:document.documentElement.scrollWidth})');
    receipt.checks.push({ name: `Sidepanel ${width}px has no horizontal overflow`, ...layout });
    if (layout.content > layout.viewport) throw new Error(`Sidepanel overflows at ${width}px.`);
    await panel.evaluate(`document.querySelector('.repair-preview').scrollIntoView({block:'start'})`);
    await panel.screenshot(resolve(evidence, `extension-panel-preview-${width}.png`));
  }

  await panel.evaluate(`document.querySelectorAll('details').forEach(element=>{element.open=true})`);
  const contrast = await panel.evaluate(contrastResultExpression);
  receipt.checks.push({ name: 'Warm review and all expanded disclosures text contrast at 7:1 threshold', ...contrast });
  if (contrast.violations.length || contrast.incomplete.length || contrast.thresholds.join() !== '7:1') throw new Error(`Sidepanel contrast failure: ${JSON.stringify(contrast)}`);
  await panel.evaluate(`document.querySelectorAll('details').forEach(element=>{element.open=false})`);
  const accessAudit = await panel.evaluate(`axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}}).then(result=>({violations:result.violations.map(rule=>({id:rule.id,impact:rule.impact,nodes:rule.nodes.map(node=>({target:node.target,summary:node.failureSummary}))})),incomplete:result.incomplete.map(rule=>({id:rule.id,count:rule.nodes.length}))}))`);
  receipt.checks.push({ name: 'Rendered extension review automated WCAG A/AA rules', ...accessAudit });
  if (accessAudit.violations.length) throw new Error(`Extension review accessibility violations: ${JSON.stringify(accessAudit)}`);
  const targetSizes = await panel.evaluate(`Array.from(document.querySelectorAll('button,summary,.repair-option')).map(element=>{const r=element.getBoundingClientRect();return {name:element.textContent.trim().slice(0,80),width:r.width,height:r.height}}).filter(item=>item.width&&item.height)`);
  const smallTargets = targetSizes.filter(item => item.width < 44 || item.height < 44);
  receipt.checks.push({ name: 'Visible review action targets meet 44 by 44 CSS pixels', measured: targetSizes.length, smallTargets });
  if (smallTargets.length) throw new Error(`Small extension targets: ${JSON.stringify(smallTargets)}`);
  const fonts = await panel.evaluate(`document.fonts.ready.then(()=>({ui:document.fonts.check('16px "Inter"'),data:document.fonts.check('700 16px "Inter"'),faces:Array.from(document.fonts).map(face=>({family:face.family,status:face.status,weight:face.weight})),computed:getComputedStyle(document.body).fontFamily}))`);
  receipt.checks.push({ name: 'Self-hosted Inter font loaded', ...fonts });
  if (!fonts.ui || !fonts.data) throw new Error('Inter panel font did not load.');
  const selectedExtra = await panel.evaluate("document.querySelector('.extra-summary')?.textContent");
  if (!selectedExtra?.includes('$29.99/month in extras selected on the website')) throw new Error('Selected extra lacks exact DOM-linked amount.');
  receipt.checks.push({ name: 'Current monthly extra is linked to its real option source', text: selectedExtra, passed: true });
  await panel.send('Emulation.setDeviceMetricsOverride', { width: 380, height: 900, deviceScaleFactor: 1, mobile: false });
  await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
  const forcedFilters = await panel.evaluate(`Array.from(document.querySelectorAll('.filters button')).map(button=>{const s=getComputedStyle(button);return {selected:button.getAttribute('aria-pressed')==='true',appearance:{decoration:s.textDecorationLine,weight:s.fontWeight,borderStyle:s.borderStyle,borderWidth:s.borderWidth,background:s.backgroundColor,color:s.color,marker:getComputedStyle(button,'::before').content}}})`);
  const forcedSelected = forcedFilters.find(button => button.selected);
  const forcedDifferent = forcedSelected && forcedFilters.filter(button => !button.selected).every(button => JSON.stringify(button.appearance) !== JSON.stringify(forcedSelected.appearance));
  receipt.checks.push({ name: 'Selected issue filter remains visually distinct in forced colors', filters: forcedFilters, passed: !!forcedDifferent });
  if (!forcedDifferent) throw new Error('Forced colors hides the selected extension issue filter.');
  await panel.evaluate(`document.querySelector('.filters').scrollIntoView({block:'center'})`);
  await panel.screenshot(resolve(evidence, 'extension-forced-colors.png'));
  await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  await panel.screenshot(resolve(evidence, 'extension-panel-reduced-motion.png'));
  const reduced = await panel.evaluate("({reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,animation:getComputedStyle(document.querySelector('.totals strong')).animationName})");
  receipt.checks.push({ name: 'Reduced motion disables amount settlement', ...reduced });
  if (!reduced.reduced || reduced.animation !== 'none') throw new Error('Reduced motion still animates totals.');
  await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await panel.screenshot(resolve(evidence, 'extension-medical-panel-before.png'));
  await page.screenshot({ path: resolve(evidence, 'extension-medical-page-before.png') });
  // A changed page must not expand the reviewed repair selection.
  await page.evaluate(() => {
    const row = document.createElement('label'); row.id = 'late-subscription';
    row.innerHTML = '<input type="checkbox" checked> Late monthly membership $99/mo';
    document.body.append(row);
  });
  await click(panel, '.apply-button');
  await until(() => panel.evaluate(`Boolean(document.querySelector('.error'))`), 'stale review rejection');
  const staleChoicePreserved = await page.locator('#late-subscription input').isChecked();
  const staleDisabled = await panel.evaluate(`!document.querySelector('.safe-button:not(:disabled), .apply-button:not(:disabled)') && !!document.querySelector('.recovery-scan:not(:disabled)')`);
  if (!staleChoicePreserved || !staleDisabled) throw new Error('A stale review changed an unreviewed selection.');
  receipt.checks.push({ name: 'Changed page blocks Apply before any unreviewed selection changes', passed: true });
  await page.locator('#late-subscription').evaluate(element => element.remove());
  await click(panel, '.scan-button');
  await until(() => panel.evaluate(`!document.querySelector('.error') && !!document.querySelector('.safe-button:not(:disabled)')`), 'fresh review');
  const addonDefault = await panel.evaluate(`document.querySelector('[data-rule="DP-001"] input').checked`);
  if (addonDefault) throw new Error('Optional financial change was selected by default.');
  await applyReviewed(panel);
  await until(() => panel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===true`), 'selected readability repairs');
  await until(() => panel.evaluate(`document.activeElement === document.querySelector('.safe-button') && document.activeElement.textContent === 'Restore Original Page'`), 'focus returns to Restore');
  receipt.checks.push({ name: 'Apply Selected Changes returns focus to Restore Original Page', passed: true });
  // Exercise a real browser activation from a different owned window. The
  // inspected source and its Restore path must survive this unrelated event.
  const originalWindow = await panel.evaluate('chrome.windows.getCurrent().then(window => window.id)');
  const retainedReport = await panel.evaluate(`({source:document.querySelector('.page-title')?.textContent,summary:document.querySelector('.summary-card')?.textContent,restore:document.querySelector('.safe-button')?.textContent})`);
  const otherWindow = await worker.evaluate(async () => {
    const created = await chrome.windows.create({ url: 'http://127.0.0.1:4173/?standalone=medical', focused: false });
    await chrome.tabs.create({ windowId: created.id, url: 'http://127.0.0.1:4173/?standalone=telecom', active: true });
    return created.id;
  });
  await sleep(700);
  const afterOtherActivation = await panel.evaluate(`({source:document.querySelector('.page-title')?.textContent,summary:document.querySelector('.summary-card')?.textContent,restore:document.querySelector('.safe-button')?.textContent})`);
  if (JSON.stringify(afterOtherActivation) !== JSON.stringify(retainedReport) || afterOtherActivation.restore !== 'Restore Original Page') throw new Error('Another window activation discarded the inspected report or Restore.');
  receipt.checks.push({name:'Actual unrelated-window tab activation preserves applied report and Restore',originalWindow,otherWindow,passed:true});
  await worker.evaluate(windowId => chrome.windows.remove(windowId), otherWindow);
  const keptChoice = await page.locator('input[type=checkbox]').isChecked();
  if (!keptChoice || !await page.locator('input[placeholder]').first().getAttribute('aria-label')) throw new Error('Readability repair did not preserve the intended add-on.');
  receipt.checks.push({ name: 'Default selection repairs access while preserving chosen subscription', passed: true });
  await click(panel, '.safe-button');
  await until(() => panel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===false`), 'selected repairs reverted');
  await openReview(panel);
  await click(panel, '[data-rule="DP-001"] input');
  await click(panel, '.apply-button');
  await until(() => panel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===true`), 'explicit financial change');
  const scoresDuring = await panel.evaluate(`Array.from(document.querySelectorAll('.score-number strong')).map(element=>Number(element.textContent))`);
  await sleep(400);
  const scoreSettlement = await panel.evaluate(`Array.from(document.querySelectorAll('.score')).map(element=>({label:element.getAttribute('aria-label'),displayed:Number(element.querySelector('strong').textContent)}))`);
  if (scoreSettlement.some(item => !item.label.includes(': ' + item.displayed + ' out of 100'))) throw new Error('Animated scores did not settle to actual report values.');
  receipt.checks.push({ name: 'Score count-up settles to actual report values', during: scoresDuring, settled: scoreSettlement });
  const activeContrast = await panel.evaluate(contrastResultExpression);
  receipt.checks.push({ name: 'Active repair panel text contrast at 7:1 threshold', ...activeContrast });
  if (activeContrast.violations.length || activeContrast.incomplete.length || activeContrast.thresholds.join() !== '7:1') throw new Error('Active repair panel has a text contrast violation.');
  const localAfter = await panel.evaluate(`({totals:Array.from(document.querySelectorAll('.totals strong')).map(e=>e.textContent),findings:document.querySelector('.count')?.textContent})`);
  const localCheckbox = await page.locator('input[type=checkbox]').isChecked();
  receipt.checks.push({ name: 'Explicitly selected local repair and live receipt', ...localAfter, checkboxChecked: localCheckbox });
  const appliedMessage = await panel.evaluate(`(()=>{
    const status=document.querySelector('.notice');
    const text=status.textContent;
    return {text,role:status.getAttribute('role'),live:status.getAttribute('aria-live'),copies:[...document.querySelectorAll('p')].filter(p=>p.textContent===text && p.getClientRects().length).length};
  })()`);
  if (appliedMessage.role !== 'status' || appliedMessage.live !== 'polite' || !/page targets changed for .* findings/.test(appliedMessage.text) || !appliedMessage.text.includes('0 skipped. 0 could not be applied.') || appliedMessage.copies !== 1) throw new Error('Successful Apply must retain one complete polite operation message without a second visible copy.');
  receipt.checks.push({ name: 'Successful Apply retains one full polite operation message', ...appliedMessage, passed: true });
  const repairTypography = await page.locator('[data-clearview-badge]').evaluateAll(badges => badges.map(badge => {
    const badgeStyle = getComputedStyle(badge);
    const target = badge.previousElementSibling;
    return { symbol: badge.textContent, title: badge.getAttribute('title'), badgeSize: badgeStyle.fontSize, badgeColor: badgeStyle.color, badgeBackground: badgeStyle.backgroundColor, targetSize: target instanceof HTMLElement && target.style.fontSize ? getComputedStyle(target).fontSize : null };
  }));
  if (!repairTypography.length || repairTypography.some(item => item.symbol !== '✓' || !['ClearView · adjusted','ClearView · option cleared'].includes(item.title) || item.badgeSize !== '14px' || item.badgeColor !== 'rgb(6, 95, 70)' || item.badgeBackground !== 'rgb(236, 253, 245)' || item.targetSize && parseFloat(item.targetSize) < 16)) throw new Error(`Injected repair typography mismatch: ${JSON.stringify(repairTypography)}`);
  if (!repairTypography.some(item => item.targetSize !== null)) throw new Error('No repaired text target was measured.');
  receipt.checks.push({ name: 'Real page badges use 14px civic colors and repaired text is at least16px', measurements: repairTypography, passed: true });
  const progressFit = await page.locator('.portal-progress').evaluate(element => {
    const bounds=element.getBoundingClientRect();
    const parts=[...element.querySelectorAll('span,b')].map(part=>part.getBoundingClientRect());
    return {left:bounds.left,right:bounds.right,minimumChildLeft:Math.min(...parts.map(part=>part.left)),maximumChildRight:Math.max(...parts.map(part=>part.right))};
  });
  if(progressFit.minimumChildLeft<progressFit.left-1 || progressFit.maximumChildRight>progressFit.right+1) throw new Error(`Repair badges overflow the progress row: ${JSON.stringify(progressFit)}`);
  receipt.checks.push({name:'Compact repair badges preserve the medical progress row bounds',...progressFit,passed:true});


  if (localAfter.totals.join('|') !== '$334.00|$0.00' || localCheckbox) throw new Error('Explicit local repair failed.');
  const removedExtra = await panel.evaluate("({summary:document.querySelector('.extra-summary')?.textContent,strike:document.querySelector('.removed-extras s')?.textContent,collapsed:!!document.querySelector('.removed-extras')?.closest('details')})");
  if (!removedExtra.summary?.includes('$29.99/month') || !removedExtra.strike?.includes('29.99') || removedExtra.collapsed) throw new Error('Verified removal is not clearly shown in the actual receipt.');
  receipt.checks.push({ name: 'Only the verified selected monthly extra is struck from the receipt', ...removedExtra, passed: true });
  await panel.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false });
  const guidanceInitial = await panel.evaluate(`(()=>{
    const details=document.querySelector('.summary-card details');const summary=details?.querySelector('summary');
    return {exists:!!details,open:details?.open,label:summary?.textContent,height:summary?.getBoundingClientRect().height,financialWarningVisible:!!document.querySelector('.extra-summary')&&!document.querySelector('.extra-summary').closest('details')};
  })()`);
  if (!guidanceInitial.exists || guidanceInitial.open || guidanceInitial.height < 44 || !guidanceInitial.financialWarningVisible) throw new Error('Detailed nonvisual guidance needs an optional reachable disclosure and visible financial warnings.');
  await panel.evaluate("document.querySelector('.summary-card details summary').focus()");
  for (const open of [true, false]) {
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await until(() => panel.evaluate(`document.querySelector('.summary-card details').open===${open}`), 'keyboard verification guidance toggle');
    if (open) {
      await panel.evaluate("document.querySelector('.summary-card details').scrollIntoView({block:'start'})");
      await panel.screenshot(resolve(evidence, 'extension-verification-guidance-320.png'));
      const guidanceContrast=await panel.evaluate(contrastResultExpression);
      if (guidanceContrast.violations.length || guidanceContrast.incomplete.length || guidanceContrast.thresholds.join()!=='7:1') throw new Error('Expanded verification guidance has a text contrast violation.');
      receipt.checks.push({name:'Expanded verification guidance text contrast at 7:1 threshold',...guidanceContrast});
    }
  }
  if (await page.locator('input[type=checkbox]').isChecked()) throw new Error('Disclosure navigation changed the source option.');
  receipt.checks.push({name:'Optional verification guidance opens and closes by keyboard while financial warnings stay visible',...guidanceInitial,passed:true});
  const restoreGeometry = [];
  for (const [width, height] of [[320, 568], [320, 640], [420, 640]]) {
    await panel.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await panel.evaluate('scrollTo(0, 0)');
    restoreGeometry.push(await panel.evaluate(`(()=>{
      const button=document.querySelector('.safe-button');
      const bounds=button.getBoundingClientRect();
      const summary=document.querySelector('.summary-card').getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,buttonTop:bounds.top+scrollY,buttonBottom:bounds.bottom+scrollY,buttonHeight:bounds.height,summaryTop:summary.top+scrollY,scrollNeeded:Math.max(0,bounds.bottom-innerHeight)};
    })()`));
  }
  receipt.checks.push({ name: 'Applied-state Restore reach from the top of the whole panel', measurements: restoreGeometry });
  for (const width of [320, 420, 620]) {
    await panel.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await panel.evaluate("document.querySelector('.summary-card').scrollIntoView({block:'start'})");
    await panel.screenshot(resolve(evidence, `extension-panel-active-${width}.png`));
    const layout = await panel.evaluate('({viewport:innerWidth,content:document.documentElement.scrollWidth})');
    if (layout.content > layout.viewport) throw new Error(`Active sidepanel overflows at ${width}px.`);
  }
  await panel.evaluate("document.querySelector('.removed-extras').scrollIntoView({block:'center'})");
  await panel.screenshot(resolve(evidence, 'extension-panel-verified-removal.png'));
  await panel.screenshot(resolve(evidence, 'extension-medical-panel-after.png'));
  await page.screenshot({ path: resolve(evidence, 'extension-medical-page-after.png') });
  // Explicit response fault injection tests stale presentation; the real page is not reverted here.
  await panel.evaluate(`(()=>{
    globalThis.clearviewOriginalSendMessage=chrome.tabs.sendMessage;
    chrome.tabs.sendMessage=function(...args){
      if(args[1]?.action==='revert')return Promise.resolve({ok:false,code:'PAGE_CHANGED',error:'Injected source-change response. Scan this page again.'});
      return globalThis.clearviewOriginalSendMessage.apply(chrome.tabs,args);
    };
  })()`);
  try {
    await click(panel, '.safe-button');
    await until(() => panel.evaluate("document.querySelector('.error')?.textContent.includes('Injected source-change response')"), 'injected Restore failure');
  } finally {
    await panel.evaluate('chrome.tabs.sendMessage=globalThis.clearviewOriginalSendMessage;delete globalThis.clearviewOriginalSendMessage');
  }
  const staleRestore = await panel.evaluate(`({
    heading:document.querySelector('#summary-title')?.textContent,
    receiptHeading:document.querySelector('#receipt-title')?.textContent,
    history:document.querySelector('.operation-result')?.textContent,
    mutationDisabled:!document.querySelector('.safe-button:not(:disabled),.apply-button:not(:disabled)'),
    recoveryEnabled:!!document.querySelector('.summary-card .recovery-scan:not(:disabled)'),
    summary:document.querySelector('.summary-card')?.textContent,
    extraSummary:document.querySelector('.extra-summary')?.textContent
  })`);
  if (staleRestore.heading !== 'Previous scan — rescan needed' || staleRestore.receiptHeading !== 'Last-Scanned Amounts' || !staleRestore.history?.includes('Previous operation.') || !staleRestore.mutationDisabled || !staleRestore.recoveryEnabled || staleRestore.summary.includes('currently repaired')) throw new Error('Failed Restore needs historical evidence, disabled mutation and an enabled nearby rescan.');
  if (await page.locator('input[type=checkbox]').isChecked()) throw new Error('Injected failed Restore unexpectedly changed the real selection.');
  receipt.checks.push({ name: 'Injected stale Restore preserves historical evidence without claiming current repair state', method: 'One PAGE_CHANGED response injected in isolated panel; no source revert performed', ...staleRestore, passed: true });
  for (const width of [320, 420]) {
    await panel.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await panel.evaluate("document.querySelector('.summary-card').scrollIntoView({block:'start'})");
    await panel.screenshot(resolve(evidence, `extension-stale-restore-${width}.png`));
    const recoveryLayout = await panel.evaluate(`(()=>{
      const button=document.querySelector('.recovery-scan');const r=button.getBoundingClientRect();
      return {width:innerWidth,content:document.documentElement.scrollWidth,height:r.height,top:r.top,bottom:r.bottom,label:button.textContent,disabled:button.disabled};
    })()`);
    if (recoveryLayout.content > recoveryLayout.width || recoveryLayout.height < 52 || recoveryLayout.disabled || recoveryLayout.label !== 'Scan this page again') throw new Error('Nearby recovery control does not fit or is unavailable.');
    receipt.checks.push({ name: `Stale recovery action fits at ${width}px`, ...recoveryLayout, passed: true });
  }
  const staleContrast = await panel.evaluate(contrastResultExpression);
  if (staleContrast.violations.length || staleContrast.incomplete.length || staleContrast.thresholds.join() !== '7:1') throw new Error('Stale repair panel has a text contrast violation.');
  receipt.checks.push({ name: 'Stale repair panel text contrast at 7:1 threshold', ...staleContrast });
  await panel.evaluate("document.querySelector('.recovery-scan').focus()");
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await until(() => panel.evaluate("!document.querySelector('.error') && !!document.querySelector('.safe-button.active:not(:disabled)')"), 'real rescan after injected failure');
  if (await panel.evaluate("!!document.querySelector('.operation-result') || document.querySelector('#receipt-title').textContent!=='Charges We Could Identify'")) throw new Error('Fresh rescan did not clear historical operation presentation.');
  const recoveryFocus = await panel.evaluate(`(()=>{
    const heading=document.querySelector('#summary-title');const r=heading.getBoundingClientRect();const style=getComputedStyle(heading);
    return {focused:document.activeElement===heading,top:r.top,bottom:r.bottom,viewportHeight:innerHeight,outlineWidth:style.outlineWidth,outlineStyle:style.outlineStyle,recoveryRemoved:!document.querySelector('.recovery-scan')};
  })()`);
  if (!recoveryFocus.focused || recoveryFocus.top<0 || recoveryFocus.bottom>recoveryFocus.viewportHeight || recoveryFocus.outlineWidth!=='3px' || recoveryFocus.outlineStyle!=='solid' || !recoveryFocus.recoveryRemoved) throw new Error('Completed recovery lost visible keyboard focus.');
  receipt.checks.push({ name: 'Keyboard rescan clears stale history and focuses the refreshed summary', ...recoveryFocus, passed: true });
  // Pause one real scan response so a user can move focus before it completes.
  await panel.evaluate(`(()=>{
    globalThis.clearviewOriginalSendMessage=chrome.tabs.sendMessage;
    chrome.tabs.sendMessage=async function(...args){
      if(args[1]?.action==='revert')return {ok:false,code:'PAGE_CHANGED',error:'Injected recovery-focus fixture. Scan this page again.'};
      const response=await globalThis.clearviewOriginalSendMessage.apply(chrome.tabs,args);
      if(args[1]?.action==='scan')return new Promise(resolve=>{globalThis.clearviewReleaseScan=()=>resolve(response)});
      return response;
    };
  })()`);
  try {
    await click(panel, '.safe-button');
    await until(() => panel.evaluate("!!document.querySelector('.recovery-scan:not(:disabled)')"), 'second explicit stale fixture');
    await panel.evaluate("document.querySelector('.recovery-scan').focus()");
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await until(() => panel.evaluate("typeof globalThis.clearviewReleaseScan==='function'"), 'paused real scan response');
    await panel.evaluate("document.querySelector('.filters button').focus()");
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    const movedFocus = await panel.evaluate("(()=>{globalThis.clearviewMovedFocus=document.activeElement;return {label:document.activeElement.textContent,isFilter:document.activeElement.matches('.filters button')}})()");
    if (!movedFocus.isFilter) throw new Error('Pending-scan focus fixture did not reach a stable filter control.');
    await panel.evaluate('globalThis.clearviewReleaseScan()');
    await until(() => panel.evaluate("!document.querySelector('.error') && !!document.querySelector('.safe-button.active:not(:disabled)')"), 'scan completion after focus moved');
    const focusKept = await panel.evaluate('document.activeElement===globalThis.clearviewMovedFocus');
    if (!focusKept || await page.locator('input[type=checkbox]').isChecked()) throw new Error('Recovery stole moved keyboard focus or changed the source option.');
    receipt.checks.push({ name: 'Completed rescan preserves focus after the user tabs to another control', method: 'Real scan response paused in isolated panel; real Tab navigation before release', ...movedFocus, focusKept, passed: true });
  } finally {
    await panel.evaluate('chrome.tabs.sendMessage=globalThis.clearviewOriginalSendMessage;globalThis.clearviewReleaseScan?.();delete globalThis.clearviewOriginalSendMessage;delete globalThis.clearviewReleaseScan;delete globalThis.clearviewMovedFocus');
  }
  await panel.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: false });
  await panel.evaluate("document.querySelector('.scan-button').focus();scrollTo(0,0)");
  let restoreTabs = 0;
  while (!await panel.evaluate("document.activeElement === document.querySelector('.safe-button')") && restoreTabs < 16) {
    await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    restoreTabs++;
  }
  const restoreFocus = await panel.evaluate(`(()=>{
    const button=document.querySelector('.safe-button');const r=button.getBoundingClientRect();
    return {focused:document.activeElement===button,top:r.top,bottom:r.bottom,height:r.height,viewportHeight:innerHeight};
  })()`);
  if (!restoreFocus.focused || restoreFocus.top < 0 || restoreFocus.bottom > restoreFocus.viewportHeight || restoreFocus.height < 44) throw new Error('Keyboard Restore is not fully visible and reachable at 320x568.');
  await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await until(() => panel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===false`), 'local revert');
  if (!await page.locator('input[type=checkbox]').isChecked()) throw new Error('Local revert did not restore checkbox.');
  receipt.checks.push({ name: 'Keyboard Restore at 320x568 restores the explicitly changed checkbox', tabsFromScan: restoreTabs, ...restoreFocus, passed: true });

  receipt.medicalFindingEvidence = await panel.evaluate(`(async()=>{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const response=await chrome.tabs.sendMessage(tab.id,{source:'clearview-panel',action:'scan'});
    if(!response.ok)throw Error(response.error);
    return response.report.findings.map(item=>({rule:item.ruleId,evidence:item.evidenceText,explanation:item.plainLanguageExplanation}));
  })()`);
  await writeFile(resolve(evidence, 'medical-finding-evidence.json'), JSON.stringify(receipt.medicalFindingEvidence, null, 2));
  await page.evaluate(() => { document.body.innerHTML = '<main style="background:#fff;color:#111827;font-size:16px"><input placeholder="Initial field"></main>'; });
  await click(panel, '.scan-button');
  await until(() => panel.evaluate(`document.querySelector('.repair-option')?.textContent.includes('Initial field')`), 'replacement fixture report');
  await applyReviewed(panel);
  await until(() => panel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===true`), 'fixture apply');
  await page.evaluate(() => { document.body.innerHTML = '<main style="background:#fff;color:#111827;font-size:16px"><input placeholder="Replacement field"></main>'; });
  await click(panel, '.scan-button');
  await until(() => panel.evaluate(`Boolean(document.querySelector('.session-warning')) && document.querySelector('.safe-button')?.classList.contains('active')===false`), 'expired repair recovery');
  await applyReviewed(panel);
  await until(() => page.locator('input').getAttribute('aria-label').then(value => value === 'Replacement field'), 'fresh reviewed replacement repair');
  receipt.checks.push({ name: 'Detached repair session expires and a newly reviewed set can be applied', passed: true });
  await page.goto('https://www.w3.org/WAI/demos/bad/before/home.html', { waitUntil: 'load' });
  await page.screenshot({ path: resolve(evidence, 'extension-w3c-page-initial.png') });
  await sleep(1000);
  await until(() => panel.evaluate(`!document.querySelector('.safe-button')`), 'navigation clears report');
  receipt.checks.push({ name: 'Navigation clears the old report', passed: true });
  const publicTabs = await browserSession.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] });
  const publicTarget = publicTabs.targetInfos.find(item => item.url === page.url());
  await browserSession.send('Extensions.triggerAction', { id: extension.id, targetId: publicTarget.targetId });
  await sleep(500);
  const refreshedTargets = await browserSession.send('Target.getTargets');
  const publicPanelTarget = refreshedTargets.targetInfos.find(item => item.url === `chrome-extension://${extension.id}/index.html`);
  const publicPanel = publicPanelTarget.targetId === panelTarget.targetId ? panel : await attach(browserSession, publicPanelTarget.targetId);
  currentPanel = publicPanel;
  await until(() => publicPanel.evaluate(`Boolean(document.querySelector('.scan-button:not(:disabled)'))`), 'public panel ready');
  await click(publicPanel, '.scan-button');
  await until(() => publicPanel.evaluate(`Boolean(document.querySelector('.safe-button'))`), 'public report');
  const publicBefore = await publicPanel.evaluate(`({findings:Number(document.querySelector('.count')?.textContent),scores:Array.from(document.querySelectorAll('.score-number strong')).map(e=>Number(e.textContent)),error:document.querySelector('.error')?.textContent})`);
  receipt.checks.push({ name: 'Live W3C educational page audit', url: page.url(), ...publicBefore });
  if (!publicBefore.findings) throw new Error('No findings on intentional W3C BAD page.');
  await publicPanel.screenshot(resolve(evidence, 'extension-w3c-panel-before.png'));
  await page.screenshot({ path: resolve(evidence, 'extension-w3c-page-before.png') });
  await click(publicPanel, '.finding-bottom button');
  await until(() => publicPanel.evaluate(`document.querySelector('.notice')?.textContent.includes('Matching source found:')`), 'public source locate');
  const highlighted = await page.locator('[data-clearview-id]').evaluateAll(elements => elements.filter(element => element.style.outline.includes('3px')).length);
  if (!highlighted) throw new Error('The source locate did not outline a real page element.');
  receipt.checks.push({ name: 'Public source locate highlights a real page element', highlighted, passed: true });
  await page.screenshot({ path: resolve(evidence, 'extension-w3c-page-locate.png') });
  await sleep(2200);
  const persistentSource = await publicPanel.evaluate(`({ text:document.querySelector('.source-location-confirmation')?.textContent, notice:document.querySelector('.notice')?.textContent })`);
  if (!persistentSource.text || !persistentSource.notice?.includes('No fees or choices changed.')) throw new Error('Locate must retain an explicit non-mutating confirmation after its pulse ends.');
  receipt.checks.push({ name:'Locate-only confirmation survives the temporary page pulse', ...persistentSource, passed:true });
  const originalState = await page.locator('[data-clearview-id]').evaluateAll(elements => elements.map(element => ({ id: element.getAttribute('data-clearview-id'), style: element.getAttribute('style'), ariaLabel: element.getAttribute('aria-label'), role: element.getAttribute('role'), tabIndex: element.getAttribute('tabindex'), checked: element instanceof HTMLInputElement ? element.checked : null })));
  await applyReviewed(publicPanel);
  await until(() => publicPanel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===true`), 'public safe mode');
  const publicAfter = await publicPanel.evaluate(`({findings:Number(document.querySelector('.count')?.textContent),scores:Array.from(document.querySelectorAll('.score-number strong')).map(e=>Number(e.textContent))})`);
  const badges = await page.locator('[data-clearview-badge]').count();
  receipt.checks.push({ name: 'Live W3C local repairs', ...publicAfter, badges });
  if (!badges) throw new Error('No repairs marked on W3C page.');
  await publicPanel.screenshot(resolve(evidence, 'extension-w3c-panel-after.png'));
  await page.screenshot({ path: resolve(evidence, 'extension-w3c-page-after.png') });
  await click(publicPanel, '.safe-button');
  await until(() => publicPanel.evaluate(`document.querySelector('.safe-button')?.classList.contains('active')===false`), 'public revert');
  const restoredState = await page.locator('[data-clearview-id]').evaluateAll(elements => elements.map(element => ({ id: element.getAttribute('data-clearview-id'), style: element.getAttribute('style'), ariaLabel: element.getAttribute('aria-label'), role: element.getAttribute('role'), tabIndex: element.getAttribute('tabindex'), checked: element instanceof HTMLInputElement ? element.checked : null })));
  const exactRollback = originalState.every(before => JSON.stringify(restoredState.find(after => after.id === before.id)) === JSON.stringify(before));
  receipt.rollbackDifferences = originalState.filter(before => JSON.stringify(restoredState.find(after => after.id === before.id)) !== JSON.stringify(before)).map(before => ({ before, after: restoredState.find(after => after.id === before.id) }));
  const remainingBadges = await page.locator('[data-clearview-badge]').count();
  receipt.checks.push({ name: 'Live W3C exact captured attributes restored', exactRollback, remainingBadges });
  if (!exactRollback || remainingBadges) throw new Error('W3C rollback mismatch.');
  const secondTab = await context.newPage();
  await secondTab.goto('http://127.0.0.1:4173/?standalone=utility');
  await until(() => publicPanel.evaluate(`!document.querySelector('.safe-button')`), 'new tab clears report');
  await click(publicPanel, '.scan-button');
  await until(() => publicPanel.evaluate(`Boolean(document.querySelector('.error'))`), 'new tab requires access');
  const newTabError = await publicPanel.evaluate(`document.querySelector('.error').textContent`);
  if (!/toolbar icon|Page access/.test(newTabError)) throw new Error('New tab did not require its own access grant.');
  receipt.checks.push({ name: 'Cross-tab change clears report and requires its own toolbar grant', passed: true, message: newTabError });
  await secondTab.close();
  await page.bringToFront();
  await page.goto('chrome://version');
  await sleep(300);
  await click(publicPanel, '.scan-button');
  await until(() => publicPanel.evaluate(`Boolean(document.querySelector('.error'))`), 'restricted page explanation');
  const restrictedError = await publicPanel.evaluate(`document.querySelector('.error').textContent`);
  if (!/Browser pages cannot be audited|Page access/.test(restrictedError)) throw new Error('Restricted browser page did not show an actionable error.');
  receipt.checks.push({ name: 'Restricted chrome:// page reports unsupported access', passed: true, message: restrictedError });
  await publicPanel.screenshot(resolve(evidence, 'extension-restricted-page-message.png'));
  if (receipt.checks.some(check => check.name === 'Panel runtime exception')) throw new Error('Extension panel emitted a runtime exception.');
  receipt.status = 'PASS';
  console.log(JSON.stringify({ status: receipt.status, checks: receipt.checks, rollbackDifferences: receipt.rollbackDifferences }, null, 2));
  await saveReceipt();
} catch (error) {
  receipt.status = 'FAIL'; receipt.error = error.message;
  if (currentPanel) {
    receipt.failurePanel = await currentPanel.evaluate('document.body.innerText').catch(() => 'Unavailable');
    await currentPanel.screenshot(resolve(helpOnly || focusOnly ? evidence : work, 'extension-failure.png')).catch(() => {});
  }
  console.log(JSON.stringify({ status: receipt.status, error: receipt.error, checks: receipt.checks, rollbackDifferences: receipt.rollbackDifferences }, null, 2));
  await saveReceipt();
  throw error;
} finally { await context.close(); }
}
await runRuntime();
