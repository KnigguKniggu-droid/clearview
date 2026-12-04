export const LOADING_SITE_URL = 'https://www.bestbuy.com/';
export const LOADING_HINT = 'This page is still loading. Wait for it to finish for a more complete scan.';
export const LOADING_NOTE = 'The page was still loading when scanned. These results cover the content available then. After loading finishes, select the scan button to start a new scan.';

const nonempty = value => typeof value === 'string' && value.length > 0;
export function readinessWindow({ startedAt, now, reads, maximumMs = 10000, maximumReads = 21 }) {
  if (![startedAt, now, maximumMs].every(Number.isFinite) || now < startedAt || maximumMs <= 0
    || !Number.isSafeInteger(reads) || reads < 0 || !Number.isSafeInteger(maximumReads) || maximumReads <= 0) return { status: 'INVALID_READINESS_BUDGET' };
  if (now - startedAt >= maximumMs) return { status: 'READINESS_TIME_EXHAUSTED' };
  if (reads >= maximumReads) return { status: 'READINESS_COUNT_EXHAUSTED' };
  return { status: 'READINESS_WINDOW_OPEN', remainingMs: maximumMs - (now - startedAt), remainingReads: maximumReads - reads };
}

export function classifyCommittedNavigation(navigation) {
  if (navigation?.milestone !== 'commit' || !Number.isInteger(navigation.status)) return { status: 'NAVIGATION_UNVERIFIED' };
  if (navigation.url !== LOADING_SITE_URL || navigation.responseUrl !== LOADING_SITE_URL) return { status: 'NAVIGATION_CHANGED' };
  if (navigation.status < 200 || navigation.status >= 400) return { status: 'HTTP_UNAVAILABLE' };
  const source = navigation.document;
  if (!source || source.url !== navigation.url || !Number.isFinite(source.timeOrigin) || source.timeOrigin <= 0) return { status: 'COMMITTED_SOURCE_UNVERIFIED' };
  if (!['loading', 'interactive', 'complete'].includes(source.readyState) || typeof source.bodyPresent !== 'boolean') return { status: 'READINESS_UNKNOWN' };
  return { status: 'COMMITTED_DOCUMENT_OBSERVED' };
}

export function classifyFirstBody(snapshot, navigation) {
  const committed = classifyCommittedNavigation(navigation);
  if (committed.status !== 'COMMITTED_DOCUMENT_OBSERVED') return committed;
  if (snapshot?.sameDocument !== true || snapshot.url !== navigation.url || snapshot.timeOrigin !== navigation.document.timeOrigin) return { status: 'SOURCE_CHANGED' };
  if (snapshot.bodyBound === true && (snapshot.sameBody !== true || snapshot.bodyPresent !== true)) return { status: 'SOURCE_CHANGED' };
  if (snapshot.challengeSuspected === true) return { status: 'CHALLENGE_SUSPECTED' };
  if (!['loading', 'interactive', 'complete'].includes(snapshot.readyState)) return { status: 'READINESS_UNKNOWN' };
  if (snapshot.bodyBound === false && snapshot.bodyPresent === false && snapshot.bodyBindingCount === 0 && snapshot.baselineCaptureCount === 0
    && snapshot.choiceBaseline === null) return { status: 'WAITING_FOR_FIRST_BODY' };
  if (snapshot.bodyBound === true && snapshot.bodyPresent === true && snapshot.bodyBindingCount === 1 && snapshot.baselineCaptureCount === 1) {
    return { status: choicesMatchBaseline(snapshot, snapshot.choiceBaseline) ? 'FIRST_BODY_BOUND' : 'SOURCE_STATE_NOT_VERIFIED' };
  }
  return { status: 'INVALID_BODY_OBSERVATION' };
}

