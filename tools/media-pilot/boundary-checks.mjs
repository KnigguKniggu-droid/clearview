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
  const context = vm.createContext({ assert, createHash, hash, Buffer, URL, resolve, join, relative, sep, isAbsolute, constants, extensionScene: false, ...globals });
  const snippets = namesToLoad.map(name => { assert(functions.has(name), `Actual function exists: ${name}`); return functions.get(name); });
  vm.runInContext(snippets.join('\n'), context, { timeout: 1000 });
  return context;
}
test('extension scene is bound to only its owned fixture kind', () => {
  const c = load(['reviewedScene']);
  const scene = c.reviewedScene('extension-review', 'owned-local-accessibility-teaching-fixture');
  assert.equal(scene.scenario, 'extension'); assert.equal(scene.deviceScaleFactor, 1);
  assert.throws(() => c.reviewedScene('extension-review', 'built-in-medical-sample'), /source kind/);
});
test('native panel startup needs six stable observations and stops at its bounded deadline', async () => {
  const c = load(['settleNativePanelGeometry']);
  const sample = { source: { complete: true, viewport: { width: 1400, height: 740, dpr: 1 } },
    panel: { complete: true, viewport: { width: 500, height: 740, dpr: 1 } }, window: { bounds: { width: 1920, height: 888 } } };
  let clock = 0, calls = 0;
  const observations = [];
  await c.settleNativePanelGeometry(async () => { calls++; return structuredClone(sample); }, async ms => { clock += ms; }, () => clock, 5000, observations);
  assert.equal(calls, 6); assert.equal(clock, 1250); assert.equal(observations.length, 6);
  clock = 0; calls = 0;
  await assert.rejects(c.settleNativePanelGeometry(async () => { calls++; const value = structuredClone(sample); value.panel.viewport.width += calls; return value; }, async ms => { clock += ms; }, () => clock, 5000, []), /did not settle/);
  assert.equal(calls, 20);
  await assert.rejects(c.settleNativePanelGeometry(async () => { throw Error('actual protocol error'); }, async () => {}, () => 0, 5000, []), /actual protocol error/);
});

test('native startup retains transient incomplete geometry and then needs six complete stable reads', async () => {
  const c = load(['settleNativePanelGeometry']);
  const sample = { source: { complete: true, viewport: { width: 1400, height: 740, dpr: 1 } },
    panel: { complete: true, viewport: { width: 500, height: 740, dpr: 1 } }, window: { bounds: { width: 1920, height: 888 } } };
  for (const incompleteAt of [[1, 2, 3], [6]]) {
    let clock = 0, calls = 0;
    const observations = [];
    await c.settleNativePanelGeometry(async () => {
      calls++; const value = structuredClone(sample); value.panel.complete = !incompleteAt.includes(calls); return value;
    }, async ms => { clock += ms; }, () => clock, 5000, observations);
    assert.equal(calls, incompleteAt.at(-1) + 6, 'An incomplete read restarts the six-observation requirement');
    assert.equal(observations.length, calls, 'Every actual measurement is retained');
    assert.equal(clock, (calls - 1) * 250);
    for (const index of incompleteAt) assert.equal(observations[index - 1].geometry.panel.complete, false);
    assert(observations.slice(-6).every(row => row.geometry.source.complete && row.geometry.panel.complete));
    assert(observations.every(row => row.sha256 === hash(JSON.stringify(row.geometry))));
  }
});

test('permanently incomplete native startup retains all reads and rejects at the time or read cap', async () => {
  const c = load(['settleNativePanelGeometry']);
  for (const advanceClock of [true, false]) {
    let clock = 0, calls = 0;
    const observations = [];
    const incomplete = { source: { complete: true, viewport: { width: 1400, height: 740, dpr: 1 } },
      panel: { complete: false, viewport: { width: 500, height: 740, dpr: 1 } }, window: { bounds: { width: 1920, height: 888 } } };
    await assert.rejects(c.settleNativePanelGeometry(async () => { calls++; return structuredClone(incomplete); },
      async ms => { if (advanceClock) clock += ms; }, () => clock, 5000, observations), /did not settle/);
    assert.equal(calls, 20); assert.equal(observations.length, 20);
    assert(observations.every(row => row.geometry.panel.complete === false));
    assert.equal(clock, advanceClock ? 5000 : 0);
  }
});

