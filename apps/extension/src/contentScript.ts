import { accessibleName, applySafeMode, CLIPPED_SOURCE_MESSAGE, highlightElement, isSourceProvablyClipped, resolvePriceChoice, revertSafeMode, scanDocument } from '@clearview/analyzer';
import type { AuditReport, FinancialCommitment, RepairSnapshot } from '@clearview/analyzer';
import { isGuardRequest, PAGE_LOADING_NOTE } from './protocol';
import type { GuardResponse, LocateStaleDiagnostic, OperationResult } from './protocol';

// Compare the evidence the user reviewed, not volatile countdown copy or scores.
// This preflight never becomes the report used for mutation.
function reviewSignature(report: AuditReport): string {
  return JSON.stringify({
    repairs: report.findings.filter(item => item.isAutoRepairable).map(item => [item.id, item.clearviewId, item.ruleId, item.evidenceText, item.proposedAccessibleName]).sort(),
    prices: report.financialCommitments.map(item => [item.clearviewId, item.label, item.amountText, item.cadence, item.isPreselected, item.includedInTotals, item.exclusionReason]).sort(),
  });
}

function locateSignature(report: AuditReport): string {
  return JSON.stringify({
    evidence: reviewSignature(report),
    safeModeActive: report.safeModeActive,
    repairState: report.repairState,
    repairSummary: report.repairSummary,
  });
}

// Explain an already-established mismatch using only the exact serialized
// components above. This optional label never determines whether Locate fails.
function locateMismatchCategory(currentSignature: string, acceptedSignature: string): LocateStaleDiagnostic['category'] | undefined {
  try {
    const current = JSON.parse(currentSignature) as { evidence: string; safeModeActive: boolean; repairState: unknown; repairSummary: unknown };
    const accepted = JSON.parse(acceptedSignature) as typeof current;
    const currentEvidence = JSON.parse(current.evidence) as { repairs: unknown; prices: unknown };
    const acceptedEvidence = JSON.parse(accepted.evidence) as typeof currentEvidence;
    if (JSON.stringify(currentEvidence.repairs) !== JSON.stringify(acceptedEvidence.repairs)) return 'automatic-evidence';
    if (JSON.stringify(currentEvidence.prices) !== JSON.stringify(acceptedEvidence.prices)) return 'price-evidence';
    if (current.safeModeActive !== accepted.safeModeActive || JSON.stringify(current.repairState) !== JSON.stringify(accepted.repairState)
      || JSON.stringify(current.repairSummary) !== JSON.stringify(accepted.repairSummary)) return 'repair-state';
  } catch { /* A diagnostic failure must not replace or weaken the stale refusal. */ }
  return undefined;
}

type OptionEvidence = { findingId: string; item: FinancialCommitment; source: HTMLElement; checkbox: HTMLInputElement; sourceText: string };
function uniqueSource(id: string): HTMLElement | undefined {
  const matches = [...document.querySelectorAll<HTMLElement>('[data-clearview-id]')].filter(element => element.dataset.clearviewId === id);
  return matches.length === 1 ? matches[0] : undefined;
}
function sourceText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[data-clearview-badge]').forEach(badge => badge.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}
function optionCandidates(report: AuditReport, findingIds: readonly string[]): OptionEvidence[] {
  const selected = new Set(findingIds);
  const candidates: OptionEvidence[] = [];
  for (const finding of report.findings.filter(item => item.ruleId === 'DP-001' && item.isAutoRepairable && selected.has(item.id))) {
    const target = uniqueSource(finding.clearviewId);
    if (!(target instanceof HTMLInputElement) || target.type !== 'checkbox' || !target.checked) continue;
    for (const item of report.financialCommitments.filter(price => price.includedInTotals && price.currency === 'USD' && price.amountKind === 'charge' && price.cadence === 'monthly')) {
      const source = uniqueSource(item.clearviewId);
      if (!source) continue;
      const choice = resolvePriceChoice(source);
      if (choice.kind === 'unique' && choice.checkbox === target) candidates.push({ findingId: finding.id, item, source, checkbox: target, sourceText: sourceText(source) });
    }
  }
  return candidates;
}
function verifiedRemovedIds(report: AuditReport, snapshot: RepairSnapshot | null, candidates: OptionEvidence[]): string[] {
  if (report.repairState !== 'active' || !snapshot || snapshot.outcomes.some(item => item.status !== 'applied')) return [];
  const applied = new Set(snapshot.outcomes.filter(item => item.status === 'applied').map(item => item.findingId));
  return [...new Set(candidates.filter(candidate => {
    if (!applied.has(candidate.findingId) || !document.contains(candidate.checkbox) || candidate.checkbox.checked || uniqueSource(candidate.item.clearviewId) !== candidate.source || sourceText(candidate.source) !== candidate.sourceText) return false;
    const choice = resolvePriceChoice(candidate.source);
    if (choice.kind !== 'unique' || choice.checkbox !== candidate.checkbox) return false;
    const current = report.financialCommitments.find(item => item.id === candidate.item.id);
    return current && !current.includedInTotals && !current.isPreselected && current.exclusionReason === 'Option is not selected or is only suggested.'
      && current.label === candidate.item.label && current.amountText === candidate.item.amountText && current.numericValue === candidate.item.numericValue
      && current.cadence === candidate.item.cadence && current.currency === candidate.item.currency && current.amountKind === candidate.item.amountKind;
  }).map(candidate => candidate.item.id))];
}

