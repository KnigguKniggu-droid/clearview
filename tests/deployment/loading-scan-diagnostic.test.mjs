import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyLoadingReadiness, classifyLoadingScan, LOADING_SITE_URL, LOADING_HINT, LOADING_NOTE } from '../../scripts/loading-scan-diagnostic.mjs';

const expected = { tabId: 31, targetId: 'source-target', panelTargetId: 'panel-target', panelUrl: 'chrome-extension://owned/index.html', url: LOADING_SITE_URL, timeOrigin: 12345 };
function snapshot() {
  return { tab: { id: 31, url: LOADING_SITE_URL, status: 'loading' }, target: { targetId: 'source-target', url: LOADING_SITE_URL },
    panelTargetId: 'panel-target', source: { url: LOADING_SITE_URL, timeOrigin: 12345, readyState: 'interactive', sameDocument: true, sameBody: true, challengeSuspected: false },
    ui: { url: expected.panelUrl, scanEnabled: true, hint: LOADING_HINT, reportPresent: false } };
}
test('allows only the supported explicit interactive/loading Scan journey', () => {
  assert.equal(classifyLoadingReadiness(snapshot(), expected).status, 'ELIGIBLE_LOADING_SCAN');
});
test('completed page cannot become evidence of a loading Scan', () => {
  const state = snapshot(); state.tab.status = state.source.readyState = 'complete';
  assert.equal(classifyLoadingReadiness(state, expected).status, 'LOADING_PHASE_NOT_OBSERVED');
});
test('unknown readiness is not eligibility', () => {
  const state = snapshot(); delete state.source.readyState;
  assert.equal(classifyLoadingReadiness(state, expected).status, 'READINESS_UNKNOWN');
});
test('different document cannot be scanned using the recorded source identity', () => {
  const state = snapshot(); state.source.timeOrigin++;
  assert.equal(classifyLoadingReadiness(state, expected).status, 'SOURCE_CHANGED');
});
test('suspected challenge is distinct from an accepted public page', () => {
  const state = snapshot(); state.source.challengeSuspected = true;
  assert.equal(classifyLoadingReadiness(state, expected).status, 'CHALLENGE_SUSPECTED');
});

function evidence() {
  const before = snapshot();
  before.source.choices = { overflow: false, total: 1, entries: [{ index: 0, type: 'checkbox', connected: true, samePosition: true, checked: true, indeterminate: false }] };
  const after = structuredClone(before), timestamp = '2026-12-05T00:00:00.000Z';
  Object.assign(after.ui, { reportPresent: true, reportTimestamp: timestamp, loadingCaveat: LOADING_NOTE, error: null });
  return { expected: structuredClone(expected), before, after, sourceBindings: [{ id: 'cv-1', count: 1 }], telemetry: { overflow: false,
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
    assert.equal(classifyLoadingReadiness(state, expected).status, 'WAITING_FOR_OBSERVABLE_LOADING_PHASE');
  });
}
