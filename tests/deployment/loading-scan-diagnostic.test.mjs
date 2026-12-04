import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import ts from 'typescript';
import { choicesMatchBaseline, classifyCommittedNavigation, classifyFirstBody, readinessWindow, classifyLoadingReadiness, classifyLoadingScan, LOADING_SITE_URL, LOADING_HINT, LOADING_NOTE } from '../../scripts/loading-scan-diagnostic.mjs';

const expected = { tabId: 31, targetId: 'source-target', panelTargetId: 'panel-target', panelUrl: 'chrome-extension://owned/index.html', url: LOADING_SITE_URL, timeOrigin: 12345 };
function choices() {
  return { overflow: false, total: 1, entries: [{ index: 0, type: 'checkbox', connected: true, samePosition: true, checked: true, indeterminate: false }] };
}
function snapshot() {
  return { tab: { id: 31, url: LOADING_SITE_URL, status: 'loading' }, target: { targetId: 'source-target', url: LOADING_SITE_URL },
    panelTargetId: 'panel-target', source: { url: LOADING_SITE_URL, timeOrigin: 12345, readyState: 'interactive', sameDocument: true, sameBody: true, challengeSuspected: false,
      choiceBaseline: choices(), choices: choices() },
    ui: { url: expected.panelUrl, scanEnabled: true, hint: LOADING_HINT, reportPresent: false,
      hintVisibility: { display: 'block', visibility: 'visible', opacity: '1', checkVisibility: true,
        rect: { left: 16, top: 80, right: 344, bottom: 120, width: 328, height: 40 }, viewport: { width: 360, height: 865 } } } };
}
test('allows only the supported explicit interactive/loading Scan journey', () => {
  assert.equal(classifyLoadingReadiness(snapshot(), expected, choices()).status, 'ELIGIBLE_LOADING_SCAN');
});
test('completed page cannot become evidence of a loading Scan', () => {
  const state = snapshot(); state.tab.status = state.source.readyState = 'complete';
  assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'LOADING_PHASE_NOT_OBSERVED');
});
test('unknown readiness is not eligibility', () => {
  const state = snapshot(); delete state.source.readyState;
  assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'READINESS_UNKNOWN');
});
test('different document cannot be scanned using the recorded source identity', () => {
  const state = snapshot(); state.source.timeOrigin++;
  assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'SOURCE_CHANGED');
});
test('suspected challenge is distinct from an accepted public page', () => {
  const state = snapshot(); state.source.challengeSuspected = true;
  assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'CHALLENGE_SUSPECTED');
});
for (const [name, mutate] of [
  ['missing geometry', x => { delete x.ui.hintVisibility; }],
  ['hidden display', x => { x.ui.hintVisibility.display = 'none'; }],
  ['hidden visibility', x => { x.ui.hintVisibility.visibility = 'hidden'; }],
  ['transparent text', x => { x.ui.hintVisibility.opacity = '0'; }],
  ['hidden ancestor', x => { x.ui.hintVisibility.checkVisibility = false; }],
  ['outside viewport', x => { x.ui.hintVisibility.rect.top = 900; x.ui.hintVisibility.rect.bottom = 940; }],
  ['zero height', x => { x.ui.hintVisibility.rect.height = 0; }],
  ['nonfinite geometry', x => { x.ui.hintVisibility.rect.left = NaN; }]
]) {
  test(`loading hint ${name} cannot authorize Scan`, () => {
    const state = snapshot(); mutate(state);
    assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'WAITING_FOR_OBSERVABLE_LOADING_PHASE');
  });
}

