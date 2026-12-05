import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, FileJson, FolderOpen, LockKeyhole, PanelRight, RefreshCw, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { applySafeMode, CLIPPED_SOURCE_MESSAGE, highlightElement, isSourceProvablyClipped, resolvePriceChoice, revertSafeMode, scanDocument } from '@clearview/analyzer';
import type { AuditReport, FinancialCommitment, RepairSnapshot } from '@clearview/analyzer';
import { createAuditExport, formatAuditMarkdown, formatRestoreNotice, serializeAuditExport } from '@clearview/reporting';
import type { AuditExport } from '@clearview/reporting';
import { MedicalPortal } from './portals/MedicalPortal';
import { SubscriptionCheckout } from './portals/SubscriptionCheckout';
import { UtilityPlanPortal } from './portals/UtilityPlanPortal';
import { SeniorTaxReliefPortal } from './portals/SeniorTaxReliefPortal';
import { PortalFrame } from './components/PortalFrame';
import { GuardPanel } from './components/GuardPanel';
import type { SourceLocateContext, SourceLocateError } from './components/SourceLocateButton';
import { RepairDialog } from './components/RepairDialog';
import { InstallExtension } from './components/InstallExtension';
import { ExportMenu } from './components/ExportMenu';
import { useAuditMotion } from './hooks/useAuditMotion';
import { readView, viewUrl, type View } from './viewUrl';
import { readReportFile } from './readReportFile';
import { revealSampleSource } from './revealSampleSource';
import { PageTitle, readStandaloneScenario, standaloneTitles, type Scenario } from './PageTitle';
import './hooks/auditMotion.css';
import './portals/portals.css';

