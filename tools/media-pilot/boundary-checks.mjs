import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, constants } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve, join, relative, sep, isAbsolute } from 'node:path';
import vm from 'node:vm';

// Isolated checks of actual parsed functions. The capture module is never imported.
// The filesystem, launch engine and response objects below are fabricated inputs.
const require = createRequire(join(resolve(process.env.PILOT_CHECK_REPO), 'package.json'));
const { parse } = require('@typescript-eslint/typescript-estree');
const pilotPath = resolve(import.meta.dirname, process.env.PILOT_CHECK_SOURCE ?? 'capture-pilot.mjs');
const source = readFileSync(pilotPath, 'utf8');
const tree = parse(source, { range: true, sourceType: 'module' });
const names = ['inventory', 'launchOwnedBrowser', 'onResponse', 'sealResponseChecks'];
const functions = new Map(tree.body.filter(node => node.type === 'FunctionDeclaration').map(node => [node.id.name, source.slice(...node.range)]));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function load(namesToLoad, globals = {}) {
  const context = vm.createContext({ assert, createHash, hash, Buffer, URL, resolve, join, relative, sep, isAbsolute, constants, ...globals });
  const snippets = namesToLoad.map(name => { assert(functions.has(name), `Actual function exists: ${name}`); return functions.get(name); });
  vm.runInContext(snippets.join('\n'), context, { timeout: 1000 });
  return context;
}
function fakeFs(entries) {
  const root = resolve('X:/owned-build');
  const nodes = new Map([['', { kind: 'dir', ino: 1 }]]);
  let ino = 2;
  for (const [key, value] of Object.entries(entries)) {
    const parts = key.split('/');
    for (let i = 1; i < parts.length; i++) {
      const parent = parts.slice(0, i).join('/');
      if (!nodes.has(parent)) nodes.set(parent, { kind: 'dir', ino: ino++ });
    }
    nodes.set(key, { kind: 'file', data: Buffer.from('ok'), ...value, ino: ino++ });
  }
  const counters = { contentReads: 0, bytesRequested: 0, opened: 0, closed: 0, directoriesOpened: 0, directoriesClosed: 0, stats: 0 };
  const keyOf = path => relative(root, path).split(sep).join('/');
  const stat = node => ({ size: node.size ?? node.data?.length ?? 0, ino: node.ino, dev: 1,
    isFile: () => node.kind === 'file', isDirectory: () => node.kind === 'dir', isSymbolicLink: () => node.kind === 'symlink' });
  const files = new Map(); let fd = 10;
  const namesAt = path => {
    const prefix = keyOf(path), base = prefix ? `${prefix}/` : '';
    return [...nodes.keys()].filter(key => key.startsWith(base) && key !== prefix && !key.slice(base.length).includes('/'))
      .map(key => key.slice(base.length)).sort();
  };
  const api = {
    lstatSync: path => { counters.stats++; const node = nodes.get(keyOf(path)); assert(node); return stat(node); },
    opendirSync: path => {
      counters.directoriesOpened++; const entries = namesAt(path); let index = 0;
      return { readSync: () => index < entries.length ? { name: entries[index++] } : null,
        closeSync: () => { counters.directoriesClosed++; } };
    },
    readdirSync: namesAt,
    readFileSync: path => { counters.contentReads++; return nodes.get(keyOf(path)).data; },
    openSync: path => { const id = fd++; counters.opened++; files.set(id, { node: nodes.get(keyOf(path)), offset: 0 }); return id; },
    fstatSync: id => { const node = files.get(id).node; return { ...stat(node), ino: node.changedOpenIdentity ? -1 : node.ino }; },
    readSync: (id, buffer, offset, length) => {
      counters.contentReads++; counters.bytesRequested += length;
      const file = files.get(id), count = Math.min(length, Math.max(0, file.node.data.length - file.offset));
      file.node.data.copy(buffer, offset, file.offset, file.offset + count); file.offset += count; return count;
    },
    closeSync: id => { counters.closed++; files.delete(id); },
  };
  return { root, nodes, counters, api };
}
const expectedFile = data => ({ bytes: Buffer.byteLength(data), sha256: hash(Buffer.from(data)) });
function runInventory(entries, expected) {
  const fs = fakeFs(entries), context = load(['inventory'], fs.api);
  return { fs, run: () => context.inventory(fs.root, expected) };
}

