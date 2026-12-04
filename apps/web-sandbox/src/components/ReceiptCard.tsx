import { ArrowDownRight, ArrowUpRight, ReceiptText, EyeOff, CircleCheck, CirclePlus } from 'lucide-react';
import type { AuditReport, FinancialCommitment } from '@clearview/analyzer';
import { AMBIGUOUS_PRICE_CHOICE_REASON } from '@clearview/analyzer';
import { SourceLocateButton, type LocateSource, type SourceLocateError } from './SourceLocateButton';
const dollars = (amount:number) => amount.toLocaleString('en-US',{style:'currency',currency:'USD'});
function TotalAmount({amount, testId}: {amount:number; testId:string}) {
  const formatted = dollars(amount);
  const size = formatted.length > 16 ? ' receipt-total-amount-wide' : formatted.length > 11 ? ' receipt-total-amount-long' : '';
  const groups = formatted.split(',');
  return <span className={'receipt-total-amount' + size} data-cv-amount data-testid={testId}>{groups.map((group,index) => <span className="receipt-amount-group" key={index}>{group}{index < groups.length - 1 ? ',' : ''}</span>)}</span>;
}
export function ReceiptCard({report,baseline,verifiedRemovals=[],selectedOptions=[],onLocate,locateError}: {
  report:AuditReport; baseline:AuditReport|null; verifiedRemovals?:FinancialCommitment[]; selectedOptions?:FinancialCommitment[]; onLocate?:LocateSource; locateError?:SourceLocateError|null;
}) {
  const included = report.financialCommitments.filter(item => item.includedInTotals);
  const unlinked = report.financialCommitments.filter(item => item.exclusionReason === AMBIGUOUS_PRICE_CHOICE_REASON).length;
  const previousMonthly = baseline?.summary.totalRecurringMonthly;
  const removed = report.safeModeActive ? verifiedRemovals : [];
  const disclosures = report.financialCommitments.filter(item => !item.includedInTotals && !item.exclusionReason?.startsWith('Displayed aggregate') && !removed.some(option => option.id === item.id));
  const removedMonthly = removed.reduce((cents,item) => cents + Math.round(item.numericValue*100),0)/100;
  const charge = (item:FinancialCommitment,index:number) => {
    const optional = selectedOptions.some(option => option.id === item.id);
    const hidden = item.isHiddenOrLowContrast;
    const status = optional ? 'Selected add-on' : hidden ? /fee/i.test(item.label) ? 'Hard-to-read fee' : 'Hard-to-read amount' : /copay/i.test(item.label) ? 'Visit copay' : 'Included charge';
    const Icon = optional ? CirclePlus : hidden ? EyeOff : CircleCheck;
    const content = <><Icon className="charge-icon" size={21} aria-hidden="true" /><span className="receipt-description"><span className="receipt-charge-name">{item.label.replace(item.amountText,'').replace(/[:·]\s*$/,'')}</span><span className={'charge-status ' + (optional ? 'status-extra' : hidden ? 'status-hidden' : '')}>{status}</span></span><b>{item.amountText}</b></>;
    return onLocate ? <div className="receipt-charge" key={item.id}>
      <div className="receipt-charge-context">{content}</div>
      <SourceLocateButton className="secondary-button receipt-locate-action" sourceId={item.clearviewId} commitmentId={item.id} data-cv-citation={index+1} onLocate={onLocate} feedback={locateError} title={item.label} aria-label={'Find on Page: ' + item.label}><span>Find on Page</span><ArrowUpRight size={18} aria-hidden="true" /></SourceLocateButton>
    </div> : <div className="receipt-static-line" key={item.id}>{content}</div>;
  };
  return <section className="receipt-card" aria-labelledby="receipt-title">
    <div className="receipt-heading"><h3 id="receipt-title"><ReceiptText size={22} />Charges We Could Identify</h3></div>
    {unlinked > 0 && <p className="receipt-association-note"><strong>{unlinked} {unlinked === 1 ? 'price' : 'prices'} could not be linked to a choice{onLocate ? '' : ' in this saved scan'}.</strong> {unlinked === 1 ? 'It is' : 'They are'} not included in the totals.</p>}
    <p className="receipt-scope">{onLocate ? 'Amounts found, not a complete bill. Some prices may be missing. Only current fixed US-dollar charges enter the totals.' : 'Saved scan, not a complete bill. Some prices may be missing. These amounts and choices may have changed. Only fixed US-dollar charges identified then enter the totals.'}</p>
    {included.length > 0 && <dl className="receipt-totals" aria-label="Identified charge totals"><div className="receipt-total-card"><dt>One-time · {onLocate ? 'identified' : 'saved scan'}</dt><dd><strong><TotalAmount amount={report.summary.totalImmediateDue} testId="receipt-due" /></strong></dd></div><div className="receipt-total-card receipt-total-card-monthly"><dt>Monthly · {onLocate ? 'identified' : 'saved scan'}</dt><dd><strong><TotalAmount amount={report.summary.totalRecurringMonthly} testId="receipt-monthly" /><small>/mo</small></strong></dd></div></dl>}
    {removedMonthly > 0 && <div className="receipt-change" role="status"><span><ArrowDownRight size={20} />Monthly extras unchecked on this page</span><strong>−{dollars(removedMonthly)}<small>/mo</small></strong><p>{previousMonthly !== undefined && <><s>{dollars(previousMonthly)}/mo</s><span>→</span></>}{dollars(report.summary.totalRecurringMonthly)}/mo. Confirm the page’s own total.</p></div>}
    <div className="receipt-columns"><span>{included.length} included charge{included.length===1?'':'s'}</span>{onLocate && <span>Find on Page only locates a charge. It does not change it.</span>}</div>
    <div className="receipt-lines">{included.length ? included.map(charge) : <p className="receipt-empty">{onLocate ? 'No current fixed US-dollar charges identified.' : 'No fixed US-dollar charges were identified in this saved scan.'} This does not mean the page is free.</p>}</div>
    {removed.length > 0 && <div className="removed-charges">{removed.map(item => <div key={item.id}><span>{item.label}</span><s>{item.amountText}</s><b>Unchecked on this page</b>{onLocate && <SourceLocateButton sourceId={item.clearviewId} commitmentId={item.id} onLocate={onLocate} feedback={locateError} aria-label={'Find on Page: ' + item.label}><span>Find on Page</span><ArrowUpRight size={18} aria-hidden="true" /></SourceLocateButton>}</div>)}</div>}
    {disclosures.length>0 && <details className="other-prices" open><summary>{disclosures.length} other price{disclosures.length===1?'':'s'} to check separately</summary>{disclosures.map(item => <div key={item.id}>
      <div className="other-price-heading"><strong className="other-price-label">{item.label}</strong><strong className="other-price-amount">{item.amountText}</strong></div>
      <p className="other-price-reason">{item.exclusionReason}</p>
      {onLocate && <SourceLocateButton sourceId={item.clearviewId} commitmentId={item.id} onLocate={onLocate} feedback={locateError} aria-label={'Find on Page: ' + item.label}><span>Find on Page</span><ArrowUpRight size={18} aria-hidden="true" /></SourceLocateButton>}
    </div>)}</details>}
    <p className="receipt-checkout">Before paying or agreeing, compare one-time charges and each recurring amount and billing period with the site’s checkout or payment summary. If they differ, contact the provider.</p>
    <p className="receipt-note">Annual, future, usage-based and other-currency prices stay separate. {onLocate ? 'Changing this page does not cancel a subscription with the provider.' : 'This report is a saved snapshot.'}</p>
  </section>;
}
