import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditFinding, AuditReport } from '@clearview/analyzer';
import type { GuardRequest, GuardResponse } from '../src/protocol';

type Listener = (message: unknown, sender: { id: string }, reply: (response: GuardResponse) => void) => boolean;
type Success = Extract<GuardResponse, { ok: true }>;
const extensionId = 'clearview-synthetic-locate-drift';
const privateMarker = 'SYNTHETIC_PRIVATE_VALUE_NOT_FOR_REPORTS';
let analyzer: typeof import('@clearview/analyzer');
let listener: Listener | undefined;
let reports: AuditReport[];
let messages: GuardRequest[];
let events: string[];
let eventController: AbortController;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  window.history.replaceState(null, '', '/synthetic-locate-drift');
  document.body.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  document.body.innerHTML = '<main><p id="historical">A historical grant amounted to $20,000.</p>'
    + '<p id="contrast" style="color:#888;background-color:#fff;font-size:16px;font-weight:400">Unrelated synthetic text.</p>'
    + '<form><label><input id="membership" type="checkbox" checked>Optional membership $29.99/mo</label>'
    + '<label for="private">Fictional private note</label><input id="private" type="password"></form></main>';
  document.querySelector<HTMLInputElement>('#private')!.value = privateMarker;
  reports = []; messages = []; events = []; listener = undefined;
  eventController = new AbortController();
  for (const type of ['input', 'change', 'submit']) {
    document.addEventListener(type, () => events.push(type), { signal: eventController.signal });
  }
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  vi.stubGlobal('chrome', { runtime: { id: extensionId, onMessage: {
    addListener: (callback: Listener) => { expect(listener).toBeUndefined(); listener = callback; },
  } } });
  analyzer = await import('@clearview/analyzer');
  const originalScan = analyzer.scanDocument;
  // Observe only calls the real handler makes. Return the exact registered
  // objects. Do not add a scan, replace a report, or change private bindings.
  vi.spyOn(analyzer, 'scanDocument').mockImplementation(function (this: unknown, ...args: Parameters<typeof originalScan>) {
    const report: AuditReport = Reflect.apply(originalScan, this, args);
    reports.push(report);
    return report;
  });
  vi.spyOn(analyzer, 'highlightElement'); // Call through to the real pulse and cleanup.
  await import('../src/contentScript');
  expect(listener).toBeDefined();
  expect(document.readyState).toBe('complete');
});

afterEach(() => {
  vi.runOnlyPendingTimers();
  eventController.abort();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  window.history.replaceState(null, '', '/');
});

