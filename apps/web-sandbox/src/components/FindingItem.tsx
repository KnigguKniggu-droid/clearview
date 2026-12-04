import { Eye, CircleDollarSign, Accessibility } from 'lucide-react';
import type { AuditFinding } from '@clearview/analyzer';
import { SourceLocateButton, type LocateSource, type SourceLocateError } from './SourceLocateButton';
function friendlyTitle(finding: AuditFinding): string {
  if ((finding.ruleId === 'WCAG-2.1.1' || finding.ruleId === 'WCAG-1.1.1') && !finding.isAutoRepairable) return finding.title;
  // The quoted context may contain prices for other controls. Only the receipt
  // resolver can establish a price association; a quote is not that evidence.
  if (finding.ruleId === 'DP-001') return 'An option is already selected';
  const titles: Record<string, string> = {'DP-002':'A price is easy to miss','DP-003':'This wording pressures your choice','DP-004':'A countdown may rush your decision','WCAG-3.3.2':'A form field needs a clear label','WCAG-2.1.1':'A button is hard to use with a keyboard','WCAG-2.4.3':'The keyboard order may be confusing','WCAG-1.4.3':'Text is difficult to read','WCAG-1.1.1':'An image needs a description'};
  return Object.hasOwn(titles, finding.ruleId) ? titles[finding.ruleId] : finding.title;
}
export function FindingItem({finding,onLocate,locateError}: {finding: AuditFinding; onLocate?: LocateSource; locateError?: SourceLocateError | null}) {
  const title = friendlyTitle(finding);
  return <article className={'finding finding-' + finding.severity} data-finding-category={finding.category} data-finding-id={finding.id}>
    <div className="finding-body"><div className="finding-title"><span className="finding-icon" aria-hidden="true">{finding.category === 'accessibility' ? <Accessibility size={22} /> : <CircleDollarSign size={22} />}</span><h4 tabIndex={-1}>{title}</h4></div>
      <p>{finding.plainLanguageExplanation}</p>
      {finding.ruleId === 'WCAG-1.1.1' && !finding.isAutoRepairable ? <div className="finding-evidence finding-context">Image to review</div> : finding.evidenceText && <blockquote className="finding-evidence"><span className="finding-evidence-label">From the page</span>{finding.evidenceText}</blockquote>}
      {(finding.ruleId === 'WCAG-2.1.1' || finding.ruleId === 'WCAG-4.1.2' || finding.ruleId === 'WCAG-1.1.1') && !finding.isAutoRepairable && <p>{finding.recommendedAction}</p>}
      {onLocate && <SourceLocateButton className="show-source" sourceId={finding.clearviewId} onLocate={onLocate} feedback={locateError} aria-label={'Find on Page: ' + title}><Eye size={19} aria-hidden="true" />Find on Page</SourceLocateButton>}
      <details className="rule-details"><summary>Rule ID &amp; WCAG Reference</summary><p><code>{finding.ruleId}</code>{finding.wcagCriterion && <> · {finding.wcagCriterion}</>}</p><p>{finding.isAutoRepairable ? 'A local repair is available for review.' : 'This issue needs manual review.'}</p></details>
    </div>
  </article>;
}
