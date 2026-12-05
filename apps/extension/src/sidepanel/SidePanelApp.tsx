import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { AlertTriangle, Check, Download, Info, LocateFixed, LockKeyhole, Receipt, RefreshCw, RotateCcw, ScanLine, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { AuditFinding, AuditReport, FinancialCommitment } from '@clearview/analyzer';
import { AMBIGUOUS_PRICE_CHOICE_REASON } from '@clearview/analyzer';
import { createAuditExport, formatRestoreNotice } from '@clearview/reporting';
import { ClearViewMark } from '../../../../packages/brand/ClearViewBrand';
import type { GuardAction, GuardRequest, GuardResponse, OperationResult } from '../protocol';
import { PAGE_LOADING_NOTE } from '../protocol';
import { inspectionTab as activeTab, type TabInfo } from './targetTab';
import { beforeDeadline, PageRequestTimeout } from './requestDeadline';
import { installedBuild } from './installedBuild';
import { captureReadingPosition, preserveReadingPosition, type ReadingPosition } from './readingPosition';

type Filter = 'all' | 'money' | 'readability';
type PendingFocus = { requestEpoch: number; trigger: HTMLButtonElement; cancelled: boolean; cancelledByScroll?: boolean };
type PendingSourceLookupFocus = Omit<PendingFocus, 'trigger'> & { trigger: HTMLElement };
type PendingRetryFocus = Omit<PendingFocus, 'requestEpoch'> & { requestEpoch: number | null };
type PendingLocate = PendingFocus & { targetTabId: number; activating: boolean };
type LocateSource = (id: string, trigger: HTMLButtonElement, context?: { commitmentId: string }) => void;
type ReportState = { tabId: number; documentToken: string; reportId: string; url: string; report: AuditReport; pageLoading: boolean; selectedMonthlyOptionIds: string[] };
type PendingMutationFocus = PendingFocus & { result: ReportState | null; failedBeforeDispatch?: boolean };
type PendingReadingPosition = { position: ReadingPosition; result: ReportState; intent: PendingFocus; requestEpoch: number; inputSerial: number };
type PendingExportReveal = PendingFocus & { result: ReportState; attempt: number; message: string };
type LocateError = { message: string; pending: PendingLocate; result: ReportState };
type LocateFeedbackProps = { locateError: LocateError | null; errorMessage: RefObject<HTMLParagraphElement | null> };
type TabStatusUpdate = { id: number; status: TabInfo['status'] };
function withLatestTabStatus(tab: TabInfo, before: TabStatusUpdate | null, latest: TabStatusUpdate | null): TabInfo {
  if (before === latest) return tab;
  // An event can overtake its lookup reply. Before the initial tab is known,
  // an event for another tab makes that reply's status uncertain, not complete.
  return { ...tab, status: latest?.id === tab.id ? latest.status : undefined };
}
const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All issues' }, { value: 'money', label: 'Charges & choices' },
  { value: 'readability', label: 'Reading & controls' }
];
const PAGE_SIZE = 12;
const PRICE_PAGE_SIZE = 4;
const findingGroups: Record<string, { title: string; order: number }> = {
  'DP-001': { title: 'Already-selected options', order: 0 },
  'DP-002': { title: 'Hard-to-read prices', order: 1 },
  'DP-003': { title: 'Wording that may pressure a choice', order: 2 },
  'DP-004': { title: 'Countdowns to review', order: 3 },
  'WCAG-1.4.3': { title: 'Text contrast', order: 4 },
  'WCAG-3.3.2': { title: 'Form labels', order: 5 },
  'WCAG-2.1.1': { title: 'Keyboard access', order: 6 },
  'WCAG-2.4.3': { title: 'Keyboard order', order: 7 },
  'WCAG-1.1.1': { title: 'Image descriptions', order: 8 },
  'WCAG-4.1.2': { title: 'Control names', order: 9 }
};
const money = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
function AmountGroups({text}: {text:string}) {
  const groups = text.split(',');
  return <>{groups.map((group,index) => <span className="amount-group" key={index}>{group}{index < groups.length - 1 ? ',' : ''}</span>)}</>;
}
function TotalAmount({value}: {value:number}) {
  const formatted = money(value);
  const size = formatted.length > 16 ? ' total-amount-wide' : formatted.length > 11 ? ' total-amount-long' : '';
  return <span className={'total-amount' + size}><AmountGroups text={formatted} /></span>;
}
const defaultSelection = (report: AuditReport) => report.findings.filter(item => item.isAutoRepairable && item.ruleId !== 'DP-001').map(item => item.id);
const checkoutCheck = 'Before you pay or agree, check the site’s final checkout or payment summary for the amount due now and each recurring charge, including its billing period.';
const locateExplanation = 'Find on Page locates the source only. It does not remove a fee, dispute a charge, or change a choice.';
const pageAccessHelp = 'If the page is still loading, wait for it to finish. Then click the ClearView toolbar icon on that page again. Use the scan button in the inspector.';
const pageAccessError = `Page access is not available. ${pageAccessHelp}`;

function repairOutcome(finding: AuditFinding): string {
  if (!finding.isAutoRepairable) return finding.recommendedAction;
  if (finding.ruleId === 'WCAG-3.3.2') return 'Proposed change: add an inferred name for screen readers. The visible label may stay the same. Check that the spoken name describes the field correctly.';
  if (finding.ruleId === 'WCAG-2.1.1') return 'Proposed change: make this control reachable with Tab and support keyboard activation. Its appearance may stay the same. Check that Tab reaches it. Activate it only when you intend to perform its action.';
  if (finding.ruleId === 'WCAG-2.4.3') return 'Proposed change: return this control to the normal Tab order. Its appearance may stay the same. Check the order with Tab and Shift+Tab.';
  return finding.recommendedAction;
}

function repairChoiceName(finding: AuditFinding): string {
  if (finding.ruleId === 'DP-001') return 'Uncheck this option';
  if (finding.ruleId === 'WCAG-1.4.3') return 'Improve text contrast';
  if (finding.ruleId === 'WCAG-3.3.2') return 'Add a screen-reader name';
  if (finding.ruleId === 'WCAG-2.1.1') return 'Enable keyboard access';
  if (finding.ruleId === 'WCAG-2.4.3') return 'Use the normal Tab order';
  return finding.title;
}

type RepairChoicesProps = { choices: AuditFinding[]; selection: string[]; choose: (id: string, checked: boolean) => void };

function RepairChoice({ finding, checked, choose, sharedOutcomeId }: {
  finding: AuditFinding; checked: boolean; choose: RepairChoicesProps['choose']; sharedOutcomeId?: string;
}) {
  const id = useId();
  const outcomeId = sharedOutcomeId ?? `${id}-outcome`;
  const proposedNameId = finding.proposedAccessibleName !== undefined ? `${id}-proposed-name` : undefined;
  return <label className="repair-option" data-rule={finding.ruleId} htmlFor={id}>
    <input id={id} type="checkbox" checked={checked} aria-labelledby={`${id}-title`}
      aria-describedby={[`${id}-source`, proposedNameId, outcomeId].filter(Boolean).join(' ')}
      onChange={event => choose(finding.id, event.target.checked)} />
    <span>
      <strong id={`${id}-title`}>{repairChoiceName(finding)}</strong>
      <span id={`${id}-source`} className="repair-source">{finding.evidenceText || finding.recommendedAction}</span>
      {proposedNameId && <span id={proposedNameId} className="repair-proposed-name">Proposed screen-reader name: <q>{finding.proposedAccessibleName}</q></span>}
      {!sharedOutcomeId && <span id={outcomeId} className="repair-outcome">{finding.ruleId === 'DP-001'
        ? 'If applied, this unchecks the option on this page. Check the final checkout totals. It does not cancel a subscription.'
        : repairOutcome(finding)}</span>}
    </span>
  </label>;
}

function ContrastRepairChoices({ choices, selection, choose, outcome }: RepairChoicesProps & { outcome: string }) {
  const outcomeId = useId();
  return <fieldset className="repair-contrast-group">
    <legend>Text contrast</legend>
    <p id={outcomeId} className="repair-shared-outcome">{outcome}</p>
    {choices.map(finding => <RepairChoice key={finding.id} finding={finding} checked={selection.includes(finding.id)} choose={choose} sharedOutcomeId={outcomeId} />)}
  </fieldset>;
}