function evidence() {
  const before = snapshot();
  before.source.choices = { overflow: false, total: 1, entries: [{ index: 0, type: 'checkbox', connected: true, samePosition: true, checked: true, indeterminate: false }] };
  const after = structuredClone(before), timestamp = '2026-12-05T00:00:00.000Z';
  Object.assign(after.ui, { reportPresent: true, reportTimestamp: timestamp, loadingCaveat: LOADING_NOTE, error: null });
  return { expected: structuredClone(expected), choiceBaseline: choices(), before, after, sourceBindings: [{ id: 'cv-1', count: 1 }], telemetry: { overflow: false,
    injections: [{ target: { tabId: 31 }, files: ['contentScript.js'], injectImmediately: true, complete: true }],
    messages: [{ tabId: 31, request: { source: 'clearview-panel', action: 'scan' }, complete: true, response: {
      ok: true, documentToken: 'actual-document', reportId: 'actual-report', url: LOADING_SITE_URL, pageLoading: true,
      selectedMonthlyOptionIds: ['option-1'], removedMonthlyOptionIds: [], report: { timestamp, safeModeActive: false,
        findings: [{ clearviewId: 'cv-1', evidenceText: 'Public sample text' }], financialCommitments: [], limitations: [LOADING_NOTE] }
    } }] } };
}
test('classifies a caveated actual response without modifying or copying raw evidence', () => {
  const input = evidence(), original = structuredClone(input);
  assert.deepEqual(classifyLoadingScan(input), { status: 'CAVEATED_LOADING_SNAPSHOT_ACCEPTED' });
  assert.deepEqual(input, original);
  assert.ok(!JSON.stringify(classifyLoadingScan(input)).includes('Public sample text'));
});
test('retains the raw conservative failed response rather than inventing a report', () => {
  const input = evidence();
  input.telemetry.messages[0].response = { ok: false, code: 'PAGE_NOT_READY', error: 'Original engine refusal' };
  Object.assign(input.after.ui, { reportPresent: false, error: 'Original engine refusal' });
  const original = structuredClone(input);
  assert.equal(classifyLoadingScan(input).status, 'CONSERVATIVE_PAGE_NOT_READY');
  assert.deepEqual(input, original);
});
test('a scan-time completion race is never loading acceptance', () => {
  const input = evidence(); input.telemetry.messages[0].response.pageLoading = false;
  input.telemetry.messages[0].response.report.limitations = [];
  input.after.source.readyState = input.after.tab.status = 'complete'; input.after.ui.loadingCaveat = null;
  assert.equal(classifyLoadingScan(input).status, 'COMPLETED_DURING_SCAN');
});
test('a caveated snapshot remains historical when completion follows the actual scan', () => {
  const input = evidence(); input.after.source.readyState = input.after.tab.status = 'complete';
  assert.equal(classifyLoadingScan(input).status, 'CAVEATED_LOADING_SNAPSHOT_ACCEPTED');
});
test('retains an actual injection error with no content response', () => {
  const input = evidence(); input.telemetry.messages = []; input.telemetry.injections[0].error = 'Actual permission refusal';
  const original = structuredClone(input);
  assert.equal(classifyLoadingScan(input).status, 'SCAN_TRANSPORT_ERROR'); assert.deepEqual(input, original);
});
test('zero dispatched commands are distinct from a content refusal', () => {
  const input = evidence(); input.telemetry.messages = []; input.telemetry.injections = [];
  assert.equal(classifyLoadingScan(input).status, 'SCAN_NOT_DISPATCHED');
});
test('other real refusals retain their own code and raw response', () => {
  const input = evidence(); input.telemetry.messages[0].response = { ok: false, code: 'PAGE_CHANGED', error: 'Actual source changed' };
  Object.assign(input.after.ui, { reportPresent: false, error: 'Actual source changed' });
  const original = structuredClone(input);
  assert.deepEqual(classifyLoadingScan(input), { status: 'SCAN_REFUSED', code: 'PAGE_CHANGED' }); assert.deepEqual(input, original);
});
test('a failed response cannot smuggle an accepted report into refusal evidence', () => {
  const input = evidence(); Object.assign(input.telemetry.messages[0].response, { ok: false, code: 'PAGE_NOT_READY', error: 'Refusal' });
  Object.assign(input.after.ui, { reportPresent: false, error: 'Refusal' });
  assert.equal(classifyLoadingScan(input).status, 'INVALID_RESPONSE');
});
for (const [name, mutate, status] of [
  ['not initially loading', x => { x.before.tab.status = 'complete'; }, 'INELIGIBLE_SCAN'],
  ['different after tab', x => { x.after.tab.id++; }, 'SOURCE_CHANGED'],
  ['string tab id', x => { x.expected.tabId = '31'; }, 'INELIGIBLE_SCAN'],
  ['different target', x => { x.after.target.targetId = 'other'; }, 'SOURCE_CHANGED'],
  ['different URL', x => { x.after.source.url += '?other'; }, 'SOURCE_CHANGED'],
  ['arbitrary input URL', x => { x.expected.url = x.before.source.url = 'https://private.example/'; }, 'INELIGIBLE_SCAN'],
  ['different time origin', x => { x.after.source.timeOrigin++; }, 'SOURCE_CHANGED'],
  ['replaced body', x => { x.after.source.sameBody = false; }, 'SOURCE_CHANGED'],
  ['replaced document', x => { x.after.source.sameDocument = false; }, 'SOURCE_CHANGED'],
  ['different panel', x => { x.after.panelTargetId = 'other'; }, 'SOURCE_CHANGED'],
  ['unknown readiness', x => { x.after.source.readyState = null; }, 'READINESS_UNKNOWN'],
  ['challenge after scan', x => { x.after.source.challengeSuspected = true; }, 'CHALLENGE_SUSPECTED'],
  ['extra action', x => { x.telemetry.messages.push(structuredClone(x.telemetry.messages[0])); }, 'ACTION_SCOPE_MISMATCH'],
  ['overflow', x => { x.telemetry.overflow = true; }, 'ACTION_SCOPE_MISMATCH'],
  ['wrong message tab', x => { x.telemetry.messages[0].tabId++; }, 'MESSAGE_BINDING_MISMATCH'],
  ['old report in request', x => { x.telemetry.messages[0].request.reportId = 'old'; }, 'MESSAGE_BINDING_MISMATCH'],
  ['repair action', x => { x.telemetry.messages[0].request.action = 'apply'; }, 'MESSAGE_BINDING_MISMATCH'],
  ['wrong injection target', x => { x.telemetry.injections[0].target.tabId++; }, 'MESSAGE_BINDING_MISMATCH'],
  ['extra injected files', x => { x.telemetry.injections[0].files.push('other.js'); }, 'MESSAGE_BINDING_MISMATCH'],
  ['delayed injection', x => { x.telemetry.injections[0].injectImmediately = false; }, 'MESSAGE_BINDING_MISMATCH'],
  ['incomplete call', x => { x.telemetry.messages[0].complete = false; }, 'INCOMPLETE_TRANSPORT'],
  ['transport failure', x => { x.telemetry.messages[0].error = 'Actual transport failure'; }, 'SCAN_TRANSPORT_ERROR'],
  ['financial selection changed', x => { x.after.source.choices.entries[0].checked = false; }, 'SOURCE_STATE_NOT_VERIFIED'],
  ['new choice', x => { x.after.source.choices.total++; }, 'SOURCE_STATE_NOT_VERIFIED'],
  ['unobserved choices already added before Scan', x => { x.before.source.choices.total++; x.after.source.choices.total++; }, 'SOURCE_STATE_NOT_VERIFIED'],
  ['replaced choice nodes', x => { x.before.source.choices.entries[0].samePosition = x.after.source.choices.entries[0].samePosition = false; }, 'SOURCE_STATE_NOT_VERIFIED'],
  ['choice bound exceeded', x => { x.before.source.choices.overflow = true; }, 'SOURCE_STATE_NOT_VERIFIED'],
  ['response URL mismatch', x => { x.telemetry.messages[0].response.url += '?other'; }, 'INVALID_RESPONSE'],
  ['no document identity', x => { delete x.telemetry.messages[0].response.documentToken; }, 'INVALID_RESPONSE'],
  ['no report identity', x => { delete x.telemetry.messages[0].response.reportId; }, 'INVALID_RESPONSE'],
  ['UI adopted another report', x => { x.after.ui.reportTimestamp = 'different'; }, 'INVALID_RESPONSE'],
  ['removed financial choice', x => { x.telemetry.messages[0].response.removedMonthlyOptionIds = ['option-1']; }, 'INVALID_RESPONSE'],
  ['automatic repair state', x => { x.telemetry.messages[0].response.report.safeModeActive = true; }, 'INVALID_RESPONSE'],
  ['duplicate source id', x => { x.sourceBindings[0].count = 2; }, 'REPORT_SOURCE_NOT_VERIFIED'],
  ['missing source binding', x => { x.sourceBindings = []; }, 'REPORT_SOURCE_NOT_VERIFIED'],
  ['foreign source binding', x => { x.sourceBindings[0].id = 'cv-2'; }, 'REPORT_SOURCE_NOT_VERIFIED'],
  ['empty loading report', x => { x.telemetry.messages[0].response.report.findings = []; x.sourceBindings = []; }, 'INVALID_LOADING_SNAPSHOT'],
  ['omitted report caveat', x => { x.telemetry.messages[0].response.report.limitations = []; }, 'INVALID_LOADING_SNAPSHOT'],
  ['omitted rendered caveat', x => { x.after.ui.loadingCaveat = null; }, 'INVALID_LOADING_SNAPSHOT'],
  ['loading false with caveat', x => { x.telemetry.messages[0].response.pageLoading = false; }, 'INVALID_LOADING_METADATA'],
  ['loading flag missing', x => { delete x.telemetry.messages[0].response.pageLoading; }, 'INVALID_LOADING_METADATA']
]) {
  test(`rejects ${name}`, () => { const input = evidence(); mutate(input); assert.equal(classifyLoadingScan(input).status, status); });
}
for (const mutation of [state => { state.ui.scanEnabled = false; }, state => { state.ui.hint = ''; }, state => { state.ui.reportPresent = true; }, state => { state.source.readyState = 'loading'; }]) {
  test('does not authorize a Scan without each observable loading prerequisite', () => {
    const state = snapshot(); mutation(state);
    assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'WAITING_FOR_OBSERVABLE_LOADING_PHASE');
  });
}