test('native startup retains invalid raster and window evidence but rejects without waiting', async () => {
  const c = load(['settleNativePanelGeometry']);
  const sample = { source: { complete: true, viewport: { width: 1400, height: 740, dpr: 1 } },
    panel: { complete: true, viewport: { width: 500, height: 740, dpr: 1 } }, window: { bounds: { width: 1920, height: 888 } } };
  const invalid = [value => { value.source.viewport.dpr = 2; }, value => { value.panel.viewport.dpr = 2; }, value => { value.window.bounds.width = 1919; }];
  for (const region of ['source', 'panel']) for (const dimension of ['width', 'height']) for (const size of [-1, NaN, Infinity, -Infinity]) {
    invalid.push(value => { value[region].viewport[dimension] = size; });
  }
  for (const mutate of invalid) {
    const value = structuredClone(sample); mutate(value); const observations = [];
    await assert.rejects(c.settleNativePanelGeometry(async () => value, async () => assert.fail('Invalid raster must not wait'), () => 0, 5000, observations), /raster|window/);
    assert.equal(observations.length, 1); assert.equal(observations[0].geometry, value);
  }
  let clock = 0; const observations = [];
  await assert.rejects(c.settleNativePanelGeometry(async () => { clock = 5000; return structuredClone(sample); },
    async () => assert.fail('Expired measurement must not wait'), () => clock, 5000, observations), /deadline/);
  assert.equal(observations.length, 1, 'A read that finishes late is retained but cannot authorize recording');
});

test('native startup retains the observed zero-size panel transition and restarts six-read readiness', async () => {
  const c = load(['settleNativePanelGeometry']);
  const settled = { source: { complete: true, viewport: { width: 1534, height: 793, dpr: 1 } },
    panel: { complete: true, viewport: { width: 360, height: 753, dpr: 1 } }, window: { bounds: { width: 1920, height: 888 } } };
  // Geometry values come from the retained failed capture; calls remain fabricated.
  const opening = { source: { complete: true, viewport: { width: 1920, height: 801, dpr: 1 } },
    panel: { complete: false, viewport: { width: 0, height: 0, dpr: 1 },
      rect: { x: 16, y: 262.375, width: 248, height: 48 } }, window: { bounds: { width: 1920, height: 888 } } };
  for (const zeroAt of [[1, 2, 3], [6]]) {
    let clock = 0, calls = 0; const observations = [];
    await c.settleNativePanelGeometry(async () => {
      calls++; return structuredClone(zeroAt.includes(calls) ? opening : settled);
    }, async ms => { clock += ms; }, () => clock, 5000, observations);
    assert.equal(calls, zeroAt.at(-1) + 6); assert.equal(observations.length, calls);
    assert.equal(clock, (calls - 1) * 250);
    for (const index of zeroAt) assert.deepEqual(observations[index - 1].geometry, opening);
    assert(observations.slice(-6).every(row => row.geometry.panel.viewport.width > 0 && row.geometry.panel.complete));
  }
});