// This property exists in Chrome's isolated world, not in the site's JavaScript world.
const guardWindow = window as Window & { __clearviewGuardInstalled?: boolean };
if (!guardWindow.__clearviewGuardInstalled) {
  guardWindow.__clearviewGuardInstalled = true;
  let snapshot: RepairSnapshot | null = null;
  let removalEvidence: OptionEvidence[] = [];
  const documentToken = crypto.randomUUID();
  let lastReport: AuditReport | null = null;
  let reportPageLoading = false;
  // Names and element identities stay private and belong to the accepted report.
  const findingSources = new Map<string, { element: HTMLElement; name: string }>();
  let reportId = '';
  let reportUrl = '';
  let operationPending = false;

  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse: (response: GuardResponse) => void) => {
    if (sender.id !== chrome.runtime.id || !isGuardRequest(message)) return false;
    if (message.action !== 'scan' && message.documentToken !== documentToken) {
      sendResponse({ ok: false, code: 'PAGE_CHANGED', error: 'This page changed. Scan the active tab again before applying changes.' });
      return false;
    }
    if (operationPending) {
      sendResponse({ ok: false, error: 'The current page operation is still finishing. Try again.' });
      return false;
    }
    operationPending = true;
    void (async () => {
      try {
        if (message.action === 'scan' && !document.body) {
          sendResponse({ ok: false, code: 'PAGE_NOT_READY', error: 'This page has not provided content to check yet. Wait until content appears. Then select the scan button to start a new scan.' });
          return;
        }
        let operation: OperationResult | undefined;
        if (message.action === 'apply') {
          if (!lastReport || message.reportId !== reportId || location.href !== reportUrl || reviewSignature(scanDocument(document)) !== reviewSignature(lastReport)) {
            sendResponse({ ok: false, code: 'STALE_REPORT', error: 'The page changed after this review. Scan page again, review the updated choices, then apply selected changes.' });
            return;
          }
          removalEvidence = optionCandidates(lastReport, message.findingIds ?? []);
          snapshot = applySafeMode(document, lastReport, { findingIds: message.findingIds });
          operation = { action: 'apply', applied: snapshot.outcomes.filter(item => item.status === 'applied').length, appliedNodes: new Set(snapshot.outcomes.filter(item => item.status === 'applied').map(item => item.clearviewId)).size, skipped: snapshot.outcomes.filter(item => item.status === 'skipped').length, conflicted: snapshot.outcomes.filter(item => item.status === 'conflict').length };
        }
        if (message.action === 'revert') {
          if (snapshot) revertSafeMode(document, snapshot);
          operation = { action: 'revert', restored: snapshot?.revertOutcomes?.filter(item => item.status === 'restored').length ?? 0, conflicted: snapshot?.revertOutcomes?.filter(item => item.status === 'conflict').length ?? 0, detached: snapshot?.revertOutcomes?.filter(item => item.status === 'detached').length ?? 0 };
          snapshot = null;
          removalEvidence = [];
        }
        if (message.action === 'locate') {
          // Another inspector can replace the accepted report on this document.
          // Locate must not adopt that report while retaining the caller's review.
          if (!lastReport || message.reportId !== reportId) {
            sendResponse({ ok: false, code: 'STALE_REPORT', error: 'This report does not match the latest scan. Scan this page again before locating a source or using these results.', locateStale: { phase: 'before-highlight', category: 'report-identity' } });
            return;
          }
          if (!lastReport?.findings.some(item => item.clearviewId === message.clearviewId) && !lastReport?.financialCommitments.some(item => item.clearviewId === message.clearviewId)) {
            throw new Error('That finding is no longer in this page report. Scan again.');
          }
          // A successful Locate retains the reviewed report, so do not pair its
          // old totals/repair state with current source or removal evidence.
          // The preflight only detects drift; it never adopts new review authority
          // or drops the snapshot needed for conflict-aware Restore after Rescan.
          const sourceId = message.clearviewId!;
          const findingSource = lastReport!.findings.some(item => item.clearviewId === sourceId);
          const binding = findingSources.get(sourceId);
          const sourceChanged = () => findingSource && (!binding || uniqueSource(sourceId) !== binding.element || accessibleName(binding.element) !== binding.name);
          const changed = (): { stale: boolean; category?: LocateStaleDiagnostic['category'] } => {
            if (sourceChanged()) return { stale: true, category: 'source-binding' };
            if (location.href !== reportUrl) return { stale: true, category: 'url' };
            const currentSignature = locateSignature(scanDocument(document));
            const acceptedSignature = locateSignature(lastReport!);
            const stale = currentSignature !== acceptedSignature;
            return { stale, category: stale ? locateMismatchCategory(currentSignature, acceptedSignature) : undefined };
          };
          const staleResponse = { ok: false, code: 'STALE_REPORT', error: 'The page changed after this scan. Scan page again before locating a source or using these results.' } as const;
          const before = changed();
          if (before.stale) {
            sendResponse(before.category ? { ...staleResponse, locateStale: { phase: 'before-highlight', category: before.category } } : staleResponse);
            return;
          }
          if (isSourceProvablyClipped(document, sourceId)) {
            sendResponse({ ok: false, code: 'SOURCE_CLIPPED', error: CLIPPED_SOURCE_MESSAGE });
            return;
          }
          if (!highlightElement(document, message.clearviewId!)) throw new Error('That source element was removed from the page. Scan again.');
          // Locator style writes can invoke host custom-element reactions. Let
          // queued reactions settle before checking; keep the operation locked
          // and the reviewed report unchanged through this microtask checkpoint.
          await Promise.resolve();
          const after = changed();
          if (after.stale) {
            sendResponse(after.category ? { ...staleResponse, locateStale: { phase: 'after-highlight', category: after.category } } : staleResponse);
            return;
          }
        }
        // Let host framework state settle after native input/change events.
        if (message.action === 'apply' || message.action === 'revert') await new Promise<void>(resolve => setTimeout(resolve, 80));
        // Locate does not silently refresh the receipt or the selected change set.
        if (message.action !== 'locate' || !lastReport) {
          const pageLoading = document.readyState !== 'complete';
          const candidate = scanDocument(document);
          // A loading shell must not become a reassuring zero-result snapshot.
          // Reject promptly; only an explicit later Scan retries this check.
          if (message.action === 'scan' && pageLoading && candidate.findings.length === 0 && candidate.financialCommitments.length === 0) {
            sendResponse({ ok: false, code: 'PAGE_NOT_READY', error: 'This page is still loading. ClearView cannot confirm a result yet. Wait for loading to finish. Then select the scan button to start a new scan.' });
            return;
          }
          // Keep the registered report object and its private target bindings.
          if (pageLoading) candidate.limitations.push(PAGE_LOADING_NOTE);
          lastReport = candidate;
          reportPageLoading = pageLoading;
          reportId = crypto.randomUUID();
          reportUrl = location.href;
          findingSources.clear();
          for (const sourceId of new Set(lastReport.findings.map(item => item.clearviewId))) {
            const element = uniqueSource(sourceId);
            if (element) findingSources.set(sourceId, { element, name: accessibleName(element) });
          }
        }
        if (operation?.action === 'apply') operation.appliedNodes = lastReport.repairSummary.nodes;
        const selectedMonthlyOptionIds = [...new Set(optionCandidates(lastReport, lastReport.findings.map(item => item.id)).map(candidate => candidate.item.id))];
        const removedMonthlyOptionIds = verifiedRemovedIds(lastReport, snapshot, removalEvidence);
        sendResponse({ ok: true, documentToken, reportId, url: location.href, title: document.title, report: lastReport, pageLoading: reportPageLoading, operation, selectedMonthlyOptionIds, removedMonthlyOptionIds });
      } catch (error) {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : 'The page could not be inspected.' });
      } finally {
        operationPending = false;
      }
    })();
    return true;
  });
}