function navigation() {
  return { milestone: 'commit', status: 200, responseUrl: LOADING_SITE_URL, url: LOADING_SITE_URL,
    document: { url: LOADING_SITE_URL, timeOrigin: 12345, readyState: 'loading', bodyPresent: false } };
}
function firstBody() {
  return { url: LOADING_SITE_URL, timeOrigin: 12345, sameDocument: true, readyState: 'interactive',
    bodyPresent: true, bodyBound: true, sameBody: true, bodyBindingCount: 1, baselineCaptureCount: 1,
    choiceBaseline: choices(), choices: choices() };
}
test('committed navigation records an early document without asserting Scan eligibility', () => {
  const committed = navigation(), original = structuredClone(committed);
  assert.deepEqual(classifyCommittedNavigation(committed), { status: 'COMMITTED_DOCUMENT_OBSERVED' });
  assert.deepEqual(committed, original);
  const state = snapshot(); state.source.readyState = 'loading';
  assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'WAITING_FOR_OBSERVABLE_LOADING_PHASE');
});
test('the same committed document can naturally gain a first body before DOMContentLoaded', () => {
  const committed = navigation(), absent = { ...firstBody(), readyState: 'loading', bodyPresent: false,
    bodyBound: false, sameBody: false, bodyBindingCount: 0, baselineCaptureCount: 0, choiceBaseline: null };
  assert.equal(classifyFirstBody(absent, committed).status, 'WAITING_FOR_FIRST_BODY');
  assert.equal(classifyFirstBody(firstBody(), committed).status, 'FIRST_BODY_BOUND');
  assert.equal(classifyLoadingReadiness(snapshot(), expected, choices()).status, 'ELIGIBLE_LOADING_SCAN');
  assert.equal('domContentLoaded' in committed, false);
});
test('completed document observed after commitment is never loading eligibility', () => {
  const committed = navigation(); committed.document.readyState = 'complete'; committed.document.bodyPresent = true;
  assert.equal(classifyCommittedNavigation(committed).status, 'COMMITTED_DOCUMENT_OBSERVED');
  const state = snapshot(); state.tab.status = state.source.readyState = 'complete';
  assert.equal(classifyLoadingReadiness(state, expected, choices()).status, 'LOADING_PHASE_NOT_OBSERVED');
});
for (const [name, mutate, status] of [
  ['different milestone', x => { x.milestone = 'domcontentloaded'; }, 'NAVIGATION_UNVERIFIED'],
  ['missing status', x => { x.status = null; }, 'NAVIGATION_UNVERIFIED'],
  ['string status', x => { x.status = '200'; }, 'NAVIGATION_UNVERIFIED'],
  ['response redirect', x => { x.responseUrl += 'other'; }, 'NAVIGATION_CHANGED'],
  ['page redirect', x => { x.url += '?new'; }, 'NAVIGATION_CHANGED'],
  ['HTTP refusal', x => { x.status = 403; }, 'HTTP_UNAVAILABLE'],
  ['HTTP error', x => { x.status = 500; }, 'HTTP_UNAVAILABLE'],
  ['nonfinal HTTP state', x => { x.status = 101; }, 'HTTP_UNAVAILABLE'],
  ['missing source', x => { delete x.document; }, 'COMMITTED_SOURCE_UNVERIFIED'],
  ['old about:blank', x => { x.document.url = 'about:blank'; }, 'COMMITTED_SOURCE_UNVERIFIED'],
  ['no time origin', x => { delete x.document.timeOrigin; }, 'COMMITTED_SOURCE_UNVERIFIED'],
  ['nonfinite time origin', x => { x.document.timeOrigin = Infinity; }, 'COMMITTED_SOURCE_UNVERIFIED'],
  ['unknown document readiness', x => { x.document.readyState = 'unknown'; }, 'READINESS_UNKNOWN'],
  ['unknown body presence', x => { delete x.document.bodyPresent; }, 'READINESS_UNKNOWN']
]) {
  test(`committed navigation rejects ${name}`, () => {
    const input = navigation(); mutate(input); const original = structuredClone(input);
    assert.equal(classifyCommittedNavigation(input).status, status); assert.deepEqual(input, original);
  });
}
test('a failed navigation has no committed-document authority', () => {
  assert.equal(classifyCommittedNavigation(null).status, 'NAVIGATION_UNVERIFIED');
  assert.equal(classifyFirstBody(firstBody(), { milestone: 'commit', status: null }).status, 'NAVIGATION_UNVERIFIED');
});
for (const [name, mutate, status] of [
  ['document replacement', x => { x.sameDocument = false; }, 'SOURCE_CHANGED'],
  ['new time origin', x => { x.timeOrigin++; }, 'SOURCE_CHANGED'],
  ['new URL', x => { x.url += '?other'; }, 'SOURCE_CHANGED'],
  ['body replacement', x => { x.sameBody = false; }, 'SOURCE_CHANGED'],
  ['removed body', x => { x.bodyPresent = false; }, 'SOURCE_CHANGED'],
  ['unknown readiness', x => { delete x.readyState; }, 'READINESS_UNKNOWN'],
  ['second body binding', x => { x.bodyBindingCount = 2; }, 'INVALID_BODY_OBSERVATION'],
  ['replaced choice baseline', x => { x.baselineCaptureCount = 2; }, 'INVALID_BODY_OBSERVATION'],
  ['body without a bound baseline', x => { x.baselineCaptureCount = 0; }, 'INVALID_BODY_OBSERVATION'],
  ['unbound present body', x => { x.bodyBound = false; }, 'INVALID_BODY_OBSERVATION'],
  ['challenge', x => { x.challengeSuspected = true; }, 'CHALLENGE_SUSPECTED']
]) {
  test(`first body rejects ${name} without rebasing`, () => {
    const input = firstBody(); mutate(input); const original = structuredClone(input);
    assert.equal(classifyFirstBody(input, navigation()).status, status); assert.deepEqual(input, original);
  });
}
test('a single readiness budget covers commit, body waiting and time spent opening the panel', () => {
  const initial = { startedAt: 100, now: 100, reads: 0 };
  assert.deepEqual(readinessWindow(initial), { status: 'READINESS_WINDOW_OPEN', remainingMs: 10000, remainingReads: 21 });
  assert.deepEqual(readinessWindow({ ...initial, now: 500, reads: 1 }), { status: 'READINESS_WINDOW_OPEN', remainingMs: 9600, remainingReads: 20 });
  assert.deepEqual(readinessWindow({ ...initial, now: 9500, reads: 5 }), { status: 'READINESS_WINDOW_OPEN', remainingMs: 600, remainingReads: 16 });
  assert.equal(readinessWindow({ ...initial, now: 10100, reads: 5 }).status, 'READINESS_TIME_EXHAUSTED');
  assert.equal(initial.startedAt, 100);
});
test('at most 21 observation attempts share the same cap', () => {
  for (let reads = 0; reads < 21; reads++) assert.equal(readinessWindow({ startedAt: 0, now: reads * 5, reads }).status, 'READINESS_WINDOW_OPEN');
  assert.equal(readinessWindow({ startedAt: 0, now: 106, reads: 21 }).status, 'READINESS_COUNT_EXHAUSTED');
});
test('a slow first-body read cannot reset the later eligibility window', () => {
  const budget = { startedAt: 50, now: 50, reads: 0 };
  assert.equal(readinessWindow(budget).remainingMs, 10000);
  assert.equal(readinessWindow({ ...budget, now: 10051, reads: 1 }).status, 'READINESS_TIME_EXHAUSTED');
});
for (const invalid of [ { startedAt: NaN, now: 10, reads: 0 }, { startedAt: 20, now: 10, reads: 0 },
  { startedAt: 0, now: Infinity, reads: 0 }, { startedAt: 0, now: 1, reads: -1 },
  { startedAt: 0, now: 1, reads: 0.5 }, { startedAt: 0, now: 1, reads: 0, maximumMs: 0 },
  { startedAt: 0, now: 1, reads: 0, maximumReads: 0 } ]) {
  test('invalid readiness budgets never permit a read', () => {
    assert.equal(readinessWindow(invalid).status, 'INVALID_READINESS_BUDGET');
  });
}