type RemovalCandidate = { findingId: string; item: FinancialCommitment; source: HTMLElement; checkbox: HTMLInputElement };
type RemovedFocusTarget = { element: HTMLElement; intent: number };
type SelectedSource = { id: string; text: string };
type AcceptedSource = { root: HTMLDivElement; target: HTMLElement; id: string; evidence: string; selection: SelectedSource; context?: SourceLocateContext };
type WorkspaceLocateError = SourceLocateError & { clippedSource?: { root: HTMLDivElement; target: HTMLElement; id: string } };
const SOURCE_CHANGED_MESSAGE = 'This source changed or is no longer on the page. Rescan to review the current content.';
const SOURCE_FOUND_MESSAGE = 'Matching source found. ClearView tried to scroll to it and briefly added an outline. No charge was removed or disputed. Use Back to the finding I opened to continue.';
function uniqueSource(root: HTMLElement, id: string): HTMLElement | undefined {
  const matches = Array.from(root.querySelectorAll<HTMLElement>('[data-clearview-id]')).filter(element => element.dataset.clearviewId === id);
  return matches.length === 1 ? matches[0] : undefined;
}
function sourceEvidence(report: AuditReport | null, id: string): string | null {
  if (!report) return null;
  const findings = report.findings.filter(item => item.clearviewId === id).sort((a, b) => a.id.localeCompare(b.id));
  const charges = report.financialCommitments.filter(item => item.clearviewId === id).sort((a, b) => a.id.localeCompare(b.id));
  return findings.length || charges.length ? JSON.stringify({ findings, charges }) : null;
}
function removalCandidates(root: HTMLElement, reviewed: AuditReport, selectedIds: string[]): RemovalCandidate[] {
  const selected = new Set(selectedIds);
  const candidates: RemovalCandidate[] = [];
  for (const finding of reviewed.findings.filter(item => item.ruleId === 'DP-001' && selected.has(item.id))) {
    const target = uniqueSource(root, finding.clearviewId);
    if (!(target instanceof HTMLInputElement) || target.type !== 'checkbox' || !target.checked) continue;
    for (const item of reviewed.financialCommitments.filter(price => price.includedInTotals && price.currency === 'USD' && price.amountKind === 'charge' && price.cadence === 'monthly')) {
      const source = uniqueSource(root, item.clearviewId);
      if (!source) continue;
      const choice = resolvePriceChoice(source);
      if (choice.kind === 'unique' && choice.checkbox === target) candidates.push({ findingId: finding.id, item, source, checkbox: target });
    }
  }
  return candidates;
}
function verifiedRemovals(root: HTMLElement | null, report: AuditReport | null, snapshot: RepairSnapshot | null, candidates: RemovalCandidate[]): FinancialCommitment[] {
  if (!root || !report?.safeModeActive || !snapshot) return [];
  const applied = new Set(snapshot.outcomes.filter(item => item.status === 'applied').map(item => item.findingId));
  return candidates.filter(candidate => {
    if (!applied.has(candidate.findingId) || !root.contains(candidate.checkbox) || candidate.checkbox.checked || uniqueSource(root, candidate.item.clearviewId) !== candidate.source) return false;
    const choice = resolvePriceChoice(candidate.source);
    if (choice.kind !== 'unique' || choice.checkbox !== candidate.checkbox) return false;
    const current = report.financialCommitments.find(item => item.id === candidate.item.id);
    return current && !current.includedInTotals && !current.isPreselected && current.exclusionReason === 'Option is not selected or is only suggested.'
      && current.label === candidate.item.label && current.amountText === candidate.item.amountText
      && current.numericValue === candidate.item.numericValue && current.cadence === candidate.item.cadence
      && current.currency === candidate.item.currency && current.amountKind === candidate.item.amountKind;
  }).map(candidate => candidate.item);
}
const scenarios = [
  { id: 'medical' as const, label: 'Medical Bill', number: '1', domain: 'https://billing.stjude-regional.example/pay', detail: 'A facility fee and a recurring membership.' },
  { id: 'subscription' as const, label: 'Internet Checkout', number: '2', domain: 'https://checkout.swiftnet.example/your-plan', detail: 'Selected add-ons and a future renewal rate.' },
  { id: 'senior' as const, label: 'Senior Tax Form', number: '3', domain: 'https://senior-relief.example/review', detail: 'A fictional service fee and support subscription.' }
];
function Portal({ scenario }: { scenario: Scenario }) {
  if (scenario === 'subscription') return <SubscriptionCheckout />;
  if (scenario === 'utility') return <UtilityPlanPortal />;
  if (scenario === 'senior') return <SeniorTaxReliefPortal />;
  return <MedicalPortal />;
}
function saveFile(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function App() {
  const standalone = readStandaloneScenario(location.search);
  if (standalone) {
    return <main className="standalone"><PageTitle title={standaloneTitles[standalone]} /><div className="standalone-note">ClearView sample portal · Simulated data · No real transaction</div><Portal scenario={standalone} /></main>;
  }
  return <Workspace />;
}
function Workspace() {
  const [view, setView] = useState<View>(() => readView(location.search));
  const [scenario, setScenario] = useState<Scenario>('medical');
  const [generation, setGeneration] = useState(0);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [baseline, setBaseline] = useState<AuditReport | null>(null);
  const [review, setReview] = useState<AuditReport | null>(null);
  const [imported, setImported] = useState<AuditExport | null>(null);
  const [importGeneration, setImportGeneration] = useState(0);
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedSource, setSelectedSource] = useState<SelectedSource | null>(null);
  const [locateError, setLocateError] = useState<WorkspaceLocateError | null>(null);
  const sourceOpener = useRef<HTMLElement | null>(null);
  const acceptedSource = useRef<AcceptedSource | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const portalViewport = useRef<HTMLDivElement>(null);
  const latestScan = useRef<{ root: HTMLDivElement; report: AuditReport } | null>(null);
  const pendingLocate = useRef<{ root: HTMLDivElement; target: HTMLElement; id: string; evidence: string | null; selection: SelectedSource; feedback: Omit<SourceLocateError, 'message'>; focusedTrigger: boolean; context?: SourceLocateContext; repeat?: boolean } | null>(null);
  const pendingLocateRecovery = useRef<SourceLocateError | null>(null);
  const pendingSourceReturn = useRef<{ sourceRoot: HTMLDivElement | null; opener: HTMLElement | null; message: string; sequence: number; intent: number; departure: number } | null>(null);
  const rescanButton = useRef<HTMLButtonElement>(null);
  const sessionNotice = useRef<HTMLDivElement>(null);
  const snapshot = useRef<RepairSnapshot | null>(null);
  const removalEvidence = useRef<RemovalCandidate[]>([]);
  const upload = useRef<HTMLInputElement>(null);
  const importSequence = useRef(0);
  const exportAttempt = useRef(0);
  const main = useRef<HTMLElement>(null);
  const importOpener = useRef<HTMLElement | null>(null);
  const pendingImport = useRef<{ sequence: number; opener: HTMLElement | null } | null>(null);
  const errorOpener = useRef<HTMLElement | null>(null);
  const focusIntent = useRef(0);
  const importDepartureGeneration = useRef(0);
  const pendingFocus = useRef<{ sequence: number; intent: number; target: () => HTMLElement | null; removedTarget?: RemovedFocusTarget; departureGeneration?: number } | null>(null);
  useEffect(() => () => {
    importSequence.current++;
    pendingImport.current = null; importOpener.current = null; pendingFocus.current = null;
  }, []);
  useEffect(() => {
    const moved = () => { focusIntent.current++; };
    const departed = () => { importDepartureGeneration.current++; };
    const visibilityChanged = () => { if (document.hidden) departed(); };
    const wheeled = (event: WheelEvent) => {
      // Scrolling can move attention without changing keyboard focus.
      if (event.deltaX !== 0 || event.deltaY !== 0 || event.deltaZ !== 0) moved();
    };
    const focused = (event: FocusEvent) => {
      // Disabling a file button can move focus to BODY without a user choice.
      if (event.target instanceof HTMLElement && event.target !== document.body && event.target !== upload.current) moved();
    };
    document.addEventListener('keydown', moved, true);
    document.addEventListener('pointerdown', moved, true);
    document.addEventListener('focusin', focused, true);
    document.addEventListener('wheel', wheeled, { capture: true, passive: true });
    window.addEventListener('blur', departed);
    document.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      document.removeEventListener('keydown', moved, true);
      document.removeEventListener('pointerdown', moved, true);
      document.removeEventListener('focusin', focused, true);
      document.removeEventListener('wheel', wheeled, true);
      window.removeEventListener('blur', departed);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, []);
  useLayoutEffect(() => {
    const request = pendingFocus.current;
    pendingFocus.current = null;
    if (!request || request.sequence !== importSequence.current) return;
    // Import completion must not reclaim attention after leaving the document,
    // including through removed-target recovery after the person returns.
    if (request.departureGeneration !== undefined && (request.departureGeneration !== importDepartureGeneration.current
      || document.hidden || !document.hasFocus())) return;
    const removed = request.removedTarget;
    // A successful import can remove a control the user chose while reading.
    // Recover only that lost target; leave surviving or newer attention alone.
    const recoverRemoved = removed && removed.intent === focusIntent.current && !removed.element.isConnected
      && document.activeElement === document.body && !document.hidden && document.hasFocus();
    if (request.intent === focusIntent.current || recoverRemoved) request.target()?.focus();
  });
  useLayoutEffect(() => {
    const request = pendingLocate.current;
    // A passive scan and click can commit separately. Wait for this exact
    // selection and the latest completed scan before measuring the layout.
    if (!request || selectedSource !== request.selection || report !== latestScan.current?.report) return;
    pendingLocate.current = null; pendingLocateRecovery.current = null;
    if (view !== 'workspace' || root.current !== request.root || latestScan.current?.root !== request.root) return;
    if (request.repeat && !request.feedback.canReveal()) {
      setNotice('Highlight canceled. Select Highlight again when you are ready.');
      return;
    }
    const reject = (message: string, clippedSource?: WorkspaceLocateError['clippedSource']) => {
      acceptedSource.current = null;
      setSelectedSource(null);
      // Repeating from the source box removes its own feedback host on failure.
      // Keep that result in the persistent status and recover only lost focus.
      const hasFeedbackHost = !request.repeat && request.feedback.trigger.isConnected;
      if (!hasFeedbackHost && request.focusedTrigger) pendingLocateRecovery.current = { ...request.feedback, message };
      setNotice(hasFeedbackHost ? '' : message);
      setLocateError(hasFeedbackHost ? { ...request.feedback, message, ...(clippedSource ? { clippedSource } : {}) } : null);
    };
    const cancel = () => {
      if (request.repeat) setNotice('Highlight canceled. Select Highlight again when you are ready.');
      else reject('Source highlight canceled. Try Find on Page again when you are ready.');
    };
    let currentEvidence = sourceEvidence(report, request.id);
    if (request.repeat) {
      // A scan can reassign duplicated IDs. Reject ambiguity before that write,
      // then check identity again afterwards in case the page reacts to it.
      if (!request.root.isConnected || root.current !== request.root || uniqueSource(request.root, request.id) !== request.target) {
        reject(SOURCE_CHANGED_MESSAGE); return;
      }
      // The observer is debounced. A new click must not trust an older report
      // while a changed amount or equal-looking replacement awaits that scan.
      try { currentEvidence = sourceEvidence(scanDocument(request.root), request.id); }
      catch { reject('This source could not be checked. Rescan to review the current content.'); return; }
      if (!request.feedback.canReveal()) { setNotice('Highlight canceled. Select Highlight again when you are ready.'); return; }
    }
    // Locate only after the source explanation has committed its layout.
    if (!request.root.isConnected || root.current !== request.root || uniqueSource(request.root, request.id) !== request.target || !request.evidence || currentEvidence !== request.evidence) {
      reject(SOURCE_CHANGED_MESSAGE);
    } else if (isSourceProvablyClipped(request.root, request.id)) {
      reject(CLIPPED_SOURCE_MESSAGE, { root: request.root, target: request.target, id: request.id });
    } else {
      if (!request.feedback.canReveal()) { cancel(); return; }
      // Commit the status as well as the source box before measuring the final
      // scroll destination. Updating this paragraph after starting a smooth
      // scroll moves the source under the fixed controls on a short viewport.
      // The next layout effect revalidates and highlights before paint.
      if (notice !== SOURCE_FOUND_MESSAGE) {
        pendingLocate.current = request;
        setNotice(SOURCE_FOUND_MESSAGE);
        return;
      }
      const opener = sourceOpener.current;
      const ownsSource = () => root.current === request.root && request.root.isConnected
        && uniqueSource(request.root, request.id) === request.target && sourceOpener.current === opener;
      const result = revealSampleSource(request.root, request.target, portalViewport.current,
        () => ownsSource() && request.feedback.canReveal());
      if (!request.feedback.canReveal()) { cancel(); return; }
      if (!ownsSource()) { reject(SOURCE_CHANGED_MESSAGE); return; }
      if (result !== 'revealed') { reject('This source could not be shown in its sample pane. Rescan and try Find on Page again.'); return; }
      if (!highlightElement(request.root, request.id, { reveal: 'none' })) {
        reject('This source is no longer on the page. Rescan to review the current content.');
      } else {
        acceptedSource.current = { root: request.root, target: request.target, id: request.id, evidence: request.evidence, selection: request.selection, context: request.context };
      }
    }
  }, [selectedSource, view, report, notice]);
  useLayoutEffect(() => {
    const recovery = pendingLocateRecovery.current;
    if (!recovery || selectedSource || notice !== recovery.message) return;
    pendingLocateRecovery.current = null;
    const control = rescanButton.current;
    const message = sessionNotice.current;
    if (view !== 'workspace' || recovery.trigger.isConnected || !recovery.canReveal()
      || document.activeElement !== document.body || !control || !message) return;
    // Reveal the control first. Aligning an offscreen message alone could leave
    // its preceding, newly focused button above the viewport.
    control.focus();
    const buttonRect = control.getBoundingClientRect();
    const messageRect = message.getBoundingClientRect();
    // Keep the recovery control visible if the message is taller than the screen.
    const fits = Math.max(buttonRect.bottom, messageRect.bottom) - Math.min(buttonRect.top, messageRect.top) <= innerHeight;
    (fits ? message : control).scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }, [notice, selectedSource, view]);
  useLayoutEffect(() => {
    const request = pendingSourceReturn.current;
    pendingSourceReturn.current = null;
    if (!request || selectedSource || view !== 'workspace' || notice !== request.message || root.current !== request.sourceRoot
      || importSequence.current !== request.sequence || focusIntent.current !== request.intent
      || importDepartureGeneration.current !== request.departure || document.hidden || !document.hasFocus()) return;
    const target = request.opener?.isConnected ? request.opener : document.getElementById('clearview-review');
    // The return message and removed source explanation both change geometry.
    // Reveal the original action after those changes commit. Focus recovery
    // must be visible immediately; a smooth return leaves focus offscreen.
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [notice, selectedSource, view]);
  useEffect(() => {
    if (locateError && !locateError.trigger.isConnected) setLocateError(null);
  });
  const contentStart = useCallback(() => main.current?.querySelector<HTMLElement>('h1') ?? main.current, []);
  const recoveryControl = (opener: HTMLElement | null) => opener?.isConnected && !opener.matches(':disabled') && opener.getClientRects().length
    ? opener : main.current?.querySelector<HTMLElement>('.toolbar-actions > button:not(:disabled), .report-import-actions > .primary-button:not(:disabled)') ?? contentStart();
  const queueFocus = useCallback((target: () => HTMLElement | null, sequence = importSequence.current, intent = focusIntent.current, removedTarget?: RemovedFocusTarget, departureGeneration?: number) => {
    pendingFocus.current = { sequence, intent, target, removedTarget, departureGeneration };
  }, []);
  const openReport = (opener: HTMLElement) => { setLocateError(null); importOpener.current = opener; upload.current?.click(); };
  const cancelImport = () => {
    const request = pendingImport.current;
    if (!request || request.sequence !== importSequence.current) return;
    // Ignore this read's result. File.text() itself cannot be aborted here.
    const sequence = ++importSequence.current;
    pendingImport.current = null; importOpener.current = null; errorOpener.current = null;
    if (upload.current) upload.current.value = '';
    setLoadingFile(false);
    setNotice('Report opening canceled. You can choose a file again.');
    queueFocus(() => recoveryControl(request.opener), sequence, focusIntent.current, undefined, importDepartureGeneration.current);
  };
  const dismissError = () => { queueFocus(() => recoveryControl(errorOpener.current)); setError(''); setExportError(''); };
  const selected = scenarios.find(item => item.id === scenario) ?? scenarios[0];
  const displayedReport = view === 'report' ? imported?.report ?? null : report;
  const displayedError = [error, exportError].filter(Boolean).join(' ');
  const removedOptions = view === 'workspace' ? verifiedRemovals(root.current, report, snapshot.current, removalEvidence.current) : [];
  const selectedOptions = view === 'workspace' && root.current && report ? removalCandidates(root.current, report, report.findings.map(item => item.id)).map(candidate => candidate.item) : [];
  useAuditMotion(view === 'workspace' ? report : null);

  const scan = useCallback((clearError = false, revalidateClippedFeedback = false) => {
    if (!root.current) return;
    const sourceRoot = root.current;
    if (!revalidateClippedFeedback) {
      pendingLocate.current = null; pendingLocateRecovery.current = null;
    }
    if (!revalidateClippedFeedback) setLocateError(null);
    try {
      const result = scanDocument(sourceRoot);
      latestScan.current = { root: sourceRoot, report: result };
      setReport(result);
      if (revalidateClippedFeedback) setLocateError(current => {
        const source = current?.clippedSource;
        if (!current || root.current !== sourceRoot || !current.trigger.isConnected) return null;
        // A background scan is not an acknowledgment of a failed action.
        // Preserve object identity so the local alert cannot replay its reveal.
        if (!source) return current;
        if (source.root !== sourceRoot) return null;
        const remainsReported = result.findings.some(item => item.clearviewId === source.id)
          || result.financialCommitments.some(item => item.clearviewId === source.id);
        // Preserve the same object so a background scan cannot replay delivery.
        return remainsReported && uniqueSource(sourceRoot, source.id) === source.target && isSourceProvablyClipped(sourceRoot, source.id) ? current : null;
      });
      if (clearError) { setError(''); setExportError(''); }
      return result;
    } catch (cause) {
      pendingLocate.current = null; pendingLocateRecovery.current = null; latestScan.current = null;
      setLocateError(null);
      setReport(null);
      setError(cause instanceof Error ? cause.message : 'The scan failed. Reset the sample and try again.');
    }
  }, []);
  useEffect(() => {
    if (view !== 'workspace' || !root.current) return;
    const element = root.current;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(() => scan(false, true), 80); };
    element.addEventListener('input', schedule); element.addEventListener('change', schedule);
    window.addEventListener('resize', schedule);
    void document.fonts?.ready.then(() => { if (!disposed) schedule(); });
    const observer = new MutationObserver(schedule);
    observer.observe(element, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style', 'checked', 'hidden', 'aria-label', 'role', 'tabindex', 'disabled', 'required']});
    scan();
    return () => {
      disposed = true;
      observer.disconnect(); clearTimeout(timer);
      element.removeEventListener('input', schedule); element.removeEventListener('change', schedule);
      window.removeEventListener('resize', schedule);
      if (snapshot.current) { revertSafeMode(element, snapshot.current); snapshot.current = null; }
    };
  }, [view, scenario, generation, scan]);

  const clearSession = useCallback(() => {
    pendingLocate.current = null; pendingLocateRecovery.current = null;
    acceptedSource.current = null; sourceOpener.current = null;
    latestScan.current = null;
    setLocateError(null);
    if (root.current && snapshot.current) revertSafeMode(root.current, snapshot.current);
    snapshot.current = null; removalEvidence.current = []; setBaseline(null); setReport(null); setReview(null); setSelectedSource(null);
  }, []);
  const changeView = useCallback((next: View, recordHistory = true) => {
    if (recordHistory && next !== view) window.history.pushState(window.history.state, '', viewUrl(window.location.href, next));
    setView(next);
  }, [view]);
  const navigate = useCallback((next: View, recordHistory = true) => {
    setLocateError(null);
    importSequence.current++;
    pendingImport.current = null; importOpener.current = null; errorOpener.current = null;
    if (next === view) contentStart()?.focus();
    else if (next !== 'install') queueFocus(contentStart);
    if (upload.current) upload.current.value = '';
    if (next !== view) clearSession();
    changeView(next, recordHistory); setError(''); setExportError(''); setNotice(''); setLoadingFile(false);
  }, [view, clearSession, changeView, contentStart, queueFocus]);
  useEffect(() => {
    const onPopState = () => {
      const next = readView(window.location.search);
      if (next !== view) { navigate(next, false); return; }
      // Native fragment history does not change the view. Cancel pending file
      // work without clearing the current feedback or moving keyboard focus.
      importSequence.current++;
      pendingImport.current = null; importOpener.current = null; pendingFocus.current = null;
      if (upload.current) upload.current.value = '';
      setLoadingFile(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [navigate, view]);
  const reset = (next = scenario) => {
    exportAttempt.current = 0;
    importSequence.current++; setLoadingFile(false);
    pendingImport.current = null; importOpener.current = null; errorOpener.current = null;
    if (upload.current) upload.current.value = '';
    clearSession(); setScenario(next); setGeneration(value => value + 1);
    changeView('workspace'); setError(''); setExportError(''); setNotice(next === scenario ? 'Sample restored to its starting state.' : '');
  };
  const rescan = () => {
    pendingLocate.current = null; pendingLocateRecovery.current = null;
    acceptedSource.current = null;
    setSelectedSource(null);
    const result = scan(true);
    if (result) setNotice('Scan updated. ' + result.summary.totalFindings + ' findings on this page.');
  };
  const apply = (ids: string[]) => {
    if (!root.current || !review) return;
    setLocateError(null); pendingLocate.current = null; pendingLocateRecovery.current = null;
    acceptedSource.current = null;
    try {
      if (snapshot.current) revertSafeMode(root.current, snapshot.current);
      setBaseline(review);
      const candidates = removalCandidates(root.current, review, ids);
      const applied = applySafeMode(root.current, review, {findingIds: ids});
      snapshot.current = applied;
      removalEvidence.current = candidates;
      setSelectedSource(null);
      setReview(null);
      const result = scan();
      setNotice(result ? result.repairSummary.nodes + ' page elements changed. ' + result.repairSummary.skipped + ' actions skipped. ' + result.repairSummary.conflicted + ' conflicts.' : 'Review the scan error before continuing.');
    } catch (cause) {
      setReview(null); setError(cause instanceof Error ? cause.message : 'The page could not be changed. Scan again.');
    }
  };
  const revert = () => {
    if (!root.current || !snapshot.current) return;
    setLocateError(null); pendingLocate.current = null; pendingLocateRecovery.current = null;
    acceptedSource.current = null;
    const previous = snapshot.current;
    revertSafeMode(root.current, previous);
    snapshot.current = null; removalEvidence.current = []; setBaseline(null);
    setSelectedSource(null);
    const counts = { restored: 0, conflict: 0, detached: 0 };
    for (const outcome of previous.revertOutcomes) counts[outcome.status]++;
    scan(); setNotice(formatRestoreNotice({ restored: counts.restored, conflicted: counts.conflict, detached: counts.detached }));
  };
  const locate = (id: string, trigger: HTMLButtonElement, context?: SourceLocateContext) => {
    pendingLocate.current = null; pendingLocateRecovery.current = null;
    acceptedSource.current = null;
    setLocateError(null);
    if (!root.current) return;
    const sourceRoot = root.current;
    const intent = focusIntent.current;
    const departure = importDepartureGeneration.current;
    const feedback = { trigger, canReveal: () => focusIntent.current === intent && importDepartureGeneration.current === departure
      && root.current === sourceRoot && !document.hidden && document.hasFocus() };
    sourceOpener.current = trigger;
    const target = uniqueSource(root.current, id);
    if (!target) { setSelectedSource(null); setNotice(''); setLocateError({ ...feedback, message: 'This source is no longer on the page. Rescan to review the current content.' }); return; }
    const finding = report?.findings.find(item => item.clearviewId === id);
    const selectedCharge = context && report?.financialCommitments.find(item => item.id === context.commitmentId && item.clearviewId === id);
    const charge = report?.financialCommitments.find(item => item.clearviewId === id);
    const selection = { id, text: selectedCharge?.label || finding?.evidenceText || charge?.label || finding?.title || 'Selected page item' };
    pendingLocate.current = { root: root.current, target, id, evidence: sourceEvidence(report, id), selection, feedback,
      focusedTrigger: document.activeElement === trigger, context };
    setSelectedSource(selection); setError(''); setExportError(''); setNotice('');
  };
  const repeatHighlight = (trigger: HTMLButtonElement) => {
    pendingLocate.current = null; pendingLocateRecovery.current = null;
    setLocateError(null);
    const binding = acceptedSource.current;
    if (!binding || binding.root !== root.current || binding.id !== selectedSource?.id) return;
    const intent = focusIntent.current;
    const departure = importDepartureGeneration.current;
    const feedback = { trigger, canReveal: () => focusIntent.current === intent && importDepartureGeneration.current === departure
      && root.current === binding.root && !document.hidden && document.hasFocus() };
    if (!report || !latestScan.current || latestScan.current.root !== binding.root) {
      // A failed passive scan has no report commit for the pending path to await.
      // Preserve its error and give this explicit action a stable recovery route.
      const message = 'This source could not be checked. Rescan to review the current content.';
      acceptedSource.current = null;
      if (document.activeElement === trigger) pendingLocateRecovery.current = { ...feedback, message };
      setSelectedSource(null); setNotice(message);
      return;
    }
    const selection = { ...binding.selection };
    // Keep the original source opener and the selected receipt item's identity.
    pendingLocate.current = { ...binding, selection, feedback, repeat: true, focusedTrigger: document.activeElement === trigger };
    setSelectedSource(selection); setError(''); setExportError(''); setNotice('');
  };
  const returnToFinding = () => {
    pendingLocate.current = null; pendingLocateRecovery.current = null;
    const binding = acceptedSource.current;
    acceptedSource.current = null;
    const opener = sourceOpener.current?.isConnected ? sourceOpener.current : null;
    const message = (opener ? 'Back at the finding you opened.' : 'That finding is no longer visible. You are now at ClearView Assistant.') + ' To change the page, use Review Suggested Changes, then Apply Selected Changes.';
    const request = { sourceRoot: root.current, opener, message, sequence: importSequence.current,
      intent: focusIntent.current, departure: importDepartureGeneration.current };
    pendingSourceReturn.current = request;
    const canStop = () => binding && view === 'workspace' && binding.id === selectedSource?.id
      && root.current === binding.root && binding.target.isConnected
      && uniqueSource(binding.root, binding.id) === binding.target
      && importSequence.current === request.sequence && focusIntent.current === request.intent
      && importDepartureGeneration.current === request.departure && !document.hidden && document.hasFocus();
    if (binding && canStop()) {
      // End the source's old smooth scroll before removing its reserved space.
      // A later opener reveal alone can be overwritten by that pending scroll.
      for (let ancestor = binding.target.parentElement; ancestor && canStop(); ancestor = ancestor.parentElement) {
        if (ancestor === document.body || ancestor === document.documentElement) continue;
        const style = getComputedStyle(ancestor);
        if (/(auto|scroll|hidden)/.test(`${style.overflowX} ${style.overflowY}`)
          && (ancestor.scrollHeight > ancestor.clientHeight || ancestor.scrollWidth > ancestor.clientWidth)) {
          ancestor.scrollTo?.({ left: ancestor.scrollLeft, top: ancestor.scrollTop, behavior: 'instant' });
        }
      }
      if (canStop()) window.scrollTo({ left: window.scrollX, top: window.scrollY, behavior: 'instant' });
    }
    setSelectedSource(null);
    setNotice(message);
  };
  const exportReport = (format: 'json' | 'markdown') => {
    if (!displayedReport) return;
    setLocateError(null);
    const attempt = ++exportAttempt.current;
    const label = format === 'json' ? 'JSON' : 'Markdown';
    setExportError(''); setNotice('');
    try {
      const value = view === 'report' && imported ? imported : createAuditExport(displayedReport, {sourceLabel: selected.label + ' · Simulated portal', sourceKind: 'sample', origin: location.origin});
      saveFile('clearview-audit.' + (format === 'json' ? 'json' : 'md'), format === 'json' ? serializeAuditExport(value) : formatAuditMarkdown(value), format === 'json' ? 'application/json' : 'text/markdown;charset=utf-8');
      const contentsNotice = view === 'report' && imported ? 'Saved report contents are preserved.' : 'Entered form values are not included.';
      setNotice(`${label} report prepared. Check your browser’s downloads. ${contentsNotice} Export attempt ${attempt}.`);
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : 'This report could not be prepared.';
      setExportError(`${label} export failed. ${detail} Try exporting the report again. Export attempt ${attempt}.`);
    }
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    const sequence = ++importSequence.current;
    const intent = focusIntent.current;
    // Picker blur before a file arrives does not cancel this new import.
    const departureGeneration = importDepartureGeneration.current;
    const opener = importOpener.current;
    importOpener.current = null;
    pendingImport.current = { sequence, opener };
    let opened = false;
    let removedTarget: RemovedFocusTarget | undefined;
    setError(''); setExportError(''); setNotice(''); setLoadingFile(true);
    try {
      const result = await readReportFile(file);
      if (sequence !== importSequence.current) return;
      if (!result.ok) { errorOpener.current = opener; setError(result.message); return; }
      const value = result.report;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused !== document.body) removedTarget = { element: focused, intent: focusIntent.current };
      clearSession(); setImported(value); setImportGeneration(current => current + 1); changeView('report');
      opened = true;
      setNotice('Report opened locally. This is a saved snapshot; it cannot change a live page.');
    } catch {
      if (sequence === importSequence.current) { errorOpener.current = opener; setError('This report could not be opened. Choose a ClearView JSON export, or save a fresh report and try again.'); }
    } finally {
      if (sequence === importSequence.current) {
        pendingImport.current = null;
        queueFocus(opened ? contentStart : () => recoveryControl(opener), sequence, intent, opened ? removedTarget : undefined, departureGeneration);
        setLoadingFile(false); if (upload.current) upload.current.value = '';
      }
    }
  };

  const pageTitle = {
    workspace: `${selected.label} demo — ClearView`,
    install: 'Install the extension — ClearView',
    report: imported ? 'Saved report — Read-only — ClearView' : 'Open a saved report — ClearView',
  }[view];

  return <div className="app-shell">
    <PageTitle title={pageTitle} />
    <a className="skip-link" href={view === 'workspace' || (view === 'report' && imported) ? '#clearview-review' : '#live-audit'}>Skip to inspector</a>
    {view === 'workspace' && <a className="skip-link" href="#source-panel">Skip to sample page</a>}
    <header className="topbar">
      <button className="brand-pill" onClick={() => navigate('workspace')}><ShieldCheck size={29} /><span className="brand-copy"><strong>ClearView</strong><span className="privacy-badge">On-device checks · No page uploads</span></span></button>
      <nav className="scenario-pills" aria-label="Choose a sample scenario">{scenarios.map(item => <button key={item.id} data-testid={'scenario-' + item.id} aria-pressed={view === 'workspace' && scenario === item.id} className={view === 'workspace' && scenario === item.id ? 'selected' : ''} onClick={() => { if (scenario !== item.id || view !== 'workspace') reset(item.id); }}>{item.number}. {item.label}</button>)}</nav>
      <div className="header-actions"><button className="secondary-button header-get-extension" aria-current={view === 'install' ? 'page' : undefined} onClick={() => navigate('install')}><PanelRight size={18} aria-hidden="true" />Get extension</button><button data-testid="reset-portal" className="secondary-button reset-demo" onClick={() => reset()}><RotateCcw size={18} />Reset Demo</button></div>
    </header>
    <main ref={main} id="live-audit" tabIndex={-1}>
      <input ref={upload} className="visually-hidden" type="file" tabIndex={-1} accept=".json,application/json" aria-label="Open ClearView report file" onChange={event => { void importFile(event.target.files?.[0]); }} />
      {displayedError && <div className="global-message error-message" role="alert" aria-atomic="true"><span>{displayedError}</span><button className="icon-button" aria-label="Dismiss error" onClick={dismissError}><X size={17} /></button></div>}
      {view === 'install' ? <InstallExtension /> : view === 'report' && !imported ? <section className="report-empty">
        <div className="report-empty-icon"><FileJson size={32} /></div><span className="eyebrow">Your saved reports</span><h1 tabIndex={-1}>Keep the evidence in view.</h1><p>Export a JSON report from the ClearView extension, then open it here to review its findings and charges in a full workspace.</p>
        <div className="report-import-actions"><button className="primary-button" disabled={loadingFile} onClick={event => openReport(event.currentTarget)}><FolderOpen size={18} />{loadingFile ? 'Reading report…' : 'Open a ClearView report'}</button>{loadingFile && <button type="button" className="secondary-button cancel-report-import" onClick={cancelImport}>Cancel opening</button>}</div><span className="local-file-note"><LockKeyhole size={14} />The file is read on this device. Nothing is uploaded.</span>
        <div className="session-notice import-status" role="status" aria-live="polite" aria-atomic="true">{loadingFile ? 'Reading report. You can cancel opening and choose a file again.' : notice}</div>
        <button className="text-link" onClick={() => navigate('install')}>Need the extension? <ArrowRight size={15} /></button>
      </section> : <>
        <div className="workspace-toolbar"><div className={view === 'report' ? 'saved-report-heading' : undefined}>
          <h1 tabIndex={-1}>{view === 'report' ? imported?.source.label : selected.label}</h1>
          {view === 'report' ? <>
            <p className="saved-report-label">Saved report</p>
            <dl className="saved-report-metadata" aria-label="Saved report context">
              <div><dt>Scanned</dt><dd><time dateTime={imported!.report.timestamp}>{new Date(imported!.report.timestamp).toLocaleString()}</time></dd></div>
              <div><dt>Exported</dt><dd><time dateTime={imported!.createdAt}>{new Date(imported!.createdAt).toLocaleString()}</time></dd></div>
              <div className="saved-report-origin"><dt>Recorded source</dt><dd>{imported!.source.origin || 'Website address not recorded'}</dd></div>
            </dl>
          </> : <p>{'Sample page · ' + selected.detail}</p>}
        </div>
          <div className={'toolbar-actions' + (loadingFile ? ' report-import-pending' : '')}>{view === 'workspace' ? <><button className="secondary-button" ref={rescanButton} onClick={rescan} aria-label="Rescan portal" aria-describedby={notice === SOURCE_CHANGED_MESSAGE ? "clearview-session-notice" : undefined}><RefreshCw size={16} /><span>Rescan</span></button></> : <button className="secondary-button" onClick={event => openReport(event.currentTarget)} disabled={loadingFile}><FolderOpen size={16} />Open another</button>}
            {loadingFile && <button type="button" className="secondary-button cancel-report-import" onClick={cancelImport}>Cancel opening</button>}
            <ExportMenu disabled={!displayedReport} onExport={exportReport} />
          </div>
        </div>
        <div ref={sessionNotice} id="clearview-session-notice" className="session-notice" role="status" aria-live="polite" aria-atomic="true">{loadingFile ? 'Reading report. You can cancel opening and choose a file again.' : notice || (view === 'report' ? 'Read-only report. Open the original page with the extension to run a fresh scan.' : '')}</div>
        <div className={'split-view ' + (view === 'report' ? 'snapshot-view' : '')}>
          <GuardPanel key={view + scenario + generation + ':' + (view === 'report' ? importGeneration : 0)} report={displayedReport} baseline={view === 'workspace' ? baseline : null} verifiedRemovals={removedOptions} selectedOptions={selectedOptions} onReview={() => { const current = scan(); if (current) setReview(current); }} onRevert={revert} onLocate={view === 'workspace' ? locate : undefined} locateError={view === 'workspace' ? locateError : null} readOnly={view === 'report'} error={error} />
          {view === 'workspace' ? <PortalFrame key={scenario + generation} portalRef={root} viewportRef={portalViewport} domain={selected.domain} scenario={scenario} report={report} selectedSource={selectedSource} onReturn={returnToFinding} onRepeat={repeatHighlight}><Portal scenario={scenario} /></PortalFrame> :
            <section className="snapshot-context"><span className="eyebrow">Saved evidence</span><h2>{imported!.source.label}</h2><dl><div><dt>Source</dt><dd>{imported!.source.kind === 'extension' ? 'Chrome extension' : 'Simulated sample'}</dd></div><div><dt>Origin</dt><dd>{imported!.source.origin || 'Not included'}</dd></div><div><dt>Scanned</dt><dd>{new Date(imported!.report.timestamp).toLocaleString()}</dd></div></dl><h3>What this report can tell you</h3><p>These findings describe the page when it was scanned. Prices, selections, and page content may have changed since then.</p><h3>Analysis limits</h3><ul>{imported!.report.limitations.map(item => <li key={item}>{item}</li>)}</ul><button className="secondary-button" onClick={() => navigate('install')}><PanelRight size={16} />Inspect a live page</button></section>}
        </div>
      </>}
    </main>
    <footer className="page-footer"><div><span><LockKeyhole size={16} />Your page stays on your device.</span><p>Selected automated checks. Always confirm the final terms.</p></div><nav aria-label="More ClearView tools"><button className="text-link" onClick={() => navigate('workspace')}>Live workspace</button><button className="text-link" onClick={() => navigate('report')}><FolderOpen size={17} />Open report</button><button className="text-link" onClick={() => navigate('install')}><PanelRight size={17} />Installation &amp; help</button><a className="text-link" href="/review/">Project &amp; Screenshots</a><a className="text-link" href="https://github.com/KnigguKniggu-droid/clearview" target="_blank" rel="noreferrer">View source ↗</a></nav></footer>
    {review && <RepairDialog report={review} onApply={apply} onClose={() => setReview(null)} />}
  </div>;
}