test('exact actual inventory hashes original bytes and closes all owned handles', () => {
  const expected = { 'index.html': expectedFile('ok'), 'assets/app.js': expectedFile('js') };
  const { fs, run } = runInventory({ 'index.html': {}, 'assets/app.js': { data: Buffer.from('js') } }, expected);
  assert.deepEqual(JSON.parse(JSON.stringify(run())), expected);
  assert.equal(fs.counters.opened, 2); assert.equal(fs.counters.closed, 2);
  assert.equal(fs.counters.directoriesOpened, fs.counters.directoriesClosed);
});

for (const [name, entries, expected] of [
  ['unexpected file', { 'index.html': {}, 'extra.bin': {} }, { 'index.html': expectedFile('ok') }],
  ['unexpected directory', { 'index.html': {}, 'extra/deep.bin': {} }, { 'index.html': expectedFile('ok') }],
  ['actual file oversized', { 'index.html': { size: 32 * 1024 * 1024 + 1 } }, { 'index.html': expectedFile('ok') }],
  ['actual file size mismatched', { 'index.html': { size: 3 } }, { 'index.html': expectedFile('ok') }],
  ['admitted aggregate oversized', { a: {}, b: {}, c: {} }, Object.fromEntries(['a', 'b', 'c'].map(key => [key, { bytes: 32 * 1024 * 1024, sha256: hash('ok') }]))],
  ['symlink', { 'index.html': { kind: 'symlink' } }, { 'index.html': expectedFile('ok') }],
  ['missing file', { 'index.html': {} }, { 'index.html': expectedFile('ok'), 'missing.js': expectedFile('x') }],
]) {
  test(`${name} is refused before any content read`, () => {
    const { fs, run } = runInventory(entries, expected);
    assert.throws(run); assert.equal(fs.counters.contentReads, 0); assert.equal(fs.counters.opened, 0);
    assert.equal(fs.counters.directoriesOpened, fs.counters.directoriesClosed);
  });
}

test('unexpected later path is found before hashing an earlier admitted file', () => {
  const { fs, run } = runInventory({ a: {}, z: {} }, { a: expectedFile('ok') });
  assert.throws(run); assert.equal(fs.counters.contentReads, 0);
});
test('actual file replacement before open refuses without content read', () => {
  const { fs, run } = runInventory({ a: { changedOpenIdentity: true } }, { a: expectedFile('ok') });
  assert.throws(run); assert.equal(fs.counters.contentReads, 0); assert.equal(fs.counters.closed, 1);
});
test('growth after stat cannot allocate or read the whole grown file', () => {
  const { fs, run } = runInventory({ a: { size: 1, data: Buffer.from('grown') } }, { a: expectedFile('g') });
  assert.throws(run, /grew/); assert.equal(fs.counters.bytesRequested, 2); assert.equal(fs.counters.closed, 1);
});
test('truncation after stat is rejected and descriptor closed', () => {
  const { fs, run } = runInventory({ a: { size: 2, data: Buffer.from('x') } }, { a: expectedFile('xx') });
  assert.throws(run, /Complete admitted file/); assert.equal(fs.counters.closed, 1);
});
test('too many admitted paths never starts directory traversal', () => {
  const expected = Object.fromEntries(Array.from({ length: 501 }, (_, index) => [`f${index}`, expectedFile('x')]));
  const { fs, run } = runInventory({}, expected);
  assert.throws(run); assert.equal(fs.counters.stats, 0); assert.equal(fs.counters.contentReads, 0);
});
test('admitted directory budget is checked before traversal', () => {
  const expected = Object.fromEntries(Array.from({ length: 500 }, (_, index) => [`a${index}/b/c/file`, expectedFile('x')]));
  const { fs, run } = runInventory({}, expected);
  assert.throws(run, /directory count/); assert.equal(fs.counters.stats, 0);
});
test('parent traversal is not an admitted path', () => {
  const { fs, run } = runInventory({}, { '../outside': expectedFile('x') });
  assert.throws(run); assert.equal(fs.counters.stats, 0);
});