function RepairChoices({ choices, selection, choose }: RepairChoicesProps) {
  const groups: { key: string; choices: AuditFinding[]; outcome?: string }[] = [];
  const contrastGroups = new Map<string, AuditFinding[]>();
  for (const finding of choices) {
    if (finding.ruleId !== 'WCAG-1.4.3') {
      groups.push({ key: finding.id, choices: [finding] });
      continue;
    }
    const outcome = repairOutcome(finding);
    const existing = contrastGroups.get(outcome);
    if (existing) existing.push(finding);
    else {
      const items = [finding];
      contrastGroups.set(outcome, items);
      groups.push({ key: finding.id, choices: items, outcome });
    }
  }
  return <>{groups.map(group => group.outcome !== undefined && group.choices.length > 1
    ? <ContrastRepairChoices key={group.key} choices={group.choices} selection={selection} choose={choose} outcome={group.outcome} />
    : <RepairChoice key={group.key} finding={group.choices[0]} checked={selection.includes(group.choices[0].id)} choose={choose} />)}</>;
}

function SourceConfirmation({ sourceHint }: { sourceHint?: string }) {
  return <p className="source-location-confirmation">Matching source found. ClearView tried to scroll to it and briefly added an outline. No fees or choices changed.{sourceHint && <> {sourceHint}</>} You can use Find on Page again.</p>;
}

function revealLocalFeedback(trigger: HTMLElement, message: HTMLElement, keepTriggerVisible = false, inset = 0): void {
  const buttonRect = trigger.getBoundingClientRect();
  const messageRect = message.getBoundingClientRect();
  const top = Math.min(buttonRect.top, messageRect.top);
  const bottom = Math.max(buttonRect.bottom, messageRect.bottom);
  let clipTop = 0;
  let clipBottom = window.innerHeight;
  for (let parent = message.parentElement; parent; parent = parent.parentElement) {
    if (!/(auto|scroll|hidden|clip)/.test(getComputedStyle(parent).overflowY)) continue;
    const rect = parent.getBoundingClientRect();
    clipTop = Math.max(clipTop, rect.top + parent.clientTop);
    clipBottom = Math.min(clipBottom, rect.top + parent.clientTop + parent.clientHeight);
  }
  clipTop += inset;
  clipBottom -= inset;
  // Keep the initiating control visible too. A tall message must not force it away.
  if (bottom > top && bottom - top <= clipBottom - clipTop && (top < clipTop || bottom > clipBottom)) {
    message.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  } else if (keepTriggerVisible && bottom - top > clipBottom - clipTop) {
    // An oversized export message cannot fit with Save. Keep its existing focus in view.
    revealLocalFeedback(trigger, trigger, false, inset);
  }
}

function operationNotice(operation?: OperationResult): string {
  if (!operation) return '';
  if (operation.action === 'apply') return `${operation.appliedNodes} page targets changed for ${operation.applied} findings. ${operation.skipped} skipped. ${operation.conflicted} could not be applied. ${checkoutCheck}`;
  return formatRestoreNotice(operation);
}

function hostname(url?: string): string {
  if (!url) return 'Selected page';
  try { return new URL(url).hostname || 'Browser page'; } catch { return 'Active tab'; }
}
function friendlyError(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (/extensions gallery/i.test(text)) return 'The browser does not allow ClearView to check this page. Open a regular webpage and select the ClearView toolbar icon on that page. Then use the scan button in the inspector.';
  if (/cannot access|missing host permission|extensions gallery|chrome:\/\/|not allowed/i.test(text)) return pageAccessError;
  if (/receiving end|message port|frame.*removed|tab.*closed/i.test(text)) return 'The inspected page changed while ClearView was working. Scan this page again. If it is closed, click ClearView on the page you want to check.';
  return text;
}

function Score({ label, value, before }: { label: string; value: number; before?: number }) {
  const [displayed, setDisplayed] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const settle = () => { cancelAnimationFrame(frame); current.current = value; setDisplayed(value); };
    if (motion?.matches || typeof requestAnimationFrame !== 'function') { settle(); return; }
    const from = current.current;
    const start = performance.now();
    const paint = (now: number) => {
      const progress = Math.min(1, (now - start) / 300);
      current.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      setDisplayed(current.current);
      if (progress < 1) frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    motion?.addEventListener('change', settle);
    return () => { cancelAnimationFrame(frame); motion?.removeEventListener('change', settle); };
  }, [value]);
  return <div className="score" aria-label={`${label}: ${value} out of 100`}>
    <span className="score-label">{label}</span>
    <div className="score-number" aria-hidden="true"><strong>{displayed}</strong><span>/100</span>{before !== undefined && <span className="delta">{value - before >= 0 ? '+' : ''}{value - before}</span>}</div>
    <div className="score-segments" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <span key={index} className={value >= (index + 1) * 10 ? 'filled' : ''} />)}</div>
  </div>;
}

function ReceiptLine({ item, busy, locate, located, sourceHint, removed = false, historical = false, locateError, errorMessage }: { item: FinancialCommitment; busy: boolean; locate: LocateSource; located: boolean; sourceHint?: string; removed?: boolean; historical?: boolean } & LocateFeedbackProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const failed = locateError?.pending.trigger === trigger.current ? locateError : null;
  return <li className="receipt-line" tabIndex={-1}>
    <div className="receipt-status">{removed && !historical ? <Check size={18} aria-hidden="true" /> : item.isHiddenOrLowContrast ? <AlertTriangle size={18} aria-hidden="true" /> : <Info size={18} aria-hidden="true" />}<span>{removed ? historical ? 'Recorded as unchecked at the last scan' : 'Selected extra unchecked on this page' : item.isHiddenOrLowContrast ? 'Hard-to-read amount' : item.includedInTotals ? 'Included in identified charges' : 'Listed separately'}</span></div>
    <p className="receipt-source-quote">{item.label}</p>
    <button ref={trigger} disabled={busy} onClick={event => locate(item.clearviewId, event.currentTarget, { commitmentId: item.id })} className="source-link" aria-describedby={failed ? errorId : undefined} aria-label={`Find on Page: ${item.label}`} title="Find this price on the page. This does not remove or dispute the charge."><span>Find on Page</span><LocateFixed size={18} aria-hidden="true" /></button>
    {failed && <p ref={errorMessage} id={errorId} className="source-location-error" role="alert" aria-atomic="true">{failed.message}</p>}
    {located && <SourceConfirmation sourceHint={sourceHint} />}
    <div className="receipt-meta"><strong>{removed ? <s><AmountGroups text={item.amountText} /></s> : <AmountGroups text={item.amountText} />}</strong><span>{item.cadence === 'unknown' ? 'Timing unknown' : item.cadence}</span></div>
    {!item.includedInTotals && <p className="exclusion">{historical && 'Last-scan note: '}{item.exclusionReason || 'Not included in the displayed totals.'}</p>}
  </li>;
}

function Finding({ finding, locate, busy, located, sourceHint, historical = false, locateError, errorMessage }: { finding: AuditFinding; locate: LocateSource; busy: boolean; located: boolean; sourceHint?: string; historical?: boolean } & LocateFeedbackProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const failed = locateError?.pending.trigger === trigger.current ? locateError : null;
  return <article className={`finding ${finding.severity}`} tabIndex={-1}>
    <div className="finding-heading"><Info size={20} aria-hidden="true" /><h4>{finding.title}</h4></div>
    <p>{finding.plainLanguageExplanation}</p>
    {finding.ruleId === 'WCAG-1.1.1' && !finding.isAutoRepairable ? <div className="finding-context">Image to review</div> : finding.evidenceText && <blockquote>{finding.evidenceText}</blockquote>}
    <p className="recommendation">{repairOutcome(finding)}</p>
    <div className="finding-bottom"><span>{historical ? 'Rescan before choosing a change' : finding.isAutoRepairable ? 'A local change is available' : 'Needs a manual check'}</span><button ref={trigger} disabled={busy} aria-describedby={failed ? errorId : undefined} aria-label={`Find on Page: ${finding.title}`} onClick={event => locate(finding.clearviewId, event.currentTarget)}><LocateFixed size={18} aria-hidden="true" /> Find on Page</button></div>
    {failed && <p ref={errorMessage} id={errorId} className="source-location-error" role="alert" aria-atomic="true">{failed.message}</p>}
    {located && <SourceConfirmation sourceHint={sourceHint} />}
    <details className="technical-reference"><summary>Rule ID &amp; WCAG Reference</summary><p>{finding.ruleId}{finding.ruleId.startsWith('WCAG-') ? ' — a limited automated check, not a compliance finding.' : ' — a ClearView heuristic, not proof of deception.'}</p></details>
  </article>;
}

