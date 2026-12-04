import { isLowVisibility } from './contrast';
import { elementId } from './dom';
import { AMBIGUOUS_PRICE_CHOICE_REASON, resolvePriceChoice } from './priceChoice';
import { isCompletePriceToken, priceToken as price } from './priceToken';
import { isPreviousPrice } from './pricePresentation';
import { collectPriceCandidates, priceContexts } from './priceFragments';
import type { AuditRoot, BillingCadence, FinancialCommitment } from './types';

const monthly = /\/mo(?:nth)?\b|per month|monthly|each month/i;
const annual = /\/yr\b|\/year\b|per year|annual|yearly/i;
const unitRate = /\/\s*(?:kwh|gb|unit|minute|hour|seat|user|person|license)\b|per\s+(?:kwh|gb|unit|minute|hour|seat|user|person|license)\b|usage[- ]based/i;

function currencyOf(token: string): FinancialCommitment['currency'] {
  const code = token.match(/\b(USD|CAD|AUD|NZD|EUR|GBP)(?=\s*[$€£]?\s*[-+−]?\s*\d)/i)?.[1]?.toUpperCase();
  if (code) return code as Exclude<FinancialCommitment['currency'], 'unknown'>;
  const prefix = token.match(/([A-Z]{1,3})\s*\$/i)?.[1]?.toUpperCase();
  if (prefix) return ({ US: 'USD', CA: 'CAD', AU: 'AUD', NZ: 'NZD' } as const)[prefix as 'US' | 'CA' | 'AU' | 'NZ'] ?? 'unknown';
  return token.includes('€') ? 'EUR' : token.includes('£') ? 'GBP' : 'USD';
}

function amountContext(context: string, offset: number, token: string): { local: string; before: string; future: boolean } {
  const matches = [...context.matchAll(price)].filter(match => isCompletePriceToken(context, match[0], match.index));
  const index = matches.findIndex(match => match.index === offset);
  const previousEnd = index > 0 ? matches[index - 1].index + matches[index - 1][0].length : 0;
  const nextStart = index >= 0 && index + 1 < matches.length ? matches[index + 1].index : context.length;
  let before = context.slice(previousEnd, offset);
  let after = context.slice(offset + token.length, nextStart);
  const future = /\bthen\b|\bfollowed by\b/i.test(before);
  // A neighbouring amount's label must not assign this amount's cadence.
  before = before.split(/;|\bthen\b|\bfollowed by\b|\bplus\b|\band\b/i).at(-1) ?? before;
  after = after.split(/;|\bthen\b|\bfollowed by\b|\bplus\b|\band\b/i)[0];
  return { local: before + ' ' + token + ' ' + after, before, future };
}

export function extractReceipt(root: AuditRoot): FinancialCommitment[] {
  const commitments: FinancialCommitment[] = [];
  const candidates = collectPriceCandidates(root);
  const contextFor = priceContexts(candidates);
  for (const candidate of candidates) {
      const { element, token, ranges, nativeOption } = candidate;
      const choice = resolvePriceChoice(element);
      const row = nativeOption ? element : choice.context;
      const { quote, canonical: context, offsets } = nativeOption
        ? { quote: nativeOption.text, canonical: nativeOption.text, offsets: new Map([[candidate, nativeOption.offset]]) }
        : contextFor(row);
      if (!candidate.idOffset && !nativeOption) contextFor(element);
      const offset = offsets.get(candidate)!;
      const { local, before, future } = amountContext(context, offset, token);
      const currency = currencyOf(token);
      const amount = Number(token.match(/\d[\d,]*(?:\.\d{1,2})?/)![0].replace(/,/g, ''));
      const numericValue = /[-−]/.test(token) ? -amount : amount;
      const amountKind: FinancialCommitment['amountKind'] = /\brefund\b/i.test(local) ? 'refund'
        : numericValue < 0 || /\bcredit\b(?!\s+card)|\bdiscount\b|\bsaving[s]?\b/i.test(local) ? 'credit' : 'charge';
      const cadence: BillingCadence = monthly.test(token) ? 'monthly' : annual.test(token) ? 'annual'
        : monthly.test(local) ? 'monthly' : annual.test(local) ? 'annual'
        : /one[- ]time|due today|copay|facility fee|administrative fee|installation fee|setup fee|activation fee|deposit|\bfee\b/i.test(local) ? 'one-time' : 'unknown';
      const isPreselected = nativeOption ? (element as HTMLOptionElement).selected
        : choice.kind === 'ambiguous' ? false : choice.checkbox ? choice.checkbox.checked : !/optional|suggested|donation|starting at|from\s*[$€£]/i.test(context);
      const exclusionReason = !nativeOption && choice.kind === 'ambiguous' ? AMBIGUOUS_PRICE_CHOICE_REASON
        : !isPreselected ? 'Option is not selected or is only suggested.'
        : amountKind !== 'charge' ? 'Credit or refund; application and timing require review.'
        : isPreviousPrice(element, before) || ranges.some(range => isPreviousPrice(range.node.parentElement!, '')) ? 'Previous or crossed-out price; confirm the current charge.'
        : unitRate.test(local) ? 'Usage-based or per-unit rate; payable quantity is not verified.'
        : /billed\s+annually|paid\s+annually|annual\s+billing|billed\s+(?:every|for)\s+12\s+months/i.test(context) && cadence === 'monthly' ? 'Monthly equivalent of an annual bill; not a separate monthly obligation.'
        : future || /after\s+(?:\d+\s*(?:month|day|year)|(?:the\s+)?trial)|following\s+(?:the\s+)?trial|renewal rate|future rate/i.test(local) ? 'Future or promotional renewal rate.'
        : /cancellation fee|late fee|if you|may apply|up to/i.test(local) ? 'Conditional charge; applicability is unknown.'
        : /\b(subtotal|grand total|total due|total today|estimated total|order total|monthly total|total monthly|total:)\b/i.test(context) || row.hasAttribute('data-receipt-total') ? 'Displayed aggregate; line items are counted separately.'
        : currency !== 'USD' ? 'Non-USD or unrecognized currency is listed separately; no conversion is assumed.'
        : cadence === 'annual' ? 'Annual commitment is listed separately, not converted to monthly.'
        : cadence === 'unknown' ? 'Billing cadence is unknown.' : undefined;
      const clearviewId = elementId(nativeOption?.select ?? element);
      const sourceId = nativeOption ? elementId(element) + '-' : '';
      commitments.push({ id: 'price-' + clearviewId + '-' + sourceId + candidate.idOffset, clearviewId, label: quote.slice(0, 160), amountText: candidate.amountText, numericValue, cadence, isPreselected,
        isHiddenOrLowContrast: nativeOption ? isLowVisibility(nativeOption.select) : ranges.some(range => isLowVisibility(range.node.parentElement!)), currency, amountKind, includedInTotals: !exclusionReason,
        ...(exclusionReason ? { exclusionReason } : {}) });
  }
  return commitments;
}

export function receiptTotals(commitments: FinancialCommitment[]): { totalImmediateDue: number; totalRecurringMonthly: number } {
  const sum = (cadence: BillingCadence) => commitments.filter(item => item.includedInTotals && item.cadence === cadence)
    .reduce((cents, item) => cents + Math.round(item.numericValue * 100), 0) / 100;
  return { totalImmediateDue: sum('one-time'), totalRecurringMonthly: sum('monthly') };
}