for (const bodyPresentAtCommit of [true, false]) {
  for (const [property, value] of [['checked', false], ['indeterminate', true], ['type', 'radio']]) {
    function drifted() {
      const input = evidence(), committed = navigation(), bound = firstBody();
      committed.document.bodyPresent = bodyPresentAtCommit;
      if (!bodyPresentAtCommit) {
        assert.equal(classifyFirstBody({ ...bound, bodyPresent: false, bodyBound: false, sameBody: false,
          bodyBindingCount: 0, baselineCaptureCount: 0, choiceBaseline: null, choices: { total: 0, overflow: false, entries: [] } }, committed).status, 'WAITING_FOR_FIRST_BODY');
      }
      assert.equal(classifyFirstBody(bound, committed).status, 'FIRST_BODY_BOUND');
      input.choiceBaseline = structuredClone(bound.choiceBaseline);
      input.before.source.choices.entries[0][property] = value;
      input.after.source.choices.entries[0][property] = value;
      return input;
    }
    test(`${bodyPresentAtCommit ? 'initial' : 'delayed'} body: ${property} drift before eligibility stops Scan`, () => {
      const input = drifted(), original = structuredClone(input);
      assert.equal(classifyLoadingReadiness(input.before, expected, input.choiceBaseline).status, 'SOURCE_STATE_NOT_VERIFIED');
      assert.deepEqual(input, original);
    });
    test(`${bodyPresentAtCommit ? 'initial' : 'delayed'} body: unchanged pre/post Scan cannot hide earlier ${property} drift`, () => {
      const input = drifted(), original = structuredClone(input);
      assert.equal(classifyLoadingScan(input).status, 'SOURCE_STATE_NOT_VERIFIED');
      assert.deepEqual(input, original);
    });
    test(`${bodyPresentAtCommit ? 'initial' : 'delayed'} body: post-Scan ${property} still matches the first binding`, () => {
      const input = evidence(); input.after.source.choices.entries[0][property] = value;
      assert.equal(classifyLoadingScan(input).status, 'SOURCE_STATE_NOT_VERIFIED');
    });
  }
  test(`${bodyPresentAtCommit ? 'initial' : 'delayed'} body keeps unchanged first-binding choices accepted`, () => {
    const input = evidence(), committed = navigation(), bound = firstBody(); committed.document.bodyPresent = bodyPresentAtCommit;
    assert.equal(classifyFirstBody(bound, committed).status, 'FIRST_BODY_BOUND');
    input.choiceBaseline = structuredClone(bound.choiceBaseline);
    // Later observations need not repeat the immutable baseline in every record.
    delete input.before.source.choiceBaseline; delete input.after.source.choiceBaseline;
    assert.equal(classifyLoadingReadiness(input.before, expected, input.choiceBaseline).status, 'ELIGIBLE_LOADING_SCAN');
    assert.equal(classifyLoadingScan(input).status, 'CAVEATED_LOADING_SNAPSHOT_ACCEPTED');
  });
  for (const [name, mutate] of [
    ['replaced identity', value => { value.entries[0].samePosition = false; }],
    ['detached original', value => { value.entries[0].connected = false; }],
    ['increased count', value => { value.total++; }],
    ['removed original', value => { value.total = 0; value.entries = []; }]
  ]) {
    test(`${bodyPresentAtCommit ? 'initial' : 'delayed'} body rejects ${name} before eligibility`, () => {
      const input = evidence(); mutate(input.before.source.choices); input.after.source.choices = structuredClone(input.before.source.choices);
      assert.equal(classifyLoadingReadiness(input.before, expected, input.choiceBaseline).status, 'SOURCE_STATE_NOT_VERIFIED');
      assert.equal(classifyLoadingScan(input).status, 'SOURCE_STATE_NOT_VERIFIED');
    });
  }
}
test('the separately retained first-body baseline cannot be replaced by a later snapshot', () => {
  const input = evidence();
  for (const state of [input.before.source, input.after.source]) {
    state.choices.entries[0].checked = false; state.choiceBaseline.entries[0].checked = false;
  }
  assert.equal(classifyLoadingScan(input).status, 'SOURCE_STATE_NOT_VERIFIED');
  assert.equal(input.choiceBaseline.entries[0].checked, true);
});
test('missing original baseline is not replaced with current choices', () => {
  const input = evidence(); delete input.choiceBaseline;
  assert.equal(classifyLoadingScan(input).status, 'SOURCE_STATE_NOT_VERIFIED');
});
test('drift between initial body capture and first observation is rejected', () => {
  const bound = firstBody(); bound.choices.entries[0].checked = false;
  assert.equal(classifyFirstBody(bound, navigation()).status, 'SOURCE_STATE_NOT_VERIFIED');
});
test('capture observations use that same immutable baseline', () => {
  const baseline = choices(), state = { choices: choices() };
  assert.equal(choicesMatchBaseline(state, baseline), true);
  state.choices.entries[0].indeterminate = true;
  assert.equal(choicesMatchBaseline(state, baseline), false);
  assert.equal(baseline.entries[0].indeterminate, false);
});