test('native startup cannot count zero-sized source or panel geometry even if it reports complete', async () => {
  const c = load(['settleNativePanelGeometry']);
  for (const region of ['source', 'panel']) for (const dimensions of [[0, 753], [360, 0], [0, 0]]) for (const advanceClock of [true, false]) {
    let clock = 0, calls = 0; const observations = [];
    const sample = { source: { complete: true, viewport: { width: 1534, height: 793, dpr: 1 } },
      panel: { complete: true, viewport: { width: 360, height: 753, dpr: 1 } }, window: { bounds: { width: 1920, height: 888 } } };
    [sample[region].viewport.width, sample[region].viewport.height] = dimensions;
    await assert.rejects(c.settleNativePanelGeometry(async () => { calls++; return structuredClone(sample); },
      async ms => { if (advanceClock) clock += ms; }, () => clock, 5000, observations), /did not settle/);
    assert.equal(calls, 20); assert.equal(observations.length, 20);
    assert.equal(clock, advanceClock ? 5000 : 0);
    assert(observations.every(row => row.geometry[region].viewport.width === dimensions[0] && row.geometry[region].viewport.height === dimensions[1]));
  }
});
test('workspace export admits only the wide actual medical scene', () => {
  const c = load(['reviewedScene']);
  const config = c.reviewedScene('workspace-export', 'built-in-medical-sample');
  assert.equal(config.width, 1920); assert.equal(config.height, 888); assert.equal(config.deviceScaleFactor, 1);
  assert.throws(() => c.reviewedScene('workspace-export', 'saved-report-fixture'), /source kind/);
});
function syntheticExport() {
  return Buffer.from(JSON.stringify({ schemaVersion: 1, createdAt: '2026-12-05T00:00:00.000Z',
    source: { label: 'Medical Bill · Simulated portal', kind: 'sample', origin: 'http://127.0.0.1:4173' },
    report: { timestamp: '2026-12-05T00:00:00.000Z', safeModeActive: false, repairState: 'inactive',
      repairSummary: { applied: 0, skipped: 0, conflicted: 0, nodes: 0 },
      summary: { totalImmediateDue: 334, totalRecurringMonthly: 29.99 },
      findings: [{ id: 'test-only' }], financialCommitments: [{ id: 'test-only' }], limitations: ['Test-only limitation'] } }));
}
test('download envelope requires exact local blob, bounded UTF-8, current medical amounts and inactive repairs', () => {
  const c = load(['assertReportBlobUrl', 'assertReportDownload']); const raw = syntheticExport();
  const metadata = { filename: 'clearview-audit.json', url: 'blob:http://127.0.0.1:4173/12345678-1234-1234-1234-123456789abc' };
  const result = c.assertReportDownload(raw, metadata);
  assert.equal(result.rawJson, raw.toString('utf8')); assert.equal(result.sha256, hash(raw));
  for (const changed of [{ ...metadata, filename: '../clearview-audit.json' }, { ...metadata, url: 'https://example.com/report' },
    { ...metadata, url: 'blob:http://127.0.0.1:4174/12345678-1234-1234-1234-123456789abc' }]) assert.throws(() => c.assertReportDownload(raw, changed));
  for (const bytes of [Buffer.alloc(0), Buffer.alloc(131073), Buffer.from([0xff]), Buffer.from('{')]) assert.throws(() => c.assertReportDownload(bytes, metadata));
  for (const mutate of [v => { v.schemaVersion = 2; }, v => { v.source.kind = 'webpage'; }, v => { v.source.origin = 'https://example.com'; },
    v => { v.report.summary.totalRecurringMonthly = 0; }, v => { v.report.summary.totalImmediateDue = 0; },
    v => { v.report.safeModeActive = true; }, v => { v.report.repairSummary.nodes = 1; }, v => { v.report.findings = []; }]) {
    const value = JSON.parse(raw); mutate(value); assert.throws(() => c.assertReportDownload(Buffer.from(JSON.stringify(value)), metadata));
  }
});
test('download stream is read once with a strict byte cap and preserves every byte', async () => {
  const c = load(['readBoundedDownload']); const { Readable } = require('node:stream');
  const raw = syntheticExport();
  assert.deepEqual(await c.readBoundedDownload(Readable.from([raw.subarray(0, 25), raw.subarray(25)])), raw);
  await assert.rejects(c.readBoundedDownload(Readable.from([])), /empty/);
  const tooBig = Readable.from([Buffer.alloc(131072), Buffer.from('x')]);
  await assert.rejects(c.readBoundedDownload(tooBig), /byte cap/); assert.equal(tooBig.destroyed, true);
  await assert.rejects(c.readBoundedDownload(Readable.from((async function* () { yield Buffer.from('partial'); throw Error('transport interrupted'); })())), /transport interrupted/);
});
test('saved report requires exact route, document, label, amounts and no live source actions', () => {
  const c = load(['assertSavedReport']);
  const value = { kind: 'saved-report', url: 'http://127.0.0.1:4173/?view=report', timeOrigin: 123,
    portalCount: 0, liveActions: 0, savedLabel: 'Saved report', heading: 'Medical Bill · Simulated portal',
    snapshotNotice: 'This is a saved report. Open the original page with the extension to check it again or make changes.',
    due: '$334.00', monthly: '$29.99' };
  c.assertSavedReport(value, 123, 'saved');
  for (const mutate of [v => { v.url += '&unexpected=1'; }, v => { v.timeOrigin++; }, v => { v.portalCount = 1; },
    v => { v.liveActions = 1; }, v => { v.heading = 'Different report'; }, v => { v.monthly = '$0.00'; },
    v => { v.snapshotNotice = ''; }, v => { v.savedLabel = ''; }]) {
    const changed = structuredClone(value); mutate(changed); assert.throws(() => c.assertSavedReport(changed, 123, 'saved'));
  }
});
test('saved-report snapshots retain the actual DOM and expose every live action even if hidden', () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<main><div class="saved-report-heading"><h1>Medical Bill · Simulated portal</h1></div><p class="saved-report-label">Saved report</p><div class="snapshot-notice">This is a saved report. Open the original page with the extension to check it again or make changes.</div><strong data-testid="receipt-due">$334.00</strong><strong data-testid="receipt-monthly">$29.99</strong></main>', { url: 'http://127.0.0.1:4173/?view=report' });
  const c = load(['readSavedReportSnapshot', 'assertSavedReport', 'sourceOnly'], { document: dom.window.document, location: dom.window.location, performance: { timeOrigin: 123 } });
  try {
    const before = c.readSavedReportSnapshot(); c.assertSavedReport(before, 123, 'saved');
    assert.equal(c.sourceOnly(before).reportMarkup, dom.window.document.querySelector('main').outerHTML);
    for (const html of ['<button data-testid="safe-toggle" hidden>Review</button>', '<button aria-label="Rescan portal" hidden>Rescan</button>',
      '<button aria-label="Find on Page: example" hidden>Find</button>', '<dialog class="repair-dialog"></dialog>', '<div data-testid="portal-root"></div>']) {
      const holder = dom.window.document.createElement('div'); holder.innerHTML = html; dom.window.document.body.append(holder);
      assert.throws(() => c.assertSavedReport(c.readSavedReportSnapshot(), 123, 'saved')); holder.remove();
    }
  } finally { dom.window.close(); }
});
test('extension request boundary rejects nonlocal, non-GET, extra paths and wrong extension IDs', () => {
  const c = load(['assertExtensionRequest']); const id = 'a'.repeat(32), files = { 'index.html': {}, 'assets/test.js': {} };
  for (const url of ['http://127.0.0.1:4174/extension-teaching.html', 'http://127.0.0.1:4174/favicon.ico', `chrome-extension://${id}/index.html`]) c.assertExtensionRequest(url, 'GET', id, files);
  for (const [url, method] of [
    ['https://example.com/', 'GET'], ['http://127.0.0.1:4173/', 'GET'], ['http://127.0.0.1.evil:4174/extension-teaching.html', 'GET'],
    ['http://127.0.0.1:4174/extension-teaching.html', 'POST'], ['http://127.0.0.1:4174/private', 'GET'],
    ['http://127.0.0.1:4174/extension-teaching.html?x=1', 'GET'], ['http://user@127.0.0.1:4174/extension-teaching.html', 'GET'],
    [`chrome-extension://${'b'.repeat(32)}/index.html`, 'GET'], [`chrome-extension://${id}/unadmitted.js`, 'GET'],
  ]) assert.throws(() => c.assertExtensionRequest(url, method, id, files));
});
test('extension manifest boundary permits only the unchanged narrow permissions', () => {
  const c = load(['assertExtensionManifest']);
  const m = { manifest_version: 3, permissions: ['sidePanel', 'activeTab', 'scripting'], background: { service_worker: 'background.js' }, side_panel: { default_path: 'index.html' } };
  c.assertExtensionManifest(m);
  for (const mutation of [m => m.permissions.push('tabs'), m => { m.host_permissions = ['<all_urls>']; },
    m => { m.optional_permissions = ['debugger']; }, m => { m.content_scripts = [{ matches: ['<all_urls>'] }]; },
    m => { m.background.service_worker = 'other.js'; }, m => { m.side_panel.default_path = 'other.html'; }]) {
    const value = structuredClone(m); mutation(value); assert.throws(() => c.assertExtensionManifest(value));
  }
});
test('owned extension launch awaits native persistent-context timeout and keeps only exact extension arguments', async () => {
  const c = load(['launchOwnedExtension']); let calls = 0;
  const returned = await c.launchOwnedExtension({ launchPersistentContext: async (profile, options) => {
    calls++; assert.equal(profile, '/owned/profile'); assert.equal(options.timeout, 9000); assert.equal(options.headless, false); assert.equal(options.viewport, null);
    assert(options.args.includes('--load-extension=/owned/extension')); assert(options.args.includes('--disable-extensions-except=/owned/extension'));
    assert(!options.args.some(arg => /disable-web-security|remote-debugging-port/.test(arg))); return 'owned';
  } }, '/owned/profile', '/owned/extension', 9000);
  assert.equal(returned, 'owned'); assert.equal(calls, 1);
  for (const remaining of [0, -1, NaN, Infinity]) await assert.rejects(c.launchOwnedExtension({ launchPersistentContext: () => { calls++; } }, '/p', '/e', remaining));
  assert.equal(calls, 1);
  await assert.rejects(c.launchOwnedExtension({ launchPersistentContext: async () => { throw Error('Native timeout'); } }, '/p', '/e', 10000), /Native timeout/);
});
test('three selected teaching repairs require actual open enabled choices and reject extras', () => {
  const c = load(['assertTeachingSelection']);
  const panel = { reviewOpen: true, choices: ['WCAG-1.4.3', 'WCAG-3.3.2', 'WCAG-2.4.3'].map(rule => ({ rule, checked: true, disabled: false })) };
  c.assertTeachingSelection(panel, 3);
  for (const mutate of [p => { p.reviewOpen = false; }, p => { p.choices[0].checked = false; }, p => { p.choices[0].disabled = true; },
    p => p.choices.push({ rule: 'DP-001', checked: true }), p => { p.choices[1].rule = 'WCAG-1.4.3'; }]) {
    const value = structuredClone(panel); mutate(value); assert.throws(() => c.assertTeachingSelection(value, 3));
  }
  for (const choice of panel.choices) choice.checked = false;
  c.assertTeachingSelection(panel, 0);
});
test('teaching source boundary rejects personal values, wrong target identity and every source input event', () => {
  const c = load(['assertTeachingSource', 'teachingProperties']);
  const value = { url: 'http://127.0.0.1:4174/extension-teaching.html', timeOrigin: 123, targets: ['barrier-copy', 'reference-field', 'order-button', 'manual-review'].map(id => ({ id, value: id === 'reference-field' ? '' : null })), events: [], submissions: 0, repairBadges: 0 };
  c.assertTeachingSource(value, value.url);
  for (const mutate of [v => { v.targets[1].value = 'private'; }, v => { v.targets[0].id = 'replacement'; },
    v => { v.events.push({ type: 'click' }); }, v => { v.submissions = 1; }, v => { v.url = 'https://example.com'; }]) {
    const changed = structuredClone(value); mutate(changed); assert.throws(() => c.assertTeachingSource(changed, value.url));
  }
});
test('native target geometry refuses clipped or ambiguous evidence regions', () => {
  const { JSDOM } = require('jsdom'); const dom = new JSDOM('<div id="clip" style="overflow-x:hidden;overflow-y:hidden"><p class="proof">Original quotation</p></div>');
  const parent = dom.window.document.querySelector('#clip'), proof = parent.firstElementChild;
  const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, toJSON() { return { left, top, width, height, right: left + width, bottom: top + height }; } });
  parent.getBoundingClientRect = () => rect(10, 10, 100, 100);
  Object.defineProperty(parent, 'clientWidth', { value: 100 }); Object.defineProperty(parent, 'clientHeight', { value: 100 });
  const c = load(['readTargetRegion'], { document: dom.window.document, getComputedStyle: dom.window.getComputedStyle.bind(dom.window), innerWidth: 200, innerHeight: 200, devicePixelRatio: 1 });
  try {
    proof.getBoundingClientRect = () => rect(20, 20, 80, 30); assert.equal(c.readTargetRegion('.proof').complete, true);
    proof.getBoundingClientRect = () => rect(20, 20, 100, 30); assert.equal(c.readTargetRegion('.proof').complete, false);
    proof.getBoundingClientRect = () => rect(20, 100, 80, 30); assert.equal(c.readTargetRegion('.proof').complete, false);
    assert.throws(() => c.readTargetRegion('.missing'), /Exactly one/);
    parent.append(proof.cloneNode(true)); assert.throws(() => c.readTargetRegion('.proof'), /Exactly one/);
  } finally { dom.window.close(); }
});
test('actual analyzer finds three supported changes plus one manual issue in the exact teaching fixture', () => {
  const root = resolve(process.env.PILOT_CHECK_REPO);
  const fixture = readFileSync(join(root, 'tools/media-pilot/prepare_pilot.py'), 'utf8').match(/TEACHING_FIXTURE = """([\s\S]*?)"""/)[1];
  assert(fixture.includes('<div id="manual-review" data-fixture class="manual-item">'));
  const previous = fixture.replace('<div id="manual-review" data-fixture class="manual-item">', '<p id="manual-review" data-fixture class="manual-item">').replace('It needs human review.</div>', 'It needs human review.</p>');
  const { JSDOM } = require('jsdom');
  const compiled = require('esbuild').buildSync({ entryPoints: [join(root, 'packages/analyzer/src/index.ts')], bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent' }).outputFiles[0].text;
  function actualScan(html) {
    const dom = new JSDOM(html, { url: 'http://127.0.0.1:4174/extension-teaching.html' });
    try {
      const module = { exports: {} }, context = { module, exports: module.exports, window: dom.window, document: dom.window.document,
        getComputedStyle: dom.window.getComputedStyle.bind(dom.window) };
      for (const name of ['Node', 'NodeFilter', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLButtonElement', 'HTMLImageElement', 'Document', 'Text', 'CSS']) context[name] = dom.window[name];
      vm.runInNewContext(compiled, context, { timeout: 1000 });
      const report = module.exports.scanDocument(dom.window.document);
      return JSON.parse(JSON.stringify(report.findings.map(f => ({ rule: f.ruleId, repairable: f.isAutoRepairable, evidence: f.evidenceText }))));
    } finally { dom.window.close(); }
  }
  const before = actualScan(previous), after = actualScan(fixture);
  assert.equal(before.length, 3); assert.equal(after.length, 4);
  assert.equal(after.filter(f => f.repairable).length, 3);
  assert.deepEqual(after.filter(f => f.rule === 'WCAG-2.1.1'), [{ rule: 'WCAG-2.1.1', repairable: false, evidence: 'This looks clickable, but its behavior is unknown. It needs human review.' }]);
  assert.deepEqual(before, after.filter(f => f.rule !== 'WCAG-2.1.1'));
});
test('owned fixture preserves its exact style through actual analyzer Locate and cleanup', () => {
  const root = resolve(process.env.PILOT_CHECK_REPO);
  const fixture = readFileSync(join(root, 'tools/media-pilot/prepare_pilot.py'), 'utf8').match(/TEACHING_FIXTURE = """([\s\S]*?)"""/)[1];
  const { JSDOM } = require('jsdom');
  const compiled = require('esbuild').buildSync({ entryPoints: [join(root, 'packages/analyzer/src/index.ts')], bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent' }).outputFiles[0].text;
  const dom = new JSDOM(fixture, { url: 'http://127.0.0.1:4174/extension-teaching.html' });
  try {
    const timers = [], module = { exports: {} }, context = { module, exports: module.exports, window: dom.window, document: dom.window.document,
      getComputedStyle: dom.window.getComputedStyle.bind(dom.window), setTimeout: (fn, delay) => { timers.push({ fn, delay }); return timers.length; }, clearTimeout() {} };
    for (const name of ['Node', 'NodeFilter', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLButtonElement', 'HTMLImageElement', 'Document', 'Text', 'CSS']) context[name] = dom.window[name];
    vm.runInNewContext(compiled, context, { timeout: 1000 });
    const report = module.exports.scanDocument(dom.window.document), finding = report.findings.find(f => f.ruleId === 'WCAG-1.4.3');
    const element = dom.window.document.querySelector('#barrier-copy'), before = element.getAttribute('style');
    assert(module.exports.highlightElement(dom.window.document, finding.clearviewId));
    assert.match(element.style.outline, /3px solid/); assert.equal(timers.length, 1); assert.equal(timers[0].delay, 1500);
    timers[0].fn(); assert.equal(element.style.outline, '');
    assert.equal(element.getAttribute('style'), before, 'Exact fixture style, not a relaxed comparison');
    assert.equal(element.style.color, 'rgb(170, 170, 170)'); assert.equal(element.style.backgroundColor, 'rgb(255, 255, 255)');
  } finally { dom.window.close(); }
});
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
  test('extension response verification binds actual fixture and extension bytes and closes its context listener', async () => {
    const id = 'a'.repeat(32), fixture = Buffer.from('owned fixture'), panel = Buffer.from('admitted panel');
    for (const tampered of [false, true]) {
      let detached = 0;
      const c = load(['assertExtensionRequest', 'onResponse', 'sealResponseChecks'], {
        extensionScene: true, binding: { fixture: expectedFile(fixture), extensionFiles: { 'index.html': expectedFile(panel) } },
        receipt: { extensionIdentity: { id }, responses: [], limits: { requests: 150 } }, responseJobs: [], responseCollectionSealed: false, fatalAsync: null,
        stamp: () => ({}), bounded: async promise => await promise, page: { off() {} }, context: { off() { detached++; } },
      });
      const response = (url, bytes) => ({ url: () => url, request: () => ({ method: () => 'GET' }), status: () => 200, body: async () => bytes });
      c.onResponse(response('http://127.0.0.1:4174/extension-teaching.html', fixture));
      c.onResponse(response(`chrome-extension://${id}/index.html`, tampered ? Buffer.from('changed panel') : panel));
      if (tampered) { await assert.rejects(c.sealResponseChecks(), /Every served response/); assert(c.fatalAsync); }
      else { await c.sealResponseChecks(); assert.equal(c.receipt.responseVerification.status, 'ALL_SETTLED_AND_VERIFIED'); }
      assert.equal(detached, 1);
    }
  });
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

// Internet admission, consent and restoration boundaries use the actual parsed
// production helpers with synthetic input. No browser is launched by these tests.
{
  const { JSDOM } = require('jsdom');
  test('reviewed scene binds Internet to only its exact source kind and raster', () => {
    const c = load(['reviewedScene']);
    const internet = c.reviewedScene('internet-review', 'built-in-internet-sample');
    assert.equal(internet.scenario, 'subscription');
    assert.deepEqual([internet.width, internet.height, internet.deviceScaleFactor], [1920, 888, 1]);
    assert.equal(c.reviewedScene('medical-review', 'built-in-medical-sample').deviceScaleFactor, 2);
    assert.equal(c.reviewedScene('wide-locate', 'built-in-medical-sample').deviceScaleFactor, 1);
    for (const invalid of ['constructor', '__proto__', 'internet', 'tax-review']) assert.throws(() => c.reviewedScene(invalid, 'built-in-internet-sample'), /Only reviewed/);
    assert.throws(() => c.reviewedScene('internet-review', 'built-in-medical-sample'), /source kind/);
    assert.throws(() => c.reviewedScene('medical-review', 'built-in-internet-sample'), /source kind/);
  });
  function domFixture() {
    const dom = new JSDOM(`<div data-testid="portal-root"><div class="portal telecom">
      <div class="urgency-banner" data-countdown><span>Reserved <b>04:59</b></span></div>
      <section><span>Charge text stays exact</span><input type="checkbox" checked data-clearview-id="cv-1"></section>
    </div></div>`, { url: 'http://127.0.0.1:4173/' });
    return { dom, c: load(['readSourceSnapshot', 'sourceOnly'], { document: dom.window.document,
      location: dom.window.location, performance: { now: () => 1234, timeOrigin: 1000 } }) };
  }
  test('timer comparison preserves untouched raw DOM and normalizes only detached timer text', () => {
    const { dom, c } = domFixture();
    try {
      const root = dom.window.document.querySelector('[data-testid="portal-root"]');
      const before = root.outerHTML;
      const first = c.readSourceSnapshot({ internet: true });
      assert.equal(root.outerHTML, before); assert.equal(first.sourceMarkup, before);
      assert.equal(first.countdown.value, '04:59'); assert.equal(first.countdown.performanceMs, 1234);
      root.querySelector('[data-countdown] b').textContent = '04:58';
      const second = c.readSourceSnapshot({ internet: true });
      assert.notEqual(first.sourceMarkup, second.sourceMarkup);
      assert.equal(first.structuralSourceMarkup, second.structuralSourceMarkup);
      assert.deepEqual(c.sourceOnly(first), c.sourceOnly(second));
      assert.equal(root.querySelector('[data-countdown] b').textContent, '04:58');
      root.querySelector('section span').textContent = 'Changed charge text';
      const changed = c.readSourceSnapshot({ internet: true });
      assert.notEqual(first.structuralSourceMarkup, changed.structuralSourceMarkup);
      assert.notDeepEqual(c.sourceOnly(first), c.sourceOnly(changed));
    } finally { dom.window.close(); }
  });
  test('timer snapshot accepts actual React split text children without mutating source nodes', async () => {
    const { dom, c } = domFixture();
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const previousActEnvironment = Object.getOwnPropertyDescriptor(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
    let reactRoot, act;
    try {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: dom.window });
      Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document });
      Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
      const { createElement, act: reactAct } = require('react');
      act = reactAct;
      const { createRoot } = require('react-dom/client');
      const root = dom.window.document.querySelector('[data-testid="portal-root"]');
      const span = root.querySelector('[data-countdown] > span');
      reactRoot = createRoot(span);
      const seconds = 299;
      await act(() => reactRoot.render(createElement('b', null,
        String(Math.floor(seconds / 60)).padStart(2, '0'), ':', String(seconds % 60).padStart(2, '0'))));
      const clock = span.querySelector('b');
      const nodes = Array.from(clock.childNodes);
      assert.deepEqual(nodes.map(node => [node.nodeType, node.nodeValue]), [[3, '04'], [3, ':'], [3, '59']]);
      const raw = root.outerHTML;
      const observed = c.readSourceSnapshot({ internet: true });
      assert.equal(observed.countdown.value, '04:59');
      assert.equal(observed.sourceMarkup, raw);
      assert.equal(root.outerHTML, raw);
      assert(nodes.every((node, index) => clock.childNodes[index] === node));
      assert.equal(observed.structuralSourceMarkup.match(/\[RUNNING_COUNTDOWN\]/g).length, 1);
    } finally {
      if (reactRoot) await act(() => reactRoot.unmount());
      for (const [name, previous] of [['window', previousWindow], ['document', previousDocument],
        ['IS_REACT_ACT_ENVIRONMENT', previousActEnvironment]]) {
        if (previous) Object.defineProperty(globalThis, name, previous);
        else delete globalThis[name];
      }
      dom.window.close();
    }
  });
  test('timer normalization rejects absent, duplicate, empty, nested, comment and unexpected timer text', () => {
    for (const mutation of [
      root => root.querySelector('[data-countdown]').remove(),
      root => root.append(root.querySelector('[data-countdown]').cloneNode(true)),
      root => { root.querySelector('[data-countdown] b').textContent = 'Timer unavailable'; },
      root => { root.querySelector('[data-countdown] b').textContent = ''; },
      root => { root.querySelector('[data-countdown] b').innerHTML = '<span>04:59</span>'; },
      root => { root.querySelector('[data-countdown] b').innerHTML = '04<!--hidden-->:59'; },
    ]) {
      const { dom, c } = domFixture();
      try { mutation(dom.window.document.querySelector('[data-testid="portal-root"]')); assert.throws(() => c.readSourceSnapshot({ internet: true }), /Exactly one known/); }
      finally { dom.window.close(); }
    }
  });
  test('medical source comparison does not ignore a changing source text', () => {
    const { dom, c } = domFixture();
    try {
      const first = c.readSourceSnapshot();
      dom.window.document.querySelector('[data-countdown] b').textContent = '04:58';
      const second = c.readSourceSnapshot();
      assert.equal(first.structuralSourceMarkup, undefined);
      assert.notDeepEqual(c.sourceOnly(first), c.sourceOnly(second));
    } finally { dom.window.close(); }
  });
  function financialFixture(checked = true) {
    return { due: '$0.00', monthly: checked ? '$84.98' : '$55.00',
      sourceMonthly: checked ? '$84.98/mo' : '$55.00/mo', sourceDue: checked ? '$84.98/mo' : '$55.00/mo',
      paymentMessage: null, renewalText: 'Promotional rate auto-renews at $89.99/mo after 12 months.',
      inputs: [1, 2].map(() => ({ type: 'checkbox', checked, indeterminate: false })),
      financialOptions: [
        { label: 'Whole-Home Device Shield', amount: '$19.99/mo', sourceId: 'cv-1', checked },
        { label: 'Priority Router Care', amount: '$9.99/mo', sourceId: 'cv-2', checked },
      ] };
  }
  test('Internet financial gate accepts original and applied values while renewal stays separate', () => {
    const c = load(['assertInternetFinancialState']);
    c.assertInternetFinancialState(financialFixture(), true);
    c.assertInternetFinancialState(financialFixture(false), false);
  });
  test('Internet gate rejects renewal included in totals and partial source removal', () => {
    const c = load(['assertInternetFinancialState']);
    for (const mutate of [
      value => { value.monthly = '$144.99'; },
      value => { value.sourceMonthly = '$84.98/mo'; },
      value => { value.financialOptions[1].checked = true; },
      value => { value.inputs[1].checked = true; },
      value => { value.due = '$55.00'; },
    ]) { const value = financialFixture(false); mutate(value); assert.throws(() => c.assertInternetFinancialState(value, false)); }
  });
  test('Internet gate rejects changed charge identity, renewal text and checkout action', () => {
    const c = load(['assertInternetFinancialState']);
    for (const mutate of [
      value => { value.financialOptions[1].sourceId = 'cv-1'; },
      value => { value.financialOptions[0].amount = '$9.99/mo'; },
      value => { value.financialOptions[0].label = 'Priority Router Care'; },
      value => { value.renewalText = 'Renews immediately at $89.99/mo'; },
      value => { value.paymentMessage = 'Plan confirmed'; },
    ]) { const value = financialFixture(); mutate(value); assert.throws(() => c.assertInternetFinancialState(value, true)); }
  });
  function proposalFixture(checked = [false, false]) {
    return { reviewChoices: ['Whole-Home Device Shield', 'Priority Router Care'].map((evidence, index) => ({ financial: true, checked: checked[index], disabled: false, evidence })) };
  }
  test('proposal gate records default off, first opt-in alone, then both opt-ins', () => {
    const c = load(['assertInternetProposals']);
    for (const selected of [[false, false], [true, false], [true, true]]) c.assertInternetProposals(proposalFixture(selected), selected);
    assert.throws(() => c.assertInternetProposals(proposalFixture([true, true]), [false, false]), /explicit proposal/);
    assert.throws(() => c.assertInternetProposals(proposalFixture([true, true]), [true, false]), /explicit proposal/);
    const value = proposalFixture(); value.reviewChoices[1].evidence = 'Unknown add-on';
    assert.throws(() => c.assertInternetProposals(value, [false, false]), /original option/);
  });
  const eventFixture = checked => ['cv-1', 'cv-2'].flatMap(sourceId => ['input', 'change'].map(type => ({ type, sourceId, checked, inputType: 'checkbox' })));
  test('actual input evidence requires both input/change pairs for Apply and Restore', () => {
    const c = load(['assertInternetInputEvents']);
    for (const checked of [false, true]) c.assertInternetInputEvents(eventFixture(checked), ['cv-1', 'cv-2'], checked);
    assert.throws(() => c.assertInternetInputEvents([], ['cv-1', 'cv-2'], false), /Exactly one/);
    for (const mutate of [
      events => { events[0].type = 'submit'; },
      events => { events[0].sourceId = 'cv-unrelated'; },
      events => { events[0].checked = true; },
      events => { events[0].type = 'change'; },
    ]) { const events = eventFixture(false); mutate(events); assert.throws(() => c.assertInternetInputEvents(events, ['cv-1', 'cv-2'], false)); }
  });
}

// No browser, recorder, network, source file mutation or persistent fixture was used.
assert(names.every(name => typeof name === 'string'));
