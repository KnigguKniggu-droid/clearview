import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, lstatSync, opendirSync, openSync, fstatSync, readSync, closeSync, constants } from 'node:fs';
import { resolve, join, relative, sep, isAbsolute } from 'node:path';
import { performance } from 'node:perf_hooks';

// PRIVATE PILOT. Preparation does not authorize execution or publication.
assert.equal(process.env.CI, 'true', 'Remote CI only');
assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Owned GitHub runner only');
assert.equal(process.env.CLEARVIEW_MEDIA_PILOT_GO, '1', 'Explicit root admission required');
const repo = resolve(process.env.GITHUB_WORKSPACE ?? '.');
const bindingPath = resolve(process.env.CLEARVIEW_MEDIA_BINDINGS ?? 'MISSING_BINDINGS.json');
const bindingBytes = readFileSync(bindingPath);
const binding = JSON.parse(bindingBytes.toString('utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');
assert.equal(binding.schema, 'clearview-media-pilot-v1');
assert.match(binding.captureSourceRevision, /^[0-9a-f]{40}$/);
assert.match(binding.productSourceRevision, /^[0-9a-f]{40}$/);
assert.equal(process.env.GITHUB_SHA, binding.captureSourceRevision, 'Exact capture checkout binding');
assert.equal(binding.url, 'http://127.0.0.1:4173/', 'Only the built-in workspace route');
function reviewedScene(name, sourceKind) {
  const scenes = {
    'medical-review': { sourceKind: 'built-in-medical-sample', scenario: 'medical', width: 960, height: 444, deviceScaleFactor: 2 },
    'wide-locate': { sourceKind: 'built-in-medical-sample', scenario: 'medical', width: 1920, height: 888, deviceScaleFactor: 1 },
    'internet-review': { sourceKind: 'built-in-internet-sample', scenario: 'subscription', width: 1920, height: 888, deviceScaleFactor: 1 },
  };
  assert(Object.hasOwn(scenes, name), 'Only reviewed capture scenes');
  const config = scenes[name];
  assert.equal(sourceKind, config.sourceKind, 'Scene and source kind must agree');
  return config;
}
const scene = process.env.CLEARVIEW_MEDIA_SCENE ?? 'medical-review';
assert.equal(binding.scene, scene, 'Scene must match the preparer binding');
const sceneConfig = reviewedScene(scene, binding.sourceKind);
assert.equal(binding.captureMethod, 'remote-owned-chromium-native-page-recording');
assert.equal(binding.buildAdmission.status, 'ROOT_REVIEWED_EXACT_BUILD');
assert.match(binding.buildAdmission.receiptSha256, /^[0-9a-f]{64}$/);
assert.match(binding.buildAdmission.runId, /^\d+$/);
assert.equal(binding.buildAdmission.sourceRevision, binding.productSourceRevision);
assert.equal(binding.buildAdmission.currentRelease, true, 'Root must admit the current product build');
assert.equal(binding.webDist, 'apps/web-sandbox/dist');
const dist = resolve(repo, binding.webDist);
function inventory(directory, expected) {
  const keys = Object.keys(expected), directories = new Set();
  assert(keys.length > 0 && keys.length <= 500, 'Admitted file count');
  let admittedBytes = 0;
  for (const key of keys) {
    const parts = key.split('/'), file = expected[key];
    assert(key.length <= 512 && parts.length <= 32 && !isAbsolute(key) && !key.includes('\\') && !key.includes('\0')
      && parts.every(part => part && part !== '.' && part !== '..'), 'Safe admitted relative path');
    assert(Number.isSafeInteger(file.bytes) && file.bytes >= 0 && file.bytes <= 32 * 1024 * 1024, 'Admitted file byte cap');
    assert.match(file.sha256, /^[0-9a-f]{64}$/);
    admittedBytes += file.bytes; assert(admittedBytes <= 64 * 1024 * 1024, 'Admitted build byte cap');
    for (let index = 1; index < parts.length; index++) directories.add(parts.slice(0, index).join('/'));
  }
  assert(directories.size <= 1000, 'Admitted directory count');
  const rootStat = lstatSync(directory);
  assert(rootStat.isDirectory() && !rootStat.isSymbolicLink(), 'Regular build root');
  const files = [], result = {};
  let actualBytes = 0, entries = 0, directoryCount = 0;
  function walk(folder) {
    // Streaming enumeration rejects unexpected entries before descending or reading files.
    const handle = opendirSync(folder);
    try {
      let entry;
      while ((entry = handle.readSync()) !== null) {
        entries++; assert(entries <= keys.length + directories.size, 'Actual entry count');
        const path = join(folder, entry.name), key = relative(directory, path).split(sep).join('/');
        assert(Object.hasOwn(expected, key) || directories.has(key), 'Unexpected build path');
        const stat = lstatSync(path);
        assert(!stat.isSymbolicLink(), 'No build symlinks');
        if (stat.isDirectory()) {
          assert(directories.has(key), 'Unexpected build directory');
          directoryCount++; assert(directoryCount <= directories.size && directoryCount <= 1000, 'Actual directory count');
          walk(path);
        } else {
          assert(stat.isFile() && Object.hasOwn(expected, key), 'Only admitted regular build files');
          assert(Number.isSafeInteger(stat.size) && stat.size >= 0 && stat.size <= 32 * 1024 * 1024, 'Actual file byte cap');
          assert.equal(stat.size, expected[key].bytes, 'Actual/admitted file size');
          actualBytes += stat.size; assert(actualBytes <= 64 * 1024 * 1024 && actualBytes <= admittedBytes, 'Actual aggregate byte cap');
          files.push({ path, key, stat }); assert(files.length <= keys.length && files.length <= 500, 'Actual file count');
        }
      }
    } finally { handle.closeSync(); }
  }
  walk(directory);
  assert.equal(files.length, keys.length, 'Every admitted file exists');
  // Complete membership/count/stat admission happens before any content read.
  for (const { path, key, stat } of files.sort((a, b) => a.key.localeCompare(b.key))) {
    const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try {
      const before = fstatSync(fd);
      assert(before.isFile() && before.dev === stat.dev && before.ino === stat.ino && before.size === stat.size, 'Same admitted regular file');
      const digest = createHash('sha256'), buffer = Buffer.allocUnsafe(64 * 1024);
      let bytes = 0;
      for (;;) {
        const count = readSync(fd, buffer, 0, Math.min(buffer.length, stat.size - bytes + 1), null);
        if (count === 0) break;
        bytes += count; assert(bytes <= stat.size, 'File grew beyond admitted bytes');
        digest.update(buffer.subarray(0, count));
      }
      const after = fstatSync(fd);
      assert.equal(bytes, stat.size, 'Complete admitted file read');
      assert(after.isFile() && after.dev === stat.dev && after.ino === stat.ino && after.size === stat.size, 'File remained bound while hashing');
      result[key] = { bytes, sha256: digest.digest('hex') };
    } finally { closeSync(fd); }
  }
  return result;
}
assert.deepEqual(inventory(dist, binding.webFiles), binding.webFiles, 'Root-admitted exact built bytes');
const admissionPath = resolve(repo, binding.buildAdmission.receiptPath);
const admissionRelative = relative(repo, admissionPath);
assert(!admissionRelative.startsWith('..') && !isAbsolute(admissionRelative));
assert.equal(hash(readFileSync(admissionPath)), binding.buildAdmission.receiptSha256);
assert.equal(binding.artifactTransport.status, 'ROOT_REVIEWED_ENCRYPT_BEFORE_PUBLIC_ARTIFACT_UPLOAD');
assert.equal(binding.artifactTransport.plaintextPublicUpload, false);
assert.match(binding.artifactTransport.reviewReceiptSha256, /^[0-9a-f]{64}$/);
const transportReviewPath = resolve(repo, binding.artifactTransport.reviewReceiptPath);
const transportRelative = relative(repo, transportReviewPath);
assert(!transportRelative.startsWith('..') && !isAbsolute(transportRelative));
assert.equal(hash(readFileSync(transportReviewPath)), binding.artifactTransport.reviewReceiptSha256);
const require = createRequire(join(repo, 'package.json'));
const { chromium, expect } = require('@playwright/test');
const captureViewport = { width: sceneConfig.width, height: sceneConfig.height, deviceScaleFactor: sceneConfig.deviceScaleFactor };
const outputRoot = resolve(repo, 'work/media-capture-pilot');
mkdirSync(outputRoot, { recursive: true });
const output = join(outputRoot, `${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}-${Date.now()}`);
mkdirSync(output); // Exclusive run directory. Never overwrite an old take.
const started = performance.now(), deadline = started + 180_000;
const receipt = {
  status: 'RUNNING', schema: 'clearview-media-pilot-v1', captureSourceRevision: binding.captureSourceRevision,
  productSourceRevision: binding.productSourceRevision,
  runId: process.env.GITHUB_RUN_ID, attempt: process.env.GITHUB_RUN_ATTEMPT,
  bindingsSha256: hash(bindingBytes), buildAdmission: binding.buildAdmission,
  artifactTransport: binding.artifactTransport,
  scriptSha256: hash(readFileSync(import.meta.filename)), webFiles: binding.webFiles,
  toolchain: { node: process.version, playwright: require('@playwright/test/package.json').version,
    captureLockfileSha256: hash(readFileSync(join(repo, 'package-lock.json'))) },
  url: binding.url, sourceKind: binding.sourceKind, method: binding.captureMethod,
  scene, viewportPlanned: captureViewport,
  originalPngRasterRequired: { width: 1920, height: 888 },
  decodedVideoRaster: 'UNKNOWN_PENDING_FFPROBE', captionClearance: 'PENDING_NO_OVERLAY_IN_PILOT',
  native60fps: 'UNKNOWN_UNMEASURED', visualAcceptance: false, audioAcceptance: 'NOT_IN_SCOPE',
  ownerChromeAcceptance: false, fullFilmAcceptance: false,
  limits: { runMs: 180000, operationMs: 10000, streamBytes: 128 * 1024 * 1024,
    screenshotCount: 18, screenshotBytesEach: 8 * 1024 * 1024, screenshotBytesTotal: 48 * 1024 * 1024,
    traceSamples: 1500, traceBytes: 2 * 1024 * 1024, receiptBytes: 6 * 1024 * 1024, requests: 150 },
  actions: [], views: [], traceSamples: 0, requests: [], responses: [], errors: [], cleanup: {},
};
function save() {
  const bytes = Buffer.from(JSON.stringify(receipt, null, 2) + '\n');
  assert(bytes.length <= receipt.limits.receiptBytes, 'Receipt byte cap');
  writeFileSync(join(output, 'receipt.json'), bytes);
}
const stamp = () => ({ wallMs: Date.now(), elapsedMs: performance.now() - started });
const sleep = ms => new Promise(done => setTimeout(done, ms));
let fatalAsync = null;
async function bounded(promise, label, ms = 10000, cleanup = false) {
  const remaining = cleanup ? ms : Math.min(ms, deadline - performance.now());
  assert(remaining > 0, `${label}: overall deadline`);
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label}: deadline; stop take, no subsequent action`)), remaining);
    })]);
  } finally { clearTimeout(timer); }
}
function healthy() {
  if (fatalAsync) throw fatalAsync;
  assert(performance.now() < deadline, 'Overall deadline');
}
let browser, context, page, cdp, sourceHandle, recording = false, traceStop = false, traceJob, responseCollectionSealed = false;
const streams = new Set(), responseJobs = [];
let screenshotBytes = 0, sourceBinding, original;
async function launchOwnedBrowser(engine, remainingMs, scale = 2) {
  assert(Number.isFinite(remainingMs) && remainingMs > 0, 'Finite positive native launch budget');
  assert(scale === 1 || scale === 2, 'Reviewed native scale only');
  const timeout = Math.min(10000, Math.floor(remainingMs));
  assert(timeout > 0, 'Native launch budget exhausted');
  // Await the native timeout directly: never abandon ownership with an external race.
  return await engine.launch({ headless: false, timeout, args: [`--force-device-scale-factor=${scale}`] });
}
async function observeNativeRaster(phase) {
  const row = { phase, ...stamp() };
  (receipt.nativeRasterObservations ??= []).push(row); save();
  row.layoutMetrics = await bounded(cdp.send('Page.getLayoutMetrics'), 'Native raster layout metrics');
  try {
    row.windowForTarget = await bounded(cdp.send('Browser.getWindowForTarget'), 'Native raster window identity');
    row.windowBounds = await bounded(cdp.send('Browser.getWindowBounds', { windowId: row.windowForTarget.windowId }), 'Native raster window bounds');
  } catch (error) { row.windowUnavailable = error.message; }
  row.finished = stamp(); save();
}
function onResponse(response) {
  if (responseCollectionSealed) { fatalAsync ??= new Error('Response received after verification sealed'); return; }
  if (responseJobs.length >= receipt.limits.requests) { fatalAsync ??= new Error('Response count cap'); return; }
  const row = { url: response.url(), status: 'VERIFYING', started: stamp() };
  receipt.responses.push(row);
  const job = (async () => {
    try {
      const url = new URL(response.url());
      assert.equal(url.origin, new URL(binding.url).origin);
      const key = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
      row.path = key; row.httpStatus = response.status();
      assert(Object.hasOwn(binding.webFiles, key), `Unbound served resource: ${key}`);
      assert.equal(response.status(), 200);
      const bytes = await bounded(response.body(), 'Verify actual served bytes');
      row.bytes = bytes.length; row.sha256 = hash(bytes);
      assert.equal(bytes.length, binding.webFiles[key].bytes); assert.equal(row.sha256, binding.webFiles[key].sha256);
      row.status = 'VERIFIED';
    } catch (error) {
      row.status = 'FAILED'; row.error = { message: error.message, name: error.name };
      fatalAsync ??= error;
    } finally { row.finished = stamp(); }
  })();
  responseJobs.push(job);
}
async function sealResponseChecks() {
  // The caller first closes the owned context/browser. No new jobs may then join.
  responseCollectionSealed = true;
  if (page) page.off('response', onResponse);
  const record = { sealed: stamp(), jobs: responseJobs.length, records: receipt.responses.length, status: 'SETTLING' };
  receipt.responseVerification = record;
  try {
    const results = await bounded(Promise.allSettled(responseJobs), 'Settle every served-byte verification', 12000, true);
    record.jobOutcomes = results.map(result => result.status === 'fulfilled' ? { status: result.status }
      : { status: result.status, reason: String(result.reason) });
    assert.equal(record.records, record.jobs, 'One retained record per verification');
    assert(results.every(result => result.status === 'fulfilled'), 'Response verification job rejected');
    assert(receipt.responses.every(row => row.status === 'VERIFIED'), 'Every served response must verify');
    record.status = 'ALL_SETTLED_AND_VERIFIED';
  } catch (error) {
    record.status = 'FAILED'; record.error = { message: error.message, name: error.name };
    throw error;
  } finally { record.finished = stamp(); }
}
function readSourceSnapshot({ internet = false } = {}) {
    const root = document.querySelector('[data-testid="portal-root"]');
    if (!root) throw new Error('Built-in source is absent');
    let structuralSourceMarkup, countdown, financialOptions, renewalText;
    if (internet) {
      if (root.querySelectorAll('.portal.telecom').length !== 1) throw new Error('Internet sample identity missing');
      const selector = '.urgency-banner[data-countdown] > span > b';
      const clocks = root.querySelectorAll(selector);
      if (clocks.length !== 1 || clocks[0].childNodes.length === 0
        || !Array.from(clocks[0].childNodes).every(node => node.nodeType === 3)
        || !/^\d{2}:\d{2}$/.test(clocks[0].textContent)) throw new Error('Exactly one known live countdown required');
      countdown = { selector, value: clocks[0].textContent, performanceMs: performance.now() };
      const structural = root.cloneNode(true);
      // Only this known running timer text is normalized in a detached clone.
      // The raw sourceMarkup and timestamped timer remain in every snapshot.
      structural.querySelector(selector).textContent = '[RUNNING_COUNTDOWN]';
      structuralSourceMarkup = structural.outerHTML;
      financialOptions = Array.from(root.querySelectorAll('.addon-row')).map(label => {
        const input = label.querySelector('input[type="checkbox"]');
        return { label: label.querySelector('strong')?.textContent, amount: label.querySelector('b')?.textContent,
          sourceId: input?.getAttribute('data-clearview-id'), checked: input?.checked };
      });
      renewalText = root.querySelector('.renewal-disclosure')?.textContent;
    }
    return {
      url: location.href, timeOrigin: performance.timeOrigin, readyState: document.readyState,
      sourceMarkup: root.outerHTML,
      ...(internet ? { structuralSourceMarkup, countdown, financialOptions, renewalText } : {}),
      inputs: Array.from(root.querySelectorAll('input')).map(e => ({
        type: e.type, name: e.name, checked: e.checked, indeterminate: e.indeterminate,
        value: e.value, attributes: Array.from(e.attributes).map(a => [a.name, a.value]).sort(),
      })),
      due: document.querySelector('[data-testid="receipt-due"]')?.textContent,
      monthly: document.querySelector('[data-testid="receipt-monthly"]')?.textContent,
      sourceDue: root.querySelector('.portal-total strong')?.textContent,
      sourceMonthly: root.querySelector('[data-testid="portal-monthly"]')?.textContent,
      paymentMessage: root.querySelector('.portal-message')?.textContent ?? null,
      repairBadges: root.querySelectorAll('[data-clearview-badge]').length,
      status: document.querySelector('#clearview-session-notice')?.textContent,
      reviewChoices: Array.from(document.querySelectorAll('.repair-dialog input[type="checkbox"]')).map(e => ({
        label: Array.from(e.labels ?? []).map(label => label.textContent).join(' '),
        evidence: e.closest('.repair-choice')?.querySelector('.repair-evidence')?.textContent ?? '',
        checked: e.checked, disabled: e.matches(':disabled'), financial: Boolean(e.closest('.choice-financial')),
      })),
    };

}
async function state() {
  const value = await bounded(page.evaluate(readSourceSnapshot, { internet: scene === 'internet-review' }), 'Read genuine source');
  assert.equal(value.url, binding.url);
  if (sourceBinding) {
    assert.equal(value.timeOrigin, sourceBinding.timeOrigin, 'Original document retained');
    assert(await bounded(sourceHandle.evaluate(e => e.isConnected && e === document.querySelector('[data-testid="portal-root"]')), 'Original source identity'));
  }
  assert(value.inputs.every(e => e.type === 'checkbox' || e.value === ''), 'No personal input values');
  assert.equal(value.paymentMessage, null, 'Never activate payment');
  return value;
}
function sourceOnly(value) {
  const { sourceMarkup, inputs, due, monthly, sourceDue, sourceMonthly, paymentMessage, repairBadges } = value;
  return { sourceMarkup: value.structuralSourceMarkup ?? sourceMarkup, inputs, due, monthly, sourceDue, sourceMonthly, paymentMessage, repairBadges };
}
async function geometry(selector) {
  return bounded(page.locator(selector).evaluateAll(nodes => {
    if (!nodes.length) throw new Error('No logical capture region');
    const regions = nodes.map(e => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      let clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      const ancestors = [];
      for (let p = e.parentElement; p; p = p.parentElement) {
        const a = getComputedStyle(p), b = p.getBoundingClientRect();
        if (/auto|scroll|hidden|clip/.test(a.overflowX + a.overflowY)) {
          const box = { left: b.left + p.clientLeft, top: b.top + p.clientTop,
            right: b.left + p.clientLeft + p.clientWidth, bottom: b.top + p.clientTop + p.clientHeight };
          if (/auto|scroll|hidden|clip/.test(a.overflowX)) { clip.left = Math.max(clip.left, box.left); clip.right = Math.min(clip.right, box.right); }
          if (/auto|scroll|hidden|clip/.test(a.overflowY)) { clip.top = Math.max(clip.top, box.top); clip.bottom = Math.min(clip.bottom, box.bottom); }
          ancestors.push({ tag: p.tagName, className: p.className, rect: b.toJSON(), scrollTop: p.scrollTop, scrollLeft: p.scrollLeft });
        }
      }
      const text = [];
      for (const n of [e, ...e.querySelectorAll('*')]) {
        if (!Array.from(n.childNodes).some(t => t.nodeType === Node.TEXT_NODE && t.textContent.trim())) continue;
        const ns = getComputedStyle(n), nr = n.getBoundingClientRect();
        if (ns.display === 'none' || ns.visibility !== 'visible' || !nr.width || !nr.height) continue;
        text.push({ text: n.textContent.slice(0, 600), rect: nr.toJSON(), fontSize: ns.fontSize,
          lineHeight: ns.lineHeight, fontFamily: ns.fontFamily, color: ns.color, background: ns.backgroundColor });
      }
      return { tag: e.tagName, className: e.className, text: e.textContent, rect: r.toJSON(), clip, ancestors,
        fontSize: s.fontSize, textMetrics: text,
        complete: r.width > 0 && r.height > 0 && r.left >= clip.left - .5 && r.top >= clip.top - .5 && r.right <= clip.right + .5 && r.bottom <= clip.bottom + .5 };
    });
    return { viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio }, scrollX, scrollY, regions };
  }), 'Measure original logical regions');
}
async function captureOriginalPng(name) {
  const parameters = { format: 'png', fromSurface: true, captureBeyondViewport: false };
  // Only the first, pre-recording raster check may retry this known empty-image
  // response. Every later screenshot remains a single, fail-fast operation.
  if (name !== 'native-raster-before-recording' || recording || receipt.startCall
    || receipt.actions.length !== 0 || receipt.views.length !== 1) {
    return await bounded(cdp.send('Page.captureScreenshot', parameters), 'Original PNG');
  }
  assert(!receipt.screenshotPreflight, 'Only one initial screenshot preflight');
  const end = Math.min(deadline, performance.now() + 6000);
  const preflight = { status: 'CHECKING', maxAttempts: 3, budgetMs: 6000, attempts: [], started: stamp() };
  receipt.screenshotPreflight = preflight; save();
  async function step(operation, label) {
    healthy();
    const remaining = Math.floor(end - performance.now());
    assert(remaining > 0, `${label}: initial screenshot preflight deadline`);
    return await bounded(operation(), label, remaining);
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    healthy();
    assert(!recording && !receipt.startCall && receipt.actions.length === 0, 'Preflight cannot cross into a recorded action');
    const row = { attempt, phase: 'bring-forward', started: stamp() };
    preflight.attempts.push(row); save();
    try {
      await step(() => cdp.send('Page.bringToFront'), 'Initial page foreground');
      row.phase = 'document-ready'; save();
      await step(() => page.waitForFunction(() => document.visibilityState === 'visible' && document.readyState === 'complete',
        null, { timeout: Math.max(1, Math.floor(end - performance.now())) }), 'Initial visible document');
      row.phase = 'animation-frames'; save();
      row.readiness = await step(() => page.evaluate(() => new Promise(resolveReady => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolveReady({ visibility: document.visibilityState,
          readyState: document.readyState, hasFocus: document.hasFocus(), animationFrames: 2 })));
      })), 'Initial animation frames');
      assert(row.readiness.visibility === 'visible' && row.readiness.readyState === 'complete', 'Initial page must remain visible and ready');
      row.phase = 'screenshot'; save();
      const image = await step(() => cdp.send('Page.captureScreenshot', parameters), 'Initial original PNG');
      healthy();
      assert(performance.now() < end, 'Initial screenshot preflight deadline');
      row.status = 'CAPTURED'; row.finished = stamp();
      preflight.status = 'CAPTURED_PENDING_FRAME_CHECKS'; preflight.finished = stamp(); save();
      return image;
    } catch (error) {
      row.status = 'FAILED'; row.error = { name: error.name, message: error.message }; row.finished = stamp();
      row.retryAllowed = row.phase === 'screenshot'
        && error.message === 'cdpSession.send: Protocol error (Page.captureScreenshot): Unable to capture screenshot'
        && attempt < 3 && performance.now() < end && !fatalAsync
        && !recording && !receipt.startCall && receipt.actions.length === 0;
      preflight.status = row.retryAllowed ? 'RETRYING_INITIAL_EMPTY_IMAGE' : 'FAILED'; save();
      if (!row.retryAllowed) { preflight.finished = stamp(); save(); throw error; }
    }
  }
  throw new Error('Initial screenshot preflight exhausted');
}
async function frame(name, selector, holdMs = 4000, position = true) {
  healthy();
  if (position) {
    receipt.actions.push({ name: 'Ordinary framing scroll', selector, ...stamp() });
    await bounded(page.locator(selector).first().evaluate(e => e.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'smooth' })), 'Ordinary scroll');
  }
  let previous, stable = 0, measurement;
  const samples = [], end = performance.now() + 3000;
  while (performance.now() < end && samples.length < 30) {
    measurement = await geometry(selector);
    const key = JSON.stringify({ viewport: measurement.viewport, scrollX: measurement.scrollX, scrollY: measurement.scrollY,
      boxes: measurement.regions.map(r => ({ rect: r.rect, clip: r.clip, ancestors: r.ancestors })) });
    samples.push({ ...stamp(), geometrySha256: hash(key) });
    stable = previous === key ? stable + 1 : 0;
    previous = key;
    if (stable >= 2) break;
    await sleep(100);
  }
  const row = { name, selector, ...stamp(), geometry: measurement, settlement: samples, heldMsRequested: holdMs, acceptance: false };
  receipt.views.push(row); save();
  assert(receipt.views.length <= receipt.limits.screenshotCount);
  row.sourceBeforeImage = await state();
  const image = await captureOriginalPng(name);
  const bytes = Buffer.from(image.data, 'base64');
  assert(bytes.length <= receipt.limits.screenshotBytesEach);
  screenshotBytes += bytes.length; assert(screenshotBytes <= receipt.limits.screenshotBytesTotal);
  const file = `${String(receipt.views.length).padStart(2, '0')}-${name}.png`;
  writeFileSync(join(output, file), bytes, { flag: 'wx' });
  row.image = { file, bytes: bytes.length, sha256: hash(bytes), width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), ...stamp() };
  row.source = await state(); row.geometryAfterImage = await geometry(selector); save();
  assert.deepEqual(sourceOnly(row.source), sourceOnly(row.sourceBeforeImage), 'Screenshot must not mutate source');
  assert.deepEqual(row.geometryAfterImage, measurement, 'Native screenshot must not move or restyle the logical region');
  assert.deepEqual(measurement.viewport, { width: captureViewport.width, height: captureViewport.height, dpr: captureViewport.deviceScaleFactor });
  assert.equal(row.image.width, 1920); assert.equal(row.image.height, 888);
  assert(stable >= 2, 'No settled geometry within bounded observation');
  assert(measurement.regions.every(r => r.complete), `${name}: required logical region clipped; keep evidence, stop pilot`);
  row.originalPngPixelsPerCssPixel = row.image.width / measurement.viewport.width;
  row.fontProjection = [1920, 1100, 640].map(width => ({ width,
    minimumObservedTextPx: Math.min(...measurement.regions.flatMap(r => r.textMetrics.map(t => parseFloat(t.fontSize)))) * row.originalPngPixelsPerCssPixel * width / row.image.width,
    acceptance: 'REQUIRES_ORIGINAL_PIXEL_REVIEW_NOT_A_CSS_FONT_SIZE_CERTIFICATION' }));
  await bounded(sleep(holdMs), 'Genuine reading hold', holdMs + 1000);
  row.holdEnded = stamp(); row.sourceAfterHold = await state();
  assert.deepEqual(sourceOnly(row.sourceAfterHold), sourceOnly(row.source), 'Hold must not change source');
  row.completeLogicalViewObserved = true; save();
}
async function action(name, locator, key = 'Enter') {
  healthy();
  const row = { name, key, before: await state(), started: stamp() };
  receipt.actions.push(row); save();
  healthy();
  await bounded(locator.focus(), `${name}: focus`);
  healthy();
  await bounded(page.keyboard.press(key), `${name}: actual keyboard action`);
  row.finished = stamp(); save();
}
async function observeSourceHighlight(name, targetSelector, sourceId, originalStyle) {
  const target = page.locator(targetSelector);
  // Observe product-driven scrolling. Never scroll or restyle the source here.
  await bounded(page.waitForFunction(selector => {
    const e = document.querySelector(selector); if (!e) return false;
    const r = e.getBoundingClientRect();
    let left = 0, top = 0, right = innerWidth, bottom = innerHeight;
    for (let p = e.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p), b = p.getBoundingClientRect();
      if (/auto|scroll|hidden|clip/.test(s.overflowX)) { left = Math.max(left, b.left + p.clientLeft); right = Math.min(right, b.left + p.clientLeft + p.clientWidth); }
      if (/auto|scroll|hidden|clip/.test(s.overflowY)) { top = Math.max(top, b.top + p.clientTop); bottom = Math.min(bottom, b.top + p.clientTop + p.clientHeight); }
    }
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return r.width > 0 && r.height > 0 && r.left >= left && r.top >= top && r.right <= right && r.bottom <= bottom
      && (hit === e || e.contains(hit)) && e.style.outlineStyle === 'solid';
  }, targetSelector, { timeout: 1200 }), `${name}: actual visible highlighted source`, 1400);
  const moment = { name: `${name}-actual-highlight`, sourceId, targetSelector, originalStyle, ...stamp(),
    kind: 'TRANSIENT_PRODUCT_HIGHLIGHT_NOT_SETTLED_HOLD', acceptance: false };
  receipt.views.push(moment); assert(receipt.views.length <= receipt.limits.screenshotCount); save();
  // Capture before additional geometry reads consume the 1500ms product pulse.
  const png = await bounded(cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false }), 'Actual temporary highlight PNG');
  const bytes = Buffer.from(png.data, 'base64');
  assert(bytes.length <= receipt.limits.screenshotBytesEach);
  screenshotBytes += bytes.length; assert(screenshotBytes <= receipt.limits.screenshotBytesTotal);
  assert.equal(bytes.readUInt32BE(16), 1920); assert.equal(bytes.readUInt32BE(20), 888);
  const file = `${String(receipt.views.length).padStart(2, '0')}-${moment.name}.png`; writeFileSync(join(output, file), bytes, { flag: 'wx' });
  moment.image = { file, bytes: bytes.length, sha256: hash(bytes), width: 1920, height: 888, ...stamp() };
  save();
  moment.inlineOutlineAfterImage = await target.evaluate(e => ({ value: e.style.getPropertyValue('outline'), style: e.style.outlineStyle,
    width: e.style.outlineWidth, color: e.style.outlineColor, priority: e.style.getPropertyPriority('outline'), offset: e.style.outlineOffset }));
  moment.postImageCheck = stamp();
  assert.equal(moment.inlineOutlineAfterImage.style, 'solid'); assert.equal(moment.inlineOutlineAfterImage.width, '3px');
  assert.equal(moment.inlineOutlineAfterImage.color, 'rgb(239, 68, 68)');
  assert.equal(moment.inlineOutlineAfterImage.priority, 'important');
  moment.geometryAfterImage = await geometry(targetSelector);
  moment.stateDuring = await state();
  const duringValues = { ...sourceOnly(moment.stateDuring) };
  const originalValues = { ...original };
  delete duringValues.sourceMarkup;
  delete originalValues.sourceMarkup;
  // A located checkbox owns a temporary style attribute. Normalize only that
  // target's style for the transient comparison; exact full markup is checked below.
  duringValues.inputs = duringValues.inputs.map(input => {
    if (!input.attributes.some(([key, value]) => key === 'data-clearview-id' && value === sourceId)) return input;
    const before = originalValues.inputs.find(item => item.attributes.some(([key, value]) => key === 'data-clearview-id' && value === sourceId));
    assert(before, 'Located input belongs to the original source');
    return { ...input, attributes: [...input.attributes.filter(([key]) => key !== 'style'), ...before.attributes.filter(([key]) => key === 'style')].sort() };
  });
  assert.deepEqual(duringValues, originalValues, 'Locate must not change financial/input values or create repairs');
  await expect.poll(() => target.getAttribute('style'), { timeout: 3000 }).toBe(originalStyle);
  assert.deepEqual(sourceOnly(await state()), original, 'Locate highlight cleanup restores exact original source');
  moment.finished = stamp();
  (receipt.locateObservations ??= []).push({ name, sourceId, viewIndex: receipt.views.length - 1,
    exactSourceRestored: true, finished: moment.finished }); save();
  return moment;
}
async function locateSource(name, actionName, targetSelector, evidence, repeatAfterExpiry = false) {
  const opener = page.getByRole('button', { name: actionName, exact: true });
  const target = page.locator(targetSelector);
  const openerElement = await opener.elementHandle();
  const sourceElement = await target.elementHandle();
  assert(openerElement && sourceElement, 'Original opener and source have exact element bindings');
  const sourceId = await opener.getAttribute('data-cv-source');
  assert.match(sourceId, /^cv-\d+$/);
  await expect(target).toHaveAttribute('data-clearview-id', sourceId);
  assert.deepEqual(sourceOnly(await state()), original);
  const originalStyle = await target.getAttribute('style');
  await action(`Find actual ${name} source`, opener);
  const firstHighlight = await observeSourceHighlight(name, targetSelector, sourceId, originalStyle);
  await expect(page.locator('.source-selection')).toContainText('You are inspecting this item');
  await expect(page.locator('.source-selection')).toContainText(evidence);
  await expect(page.locator('.source-selection')).toContainText('Finding this item does not remove or dispute a charge.');
  await expect(page.locator('#clearview-session-notice')).toHaveText('Matching source found. ClearView tried to scroll to it and briefly added an outline. No charge was removed or disputed. Use Back to the finding I opened to continue.');
  await frame(`${name}-located-source`, `.source-selection, ${targetSelector}`, 2500, false);
  if (repeatAfterExpiry) {
    const repeat = page.getByRole('button', { name: 'Highlight again', exact: true });
    await expect(repeat).toHaveCount(1);
    await expect(repeat).toBeEnabled();
    await expect(target).toHaveAttribute('data-clearview-id', sourceId);
    assert.equal(await target.getAttribute('style'), originalStyle);
    assert(await target.evaluate((element, originalElement) => element === originalElement, sourceElement), 'Repeat keeps the exact original source element');
    assert.deepEqual(sourceOnly(await state()), original, 'First pulse expired before the repeat action');
    const selectedText = await page.locator('.source-selection').textContent();
    await action(`Highlight actual ${name} source again after expiry`, repeat);
    const repeatedHighlight = await observeSourceHighlight(`${name}-repeat`, targetSelector, sourceId, originalStyle);
    await expect(repeat).toBeFocused();
    await expect(target).toHaveAttribute('data-clearview-id', sourceId);
    assert(await target.evaluate((element, originalElement) => element === originalElement, sourceElement), 'Repeat does not replace the source element');
    assert.equal(await page.locator('.source-selection').textContent(), selectedText, 'Repeat retains the exact selected-source explanation');
    assert(repeatedHighlight.elapsedMs > firstHighlight.finished.elapsedMs, 'Repeat follows the recorded first cleanup');
    (receipt.repeatObservations ??= []).push({ name, sourceId, firstHighlightName: firstHighlight.name,
      repeatedHighlightName: repeatedHighlight.name, originalSourceRestoredBeforeRepeat: true,
      originalSourceRestoredAfterRepeat: true, sameSourceElement: true, repeatFocusedAfterCleanup: true, ...stamp() }); save();
    await frame(`${name}-repeat-located-source`, `.source-selection, ${targetSelector}`, 2500, false);
  }
  await action(`Return from ${name} to its original finding`, page.getByRole('button', { name: 'Back to the finding I opened', exact: true }));
  await expect(page.locator('.source-selection')).toHaveCount(0);
  await expect(opener).toBeFocused();
  assert(await openerElement.evaluate(element => element.isConnected && document.activeElement === element), 'Back restores the exact original opener element');
  assert(await target.evaluate((element, originalElement) => element === originalElement, sourceElement), 'Back preserves the exact original source element');
  await expect(page.locator('#clearview-session-notice')).toHaveText('Back at the finding you opened. To change the page, use Review Suggested Changes, then Apply Selected Changes.');
  assert.deepEqual(sourceOnly(await state()), original);
  const openerSelector = `.finding button[aria-label=${JSON.stringify(actionName)}]`;
  await expect(page.locator(openerSelector)).toHaveCount(1);
  await frame(`${name}-return-to-finding`, openerSelector, 1500, false);
  (receipt.returnObservations ??= []).push({ name, sourceId, originalOpenerFocused: true,
    sameSourceElement: true, exactSourceRestored: true, ...stamp() }); save();
  await openerElement.dispose();
  await sourceElement.dispose();
}
function assertInternetFinancialState(value, checked) {
  assert.equal(typeof checked, 'boolean');
  assert.equal(value.due, '$0.00', 'Internet one-time identified amount remains zero');
  assert.equal(value.monthly, checked ? '$84.98' : '$55.00', 'Current monthly excludes the future renewal');
  assert.equal(value.sourceMonthly, checked ? '$84.98/mo' : '$55.00/mo', 'Actual page monthly agrees');
  assert.equal(value.sourceDue, value.sourceMonthly, 'Internet source total is monthly, not one-time');
  assert.equal(value.paymentMessage, null, 'No checkout confirmation');
  assert.equal(value.renewalText, 'Promotional rate auto-renews at $89.99/mo after 12 months.', 'Original renewal terms retained');
  const expected = [['Whole-Home Device Shield', '$19.99/mo'], ['Priority Router Care', '$9.99/mo']];
  assert.equal(value.financialOptions.length, 2, 'Exactly two known Internet add-ons');
  assert.equal(value.inputs.length, 2, 'Only the two sample checkboxes');
  const ids = new Set();
  for (const [label, amount] of expected) {
    const options = value.financialOptions.filter(option => option.label === label);
    assert.equal(options.length, 1, 'Unique original financial choice label');
    assert.equal(options[0].amount, amount); assert.equal(options[0].checked, checked);
    assert.match(options[0].sourceId, /^cv-\d+$/); ids.add(options[0].sourceId);
  }
  assert.equal(ids.size, 2, 'Distinct original financial source IDs');
  assert(value.inputs.every(input => input.type === 'checkbox' && input.checked === checked && !input.indeterminate));
}
function assertInternetProposals(value, selected) {
  assert.equal(selected.length, 2);
  const financial = value.reviewChoices.filter(choice => choice.financial);
  assert.equal(financial.length, 2, 'Exactly two financial proposals');
  for (const [index, label] of ['Whole-Home Device Shield', 'Priority Router Care'].entries()) {
    const matches = financial.filter(choice => choice.evidence.includes(label));
    assert.equal(matches.length, 1, 'Proposal must retain the original option evidence');
    assert.equal(matches[0].checked, selected[index], 'Only explicit proposal choices may change');
    assert.equal(matches[0].disabled, false, 'Financial proposal is operable');
  }
}
function assertInternetInputEvents(events, sourceIds, checked) {
  assert.equal(sourceIds.length, 2); assert.equal(new Set(sourceIds).size, 2);
  assert.equal(events.length, 4, 'Exactly one input and change event per actual financial source');
  assert(events.every(event => ['input', 'change'].includes(event.type) && sourceIds.includes(event.sourceId)
    && event.inputType === 'checkbox' && event.checked === checked), 'No submit or unrelated source event');
  for (const sourceId of sourceIds) {
    assert.deepEqual(Array.from(events.filter(event => event.sourceId === sourceId), event => event.type), ['input', 'change']);
  }
}
async function internetReview() {
  receipt.sourceComparison = { mode: 'DETACHED_CLONE_COUNTDOWN_TEXT_ONLY',
    selector: '.urgency-banner[data-countdown] > span > b',
    meaning: 'Raw sourceMarkup and live timer are retained; stability/restore comparison ignores only the one elapsed countdown text.' };
  const sourceIds = sourceBinding.financialOptions.map(option => option.sourceId);
  const originalInputs = await page.locator('[data-testid="portal-root"] .addon-row input[type="checkbox"]').elementHandles();
  assert.equal(originalInputs.length, 2);
  receipt.internetInputIdentity = [];
  const sameInputs = async phase => {
    for (const [index, element] of originalInputs.entries()) {
      assert(await bounded(element.evaluate((node, sourceId) => node.isConnected
        && node === document.querySelector(`[data-testid="portal-root"] input[data-clearview-id="${sourceId}"]`), sourceIds[index]),
      'Original Internet input identity'), 'Internet source checkbox must remain the original element');
    }
    receipt.internetInputIdentity.push({ phase, sameOriginalElements: true, sourceIds, ...stamp() }); save();
  };
  const events = await bounded(page.getByTestId('portal-root').evaluateHandle(root => {
    const seen = [];
    const listener = event => seen.push({ type: event.type, at: performance.now(), wallMs: Date.now(),
      sourceId: event.target.getAttribute?.('data-clearview-id') ?? null,
      inputType: event.target.type ?? null, checked: event.target.checked ?? null });
    for (const type of ['input', 'change', 'submit']) root.addEventListener(type, listener);
    return { seen, remove: () => { for (const type of ['input', 'change', 'submit']) root.removeEventListener(type, listener); } };
  }), 'Observe actual Internet source events');
  const readEvents = () => bounded(events.evaluate(value => value.seen), 'Read Internet source events');
  try {
    const sourceBill = '[data-testid="portal-root"] .portal-section';
    await frame('internet-simulated-context', '.workspace-toolbar, .portal-brand, .protection-card', 2500, false);
    await frame('internet-original-identified-totals', '.receipt-heading, .receipt-scope, .receipt-totals', 3000);
    await frame('internet-original-source-plan', sourceBill, 3000);
    assertInternetFinancialState(await state(), true);
    await action('Open Internet change review', page.getByTestId('safe-toggle'));
    const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
    await expect(dialog).toBeVisible();
    const labels = ['Whole-Home Device Shield', 'Priority Router Care'];
    const selectors = labels.map(label => `.choice-financial:has-text("${label}")`);
    const choices = selectors.map(selector => dialog.locator(selector).getByRole('checkbox', { name: 'Uncheck selected add-on', exact: true }));
    for (const choice of choices) { await expect(choice).toHaveCount(1); await expect(choice).not.toBeChecked(); }
    receipt.internetReviewDefault = await state();
    assertInternetFinancialState(receipt.internetReviewDefault, true);
    assertInternetProposals(receipt.internetReviewDefault, [false, false]);
    assert.deepEqual(sourceOnly(receipt.internetReviewDefault), original, 'Review does not change source except elapsed countdown text');
    await frame('internet-review-explanation', '.repair-dialog h2, .dialog-intro', 2500);
    await frame('internet-shield-default-off', selectors[0], 2500);
    await frame('internet-care-default-off', selectors[1], 2500);
    receipt.internetOptIns = [];
    for (let index = 0; index < choices.length; index++) {
      await action(`Explicit opt-in to uncheck ${labels[index]}`, choices[index], 'Space');
      const selected = await state();
      assertInternetProposals(selected, index === 0 ? [true, false] : [true, true]);
      assertInternetFinancialState(selected, true);
      await sameInputs(`proposal-${index + 1}`);
      assert.deepEqual(sourceOnly(selected), original, 'Explicit review choice is not Apply');
      assert.deepEqual(await readEvents(), [], 'Review emits no source input, change or submit');
      receipt.internetOptIns.push({ label: labels[index], snapshot: selected, ...stamp() }); save();
      await frame(index === 0 ? 'internet-shield-explicit-opt-in' : 'internet-care-explicit-opt-in', selectors[index], 2000);
    }
    await frame('internet-apply-command-and-page-only-scope', '.dialog-actions', 2000);
    assertInternetProposals(await state(), [true, true]);
    await action('Apply reviewed Internet changes', dialog.getByRole('button', { name: 'Apply Selected Changes', exact: true }));
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$55.00');
    await expect(page.getByTestId('portal-monthly')).toHaveText('$55.00/mo');
    await expect(page.locator('#page-review-title')).toHaveText('Your selected changes are applied.');
    await expect(page.locator('#clearview-session-notice')).toHaveText(/^\d+ page elements changed\. 0 actions skipped\. 0 conflicts\.$/);
    receipt.appliedSource = await state(); assertInternetFinancialState(receipt.appliedSource, false);
    assert(receipt.appliedSource.repairBadges > 0);
    await sameInputs('applied');
    assert.deepEqual(receipt.appliedSource.financialOptions.map(option => option.sourceId), sourceIds);
    receipt.internetApplyEvents = await readEvents(); assertInternetInputEvents(receipt.internetApplyEvents, sourceIds, false);
    await frame('internet-applied-result-and-limits', '.protection-card.is-protected', 4000);
    await frame('internet-applied-source-plan', sourceBill, 3000);
    await frame('internet-applied-identified-totals', '.receipt-heading, .receipt-scope, .receipt-totals, .receipt-change', 3500);
    const future = page.locator('.other-prices > div').filter({ hasText: '$89.99' });
    await expect(future).toHaveCount(1);
    await expect(future.locator('.other-price-label')).toContainText('after 12 months');
    await expect(future.locator('.other-price-reason')).toHaveText('Future or promotional renewal rate.');
    receipt.internetFutureRenewal = { text: await future.textContent(), monthly: (await state()).monthly, ...stamp() }; save();
    await frame('internet-future-renewal-is-separate', '.other-prices > div:has-text("89.99"), .receipt-note', 3500);
    await frame('internet-restore-command-and-limits', '.protection-card.is-protected', 2000);
    await action('Restore the original Internet choices', page.getByRole('button', { name: 'Restore Original Page', exact: true }));
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$84.98');
    await expect(page.getByTestId('portal-monthly')).toHaveText('$84.98/mo');
    receipt.restoredSource = await state(); assertInternetFinancialState(receipt.restoredSource, true);
    await sameInputs('restored');
    assert.deepEqual(sourceOnly(receipt.restoredSource), original, 'Restore matches original source except elapsed countdown text');
    assert.deepEqual(receipt.restoredSource.financialOptions, sourceBinding.financialOptions, 'Original charge identity and selection restored');
    const allEvents = await readEvents();
    assert.deepEqual(allEvents.slice(0, 4), receipt.internetApplyEvents);
    receipt.internetRestoreEvents = allEvents.slice(4); assertInternetInputEvents(receipt.internetRestoreEvents, sourceIds, true);
    receipt.internetRestoration = { rawMarkupEqual: receipt.restoredSource.sourceMarkup === sourceBinding.sourceMarkup,
      structuralMarkupEqual: receipt.restoredSource.structuralSourceMarkup === sourceBinding.structuralSourceMarkup,
      inputsEqual: JSON.stringify(receipt.restoredSource.inputs) === JSON.stringify(sourceBinding.inputs),
      originalCountdown: sourceBinding.countdown, restoredCountdown: receipt.restoredSource.countdown,
      meaning: 'Raw timer continued at real time. Only its text is excluded from structural equality.' };
    await frame('internet-restored-source-plan', sourceBill, 3000);
    await frame('internet-restored-identified-totals', '.receipt-heading, .receipt-scope, .receipt-totals', 2500);
  } finally {
    receipt.sourceEvents = await bounded(events.evaluate(value => { value.remove(); return value.seen; }), 'Close Internet event observation');
    await events.dispose();
    for (const element of originalInputs) await element.dispose();
    save();
  }
}
async function trace() {
  const file = join(output, 'motion-observations.jsonl');
  writeFileSync(file, '', { flag: 'wx' }); let bytes = 0;
  while (!traceStop) {
    if (receipt.traceSamples >= receipt.limits.traceSamples) throw new Error('Trace sample cap');
    const sample = await bounded(page.evaluate(() => ({ wallMs: Date.now(), performanceMs: performance.now(), timeOrigin: performance.timeOrigin,
      scrollY, portalScroll: document.querySelector('.portal-viewport')?.scrollTop,
      assistantScroll: document.querySelector('.hud-scroll')?.scrollTop, dialogScroll: document.querySelector('dialog[open]')?.scrollTop ?? null,
      sourceChecked: document.querySelector('.portal input[type="checkbox"]')?.checked,
      sourceCheckboxes: Array.from(document.querySelectorAll('.portal input[type="checkbox"]')).map(e => ({ sourceId: e.getAttribute('data-clearview-id'), checked: e.checked })),
      proposedChoices: Array.from(document.querySelectorAll('.choice-financial input')).map(e => ({ checked: e.checked })),
      countdown: document.querySelector('.urgency-banner[data-countdown] > span > b')?.textContent ?? null,
      proposedChoice: document.querySelector('.choice-financial input')?.checked ?? null,
      monthly: document.querySelector('[data-testid="receipt-monthly"]')?.textContent,
      sourceMonthly: document.querySelector('[data-testid="portal-monthly"]')?.textContent,
    })), 'Read-only motion observation');
    const line = JSON.stringify({ received: stamp(), sample }) + '\n';
    bytes += Buffer.byteLength(line); assert(bytes <= receipt.limits.traceBytes);
    appendFileSync(file, line); receipt.traceSamples++;
    await sleep(100);
  }
  receipt.motionObservationFile = { file: 'motion-observations.jsonl', bytes, sha256: hash(readFileSync(file)),
    meaning: 'Observed DOM/browser times, NOT encoded frame PTS or measured native cadence' };
}
async function drain(handle) {
  const file = join(output, 'native-recording.bin');
  writeFileSync(file, '', { flag: 'wx' });
  const record = { file: 'native-recording.bin', chunks: [], bytes: 0, eof: false, started: stamp() };
  receipt.recording = record; save();
  const end = performance.now() + 30000;
  for (let index = 0; index < 256 && performance.now() < end; index++) {
    const chunk = await bounded(cdp.send('IO.read', { handle, size: 1024 * 1024 }), 'Native stream read', Math.min(10000, end - performance.now()), true);
    const bytes = Buffer.from(chunk.data, chunk.base64Encoded ? 'base64' : 'utf8');
    assert(record.bytes + bytes.length <= receipt.limits.streamBytes, 'Native stream cap');
    appendFileSync(file, bytes); record.bytes += bytes.length;
    record.chunks.push({ bytes: bytes.length, eof: Boolean(chunk.eof), ...stamp() });
    if (chunk.eof) { record.eof = true; break; }
    if (!bytes.length) await sleep(20);
  }
  record.sha256 = hash(readFileSync(file)); record.finished = stamp(); save();
  assert(record.eof && record.bytes > 0, 'Complete nonempty original native stream required');
}

save();
try {
  receipt.nativeRasterConfiguration = { browserArguments: [`--force-device-scale-factor=${captureViewport.deviceScaleFactor}`],
    xvfbScreen: '2560x1600x24', evidence: 'CONFIGURED_NOT_OBSERVED' };
  receipt.nativeLaunchBudgetMs = Math.min(10000, Math.floor(deadline - performance.now()));
  browser = await launchOwnedBrowser(chromium, receipt.nativeLaunchBudgetMs, captureViewport.deviceScaleFactor);
  context = await bounded(browser.newContext({ viewport: { width: captureViewport.width, height: captureViewport.height }, deviceScaleFactor: captureViewport.deviceScaleFactor,
    locale: 'en-US', timezoneId: 'America/Chicago' }), 'Create isolated development capture context');
  page = await context.newPage(); page.setDefaultTimeout(10000); page.setDefaultNavigationTimeout(20000);
  page.on('pageerror', error => { fatalAsync ??= error; receipt.errors.push({ kind: 'pageerror', message: error.message }); });
  page.on('request', request => {
    if (receipt.requests.length >= receipt.limits.requests) { fatalAsync ??= new Error('Request count cap'); return; }
    const row = { method: request.method(), url: request.url(), ...stamp() };
    receipt.requests.push(row);
    if (row.method !== 'GET' || new URL(row.url).origin !== new URL(binding.url).origin) fatalAsync ??= new Error('Unexpected request; no further capture actions');
  });
  page.on('response', onResponse);
  cdp = await context.newCDPSession(page);
  receipt.browserVersion = await bounded(cdp.send('Browser.getVersion'), 'Actual browser version');
  try { receipt.browserCommandLine = await bounded(cdp.send('Browser.getBrowserCommandLine'), 'Actual browser flags'); }
  catch (error) { receipt.browserCommandLine = { unavailable: error.message }; }
  const response = await bounded(page.goto(binding.url, { waitUntil: 'load' }), 'One navigation', 20000);
  assert.equal(response.status(), 200);
  await bounded(page.evaluate(async () => { await document.fonts.ready; }), 'Actual font readiness');
  if (scene === 'internet-review') {
    // Initial scene selection precedes source binding and recorder/preflight.
    // It is recorded separately, never passed off as recorded demonstration footage.
    receipt.initialScenarioSelection = { scenario: 'subscription', recorded: false, started: stamp() }; save();
    await bounded(page.getByTestId('scenario-subscription').click(), 'Choose the actual built-in Internet sample');
    receipt.initialScenarioSelection.finished = stamp(); save();
  }
  await expect(page.getByTestId(`scenario-${sceneConfig.scenario}`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('receipt-monthly')).toHaveText(scene === 'internet-review' ? '$84.98' : '$29.99');
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  await Promise.all(responseJobs); healthy();
  sourceHandle = await page.getByTestId('portal-root').elementHandle();
  sourceBinding = await state(); original = sourceOnly(sourceBinding); receipt.initialSource = sourceBinding;
  if (scene === 'internet-review') {
    assertInternetFinancialState(sourceBinding, true);
  } else {
    assert.equal(original.due, '$334.00'); assert.equal(original.sourceDue, '$334.00');
    assert.equal(original.sourceMonthly, '$29.99/mo');
    assert.equal(original.inputs.filter(e => e.type === 'checkbox').length, 1);
    assert(original.inputs.find(e => e.type === 'checkbox').checked);
  }
  await observeNativeRaster('before-recording');
  await frame('native-raster-before-recording', '.workspace-toolbar', 0, false);
  receipt.startParameters = { audio: false, maxWidth: 1920, maxHeight: 888, frameRate: 60, captureArea: 'target' };
  receipt.startCall = { before: stamp() }; save();
  let start;
  try { start = await bounded(cdp.send('Page.startScreenRecording', receipt.startParameters), 'Native page recorder start'); }
  catch (error) { receipt.nativeApiStatus = 'UNAVAILABLE_OR_START_FAILED'; throw error; }
  recording = true;
  assert.equal(typeof start.stream, 'string', 'Native recorder must return an actual stream');
  streams.add(start.stream); receipt.startCall.after = stamp(); receipt.nativeApiStatus = 'STARTED_NOT_YET_DECODED';
  await observeNativeRaster('after-recording-start');
  traceJob = trace().catch(error => { fatalAsync ??= error; });
  if (scene === 'internet-review') {
    await internetReview();
  } else if (scene === 'wide-locate') {
    await frame('wide-medical-context', '.workspace-toolbar, .portal-brand, .protection-card', 3500, false);
    const events = await page.getByTestId('portal-root').evaluateHandle(root => {
      const seen = []; const listener = event => seen.push({ type: event.type, at: performance.now() });
      for (const type of ['input', 'change', 'submit']) root.addEventListener(type, listener);
      return { seen, remove: () => { for (const type of ['input', 'change', 'submit']) root.removeEventListener(type, listener); } };
    });
    await frame('fee-finding-and-source-context', '.finding[data-finding-category="hidden-fee"]', 3000);
    await locateSource('fee', 'Find on Page: A price is easy to miss', '[data-testid="facility-fee"]', 'Administrative Facility Fee', true);
    await frame('membership-finding-and-source-context', '.finding[data-finding-category="dark-pattern"]', 3000);
    await locateSource('membership', 'Find on Page: An option is already selected', '[data-testid="portal-root"] input[type="checkbox"]', 'Priority Telehealth Membership');
    receipt.sourceEvents = await events.evaluate(value => { value.remove(); return value.seen; });
    await events.dispose(); assert.deepEqual(receipt.sourceEvents, [], 'Locate, Highlight again and Back dispatch no input, change or submit');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    receipt.locateOnlyFinalSource = await state();
    assert.deepEqual(sourceOnly(receipt.locateOnlyFinalSource), original);
  } else {
  await frame('sample-context', '.workspace-toolbar', 3000, false);
  await action('Explicit rescan of built-in medical sample', page.getByRole('button', { name: 'Rescan portal', exact: true }));
  await expect(page.locator('#clearview-session-notice')).toContainText('Scan updated.');
  assert.deepEqual(sourceOnly(await state()), original, 'Scan is read-only apart from already-present stable source IDs');
  await frame('review-summary', '.protection-card', 5000);
  await frame('identified-totals-and-limits', '.receipt-heading, .receipt-scope, .receipt-totals', 6000);
  const sourceBill = '[data-testid="portal-root"] .portal-section:last-of-type';
  await frame('original-source-bill', sourceBill, 5000);
  await action('Open real review', page.getByTestId('safe-toggle'));
  const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
  await expect(dialog).toBeVisible();
  const choice = dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
  await expect(choice).not.toBeChecked(); assert.deepEqual(sourceOnly(await state()), original);
  await frame('review-explanation', '.repair-dialog h2, .dialog-intro', 6500);
  await frame('financial-choice-off-and-limits', '.choice-financial', 6500);
  await action('Explicit opt-in to uncheck the sample membership', choice, 'Space');
  await expect(choice).toBeChecked(); assert.deepEqual(sourceOnly(await state()), original, 'Review choice must not mutate source');
  await frame('financial-choice-on-and-limits', '.choice-financial', 3500, false);
  await frame('apply-command-and-scope', '.dialog-actions', 3000);
  await action('Apply selected changes', dialog.getByRole('button', { name: 'Apply Selected Changes', exact: true }));
  await expect(page.getByRole('button', { name: 'Restore Original Page', exact: true })).toBeVisible();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$0.00');
  await expect(page.locator('#page-review-title')).toHaveText('Your selected changes are applied.');
  await expect(page.locator('#clearview-session-notice')).toHaveText(/^\d+ page elements changed\. 0 actions skipped\. 0 conflicts\.$/);
  const applied = await state(); receipt.appliedSource = applied;
  assert.equal(applied.due, '$334.00'); assert.equal(applied.sourceDue, '$334.00');
  assert.equal(applied.sourceMonthly, '$0.00/mo'); assert.equal(applied.inputs.find(e => e.type === 'checkbox').checked, false);
  assert.notEqual(applied.sourceMarkup, original.sourceMarkup); assert(applied.repairBadges > 0);
  await frame('applied-result-and-qualifications', '.protection-card.is-protected', 8000);
  await frame('applied-source-bill', sourceBill, 5000);
  await frame('applied-totals-and-limits', '.receipt-heading, .receipt-scope, .receipt-totals, .receipt-change', 6500);
  await frame('restore-command-and-limits', '.protection-card.is-protected', 4000);
  await action('Restore this source', page.getByRole('button', { name: 'Restore Original Page', exact: true }));
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  receipt.restoredSource = await state(); assert.deepEqual(sourceOnly(receipt.restoredSource), original, 'Exact source properties and markup restored');
  await frame('restored-result', '.protection-card', 4000);
  await frame('restored-source-bill', sourceBill, 4000);
  }
  receipt.flowAssertionsPassed = true;
  healthy();
  receipt.status = 'FLOW_COMPLETE_CLEANUP_PENDING';
} catch (error) {
  receipt.status = 'FAILED_PILOT'; receipt.failure = { message: error.message, stack: error.stack, ...stamp() };
  process.exitCode = 1;
} finally {
  traceStop = true;
  if (traceJob) try { await bounded(traceJob, 'Stop read-only trace', 12000, true); } catch (error) { receipt.cleanup.traceError = error.message; }
  if (recording) {
    try {
      receipt.stopCall = { before: stamp() };
      const stop = await bounded(cdp.send('Page.stopScreenRecording'), 'Stop native recording once', 10000, true);
      recording = false; assert.equal(typeof stop.stream, 'string'); streams.add(stop.stream); receipt.stopCall.after = stamp();
      await drain(stop.stream);
    } catch (error) { receipt.cleanup.recordingError = error.message; }
  }
  for (const handle of streams) {
    try { await bounded(cdp.send('IO.close', { handle }), 'Close owned stream', 3000, true); }
    catch (error) { (receipt.cleanup.streamErrors ??= []).push(error.message); }
  }
  if (context) try { await bounded(context.close(), 'Close owned context', 5000, true); receipt.cleanup.contextClosed = true; }
  catch (error) { receipt.cleanup.contextError = error.message; }
  if (browser) try { await bounded(browser.close(), 'Close owned browser', 5000, true); receipt.cleanup.browserClosed = true; }
  catch (error) { receipt.cleanup.browserError = error.message; }
  try { await sealResponseChecks(); receipt.cleanup.responseChecksSealed = true; }
  catch (error) { receipt.cleanup.responseVerificationError = error.message; }
  try { assert.deepEqual(inventory(dist, binding.webFiles), binding.webFiles); receipt.cleanup.buildUnchanged = true; }
  catch (error) { receipt.cleanup.buildError = error.message; }
  if (fatalAsync || Object.keys(receipt.cleanup).some(key => /error/i.test(key)) || !receipt.recording?.eof
    || receipt.responseVerification?.status !== 'ALL_SETTLED_AND_VERIFIED') {
    receipt.status = 'FAILED_PILOT'; receipt.asyncFailure = fatalAsync?.message ?? null; process.exitCode = 1;
  } else if (receipt.flowAssertionsPassed && receipt.status !== 'FAILED_PILOT') receipt.status = 'CAPTURED_PENDING_DECODE_AND_VISUAL_REVIEW';
  receipt.finished = stamp(); save();
  console.log(JSON.stringify({ status: receipt.status, output, native60fps: receipt.native60fps, visualAcceptance: false }));
}