if (process.env.PILOT_CHECK_INVENTORY_ONLY !== '1') {
  for (const [remainingMs, expectedTimeout] of [[100000, 10000], [2500.9, 2500]]) {
    test(`native launch keeps the actual promise and bounded timeout ${expectedTimeout}`, async () => {
      const context = load(['launchOwnedBrowser']); let resolveNative, calls = 0, settled = false;
      const ownedBrowser = { id: 'fabricated-owned-browser' };
      const promise = context.launchOwnedBrowser({ launch(options) {
        calls++; assert.deepEqual(JSON.parse(JSON.stringify(options)), { headless: false, timeout: expectedTimeout, args: ['--force-device-scale-factor=2'] });
        return new Promise(resolve => { resolveNative = resolve; });
      } }, remainingMs).then(value => { settled = true; return value; });
      await Promise.resolve(); assert.equal(settled, false); assert.equal(calls, 1);
      resolveNative(ownedBrowser); assert.equal(await promise, ownedBrowser);
    });
  }
  test('native launch rejection remains owned and does not launch again', async () => {
    const context = load(['launchOwnedBrowser']); let calls = 0;
    await assert.rejects(context.launchOwnedBrowser({ launch: async () => { calls++; throw new Error('Native timeout'); } }, 10000), /Native timeout/);
    assert.equal(calls, 1);
  });
  test('invalid native launch budget never starts a browser', async () => {
    const context = load(['launchOwnedBrowser']); let calls = 0;
    for (const budget of [0, -1, .5, NaN, Infinity]) {
      await assert.rejects(context.launchOwnedBrowser({ launch: async () => { calls++; } }, budget));
    }
    assert.equal(calls, 0);
  });
  const emptyScreenshot = 'cdpSession.send: Protocol error (Page.captureScreenshot): Unable to capture screenshot';
  function screenshotContext(outcomes, options = {}) {
    let now = 0, screenshots = 0;
    const calls = [], budgets = [];
    const receipt = { actions: options.actions ?? [], views: [{}], ...(options.startCall ? { startCall: {} } : {}) };
    const context = load(['captureOriginalPng'], {
      receipt, recording: options.recording ?? false, fatalAsync: null, deadline: options.deadline ?? 180000,
      performance: { now: () => now }, stamp: () => ({ elapsedMs: now }), save: () => {},
      healthy: () => { assert(now < (options.deadline ?? 180000), 'Overall deadline'); },
      bounded: async (promise, label, budget) => { budgets.push({ label, budget }); return await promise; },
      cdp: { send: async (method, parameters) => {
        calls.push(method);
        if (method === 'Page.bringToFront') {
          if (options.foregroundError) throw new Error(options.foregroundError);
          return {};
        }
        assert.equal(method, 'Page.captureScreenshot');
        assert.deepEqual(JSON.parse(JSON.stringify(parameters)), { format: 'png', fromSurface: true, captureBeyondViewport: false });
        const outcome = outcomes[screenshots++]; assert(outcome, 'No unplanned screenshot attempt');
        now += outcome.elapsedMs ?? 0;
        if (outcome.error) throw new Error(outcome.error);
        return { data: 'fabricated-png-base64' };
      } },
      page: {
        waitForFunction: async () => { calls.push('visible-document'); },
        evaluate: async () => { calls.push('two-animation-frames'); return { visibility: 'visible', readyState: 'complete', hasFocus: true, animationFrames: 2 }; },
      },
    });
    return { context, receipt, calls, budgets, screenshots: () => screenshots };
  }
  test('initial exact empty-image failure may retry after fresh readiness checks and retains both attempts', async () => {
    const f = screenshotContext([{ error: emptyScreenshot }, {}]);
    assert.deepEqual(JSON.parse(JSON.stringify(await f.context.captureOriginalPng('native-raster-before-recording'))), { data: 'fabricated-png-base64' });
    assert.equal(f.screenshots(), 2);
    assert.deepEqual(f.calls, Array(2).fill(['Page.bringToFront', 'visible-document', 'two-animation-frames', 'Page.captureScreenshot']).flat());
    assert.equal(f.receipt.screenshotPreflight.attempts[0].error.message, emptyScreenshot);
    assert.equal(f.receipt.screenshotPreflight.attempts[0].retryAllowed, true);
    assert.equal(f.receipt.screenshotPreflight.attempts[1].status, 'CAPTURED');
    assert(f.budgets.every(item => item.budget > 0 && item.budget <= 6000));
  });
  test('three initial empty-image failures stop without a fourth screenshot', async () => {
    const f = screenshotContext(Array(3).fill({ error: emptyScreenshot }));
    await assert.rejects(f.context.captureOriginalPng('native-raster-before-recording'), { message: emptyScreenshot });
    assert.equal(f.screenshots(), 3); assert.equal(f.receipt.screenshotPreflight.attempts.length, 3);
    assert.equal(f.receipt.screenshotPreflight.attempts[2].retryAllowed, false);
    assert.equal(f.receipt.screenshotPreflight.status, 'FAILED');
  });
  for (const error of ['Protocol target closed', 'Initial original PNG: deadline; stop take, no subsequent action']) {
    test(`initial screenshot does not retry ${error}`, async () => {
      const f = screenshotContext([{ error }]);
      await assert.rejects(f.context.captureOriginalPng('native-raster-before-recording'), { message: error });
      assert.equal(f.screenshots(), 1); assert.equal(f.receipt.screenshotPreflight.attempts[0].retryAllowed, false);
    });
  }
  for (const deadline of [180000, 4500]) {
    test(`initial empty-image failure cannot retry after the ${deadline === 4500 ? 'global' : 'six-second'} budget`, async () => {
      const budget = Math.min(deadline, 6000);
      const f = screenshotContext([{ error: emptyScreenshot, elapsedMs: budget }], { deadline });
      await assert.rejects(f.context.captureOriginalPng('native-raster-before-recording'), { message: emptyScreenshot });
      assert.equal(f.screenshots(), 1); assert.equal(f.receipt.screenshotPreflight.attempts[0].retryAllowed, false);
      assert(f.budgets.every(item => item.budget > 0 && item.budget <= budget));
    });
  }
  test('a readiness failure never qualifies as a screenshot retry even with the same error text', async () => {
    const f = screenshotContext([], { foregroundError: emptyScreenshot });
    await assert.rejects(f.context.captureOriginalPng('native-raster-before-recording'), { message: emptyScreenshot });
    assert.equal(f.screenshots(), 0); assert.equal(f.receipt.screenshotPreflight.attempts.length, 1);
    assert.equal(f.receipt.screenshotPreflight.attempts[0].phase, 'bring-forward');
    assert.equal(f.receipt.screenshotPreflight.attempts[0].retryAllowed, false);
  });
  for (const options of [{ recording: true }, { startCall: true }, { actions: [{}] }]) {
    test(`initial label cannot enable retries after recorded activity ${JSON.stringify(options)}`, async () => {
      const f = screenshotContext([{ error: emptyScreenshot }], options);
      await assert.rejects(f.context.captureOriginalPng('native-raster-before-recording'), { message: emptyScreenshot });
      assert.equal(f.screenshots(), 1); assert.equal(f.receipt.screenshotPreflight, undefined);
      assert.deepEqual(f.calls, ['Page.captureScreenshot']);
    });
  }
  test('ordinary scene screenshots remain fail-fast even before the recorder flag is set', async () => {
    const f = screenshotContext([{ error: emptyScreenshot }]);
    await assert.rejects(f.context.captureOriginalPng('fee-located-source'), { message: emptyScreenshot });
    assert.equal(f.screenshots(), 1); assert.equal(f.receipt.screenshotPreflight, undefined);
    assert.deepEqual(f.calls, ['Page.captureScreenshot']);
  });
  function responseContext() {
    const bytes = Buffer.from('served'), url = 'http://127.0.0.1:4173/';
    let tick = 0; const detached = [];
    const context = load(['onResponse', 'sealResponseChecks'], {
      binding: { url, webFiles: { 'index.html': expectedFile(bytes) } },
      receipt: { responses: [], limits: { requests: 150 } }, responseJobs: [], responseCollectionSealed: false, fatalAsync: null,
      stamp: () => ({ tick: ++tick }), bounded: async promise => await promise,
      page: { off: (event, listener) => { detached.push({ event, listener }); } },
    });
    const response = body => ({ url: () => url, status: () => 200, body: () => body });
    return { context, bytes, detached, response };
  }
  test('a valid response begun after the initial join must settle before terminal verification', async () => {
    const { context, bytes, detached, response } = responseContext();
    context.onResponse(response(Promise.resolve(bytes))); await Promise.all(context.responseJobs);
    let resolveBody; context.onResponse(response(new Promise(resolve => { resolveBody = resolve; })));
    let settled = false; const finish = context.sealResponseChecks().then(() => { settled = true; });
    await Promise.resolve(); assert.equal(settled, false); assert.equal(context.responseCollectionSealed, true);
    assert.equal(detached.length, 1); assert.equal(context.receipt.responseVerification.jobs, 2);
    resolveBody(bytes); await finish;
    assert.equal(context.receipt.responseVerification.status, 'ALL_SETTLED_AND_VERIFIED');
  });
  test('late byte mismatch is retained and rejects terminal success', async () => {
    const { context, bytes, response } = responseContext();
    context.onResponse(response(Promise.resolve(bytes))); await Promise.all(context.responseJobs);
    let resolveBody; context.onResponse(response(new Promise(resolve => { resolveBody = resolve; })));
    const finish = assert.rejects(context.sealResponseChecks(), /Every served response/);
    resolveBody(Buffer.from('wrong!')); await finish;
    assert.equal(context.receipt.responses[1].status, 'FAILED'); assert(context.receipt.responses[1].error.message);
    assert(context.fatalAsync); assert.equal(context.receipt.responseVerification.status, 'FAILED');
  });
  test('late body rejection is retained, not swallowed into success', async () => {
    const { context, response } = responseContext();
    context.onResponse(response(Promise.reject(new Error('Body unavailable'))));
    await assert.rejects(context.sealResponseChecks(), /Every served response/);
    assert.equal(context.receipt.responses[0].error.message, 'Body unavailable');
  });
  test('sealed collector never starts another response body verification', async () => {
    const { context } = responseContext(); await context.sealResponseChecks();
    let calls = 0; context.onResponse({ body() { calls++; } });
    assert.equal(calls, 0); assert.equal(context.responseJobs.length, 0); assert(context.fatalAsync);
  });
  test('bounded settling failure stays FAILED even if its pending check later resolves', async () => {
    const { context, bytes, response } = responseContext(); let resolveBody;
    context.onResponse(response(new Promise(resolve => { resolveBody = resolve; })));
    context.bounded = async (_promise, label) => { assert.match(label, /Settle/); throw new Error('Fabricated settle deadline'); };
    await assert.rejects(context.sealResponseChecks(), /Fabricated settle deadline/);
    assert.equal(context.receipt.responseVerification.status, 'FAILED'); assert.equal(context.receipt.responses[0].status, 'VERIFYING');
    resolveBody(bytes); await Promise.all(context.responseJobs);
    assert.equal(context.receipt.responseVerification.status, 'FAILED');
  });
  test('an unexpected job rejection cannot claim all-settled verification', async () => {
    const { context } = responseContext();
    context.receipt.responses.push({ status: 'VERIFIED' });
    context.responseJobs.push(Promise.reject(new Error('Unexpected job failure')));
    await assert.rejects(context.sealResponseChecks(), /job rejected/);
    assert.equal(context.receipt.responseVerification.jobOutcomes[0].status, 'rejected');
  });
}

// No browser, recorder, network, source file mutation or persistent fixture was used.
assert(names.every(name => typeof name === 'string'));