function visibleHint(value) {
  const rect = value?.rect, viewport = value?.viewport;
  return value?.checkVisibility === true && value.display !== 'none' && value.visibility === 'visible'
    && typeof value.opacity === 'string' && Number.isFinite(Number(value.opacity)) && Number(value.opacity) > 0
    && rect && viewport && [rect.left, rect.top, rect.right, rect.bottom, rect.width, rect.height, viewport.width, viewport.height].every(Number.isFinite)
    && rect.width > 0 && rect.height > 0 && rect.right > rect.left && rect.bottom > rect.top
    && viewport.width > 0 && viewport.height > 0 && rect.left >= 0 && rect.top >= 0 && rect.right <= viewport.width && rect.bottom <= viewport.height;
}
function completeChoices(value) {
  return value?.overflow === false && Number.isSafeInteger(value.total) && value.total >= 0 && value.total <= 256
    && Array.isArray(value.entries) && value.entries.length === value.total
    && value.entries.every((item, index) => item.index === index && item.connected === true && item.samePosition === true
      && ['checkbox', 'radio'].includes(item.type) && typeof item.checked === 'boolean' && typeof item.indeterminate === 'boolean');
}
export function choicesMatchBaseline(source, baseline) {
  return completeChoices(baseline) && completeChoices(source?.choices)
    && (source.choiceBaseline === undefined || JSON.stringify(source.choiceBaseline) === JSON.stringify(baseline))
    && JSON.stringify(source.choices) === JSON.stringify(baseline);
}
function sameSource(snapshot, expected) {
  return Number.isSafeInteger(expected?.tabId) && expected.tabId >= 0
    && nonempty(expected.targetId) && nonempty(expected.panelTargetId) && nonempty(expected.panelUrl)
    && expected.url === LOADING_SITE_URL && Number.isFinite(expected.timeOrigin) && expected.timeOrigin > 0
    && snapshot?.tab?.id === expected.tabId && snapshot.tab.url === expected.url
    && snapshot.target?.targetId === expected.targetId && snapshot.target.url === expected.url
    && snapshot.source?.url === expected.url && snapshot.source.timeOrigin === expected.timeOrigin
    && snapshot.source.sameDocument === true && snapshot.source.sameBody === true
    && snapshot.panelTargetId === expected.panelTargetId && snapshot.ui?.url === expected.panelUrl;
}

// Private diagnostic policy, not a production readiness or authorization gate.
export function classifyLoadingReadiness(snapshot, expected, choiceBaseline) {
  if (!sameSource(snapshot, expected)) return { status: 'SOURCE_CHANGED' };
  if (snapshot.source.challengeSuspected) return { status: 'CHALLENGE_SUSPECTED' };
  if (snapshot.tab.status === 'complete' && snapshot.source.readyState === 'complete') return { status: 'LOADING_PHASE_NOT_OBSERVED' };
  if (!['loading', 'complete'].includes(snapshot.tab.status) || !['loading', 'interactive', 'complete'].includes(snapshot.source.readyState)) return { status: 'READINESS_UNKNOWN' };
  if (!choicesMatchBaseline(snapshot.source, choiceBaseline)) return { status: 'SOURCE_STATE_NOT_VERIFIED' };
  if (snapshot.tab.status === 'loading' && snapshot.source.readyState === 'interactive'
    && snapshot.ui.scanEnabled === true && snapshot.ui.hint === LOADING_HINT && visibleHint(snapshot.ui.hintVisibility)
    && snapshot.ui.reportPresent === false) return { status: 'ELIGIBLE_LOADING_SCAN' };
  return { status: 'WAITING_FOR_OBSERVABLE_LOADING_PHASE' };
}