// Exercise the actual serialized callbacks in an isolated scope, without a
// browser or copied implementation. This proves closure scope, not Chrome use.
function actualSourceCallbacks() {
  const text = readFileSync(new URL('../browser/extension-loading-site.mjs', import.meta.url), 'utf8');
  const parsed = ts.createSourceFile('extension-loading-site.mjs', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const captures = [], observations = [];
  function visit(node) {
    if (ts.isCallExpression(node) && node.arguments.length > 0 && ts.isArrowFunction(node.arguments[0])) {
      const expression = node.expression.getText(parsed);
      if (expression === 'source.evaluateHandle') captures.push(node.arguments[0].getText(parsed));
      if (expression === 'sourceHandle.evaluate' && node.arguments[1]?.getText(parsed) === 'bindFirstBody') observations.push(node.arguments[0].getText(parsed));
    }
    ts.forEachChild(node, visit);
  }
  visit(parsed);
  assert.equal(captures.length, 1); assert.equal(observations.length, 1);
  return { capture: captures[0], observe: observations[0] };
}
for (const initialBody of [true, false]) {
  test(`actual serialized callbacks preserve ${initialBody ? 'initial' : 'delayed'} body baseline without Node closure`, () => {
    const scripts = actualSourceCallbacks();
    const original = { type: 'checkbox', checked: true, indeterminate: false, isConnected: true }, nodes = [original];
    const document = { title: 'Owned scope fixture', body: initialBody ? { innerText: 'Public page' } : null,
      querySelectorAll: () => document.body ? nodes : [] };
    const context = createContext({ document, location: { href: LOADING_SITE_URL }, performance: { timeOrigin: 12345 } });
    const capture = runInContext('(' + scripts.capture + ')', context), observe = runInContext('(' + scripts.observe + ')', context);
    const saved = capture(256);
    if (!initialBody) {
      assert.equal(observe(saved, true).choiceBaseline, null);
      assert.equal(saved.baselineCaptureCount, 0);
      document.body = { innerText: 'Public page' };
    }
    const bound = observe(saved, true), baseline = bound.choiceBaseline;
    assert.equal(saved.baselineCaptureCount, 1); assert.equal(saved.bodyBindingCount, 1);
    assert.equal(choicesMatchBaseline(bound, baseline), true);
    assert.equal(Object.isFrozen(baseline), true); assert.equal(Object.isFrozen(baseline.entries), true);
    assert.equal(Object.isFrozen(baseline.entries[0]), true); assert.equal(Object.isFrozen(saved.choices), true);
    const descriptor = Object.getOwnPropertyDescriptor(saved, 'choiceBaseline');
    assert.equal(descriptor.writable, false); assert.equal(descriptor.configurable, false);
    original.checked = false; original.indeterminate = true; original.type = 'radio';
    const drifted = observe(saved, false);
    assert.equal('choiceBaseline' in drifted, false);
    assert.equal(choicesMatchBaseline(drifted, baseline), false);
    assert.equal(baseline.entries[0].checked, true); assert.equal(baseline.entries[0].indeterminate, false);
    assert.equal(baseline.entries[0].type, 'checkbox');
    observe(saved, true);
    assert.equal(saved.choiceBaseline, baseline); assert.equal(saved.baselineCaptureCount, 1);
    original.isConnected = false; nodes[0] = { type: 'checkbox', checked: true, indeterminate: false, isConnected: true };
    const replaced = observe(saved, false);
    assert.equal(replaced.choices.entries[0].samePosition, false);
    assert.equal(choicesMatchBaseline(replaced, baseline), false);
  });
}