function request(message: GuardRequest): Promise<GuardResponse> {
  messages.push(message);
  return new Promise(resolve => {
    if (!listener) throw new Error('Actual content-script listener missing');
    listener(message, { id: extensionId }, resolve);
  });
}
function success(response: GuardResponse): Success {
  expect(response.ok).toBe(true);
  if (!response.ok) throw new Error(response.error);
  return response;
}
function markup() {
  const copy = document.body.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[data-clearview-id]').forEach(node => node.removeAttribute('data-clearview-id'));
  return copy.innerHTML;
}
function changedFields(before: AuditFinding, after: AuditFinding) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])] as (keyof AuditFinding)[];
  return keys.filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])).sort();
}
function assertPreserved(scan: Success, target: HTMLElement, expectedMarkup: string, expectedUrl: string) {
  expect(document.querySelector('#historical') === target).toBe(true);
  expect(document.contains(target)).toBe(true);
  expect(location.href).toBe(expectedUrl);
  expect(markup() === expectedMarkup).toBe(true);
  expect(document.querySelector<HTMLInputElement>('#membership')!.checked).toBe(true);
  expect(document.querySelector<HTMLInputElement>('#private')!.value === privateMarker).toBe(true);
  expect(events).toEqual([]);
  expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
  for (const report of reports) {
    expect(report.safeModeActive).toBe(false);
    expect(report.repairState).toBe('inactive');
    expect(report.repairSummary).toEqual({ applied: 0, skipped: 0, conflicted: 0, nodes: 0 });
    expect(report.financialCommitments).toEqual(scan.report.financialCommitments);
    expect(report.summary.totalImmediateDue).toBe(0);
    expect(report.summary.totalRecurringMonthly).toBe(29.99);
    expect(JSON.stringify(report).includes(privateMarker)).toBe(false);
  }
}
async function initialScan() {
  const target = document.querySelector<HTMLElement>('#historical')!;
  const contrast = document.querySelector<HTMLElement>('#contrast')!;
  const scroll = vi.fn();
  // JSDOM has no native scrolling. This records an attempted scroll without
  // fabricating geometry, source changes, analyzer output, or a Chrome result.
  Object.defineProperty(target, 'scrollIntoView', { configurable: true, value: scroll });
  const scan = success(await request({ source: 'clearview-panel', action: 'scan' }));
  expect(reports).toHaveLength(1);
  expect(reports[0]).toBe(scan.report);
  const historical = scan.report.financialCommitments.find(item => item.numericValue === 20000)!;
  expect(historical).toBeDefined();
  expect(historical).toMatchObject({ cadence: 'unknown', includedInTotals: false, currency: 'USD' });
  expect(historical.exclusionReason).toBeTruthy();
  expect(historical.clearviewId).toBe(target.dataset.clearviewId);
  expect(scan.report.findings.some(item => item.clearviewId === historical.clearviewId)).toBe(false);
  const contrasts = scan.report.findings.filter(item => item.ruleId === 'WCAG-1.4.3');
  expect(contrasts).toHaveLength(1);
  expect(contrasts[0]).toMatchObject({ clearviewId: contrast.dataset.clearviewId, category: 'accessibility', isAutoRepairable: true });
  expect(scan.report.findings.filter(item => item.ruleId === 'DP-001')).toHaveLength(1);
  expect(scan.report.findings.find(item => item.ruleId === 'DP-001')!.clearviewId)
    .toBe(document.querySelector<HTMLElement>('#membership')!.dataset.clearviewId);
  expect(scan.selectedMonthlyOptionIds).toHaveLength(1);
  expect(scan.removedMonthlyOptionIds).toEqual([]);
  const measuredRatio = analyzer.getContrastRatio(contrast);
  expect(measuredRatio).not.toBeNull();
  expect(measuredRatio!.toFixed(2)).toBe('3.54');
  expect(contrasts[0].evidenceText.endsWith(`(${measuredRatio!.toFixed(2)}:1)`)).toBe(true);
  return { scan, target, contrast, historical, contrastFinding: contrasts[0], measuredRatio: measuredRatio!, scroll };
}