// Classify saved observations only. The caller preserves the complete raw call,
// including a failed response, before using this projection. No report is adopted.
export function classifyLoadingScan(evidence) {
  const { expected, before, after, telemetry, sourceBindings, choiceBaseline } = evidence ?? {};
  const readiness = classifyLoadingReadiness(before, expected, choiceBaseline);
  if (readiness.status === 'SOURCE_STATE_NOT_VERIFIED') return readiness;
  if (readiness.status !== 'ELIGIBLE_LOADING_SCAN') return { status: 'INELIGIBLE_SCAN' };
  if (!sameSource(after, expected)) return { status: 'SOURCE_CHANGED' };
  if (after.source.challengeSuspected) return { status: 'CHALLENGE_SUSPECTED' };
  if (!['loading', 'complete'].includes(after.tab.status) || !['interactive', 'complete'].includes(after.source.readyState)) return { status: 'READINESS_UNKNOWN' };
  if (telemetry?.overflow !== false || !Array.isArray(telemetry.messages) || telemetry.messages.length > 1
    || !Array.isArray(telemetry.injections) || telemetry.injections.length > 1) return { status: 'ACTION_SCOPE_MISMATCH' };
  const call = telemetry.messages[0], injection = telemetry.injections[0];
  if (!call && !injection) return { status: 'SCAN_NOT_DISPATCHED' };
  if (injection?.target?.tabId !== expected.tabId || Object.keys(injection.target).length !== 1
    || JSON.stringify(injection.files) !== '["contentScript.js"]' || injection.injectImmediately !== true) return { status: 'MESSAGE_BINDING_MISMATCH' };
  if (!call) return { status: injection.complete === true && nonempty(injection.error) ? 'SCAN_TRANSPORT_ERROR' : 'INCOMPLETE_TRANSPORT' };
  if (call.tabId !== expected.tabId || call.request?.source !== 'clearview-panel' || call.request.action !== 'scan'
    || call.request.documentToken != null || call.request.reportId != null) return { status: 'MESSAGE_BINDING_MISMATCH' };
  if (call.complete !== true || injection.complete !== true) return { status: 'INCOMPLETE_TRANSPORT' };
  if (call.error != null || injection.error != null) return { status: 'SCAN_TRANSPORT_ERROR' };
  if (!choicesMatchBaseline(before.source, choiceBaseline) || !choicesMatchBaseline(after.source, choiceBaseline)
    || JSON.stringify(before.source.choices) !== JSON.stringify(after.source.choices)) return { status: 'SOURCE_STATE_NOT_VERIFIED' };
  const response = call.response;
  if (response?.ok === false) {
    if (!nonempty(response.error) || response.report != null || response.reportId != null || response.documentToken != null
      || after.ui.reportPresent !== false || !nonempty(after.ui.error)) return { status: 'INVALID_RESPONSE' };
    return { status: response.code === 'PAGE_NOT_READY' ? 'CONSERVATIVE_PAGE_NOT_READY' : 'SCAN_REFUSED', code: response.code ?? null };
  }
  const report = response?.report;
  if (response?.ok !== true || response.url !== expected.url || !nonempty(response.documentToken) || !nonempty(response.reportId)
    || !report || !Array.isArray(report.findings) || !Array.isArray(report.financialCommitments) || !Array.isArray(report.limitations)
    || !nonempty(report.timestamp) || !Number.isFinite(Date.parse(report.timestamp)) || report.safeModeActive !== false
    || response.operation != null || !Array.isArray(response.removedMonthlyOptionIds) || response.removedMonthlyOptionIds.length !== 0
    || !Array.isArray(response.selectedMonthlyOptionIds) || after.ui.reportPresent !== true || after.ui.error !== null
    || after.ui.reportTimestamp !== report.timestamp || after.ui.scanEnabled !== true) return { status: 'INVALID_RESPONSE' };
  const sourceIds = [...new Set([...report.findings, ...report.financialCommitments].map(item => item?.clearviewId))].sort();
  if (!sourceIds.every(id => typeof id === 'string' && /^cv-\d+$/.test(id)) || !Array.isArray(sourceBindings)
    || sourceBindings.length !== sourceIds.length || !sourceBindings.every((item, index) => item.id === sourceIds[index] && item.count === 1)) return { status: 'REPORT_SOURCE_NOT_VERIFIED' };
  if (response.pageLoading === true) {
    if (report.findings.length + report.financialCommitments.length === 0 || !report.limitations.includes(LOADING_NOTE)
      || after.ui.loadingCaveat !== LOADING_NOTE) return { status: 'INVALID_LOADING_SNAPSHOT' };
    return { status: 'CAVEATED_LOADING_SNAPSHOT_ACCEPTED' };
  }
  if (response.pageLoading === false && after.source.readyState === 'complete'
    && !report.limitations.includes(LOADING_NOTE) && after.ui.loadingCaveat === null) return { status: 'COMPLETED_DURING_SCAN' };
  return { status: 'INVALID_LOADING_METADATA' };
}
