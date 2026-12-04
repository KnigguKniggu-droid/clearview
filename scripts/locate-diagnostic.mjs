const phases = new Set(['before-highlight', 'after-highlight']);
const categories = new Set(['report-identity', 'source-binding', 'url', 'automatic-evidence', 'price-evidence', 'repair-state']);
const record = value => typeof value === 'object' && value !== null && !Array.isArray(value);
const own = (value, key) => record(value) ? Object.getOwnPropertyDescriptor(value, key)?.value : undefined;
const nonempty = value => typeof value === 'string' && value.length > 0;

// This projection is diagnostic evidence only. It does not validate a refusal's
// cause or authorize any operation. The harness retains the raw response/error.
// Inputs are the recorded transport calls and independently identified source tab.
export function projectLocateStale({ call, scanCall, sourceTabId }) {
  const response = own(call, 'response');
  if (own(response, 'ok') === true || own(response, 'code') !== 'STALE_REPORT') return undefined;
  if (own(call, 'complete') !== true || own(call, 'error') !== undefined
    || own(response, 'ok') !== false || !nonempty(own(response, 'error'))) {
    return { status: 'INVALID_RESPONSE' };
  }

  const request = own(call, 'request'), scanRequest = own(scanCall, 'request'), scan = own(scanCall, 'response');
  const report = own(scan, 'report'), findings = own(report, 'findings'), commitments = own(report, 'financialCommitments');
  const sourceId = own(request, 'clearviewId');
  const bound = Number.isSafeInteger(sourceTabId) && sourceTabId >= 0
    && own(call, 'tabId') === sourceTabId && own(scanCall, 'tabId') === sourceTabId
    && own(scanCall, 'complete') === true && own(scanCall, 'error') === undefined
    && own(scanRequest, 'source') === 'clearview-panel' && own(scanRequest, 'action') === 'scan'
    && own(scan, 'ok') === true
    && own(request, 'source') === 'clearview-panel' && own(request, 'action') === 'locate'
    && nonempty(own(scan, 'documentToken')) && own(request, 'documentToken') === own(scan, 'documentToken')
    && nonempty(own(scan, 'reportId')) && own(request, 'reportId') === own(scan, 'reportId')
    && typeof sourceId === 'string' && /^cv-\d+$/.test(sourceId)
    && Array.isArray(findings) && Array.isArray(commitments)
    && (findings.some(item => own(item, 'clearviewId') === sourceId)
      || commitments.some(item => own(item, 'clearviewId') === sourceId));
  if (!bound) return { status: 'BINDING_MISMATCH' };

  if (!Object.hasOwn(response, 'locateStale')) return { status: 'MISSING' };
  const diagnostic = own(response, 'locateStale');
  if (!record(diagnostic)) return { status: 'INVALID' };
  const keys = Reflect.ownKeys(diagnostic);
  const phase = own(diagnostic, 'phase'), category = own(diagnostic, 'category');
  if (keys.length !== 2 || !keys.includes('phase') || !keys.includes('category')
    || !phases.has(phase) || !categories.has(category)) return { status: 'INVALID' };
  return { status: 'CLASSIFIED_NOT_VERIFIED', diagnostic: { phase, category } };
}