describe('real Locate preflight for an excluded historical amount', () => {
  it('retains an unchanged financial-only source, report and choice through Locate and pulse cleanup', async () => {
    const { scan, target, historical, scroll } = await initialScan();
    const expectedMarkup = markup(), expectedUrl = location.href, styleBefore = target.getAttribute('style');
    const located = success(await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken,
      reportId: scan.reportId, clearviewId: historical.clearviewId }));
    expect(reports).toHaveLength(3); // Accepted scan and both real Locate preflights.
    expect(located.report).toBe(scan.report);
    expect(located.reportId).toBe(scan.reportId);
    expect(located.documentToken).toBe(scan.documentToken);
    expect(located.selectedMonthlyOptionIds).toEqual(scan.selectedMonthlyOptionIds);
    expect(located.removedMonthlyOptionIds).toEqual([]);
    expect(reports[1].findings).toEqual(scan.report.findings);
    expect(reports[2].findings).toEqual(scan.report.findings);
    expect(analyzer.highlightElement).toHaveBeenCalledOnce();
    expect(analyzer.highlightElement).toHaveBeenCalledWith(document, historical.clearviewId);
    expect(scroll).toHaveBeenCalledOnce();
    expect(target.style.outline).toContain('3px');
    vi.advanceTimersByTime(1500);
    expect(target.getAttribute('style')).toBe(styleBefore);
    assertPreserved(scan, target, expectedMarkup, expectedUrl);
    expect(messages.map(message => message.action)).toEqual(['scan', 'locate']);
    console.info('LOCATE_DRIFT_EVIDENCE', JSON.stringify({ case: 'unchanged-excluded-source',
      targetId: historical.clearviewId, financialOnly: true, excludedFromTotals: true,
      preflightCount: 2, reportIdentityPreserved: true, financialChoicesPreserved: true,
      privateValueExcluded: true, originalStyleRestored: true }));
  });

  it('refuses before highlighting when only unrelated contrast evidence changes, then recovers after explicit rescan', async () => {
    const { scan, target, contrast, historical, contrastFinding, measuredRatio, scroll } = await initialScan();
    const expectedUrl = location.href, initialMarkup = markup(), acceptedReportText = JSON.stringify(scan.report);
    const previousContrastStyle = contrast.getAttribute('style')!, originalTargetStyle = target.getAttribute('style');
    const unrelatedStyles = () => Array.from(contrast.style).filter(property => property !== 'color')
      .map(property => [property, contrast.style.getPropertyValue(property), contrast.style.getPropertyPriority(property)]);
    const previousUnrelatedStyles = unrelatedStyles();
    contrast.style.color = '#999';
    expect(unrelatedStyles()).toEqual(previousUnrelatedStyles);
    const ratioAfter = analyzer.getContrastRatio(contrast);
    expect(ratioAfter).not.toBeNull();
    expect(ratioAfter!.toFixed(2)).toBe('2.85');
    expect(ratioAfter).not.toBe(measuredRatio);
    const expectedMarkup = markup();
    const restoredCopy = document.body.cloneNode(true) as HTMLElement;
    restoredCopy.querySelectorAll('[data-clearview-id]').forEach(node => node.removeAttribute('data-clearview-id'));
    // CSSOM rewrites style serialization when color changes. Restore the exact
    // authored attribute in this detached copy to compare all other source DOM.
    restoredCopy.querySelector<HTMLElement>('#contrast')!.setAttribute('style', previousContrastStyle);
    expect(restoredCopy.innerHTML === initialMarkup).toBe(true);
    const styleMutations: string[] = [];
    const observer = new MutationObserver(records => styleMutations.push(...records.map(record => record.attributeName!)));
    observer.observe(target, { attributes: true, attributeFilter: ['style'] });
    try {
      const refused = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken,
        reportId: scan.reportId, clearviewId: historical.clearviewId });
      expect(refused).toMatchObject({ ok: false, code: 'STALE_REPORT', locateStale: { phase: 'before-highlight', category: 'automatic-evidence' } });
      expect(refused).not.toHaveProperty('report');
      expect(refused).not.toHaveProperty('reportId');
      expect(reports).toHaveLength(2); // Only the first preflight ran; no post-highlight scan.
      expect(analyzer.highlightElement).not.toHaveBeenCalled();
      expect(scroll).not.toHaveBeenCalled();
      expect(styleMutations).toEqual([]);
      expect(observer.takeRecords()).toEqual([]);
      expect(target.getAttribute('style')).toBe(originalTargetStyle);
    } finally { observer.disconnect(); }
    const preflight = reports[1];
    expect(preflight).not.toBe(scan.report);
    expect(preflight.findings.map(item => item.id)).toEqual(scan.report.findings.map(item => item.id));
    const changed = preflight.findings.filter(item => changedFields(scan.report.findings.find(before => before.id === item.id)!, item).length);
    expect(changed).toHaveLength(1);
    expect(changed[0].id).toBe(contrastFinding.id);
    expect(changedFields(contrastFinding, changed[0])).toEqual(['evidenceText', 'plainLanguageExplanation']);
    expect(changed[0].evidenceText.endsWith(`(${ratioAfter!.toFixed(2)}:1)`)).toBe(true);
    expect(preflight.summary).toEqual(scan.report.summary);
    expect(preflight.limitations).toEqual(scan.report.limitations);
    expect(JSON.stringify(scan.report) === acceptedReportText).toBe(true);
    assertPreserved(scan, target, expectedMarkup, expectedUrl);

    const fresh = success(await request({ source: 'clearview-panel', action: 'scan' }));
    expect(reports).toHaveLength(3);
    expect(fresh.report).toBe(reports[2]);
    expect(fresh.documentToken).toBe(scan.documentToken);
    expect(fresh.reportId).not.toBe(scan.reportId);
    expect(fresh.report.findings).toEqual(preflight.findings);
    expect(fresh.selectedMonthlyOptionIds).toEqual(scan.selectedMonthlyOptionIds);
    const located = success(await request({ source: 'clearview-panel', action: 'locate', documentToken: fresh.documentToken,
      reportId: fresh.reportId, clearviewId: historical.clearviewId }));
    expect(reports).toHaveLength(5);
    expect(located.report).toBe(fresh.report);
    expect(located.reportId).toBe(fresh.reportId);
    expect(analyzer.highlightElement).toHaveBeenCalledOnce();
    expect(analyzer.highlightElement).toHaveBeenCalledWith(document, historical.clearviewId);
    expect(scroll).toHaveBeenCalledOnce();
    expect(target.style.outline).toContain('3px');
    vi.advanceTimersByTime(1500);
    expect(target.getAttribute('style')).toBe(originalTargetStyle);
    assertPreserved(scan, target, expectedMarkup, expectedUrl);
    expect(messages.map(message => message.action)).toEqual(['scan', 'locate', 'scan', 'locate']);
    console.info('LOCATE_DRIFT_EVIDENCE', JSON.stringify({ case: 'unrelated-contrast-only-drift',
      targetId: historical.clearviewId, changedSourceId: contrastFinding.clearviewId,
      changedRuleId: contrastFinding.ruleId, changedCategory: contrastFinding.category,
      changedFields: ['evidenceText', 'plainLanguageExplanation'], sourceMembershipUnchanged: true,
      financialEntriesUnchanged: true, acceptedReportUnchanged: true, refusedBeforeHighlight: true,
      privateValueExcluded: true, explicitRescanNewReportId: true, freshLocateRecovered: true }));
  });
});

