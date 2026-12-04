import { useLayoutEffect, useRef, useState } from 'react';
import { ShieldCheck, RotateCcw, ArrowRight, Info, LockKeyhole, CircleCheck } from 'lucide-react';
import type { AuditReport, FinancialCommitment } from '@clearview/analyzer';
import { ReceiptCard } from './ReceiptCard';
import { FindingItem } from './FindingItem';
import type { LocateSource, SourceLocateError } from './SourceLocateButton';
const dollars = (amount: number) => amount.toLocaleString('en-US', {style:'currency',currency:'USD'});
const FINDINGS_BATCH_SIZE = 10;

export function GuardPanel({ report, baseline, verifiedRemovals, selectedOptions, onReview, onRevert, onLocate, locateError, readOnly = false, error }: {
  report: AuditReport | null; baseline: AuditReport | null; onReview: () => void; onRevert: () => void;
  onLocate?: LocateSource; locateError?: SourceLocateError | null; readOnly?: boolean; error: string; verifiedRemovals: FinancialCommitment[]; selectedOptions: FinancialCommitment[];
}) {
  const [filter, setFilter] = useState<'all' | 'money' | 'access'>('all');
  const [visibleCount, setVisibleCount] = useState(FINDINGS_BATCH_SIZE);
  const feed = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<{ id: string; trigger: HTMLButtonElement } | null>(null);
  const selectFilter = (next: typeof filter) => {
    if (next === filter) return;
    pendingFocus.current = null;
    setFilter(next);
    setVisibleCount(FINDINGS_BATCH_SIZE);
  };
  const tabs = [['all','All issues'],['money','Charges & choices'],['access','Reading & controls']] as const;
  const active = report?.safeModeActive ?? false;
  const fullApply = report?.repairState === 'active' && report.repairSummary.skipped === 0 && report.repairSummary.conflicted === 0;
  const filtered = report?.findings.filter(item => filter === 'all' || (filter === 'access' ? item.category === 'accessibility' : item.category !== 'accessibility')) ?? [];
  const visible = filtered.slice(0, visibleCount);
  const nextBatch = Math.min(FINDINGS_BATCH_SIZE, filtered.length - visible.length);
  // Only an explicit Show more action owns this focus move. Passive scans make
  // fresh report objects, so they must not reset the batch or replay focus.
  useLayoutEffect(() => {
    const request = pendingFocus.current;
    pendingFocus.current = null;
    if (!request || (document.activeElement !== request.trigger && (request.trigger.isConnected || document.activeElement !== document.body))) return;
    const article = Array.from(feed.current?.querySelectorAll<HTMLElement>('.finding') ?? []).find(item => item.dataset.findingId === request.id);
    const heading = article?.querySelector('h4');
    if (!heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
  }, [visibleCount, filter, report]);
  const repairable = report?.findings.filter(item => item.isAutoRepairable).length ?? 0;
  const money = report?.findings.filter(item => item.category !== 'accessibility').length ?? 0;
  const barriers = report?.findings.filter(item => item.category === 'accessibility').length ?? 0;
  const optionTotal = selectedOptions.reduce((sum,item) => sum + Math.round(item.numericValue * 100),0) / 100;
  const removedTotal = verifiedRemovals.reduce((sum,item) => sum + Math.round(item.numericValue * 100),0) / 100;
  return <aside id="clearview-review" className="guard-column" tabIndex={-1} data-testid="guard-panel" aria-label="ClearView Assistant">
    <div className="pane-heading"><h2><ShieldCheck size={22} aria-hidden="true" />ClearView Assistant</h2>{readOnly && <span className="review-state">Saved report</span>}</div>
    <div className="hud-scroll">
      {readOnly ? <div className="snapshot-notice"><LockKeyhole size={22} aria-hidden="true" /><p>This is a saved report. Open the original page with the extension to check it again or make changes.</p></div> :
      <section className={'protection-card ' + (active ? 'is-protected' : '')} aria-labelledby="page-review-title">
        <div className="protection-heading">{active ? <CircleCheck size={25} aria-hidden="true" /> : <Info size={25} aria-hidden="true" />}<h3 id="page-review-title">{!report ? 'Checking this page…' : active ? fullApply ? 'Your selected changes are applied.' : 'Some selected changes are applied.' : report.findings.length ? `${report.findings.length} possible ${report.findings.length === 1 ? 'issue' : 'issues'} to review` : 'No issues found in these checks'}</h3></div>
        {!active && report && <p>{report.findings.length ? 'These checks flag possible issues. Review the sources before deciding.' : 'These limited checks did not identify an issue. Other issues may still be present.'}</p>}
        {active && <p>{report!.repairSummary.nodes} page {report!.repairSummary.nodes === 1 ? 'element' : 'elements'} changed. {removedTotal > 0 ? `${dollars(removedTotal)}/month in selected extras unchecked on this page.` : 'You can review or restore the changes below.'}</p>}
        <div className="review-action-area"><button data-testid="safe-toggle" className={'safe-toggle ' + (active ? 'active' : '')} onClick={active ? onRevert : onReview} aria-haspopup={active ? undefined : 'dialog'} disabled={!report || Boolean(error) || (!active && !repairable)}>{active ? <RotateCcw size={21} aria-hidden="true" /> : <ShieldCheck size={21} aria-hidden="true" />}<span>{active ? 'Restore Original Page' : 'Review Suggested Changes'}</span></button>
        <p className="safe-control-meta">{active ? 'Restore undoes changes ClearView made when they still match. It keeps later page changes.' : report && repairable === 0 ? 'No supported local changes in this report. Review the sources and the page’s terms.' : 'Only Apply Selected Changes applies the choices in your review.'}</p></div>
        {!active && report && report.findings.length > 0 && <dl className="review-counts" aria-label="Issues by type"><div className="review-count-card"><dt>Charges &amp; choices</dt><dd>{money}</dd></div><div className="review-count-card"><dt>Reading &amp; controls</dt><dd>{barriers}</dd></div></dl>}
        {!active && optionTotal > 0 && <div className="money-at-a-glance"><strong>{dollars(optionTotal)}<span>/month</span></strong><span>in extras selected on the website. Included in the monthly total below.</span></div>}
        {active && report && <>
          <p id="remaining-issues-label">Remaining possible issues</p>
          <dl className="review-counts" aria-labelledby="remaining-issues-label"><div className="review-count-card"><dt>Charges &amp; choices</dt><dd>{money}</dd></div><div className="review-count-card"><dt>Reading &amp; controls</dt><dd>{barriers}</dd></div></dl>
          {report.findings.length === 0 && <p>No issues remain in these limited checks. Other issues may still be present.</p>}
        </>}
        {active && <p className="applied-guidance">Some changes help without changing the appearance. Use Tab to check keyboard access. With a screen reader, check the field names.</p>}
        {report?.repairState === 'partial' && <p className="partial-notice">Some changes no longer match the page or could not be applied. Restore the original page, then check again.</p>}
        {report?.repairState === 'expired' && <p className="partial-notice">The page replaced the changed elements. Review the new content before making changes again.</p>}
        {!!report && (report.repairSummary.skipped > 0 || report.repairSummary.conflicted > 0) && <p className="partial-notice">{report.repairSummary.skipped} changes skipped. {report.repairSummary.conflicted} conflicts need review.</p>}
      </section>}
      {report && <ReceiptCard report={report} baseline={baseline} verifiedRemovals={verifiedRemovals} selectedOptions={selectedOptions} onLocate={onLocate} locateError={locateError} />}
      <section className="audit-section" aria-labelledby="audit-heading"><div className="audit-heading"><h3 id="audit-heading">Issues to review <span aria-live="polite">{report ? filter === 'all' ? report.summary.totalFindings : filtered.length + ' of ' + report.summary.totalFindings : '—'}</span></h3></div>
        <div className="filter-tabs" role="group" aria-label="Filter page issues">{tabs.map(([id,label]) => <button key={id} onClick={() => selectFilter(id)} aria-pressed={filter === id}>{label}</button>)}</div>
        {onLocate && filtered.length > 0 && <p className="findings-help">Find on Page locates an item. It does not fix it or change a charge.</p>}
        {filtered.length > FINDINGS_BATCH_SIZE && <p className="findings-progress" role="status" aria-atomic="true">Showing {visible.length} of {filtered.length} issues</p>}
        <div ref={feed} className="findings-feed">{!report ? <p className="feed-empty">{error ? 'We could not finish this check. Resolve the error and try again.' : 'Checking the sample page…'}</p> : filtered.length ? visible.map(finding => <FindingItem key={finding.id} finding={finding} onLocate={onLocate} locateError={locateError} />) : <div className="feed-empty"><Info size={25} aria-hidden="true" /><strong>No matching issues in this view</strong><p>These checks cannot find every issue. Always review the final terms.</p>{filter !== 'all' && <button className="text-link" onClick={() => selectFilter('all')}>Show all issues <ArrowRight size={18} aria-hidden="true" /></button>}</div>}</div>
        {nextBatch > 0 && <button className="secondary-button findings-more" onClick={event => {
          pendingFocus.current = document.activeElement === event.currentTarget ? { id: filtered[visible.length].id, trigger: event.currentTarget } : null;
          setVisibleCount(visible.length + FINDINGS_BATCH_SIZE);
        }}>Show {nextBatch} more {nextBatch === 1 ? 'issue' : 'issues'}<ArrowRight size={18} aria-hidden="true" /></button>}
      </section>
      {report && <details className="technical-summary"><summary>Technical rule details</summary><p>Trust score: {report.summary.trustScore}/100. Accessibility score: {report.summary.accessibilityScore}/100. These scores describe selected automated checks. They are not certification.</p><p>Several findings can refer to the same page element.</p></details>}
    </div>
  </aside>;
}