export function SidePanelApp() {
  const targetTabId = new URLSearchParams(window.location.search).get('targetTabId');
  const boundToPage = targetTabId !== null;
  const initialSourceId = targetTabId !== null && /^\d+$/.test(targetTabId) && Number.isSafeInteger(Number(targetTabId)) ? Number(targetTabId) : null;
  const popup = new URLSearchParams(window.location.search).get('presentation') === 'popup';
  const [tab, setTab] = useState<TabInfo | null>(null);
  const [lookupRetry, setLookupRetry] = useState(0);
  const [result, setResult] = useState<ReportState | null>(null);
  const [before, setBefore] = useState<AuditReport['summary'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');
  const [exportNotice, setExportNotice] = useState('');
  const [notice, setNotice] = useState('');
  const [locatedId, setLocatedId] = useState<string | null>(null);
  const [locateError, setLocateError] = useState<LocateError | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [visiblePriceCount, setVisiblePriceCount] = useState(PRICE_PAGE_SIZE);
  const [selection, setSelection] = useState<string[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stale, setStale] = useState(false);
  const [operation, setOperation] = useState<OperationResult>();
  const [removedExtras, setRemovedExtras] = useState<FinancialCommitment[]>([]);
  const epoch = useRef(0);
  const exportAttempt = useRef(0);
  const exportReveal = useRef<PendingExportReveal | null>(null);
  const exportActions = useRef<HTMLDivElement>(null);
  const tabId = useRef<number | null>(initialSourceId);
  const tabWindowId = useRef<number | null>(null);
  const tabStatusUpdate = useRef<TabStatusUpdate | null>(null);
  const reviewRegion = useRef<HTMLElement>(null);
  const primaryAction = useRef<HTMLButtonElement>(null);
  const scanAction = useRef<HTMLButtonElement>(null);
  const recoveryAction = useRef<HTMLButtonElement>(null);
  const summaryTitle = useRef<HTMLHeadingElement>(null);
  const recoveryFocus = useRef<PendingFocus | null>(null);
  const panelContent = useRef<HTMLElement>(null);
  const readingPosition = useRef<PendingReadingPosition | null>(null);
  const readingInputSerial = useRef(0);
  const sourceLookupFocus = useRef<PendingSourceLookupFocus | null>(null);
  const mutationFocus = useRef<PendingMutationFocus | null>(null);
  const locateFocus = useRef<PendingLocate | null>(null);
  const failedLocateFocus = useRef<PendingLocate | null>(null);
  const errorMessage = useRef<HTMLParagraphElement>(null);
  const retryAction = useRef<HTMLButtonElement>(null);
  const retryFocus = useRef<PendingRetryFocus | null>(null);
  const focusAfterMutation = useRef(false);
  const findingList = useRef<HTMLDivElement>(null);
  const otherPriceList = useRef<HTMLUListElement>(null);
  const nextFindingFocus = useRef<number | null>(null);
  const nextPriceFocus = useRef<number | null>(null);
  const report = result?.report;
  const currentLocateError = locateError && locateError.result === result && locateError.pending.requestEpoch === epoch.current ? locateError : null;

  useEffect(() => {
    if (!locateError) return;
    if (locateError.result !== result || !locateError.pending.trigger.isConnected) {
      failedLocateFocus.current = null;
      setLocateError(null);
      return;
    }
    if (busy) return;
    const pending = failedLocateFocus.current;
    failedLocateFocus.current = null;
    if (!pending || pending !== locateError.pending || pending.cancelled || pending.requestEpoch !== epoch.current || !errorMessage.current) return;
    const focused = document.activeElement;
    if (focused !== pending.trigger && focused !== document.body && focused !== document.documentElement) return;
    pending.trigger.focus({ preventScroll: true });
    revealLocalFeedback(pending.trigger, errorMessage.current);
  });

  useEffect(() => {
    const pending = exportReveal.current;
    if (!pending) return;
    exportReveal.current = null;
    const actions = exportActions.current;
    if (busy || pending.cancelled || pending.result !== result || pending.requestEpoch !== epoch.current
      || pending.attempt !== exportAttempt.current || pending.message !== (exportError || exportNotice)
      || document.hidden || !document.hasFocus() || document.activeElement !== pending.trigger
      || !pending.trigger.isConnected || pending.trigger.disabled || !actions?.contains(pending.trigger)) return;
    revealLocalFeedback(pending.trigger, actions, true, 6);
  }, [busy, exportError, exportNotice, result]);

  useEffect(() => {
    if (nextFindingFocus.current === null) return;
    findingList.current?.querySelectorAll<HTMLElement>('.finding')[nextFindingFocus.current]?.focus();
    nextFindingFocus.current = null;
  }, [visibleCount]);
  useEffect(() => {
    if (nextPriceFocus.current === null) return;
    const row = otherPriceList.current?.querySelectorAll<HTMLElement>('.receipt-line')[nextPriceFocus.current];
    const source = row?.querySelector<HTMLButtonElement>('.source-link');
    // Historical and pending prices remain readable while Locate is disabled.
    // The final paging button disappears, so keep focus on the revealed amount.
    if (source && !source.disabled) source.focus();
    else row?.focus();
    nextPriceFocus.current = null;
  }, [visiblePriceCount]);

  function focusReview() {
    reviewRegion.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' });
    reviewRegion.current?.focus({ preventScroll: true });
  }
  function openReview() {
    setLocateError(null); failedLocateFocus.current = null;
    if (reviewOpen) focusReview();
    else setReviewOpen(true);
  }
  function cancelReview() {
    if (busy) return;
    setReviewOpen(false);
    (stale ? scanAction.current : primaryAction.current)?.focus();
  }
  function scanFromButton(trigger: HTMLButtonElement) {
    if (busy) return;
    recoveryFocus.current = { requestEpoch: epoch.current + 1, trigger, cancelled: document.activeElement !== trigger };
    void run('scan');
  }
  function changeFromButton(action: 'apply' | 'revert', trigger: HTMLButtonElement) {
    if (busy) return;
    mutationFocus.current = { requestEpoch: epoch.current + 1, trigger, cancelled: document.activeElement !== trigger, result };
    void run(action);
  }
  useEffect(() => {
    const pendingFocus = () => [recoveryFocus.current, mutationFocus.current, locateFocus.current, failedLocateFocus.current, sourceLookupFocus.current, retryFocus.current, exportReveal.current];
    const cancel = (pending: PendingFocus | PendingSourceLookupFocus | PendingRetryFocus) => { pending.cancelled = true; pending.cancelledByScroll = false; };
    const cancelFocus = () => { for (const pending of pendingFocus()) if (pending) cancel(pending); };
    const cancelScrollFocus = () => {
      const scan = recoveryFocus.current;
      // A later scroll cannot renew an intent already cancelled by another action.
      if (scan && (!scan.cancelled || scan.cancelledByScroll)) scan.cancelledByScroll = true;
      for (const pending of [recoveryFocus.current, mutationFocus.current, locateFocus.current, failedLocateFocus.current, sourceLookupFocus.current, retryFocus.current, exportReveal.current]) if (pending) pending.cancelled = true;
    };
    const onFocus = (event: FocusEvent) => {
      readingInputSerial.current += 1;
      // Disabling or removing the initiating button can send native focus to the body.
      for (const pending of pendingFocus()) {
        if (pending && event.target !== pending.trigger && event.target !== document.body && event.target !== document.documentElement) cancel(pending);
      }
    };
    const onPointer = (event: PointerEvent) => {
      readingInputSerial.current += 1;
      for (const pending of pendingFocus()) {
        if (pending && (!(event.target instanceof Node) || !pending.trigger.contains(event.target))) cancel(pending);
      }
    };
    const onExportFocusOut = (event: FocusEvent) => {
      if (exportReveal.current?.trigger === event.target) exportReveal.current.cancelled = true;
    };
    const onKey = (event: KeyboardEvent) => {
      readingInputSerial.current += 1;
      if (event.key === 'Tab') cancelFocus();
      else if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) cancelScrollFocus();
    };
    const onWheel = (event: WheelEvent) => {
      if (event.deltaX !== 0 || event.deltaY !== 0 || event.deltaZ !== 0) { readingInputSerial.current += 1; cancelScrollFocus(); }
    };
    const onVisibility = () => { if (document.hidden) { readingInputSerial.current += 1; cancelFocus(); } };
    const onBlur = () => { readingInputSerial.current += 1; cancelFocus(); };
    document.addEventListener('focusin', onFocus, true);
    document.addEventListener('focusout', onExportFocusOut, true);
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      recoveryFocus.current = null;
      readingPosition.current = null;
      sourceLookupFocus.current = null;
      retryFocus.current = null;
      mutationFocus.current = null;
      locateFocus.current = null;
      failedLocateFocus.current = null;
      exportReveal.current = null;
      document.removeEventListener('focusin', onFocus, true);
      document.removeEventListener('focusout', onExportFocusOut, true);
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('wheel', onWheel, true);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
  useLayoutEffect(() => {
    const pending = readingPosition.current;
    readingPosition.current = null;
    if (!pending) return;
    preserveReadingPosition(pending.position, () => pending.result === result
      && pending.requestEpoch === epoch.current && pending.inputSerial === readingInputSerial.current
      && tabId.current === pending.result.tabId && pending.intent.cancelledByScroll === true);
  }, [result]);
  useEffect(() => {
    const pending = recoveryFocus.current;
    if (!pending || busy) return;
    recoveryFocus.current = null;
    if (pending.cancelled || pending.requestEpoch !== epoch.current) return;
    const focused = document.activeElement;
    if (focused !== pending.trigger && focused !== document.body && focused !== document.documentElement) return;
    (error || stale ? recoveryAction.current ?? scanAction.current : summaryTitle.current ?? scanAction.current)?.focus();
  }, [busy, result, stale, error]);
  useEffect(() => { if (reviewOpen) focusReview(); }, [reviewOpen]);
  useEffect(() => {
    if (busy) return;
    const pending = mutationFocus.current;
    const succeeded = focusAfterMutation.current;
    mutationFocus.current = null;
    focusAfterMutation.current = false;
    const retryOriginal = pending?.failedBeforeDispatch === true && pending.result !== null && pending.result === result && !stale && error !== '';
    if ((!succeeded && !stale && !retryOriginal) || !pending || pending.cancelled || pending.requestEpoch !== epoch.current) return;
    const focused = document.activeElement;
    if (focused !== pending.trigger && focused !== document.body && focused !== document.documentElement) return;
    const target = retryOriginal ? (pending.trigger.isConnected && !pending.trigger.disabled ? pending.trigger : null)
      : stale ? recoveryAction.current ?? scanAction.current
      : primaryAction.current && !primaryAction.current.disabled ? primaryAction.current : summaryTitle.current;
    if (target) {
      target.focus();
      // Native focus can expose the control while clipping its 3px + 3px outline.
      if (document.activeElement === target) revealLocalFeedback(target, target, false, 6);
    }
  }, [busy, result, stale, error]);
  useEffect(() => {
    const pending = sourceLookupFocus.current;
    if (!pending) return;
    if (pending.requestEpoch !== epoch.current) {
      sourceLookupFocus.current = null;
      return;
    }
    const target = tab ? scanAction.current : error ? retryAction.current : null;
    // Keep the intent across the intermediate unavailable-page lookup state.
    if (!target || target.disabled) return;
    sourceLookupFocus.current = null;
    if (pending.cancelled || document.hidden || !document.hasFocus()) return;
    const focused = document.activeElement;
    if (focused !== pending.trigger && focused !== document.body && focused !== document.documentElement) return;
    target.focus();
  }, [tab, error, busy]);
  useEffect(() => {
    const pending = retryFocus.current;
    if (!pending || pending.requestEpoch === null) return;
    if (pending.requestEpoch !== epoch.current) {
      retryFocus.current = null;
      return;
    }
    const target = tab ? scanAction.current : error ? retryAction.current : null;
    if (!target || target.disabled) return;
    retryFocus.current = null;
    if (pending.cancelled || document.hidden || !document.hasFocus()) return;
    const focused = document.activeElement;
    if (focused !== pending.trigger && focused !== document.body && focused !== document.documentElement) return;
    target.focus();
  }, [tab, error]);

  useEffect(() => {
    let disposed = false;
    let ownedRetryFocus: PendingRetryFocus | null = null;
    async function updateTab(recoverReviewFocus = false, retryIntent: PendingRetryFocus | null = null, sourceId = tabId.current) {
      const focused = document.activeElement;
      const review = reviewRegion.current;
      const previousRecovery = sourceLookupFocus.current;
      const request = ++epoch.current;
      // Only this effect's explicit Retry may acquire the actual lookup epoch.
      // Later source events clear that intent instead of transferring it.
      retryFocus.current = ownedRetryFocus = retryIntent;
      if (retryIntent) retryIntent.requestEpoch = request;
      sourceLookupFocus.current = null;
      if (recoverReviewFocus && !previousRecovery?.cancelled && !document.hidden && document.hasFocus()) {
        if (focused instanceof HTMLElement && review && !review.hidden && review.contains(focused)) {
          sourceLookupFocus.current = { requestEpoch: request, trigger: focused, cancelled: false };
        } else if (previousRecovery?.requestEpoch === request - 1 && sourceId === tabId.current
          && (focused === document.body || focused === document.documentElement)) {
          // A prior source event removed the focused review. Preserve only its
          // still-current attention intent when the same source changes again.
          sourceLookupFocus.current = { ...previousRecovery, requestEpoch: request };
        }
      }
      setBusy(false);
      setResult(null);
      setBefore(null);
      setError('');
      setExportError('');
      setExportNotice('');
      exportReveal.current = null;
      exportAttempt.current = 0;
      setNotice('');
      setLocatedId(null);
      setLocateError(null); failedLocateFocus.current = null;
      setFilter('all');
      setVisibleCount(PAGE_SIZE);
      setVisiblePriceCount(PRICE_PAGE_SIZE);
      setSelection([]);
      setReviewOpen(false);
      focusAfterMutation.current = false;
      mutationFocus.current = null;
      recoveryFocus.current = null;
      locateFocus.current = null;
      setStale(false);
      setOperation(undefined);
      setRemovedExtras([]);
      setTab(null);
      // The UI is unavailable during lookup, but later events for this source
      // must still invalidate its pending snapshot. Activation supplies its new ID.
      tabId.current = sourceId;
      try {
        const statusBeforeLookup = tabStatusUpdate.current;
        const next = await beforeDeadline(activeTab(), Date.now() + 15000);
        if (!disposed && request === epoch.current) {
          tabId.current = next.id;
          tabWindowId.current = next.windowId ?? null;
          setTab(withLatestTabStatus(next, statusBeforeLookup, tabStatusUpdate.current));
        }
      } catch (failure) {
        if (!disposed && request === epoch.current) setError(friendlyError(failure));
      }
    }
    const onActivated = (activeInfo: chrome.tabs.TabActiveInfo) => {
      if (retryFocus.current) retryFocus.current.cancelled = true;
      if (sourceLookupFocus.current) sourceLookupFocus.current.cancelled = true;
      if (recoveryFocus.current) { recoveryFocus.current.cancelled = true; recoveryFocus.current.cancelledByScroll = false; }
      if (mutationFocus.current) mutationFocus.current.cancelled = true;
      if (failedLocateFocus.current) failedLocateFocus.current.cancelled = true;
      if (exportReveal.current) exportReveal.current.cancelled = true;
      const locating = locateFocus.current;
      if (locating && (!locating.activating || activeInfo.tabId !== locating.targetTabId)) locating.cancelled = true;
      if (boundToPage) return;
      if (tabWindowId.current !== null && (activeInfo.windowId !== tabWindowId.current || activeInfo.tabId === tabId.current)) return;
      // Invalidate synchronously before any outstanding source lookup can
      // authorize a mutation. Unknown window identity must fail closed too.
      void updateTab(false, null, activeInfo.tabId);
    };
    const onUpdated = (id: number, change: chrome.tabs.TabChangeInfo) => {
      const hasStatus = Object.hasOwn(change, 'status');
      const status = change.status === 'loading' || change.status === 'complete' ? change.status : undefined;
      if (hasStatus && (tabId.current === null || id === tabId.current)) {
        tabStatusUpdate.current = { id, status };
      }
      if (id !== tabId.current) return;
      if (change.status === 'loading' || change.url) void updateTab(true);
      else if (hasStatus || typeof change.title === 'string') {
        // Navigation can expose the URL as its temporary title. A later title
        // update is metadata only; it must not discard a review or its consent.
        setTab(current => current?.id === id ? { ...current,
          ...(typeof change.title === 'string' ? { title: change.title || 'Selected page' } : {}),
          ...(hasStatus ? { status } : {}) } : current);
      }
    };
    const onRemoved = (id: number) => { if (id === tabId.current) void updateTab(true); };
    chrome.tabs.onActivated.addListener(onActivated);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);
    const retryIntent = retryFocus.current;
    void updateTab(false, retryIntent?.requestEpoch === null ? retryIntent : null);
    return () => {
      disposed = true;
      epoch.current += 1;
      // A new click may already have queued the next effect's unbound intent.
      if (retryFocus.current === ownedRetryFocus) retryFocus.current = null;
      chrome.tabs.onActivated.removeListener(onActivated);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
    };
  }, [boundToPage, lookupRetry]);

  async function run(action: GuardAction, clearviewId?: string, context?: { commitmentId: string }) {
    if (busy) return;
    readingPosition.current = null;
    const requestEpoch = ++epoch.current;
    const deadline = Date.now() + 15000;
    setBusy(true);
    setError('');
    setExportError('');
    setExportNotice('');
    exportReveal.current = null;
    setNotice('');
    setLocatedId(null);
    setLocateError(null); failedLocateFocus.current = null;
    let recoverableLocateFailure = false;
    let mutationDispatched = false;
    let scanDispatched = false;
    let knownStaleFailure = false;
    try {
      const statusBeforeLookup = tabStatusUpdate.current;
      const current = await beforeDeadline(activeTab(), deadline);
      if (requestEpoch !== epoch.current) return;
      if (action !== 'scan' && (!result || current.id !== result.tabId || current.url !== result.url)) {
        setResult(null);
        setBefore(null);
        throw new Error('The inspected page changed. Scan this page before applying changes.');
      }
      if (!current.url) {
        throw new Error(pageAccessError);
      }
      if (!/^https?:\/\//i.test(current.url)) {
        throw new Error('Open a regular http or https webpage and click the ClearView toolbar icon on that tab. Browser pages cannot be audited.');
      }
      tabId.current = current.id;
      tabWindowId.current = current.windowId ?? null;
      setTab(withLatestTabStatus(current, statusBeforeLookup, tabStatusUpdate.current));
      if (action === 'scan') {
        await beforeDeadline(chrome.scripting.executeScript({ target: { tabId: current.id }, files: ['contentScript.js'], injectImmediately: true }), deadline);
      }
      if (requestEpoch !== epoch.current) return;
      const message: GuardRequest = { source: 'clearview-panel', action, documentToken: result?.documentToken, reportId: result?.reportId, clearviewId, ...(action === 'apply' ? { findingIds: selection } : {}) };
      // Once sent, a lost response cannot establish that the page stayed unchanged.
      mutationDispatched = action === 'apply' || action === 'revert';
      scanDispatched = action === 'scan';
      const response = await beforeDeadline(chrome.tabs.sendMessage<GuardRequest, GuardResponse>(current.id, message), deadline);
      if (requestEpoch !== epoch.current) return;
      const statusBeforeConfirmation = tabStatusUpdate.current;
      const confirmed = await beforeDeadline(activeTab(), deadline);
      if (requestEpoch !== epoch.current) return;
      if (confirmed.id !== current.id) {
        if (mutationFocus.current?.requestEpoch === requestEpoch) mutationFocus.current.cancelled = true;
        if (mutationDispatched) throw new Error('The inspected tab changed before ClearView could confirm the result.');
        if (recoveryFocus.current?.requestEpoch === requestEpoch) recoveryFocus.current.cancelled = true;
        if (action === 'scan') throw new Error('The inspected tab changed before ClearView could confirm the scan.');
        return;
      }
      if (!response || typeof response !== 'object' || typeof response.ok !== 'boolean') throw new Error('ClearView received an invalid page response. Scan again.');
      if (!response.ok) {
        if (response.code === 'STALE_REPORT' || response.code === 'PAGE_CHANGED' || response.code === 'PAGE_NOT_READY') {
          knownStaleFailure = true;
          setStale(true);
          // The stale source action becomes disabled. Carry only its existing,
          // cancellable focus intent to the explicit recovery action.
          if (action === 'locate' && locateFocus.current?.requestEpoch === requestEpoch) recoveryFocus.current = locateFocus.current;
        } else recoverableLocateFailure = action === 'locate';
        throw new Error(response.error);
      }
      if (confirmed.url !== response.url) {
        setResult(null);
        setBefore(null);
        throw new Error('The page navigated during this operation. Scan this page again.');
      }
      if (!Array.isArray(response.report?.findings) || !Array.isArray(response.report.financialCommitments)) throw new Error('The page report is incomplete. Scan again.');
      const nextResult: ReportState = { tabId: current.id, documentToken: response.documentToken, reportId: response.reportId, url: response.url, report: response.report, pageLoading: response.pageLoading === true, selectedMonthlyOptionIds: response.selectedMonthlyOptionIds ?? [] };
      const scanIntent = recoveryFocus.current;
      // A response may replace status text above the reader. Preserve one unchanged
      // reading anchor only after deliberate scrolling on this exact source document.
      if (action === 'scan' && result && scanIntent?.requestEpoch === requestEpoch && scanIntent.cancelledByScroll
        && result.tabId === current.id && current.id === confirmed.id
        && result.url === current.url && current.url === confirmed.url && confirmed.url === response.url
        && result.documentToken === response.documentToken && panelContent.current) {
        const inputSerial = readingInputSerial.current;
        const position = captureReadingPosition(panelContent.current);
        if (position && inputSerial === readingInputSerial.current) readingPosition.current = { position, result: nextResult, intent: scanIntent, requestEpoch, inputSerial };
      }
      if (action === 'apply' && report && response.operation?.action === 'apply' && response.operation.applied > 0) setBefore(report.summary);
      setRemovedExtras(response.report.financialCommitments.filter(item => response.removedMonthlyOptionIds?.includes(item.id)));
      if (action === 'revert' || !response.report.safeModeActive) setBefore(null);
      setResult(nextResult);
      if (action !== 'locate') {
        const sameDocumentScan = action === 'scan' && result !== null
          && result.tabId === current.id && current.id === confirmed.id
          && result.url === current.url && current.url === confirmed.url && confirmed.url === response.url
          && result.documentToken === response.documentToken;
        // Keep the reader's expanded lists on this document. Each fresh report
        // still resets the review and requires new consent for financial changes.
        if (!sameDocumentScan) {
          setVisibleCount(PAGE_SIZE);
          setVisiblePriceCount(PRICE_PAGE_SIZE);
        }
        setSelection(defaultSelection(response.report));
        setReviewOpen(false);
        focusAfterMutation.current = action === 'apply' || action === 'revert';
        setStale(false);
        setOperation(response.operation);
      }
      setTab(withLatestTabStatus({ ...current, status: confirmed.status, title: response.title || current.title, url: response.url }, statusBeforeConfirmation, tabStatusUpdate.current));
      if (action === 'locate') {
        setLocatedId(clearviewId ?? null);
        const selectedCharge = context && response.report.financialCommitments.find(item => item.id === context.commitmentId && item.clearviewId === clearviewId);
        const source = selectedCharge?.label || response.report.financialCommitments.find(item => item.clearviewId === clearviewId)?.label
          || response.report.findings.find(item => item.clearviewId === clearviewId)?.evidenceText
          || 'the selected finding';
        const locatedNotice = `Matching source found: ${source}. No fees or choices changed. ${boundToPage ? `Select the ${hostname(current.url)} tab if it does not open automatically. ` : ''}The location confirmation stays beside this source in the report.`;
        setNotice(locatedNotice);
        if (boundToPage) {
          const pending = locateFocus.current;
          const mayReveal = () => pending !== null && locateFocus.current === pending && !pending.cancelled && requestEpoch === epoch.current;
          if (pending && mayReveal()) {
            pending.activating = true;
            try {
              const activated = await beforeDeadline(chrome.tabs.update(current.id, { active: true }), deadline);
              if (!mayReveal()) return;
              if (activated?.id === current.id && typeof activated.url === 'string' && activated.url !== response.url) {
                setStale(true);
                setLocatedId(null);
                setNotice('The source page changed after it was located. Scan this page again before using this report.');
                return;
              }
              // Use the activation result, since the source may have moved to
              // another window after the earlier page lookup.
              if (activated?.id !== current.id || activated.url !== response.url || !Number.isInteger(activated.windowId) || activated.windowId < 0 || typeof chrome.windows?.update !== 'function') throw new Error('Source window is unavailable.');
              await beforeDeadline(chrome.windows.update(activated.windowId, { focused: true }), deadline);
            } catch {
              // Finding the source succeeded. A reveal failure must not turn
              // that result or the existing repair state into a page failure.
              if (mayReveal()) setNotice(`${locatedNotice} ClearView could not bring its window forward. Select the ${hostname(current.url)} tab in its Chrome window.`);
            }
          }
        }
      } else {
        const completedNotice = operationNotice(response.operation) || (action === 'scan'
          ? 'Scan complete. Scanning did not apply changes.'
          : `ClearView could not confirm what ${action === 'apply' ? 'Apply' : 'Restore'} changed. Check the page and scan again before making another change.`);
        setNotice(action === 'scan' && response.pageLoading === true ? `${completedNotice} ${PAGE_LOADING_NOTE}` : completedNotice);
      }
    } catch (failure) {
      if (requestEpoch === epoch.current) {
        if (failure instanceof PageRequestTimeout) {
          setStale(true);
          setError(`The page did not respond within 15 seconds. ${action === 'apply' || action === 'revert' ? 'A change may still be finishing. ' : ''}Scan the page again to check its current state before making another change.`);
        } else {
          const pending = locateFocus.current;
          if (mutationDispatched && !knownStaleFailure) {
            setStale(true);
            setError(`ClearView could not confirm the result. The page may have changed. Scan the page again before applying or restoring changes. ${friendlyError(failure)}`);
          } else if (scanDispatched && !knownStaleFailure) {
            // Scan can replace the content script's accepted report before its reply
            // reaches this panel. A failed dispatched Scan cannot renew old consent.
            setStale(true);
            setError(`ClearView could not confirm the scan. Any previous results may be out of date. Scan the page again before applying or restoring changes. ${friendlyError(failure)}`);
          } else if (recoverableLocateFailure && result && pending?.requestEpoch === requestEpoch && pending.trigger.isConnected) {
            failedLocateFocus.current = pending;
            setLocateError({ message: friendlyError(failure), pending, result });
          } else {
            const pendingMutation = mutationFocus.current;
            // Only a known failure before dispatch may restore the original action's focus.
            if (!mutationDispatched && (action === 'apply' || action === 'revert') && pendingMutation?.requestEpoch === requestEpoch) pendingMutation.failedBeforeDispatch = true;
            setError(friendlyError(failure));
          }
        }
      }
    } finally {
      if (locateFocus.current?.requestEpoch === requestEpoch) locateFocus.current = null;
      if (requestEpoch === epoch.current) setBusy(false);
    }
  }

  const locate: LocateSource = (id, trigger, context) => {
    if (busy || !result) return;
    locateFocus.current = { requestEpoch: epoch.current + 1, trigger, cancelled: document.activeElement !== trigger, targetTabId: result.tabId, activating: false };
    void run('locate', id, context);
  };
  function downloadReport(trigger: HTMLButtonElement) {
    if (!result) return;
    setLocateError(null); failedLocateFocus.current = null;
    const attempt = ++exportAttempt.current;
    const pending = { requestEpoch: epoch.current, trigger, result, attempt, message: '',
      cancelled: document.hidden || !document.hasFocus() || document.activeElement !== trigger };
    exportReveal.current = pending;
    setExportError('');
    setExportNotice('');
    setNotice('');
    try {
      const data = createAuditExport(result.report, { sourceLabel: hostname(result.url), sourceKind: 'extension', origin: result.url });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `clearview-report-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      pending.message = `JSON report prepared. Check your browser’s downloads. Export attempt ${attempt}.`;
      setExportNotice(pending.message);
    } catch (failure) {
      pending.message = `JSON export failed. ${friendlyError(failure)} Try exporting the report again. Export attempt ${attempt}.`;
      setExportError(pending.message);
    }
  }
  const choose = (id: string, checked: boolean) => setSelection(current => checked ? [...new Set([...current, id])] : current.filter(item => item !== id));
  const matching = report?.findings.filter(item => filter === 'all' || (filter === 'money' ? item.category !== 'accessibility' : item.category === 'accessibility' || item.ruleId === 'DP-002')) ?? [];
  const groups = [...new Set(matching.map(item => item.ruleId))]
    .sort((a, b) => (findingGroups[a]?.order ?? 99) - (findingGroups[b]?.order ?? 99))
    .map(ruleId => ({ ruleId, title: findingGroups[ruleId]?.title ?? 'Other items to review', items: matching.filter(item => item.ruleId === ruleId) }));
  const visibleIds = new Set(groups.flatMap(group => group.items).slice(0, visibleCount).map(item => item.id));
  const shownCount = Math.min(visibleCount, matching.length);
  const nextCount = Math.min(PAGE_SIZE, matching.length - shownCount);
  const repairable = report?.findings.filter(item => item.isAutoRepairable) ?? [];
  const included = report?.financialCommitments.filter(item => item.includedInTotals) ?? [];
  const unlinked = report?.financialCommitments.filter(item => item.exclusionReason === AMBIGUOUS_PRICE_CHOICE_REASON).length ?? 0;
  const excluded = report?.financialCommitments.filter(item => !item.includedInTotals && !removedExtras.some(removed => removed.id === item.id)) ?? [];

  const moneyTraps = report?.findings.filter(item => item.category !== 'accessibility').length ?? 0;
  const accessBarriers = report?.findings.filter(item => item.category === 'accessibility').length ?? 0;
  const currentExtras = report?.financialCommitments.filter(item => result?.selectedMonthlyOptionIds.includes(item.id)) ?? [];
  const extraMonthly = currentExtras.reduce((cents, item) => cents + Math.round(item.numericValue * 100), 0) / 100;
  const removedMonthly = removedExtras.reduce((cents, item) => cents + Math.round(item.numericValue * 100), 0) / 100;
  const fullApply = report?.repairState === 'active' && report.repairSummary.skipped === 0 && report.repairSummary.conflicted === 0;
  const completeApplyResult = !stale && operation?.action === 'apply' && fullApply && operation.applied > 0 && operation.appliedNodes > 0 && operation.skipped === 0 && operation.conflicted === 0;
  const sourceHint = boundToPage ? `Select the ${hostname(tab?.url)} tab if it does not open automatically.` : undefined;
  const scanActionLabel = stale || report ? 'Scan this page again' : boundToPage ? 'Scan this page' : 'Scan active tab';
  const displayedScanLabel = busy ? 'Checking this page…' : !tab ? 'Scan unavailable' : scanActionLabel;
  const loadingHintId = tab?.status === 'loading' && !busy ? 'page-loading-hint' : undefined;
  const hasLoadingAnnouncement = notice.endsWith(` ${PAGE_LOADING_NOTE}`);
  const visibleNotice = hasLoadingAnnouncement ? notice.slice(0, -(PAGE_LOADING_NOTE.length + 1)) : notice;

  return <div className="panel">
    <header className="brand"><div className="brand-mark"><ClearViewMark /></div><h1>ClearView Assistant</h1></header>
    <main ref={panelContent}>
      <section className="page-context" aria-label="Current page"><strong title={tab?.title}>{tab?.title || (error ? 'Page unavailable' : boundToPage ? 'Finding the original page…' : 'Finding your active tab…')}</strong><span className="host"><LockKeyhole size={16} aria-hidden="true" />{tab && !tab.url ? 'Page address unavailable' : hostname(tab?.url)}</span></section>
      {tab && !tab.url && !error && <p className="page-access-help source-return-help">{pageAccessHelp}</p>}
      {boundToPage && !popup && <p className="source-return-help">This inspector stays with {tab?.url ? hostname(tab.url) : 'the page where you opened ClearView'}. Find on Page brings its tab forward when possible. To inspect another page, click its ClearView toolbar icon.</p>}
      {popup && <p className="popup-help">This inspector closes when you return to the page. Reopen ClearView and scan to continue or restore changes.</p>}
      <button ref={scanAction} className="scan-button" disabled={busy || !tab} aria-describedby={loadingHintId} onClick={event => scanFromButton(event.currentTarget)}><ScanLine size={20} aria-hidden="true" />{displayedScanLabel}{report && !busy && <RefreshCw size={16} aria-hidden="true" />}</button>
      {loadingHintId && <p id={loadingHintId} className="page-loading-hint source-return-help">This page is still loading. Wait for it to finish for a more complete scan.</p>}
      <details className="how-to-help">
        <summary>How to use ClearView</summary>
        <div className="help-content">
          <p className="help-source">{popup ? 'This popup checks the page where you clicked ClearView. It closes when you return to that page. Reopen ClearView there and scan again to continue or restore changes.' : boundToPage ? 'This inspector checks the original page shown above, even when another tab is active. After finding a source, return to this ClearView tab to continue. To check another page, click its ClearView toolbar icon.' : 'This side panel checks your active webpage. To check another page, switch to it and click its ClearView toolbar icon. Scan that page before making changes.'}</p>
          <ol>
            <li>{busy ? <><strong>Checking this page…</strong> Wait for the result before starting another scan.</> : <><strong>{scanActionLabel}.</strong> Read the identified charges and possible issues. Scanning does not apply suggested changes.</>}</li>
            <li><strong>Find on Page.</strong> Locate and highlight the source. This does not change a charge or choice.</li>
            <li><strong>Review Suggested Changes.</strong> When supported changes are available, open the review and choose what you want. Opening the review or selecting a checkbox does not change the page. Options to uncheck extras start unselected. Cancel Review returns to the overview without applying your choices.</li>
            <li><strong>Apply Selected Changes.</strong> This separate action changes the supported items you selected on this page. Check the result and the website’s final bill.</li>
            <li><strong>Restore Original Page.</strong> After changes are applied, use Restore to undo changes ClearView made when they still match. It keeps later page changes.</li>
          </ol>
          <p>ClearView does not upload page content. The website can respond to a changed checkbox. A repaired button still runs the website’s action when you activate it. Check the result before continuing. Unchecking an extra here does not cancel a subscription.</p>
          <p>Downloaded reports can contain visible page text; review them before sharing.</p>
          <div className="help-install">
            <a className="install-guide-link" href="https://clearview-brown.vercel.app/?view=install&setup=update" target="_blank" rel="noopener noreferrer" aria-describedby="install-guide-new-tab">Install or update ClearView</a>
            <p><span id="install-guide-new-tab">Opens in a new tab.</span> Downloading alone does not update an unpacked extension. The guide explains how to replace its files and reload it.</p>
          </div>
          <p className="installed-build">Installed build <span data-testid="installed-build-id">{installedBuild() ?? 'unavailable'}</span></p>
        </div>
      </details>
      {report && <p className="scan-snapshot"><strong>Scanned at <time dateTime={report.timestamp}>{new Date(report.timestamp).toLocaleTimeString()}</time>.</strong> {stale ? 'Scan again before using these results. The page’s current state is unknown.' : 'Scan again if the page changes.'}</p>}
      {report && result?.pageLoading && <p className="scan-snapshot loading-snapshot">{PAGE_LOADING_NOTE}</p>}
      {error && <div className="error" role="alert" aria-atomic="true"><AlertTriangle size={21} aria-hidden="true" /><div><p>{error}</p>{!tab && <button ref={retryAction} className="retry-page" onClick={event => { retryFocus.current = { requestEpoch: null, trigger: event.currentTarget, cancelled: document.hidden || !document.hasFocus() || document.activeElement !== event.currentTarget }; setLookupRetry(current => current + 1); }}>Try finding page again</button>}</div></div>}
      <p className="notice" role="status" aria-live="polite" aria-atomic="true">{visibleNotice}{hasLoadingAnnouncement && <span className="sr-only"> {PAGE_LOADING_NOTE}</span>}</p>
      {!report && !error && <section className="intro card"><ShieldCheck size={30} aria-hidden="true" />
        <h2>{!tab ? 'Finding a page…' : 'Start with a scan.'}</h2>
        <p>{!tab ? <>Wait while ClearView finds the page. Scan is not available yet.</> : busy ? <>ClearView is checking this page. Wait for the result before starting another scan.</> : <>Select <strong>{scanActionLabel}</strong> above to check identified charges, selected extras, and possible reading or control issues.</>}</p>
        <p>Scanning does not apply suggested changes. You review the source and choose what to apply.</p><p>Page analysis runs on your device.</p>
      </section>}
      {report && <>
        <section className={`summary-card card ${report.safeModeActive && !stale ? 'applied' : ''}`} aria-labelledby="summary-title">
          <div className="summary-heading">{stale ? <AlertTriangle size={26} aria-hidden="true" /> : report.safeModeActive ? <Check size={26} aria-hidden="true" /> : <ShieldCheck size={26} aria-hidden="true" />}
          <h2 ref={summaryTitle} id="summary-title" tabIndex={-1}>{stale ? 'Previous scan — rescan needed' : fullApply ? 'Your selected changes were applied' : report.safeModeActive ? 'Some selected changes were applied' : report.findings.length ? `${report.findings.length} possible ${report.findings.length === 1 ? 'issue' : 'issues'} to review` : 'No issues found in these checks'}</h2></div>
          {stale ? <p>Last scan recorded {report.repairSummary.nodes} repaired page {report.repairSummary.nodes === 1 ? 'item' : 'items'}. Their current state is unknown. Scan again before relying on this report. These changes do not make the entire page safe or certified.</p> : report.safeModeActive ? <p className="repair-summary">At the last scan, <span className="repair-count"><strong>{report.repairSummary.nodes}</strong>{' '}<span>page {report.repairSummary.nodes === 1 ? 'item had' : 'items had'} ClearView changes.</span></span> These changes do not make the entire page safe or certified.</p> : <p>{report.findings.length ? 'These checks can miss problems. Check the page before choosing changes.' : 'These limited checks did not identify an issue. Other issues may still be present. ClearView cannot certify that a page is safe or accessible.'}</p>}
          {removedExtras.length > 0 && <p className="extra-summary"><strong>{money(removedMonthly)}/month</strong>{stale ? ' in extras recorded as unchecked at the last scan.' : ' in selected extras unchecked on this page.'} Check the site’s final checkout summary for the amount due now and recurring charges. This does not cancel a subscription.</p>}
          {stale && !report.safeModeActive && repairable.length > 0 && <p className="first-step"><strong>Next step:</strong> Scan again to refresh these findings before reviewing changes.</p>}
          {stale ? <button ref={recoveryAction} className="scan-button recovery-scan" disabled={busy || !tab} onClick={event => scanFromButton(event.currentTarget)}><ScanLine size={20} aria-hidden="true" />{displayedScanLabel}</button> : <button ref={primaryAction} className={`safe-button ${report.safeModeActive && !stale ? 'active' : ''}`} aria-expanded={report.safeModeActive ? undefined : reviewOpen} aria-controls={report.safeModeActive ? undefined : 'change-review'} disabled={busy || stale || (!report.safeModeActive && repairable.length === 0)} onClick={event => { if (report.safeModeActive) changeFromButton('revert', event.currentTarget); else openReview(); }}>{report.safeModeActive ? <RotateCcw size={21} aria-hidden="true" /> : <ShieldCheck size={21} aria-hidden="true" />}<span>{report.safeModeActive ? 'Restore Original Page' : 'Review Suggested Changes'}</span></button>}
          <p className="action-scope">{stale ? 'Scan again before applying or restoring changes. Later conflicting changes are preserved.' : report.safeModeActive ? 'Restore undoes changes ClearView made when they still match. It keeps later page changes.' : repairable.length === 0 ? 'No supported local changes in this report. Check the page and final terms yourself.' : 'Opening the review does not change the page.'}</p>
          {report.findings.length > 0 && <>
            {(stale || report.safeModeActive) && <p id="summary-issues-label" className="summary-issues-label">{stale ? 'Possible issues at the last scan' : 'Remaining possible issues'}</p>}
            <dl className={`review-summary ${report.safeModeActive && !stale ? 'remaining-summary' : ''}`} aria-labelledby={stale || report.safeModeActive ? 'summary-issues-label' : undefined}><div><dt>Charges &amp; choices</dt><dd>{moneyTraps}</dd></div><div><dt>Reading &amp; controls</dt><dd>{accessBarriers}</dd></div></dl>
          </>}
          {!report.safeModeActive && currentExtras.length > 0 && <p className="extra-summary"><strong>{money(extraMonthly)}/month</strong>{stale ? ' in extras recorded as selected at the last scan. Included in the last-scanned monthly total below.' : ' in extras selected on the website. Included in the monthly total below.'}</p>}
          {report.safeModeActive && <>
            <p className="nonvisual-outcome">{stale ? 'Some earlier changes may not be visible. Scan again before checking keyboard access and screen-reader field names.' : 'Some changes may not be visible. Check keyboard access and screen-reader field names before relying on them.'}</p>
            <details className="nonvisual-details"><summary>How to check label and keyboard changes</summary><p>Use Tab to check that you can reach the changed controls. Read the field names with your screen reader and check that each name describes the field correctly. Activate a control only when you intend to perform its action.</p></details>
          </>}
        </section>
        {(report.repairState === 'expired' || report.repairState === 'partial') && <p className="session-warning" role="status">{stale ? `${report.repairState === 'expired' ? 'At the last scan, the site had changed the recorded repairs.' : 'At the last scan, some recorded repairs had changed or disappeared.'} Scan again before applying or restoring changes.` : report.repairState === 'expired' ? 'The site changed the recorded repairs. Review the current findings before choosing new changes.' : 'Some recorded repairs changed or disappeared. Restore the remaining changes before choosing a new set.'}</p>}
        {operation && !completeApplyResult && <p className="operation-result">{stale && <><strong>Previous operation.</strong> These counts describe an earlier operation. Scan again to check the page’s current state. </>}{operationNotice(operation)}</p>}
        <section className="receipt card" aria-labelledby="receipt-title">
          <div className="section-title"><Receipt size={23} aria-hidden="true" /><h2 id="receipt-title">{stale ? 'Last-Scanned Amounts' : 'Charges We Could Identify'}</h2></div>
          {unlinked > 0 && <p className="receipt-association-note"><strong>{unlinked} {unlinked === 1 ? 'price' : 'prices'} could not be linked to a choice{stale ? ' at the last scan' : ''}.</strong> {unlinked === 1 ? 'It is' : 'They are'} not included in the totals.</p>}
          <p className="receipt-scope">{stale ? 'Amounts and choices from the last scan, not a current or verified bill. Some prices may be missing. Only fixed US-dollar charges identified then are counted. Scan again before relying on these amounts.' : 'Amounts found on this page, not a verified bill. Some prices may be missing. Only current fixed US-dollar charges enter the totals.'}</p>
          <p className="locate-help">{locateExplanation}</p>
          {included.length > 0 && <dl className="totals"><div><dt>{stale ? 'One-time · last scan' : 'One-time · identified'}</dt><dd><strong><TotalAmount value={report.summary.totalImmediateDue} /></strong></dd></div><div><dt>{stale ? 'Monthly · last scan' : 'Monthly · identified'}</dt><dd><strong><TotalAmount value={report.summary.totalRecurringMonthly} /></strong></dd></div></dl>}
          {included.length ? <ul>{included.map(item => <ReceiptLine key={item.id} item={item} locate={locate} busy={busy || stale} located={locatedId === item.clearviewId} sourceHint={sourceHint} historical={stale} locateError={currentLocateError} errorMessage={errorMessage} />)}</ul> : <p className="empty-line"><strong>{stale ? 'No fixed US-dollar charges identified in the last scan.' : 'No current fixed US-dollar charges identified.'}</strong> This does not mean the page is free.{excluded.length > 0 && ' Other amounts appear below with the reason they were left out of the totals.'}</p>}
          {removedExtras.length > 0 && <ul className="removed-extras">{removedExtras.map(item => <ReceiptLine key={item.id} item={item} locate={locate} busy={busy || stale} located={locatedId === item.clearviewId} sourceHint={sourceHint} historical={stale} locateError={currentLocateError} errorMessage={errorMessage} removed />)}</ul>}
          {excluded.length > 0 && <section className="other-prices" aria-labelledby="other-prices-title">
            <h3 id="other-prices-title">{stale ? 'Other amounts from the last scan' : 'Other amounts on this page'} <span className="group-count">{excluded.length}</span></h3>
            <p>Not included in these totals.</p>
            <ul ref={otherPriceList}>{excluded.slice(0, visiblePriceCount).map(item => <ReceiptLine key={item.id} item={item} locate={locate} busy={busy || stale} located={locatedId === item.clearviewId} sourceHint={sourceHint} historical={stale} locateError={currentLocateError} errorMessage={errorMessage} />)}</ul>
            {excluded.length > PRICE_PAGE_SIZE && <p className="price-count" aria-live="polite">Showing {Math.min(visiblePriceCount, excluded.length)} of {excluded.length} amounts</p>}
            {excluded.length > visiblePriceCount && <button className="show-more show-more-prices" onClick={() => { nextPriceFocus.current = visiblePriceCount; setVisiblePriceCount(current => current + PRICE_PAGE_SIZE); }}>Show next {Math.min(PRICE_PAGE_SIZE, excluded.length - visiblePriceCount)} {excluded.length - visiblePriceCount === 1 ? 'amount' : 'amounts'}</button>}
          </section>}
          <p className="receipt-checkout">{checkoutCheck}</p>
        </section>
        {!report.safeModeActive && <section ref={reviewRegion} id="change-review" hidden={!reviewOpen} tabIndex={-1} className="repair-preview card" aria-labelledby="repair-title"><h2 id="repair-title">{stale ? 'Previous review — rescan needed' : 'Review suggested changes'}</h2><p className="selection-explanation">{stale ? <><strong>This review is from the last scan.</strong> The earlier selection is shown below. It does not confirm which changes were applied. Scan again before choosing changes.</> : <><strong>Nothing applied yet from this review.</strong> A checked box selects a proposed change. It does not mean the change is already applied. Use Apply Selected Changes to make the selected changes.</>}</p><p>Read each choice before applying. Issue filters do not change this selection. Optional extras are not selected by default.</p>{[{ financial: false, title: 'Make the page easier to read and use' }, { financial: true, title: 'Optional extras — your choice' }].map(group => {
          const choices = repairable.filter(item => (item.ruleId === 'DP-001') === group.financial);
          return choices.length > 0 && <fieldset key={group.title} disabled={busy || stale}><legend>{group.title}</legend>{group.financial && <p>Check a change only if you want to uncheck that option on the page.</p>}<RepairChoices choices={choices} selection={selection} choose={choose} /></fieldset>;
        })}<p>{stale && 'Earlier selection: '}{selection.length} {selection.length === 1 ? 'change selected' : 'changes selected'}.{stale && ' Scan again to confirm the page’s state.'}</p><button className="apply-button" disabled={busy || stale || selection.length === 0} onClick={event => changeFromButton('apply', event.currentTarget)}><Check size={21} aria-hidden="true" />Apply Selected Changes</button><button className="cancel-review" disabled={busy} onClick={cancelReview}>{stale ? 'Close Review' : 'Cancel Review'}</button></section>}
        <section className="audit" aria-labelledby="audit-title">
          <div className="section-title"><ShieldAlert size={23} aria-hidden="true" /><h2 id="audit-title">{stale ? 'Issues from the last scan' : 'Issues to review'}</h2><span className="count">{report.findings.length}</span></div>
          <div className="filters" aria-label="Filter issues">{filters.map(item => <button key={item.value} data-filter={item.value} aria-pressed={filter === item.value} onClick={() => { setFilter(item.value); setVisibleCount(PAGE_SIZE); }}>{item.label}</button>)}</div>
          <p className="finding-count" role="status" aria-live="polite" aria-atomic="true">Showing {shownCount} of {matching.length} {matching.length === 1 ? 'issue' : 'issues'}</p>
          {matching.length > 0 && <p className="finding-guidance">{locateExplanation}</p>}
          <div ref={findingList} className="finding-list">
            {groups.map(group => {
              const shown = group.items.filter(item => visibleIds.has(item.id));
              return shown.length > 0 && <section className="finding-group" key={group.ruleId} aria-labelledby={`group-${group.ruleId}`}>
                <div className="finding-group-heading"><h3 id={`group-${group.ruleId}`}>{group.title}</h3><span className="group-count" aria-label={`${group.items.length} ${group.items.length === 1 ? 'issue' : 'issues'} in this group`}>{group.items.length}</span></div>
                {shown.map(finding => <Finding key={finding.id} finding={finding} locate={locate} busy={busy || stale} located={locatedId === finding.clearviewId} sourceHint={sourceHint} historical={stale} locateError={currentLocateError} errorMessage={errorMessage} />)}
              </section>;
            })}
            {!matching.length && <div className="empty card"><Info size={25} aria-hidden="true" /><p>No matching issues in this view.</p><span>{report.findings.length ? 'Choose All issues to return to the full review. ' : ''}Other issues may still be present on the page.</span></div>}
          </div>
          {nextCount > 0 && <button className="show-more show-more-findings" onClick={() => { nextFindingFocus.current = shownCount; setVisibleCount(current => current + PAGE_SIZE); }}>Show next {nextCount} {nextCount === 1 ? 'issue' : 'issues'}</button>}
        </section>
        <details className="score-details card"><summary>{stale ? 'View last-scanned check scores' : 'View automated check scores'}</summary><section className="scores" aria-label={stale ? 'Last-scanned page scores' : 'Page scores'}><Score label="Trust checks" value={report.summary.trustScore} before={before?.trustScore} /><Score label="Access checks" value={report.summary.accessibilityScore} before={before?.accessibilityScore} /></section><p className="score-note">These heuristic scores are not a safety or accessibility certification.</p></details>
        <div className="report-tools">
          <p className="footnote">{stale ? 'Please rescan this changed page.' : 'Relevant page changes are checked again before applying.'}</p>
          <div ref={exportActions} className="export-actions">
            <div id="export-feedback" className="export-feedback">
              {exportError && <div className="error export-error" role="alert" aria-atomic="true"><AlertTriangle size={21} aria-hidden="true" /><div><p>{exportError}</p></div></div>}
              <p className="notice export-notice" role="status" aria-live="polite" aria-atomic="true">{exportNotice}</p>
            </div>
            <button className="export-button" disabled={busy} aria-describedby={exportError || exportNotice ? 'export-feedback' : undefined} onClick={event => downloadReport(event.currentTarget)}><Download size={19} aria-hidden="true" />{stale ? ' Save last-scanned report JSON' : ' Save report JSON'}</button>
          </div>
        </div>
        <details className="limitations"><summary><Info size={19} aria-hidden="true" /> What this scan can tell you</summary><ul>{report.limitations.map(line => <li key={line}>{line}</li>)}<li>Changes stay on the current page. The site may reject or replace them.</li><li>Restore undoes changes ClearView made when they still match. It keeps later page changes.</li></ul></details>
      </>}
    </main>
    <footer><LockKeyhole size={17} aria-hidden="true" /><span>Private on this device. No account. No uploads.</span></footer>
  </div>;
}