describe('Locate binds the caller to the accepted report', () => {
  it.each(['superseded', 'incorrect'] as const)('refuses a %s report ID before highlighting or adopting a newer report', async kind => {
    const { scan: earlier, target, historical, scroll } = await initialScan();
    const current = success(await request({ source: 'clearview-panel', action: 'scan' }));
    expect(current.documentToken).toBe(earlier.documentToken);
    expect(current.reportId).not.toBe(earlier.reportId);
    expect(current.report).toBe(reports[1]);
    expect(current.report.financialCommitments).toEqual(earlier.report.financialCommitments);
    const expectedMarkup = markup(), expectedUrl = location.href;
    const response = await request({ source: 'clearview-panel', action: 'locate', documentToken: earlier.documentToken,
      reportId: kind === 'superseded' ? earlier.reportId : 'synthetic-incorrect-report-id', clearviewId: historical.clearviewId });
    console.info('LOCATE_BINDING_EVIDENCE', JSON.stringify({ case: kind, sameDocument: true, reportIdsDistinct: true,
      sourceId: historical.clearviewId, financialEntriesEqual: true,
      staleRefusal: !response.ok && response.code === 'STALE_REPORT',
      returnedCurrentReportObject: response.ok && response.report === current.report,
      returnedCurrentReportId: response.ok && response.reportId === current.reportId,
      highlightCalled: vi.mocked(analyzer.highlightElement).mock.calls.length > 0,
      scrollCalled: scroll.mock.calls.length > 0 }));
    // Boolean-first failure avoids dumping report or source content into logs.
    expect(response.ok).toBe(false);
    if (response.ok) throw new Error('Locate adopted another report instead of refusing the request');
    expect(response.code).toBe('STALE_REPORT');
    expect(response).not.toHaveProperty('report');
    expect(response).not.toHaveProperty('reportId');
    expect(analyzer.highlightElement).not.toHaveBeenCalled();
    expect(scroll).not.toHaveBeenCalled();
    expect(reports).toHaveLength(2);
    assertPreserved(earlier, target, expectedMarkup, expectedUrl);
  });
});
