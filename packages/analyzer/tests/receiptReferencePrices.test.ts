import { beforeEach, describe, expect, it } from 'vitest';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';
import { extractReceipt, receiptTotals } from '../src/receiptExtractor';

beforeEach(() => { document.body.innerHTML = ''; });

function readPrices(markup: string) {
  document.body.innerHTML = markup;
  return extractReceipt(document.body);
}

describe('previous and crossed-out price evidence', () => {
  it.each([
    '<del>$99/mo</del>', '<s>$99/mo</s>', '<strike>$99/mo</strike>',
    '<s><span>$99/mo</span></s>', '<del><strong><span>$99/mo</span></strong></del>',
    '<del style="text-decoration:none"><span style="display:inline-block">$99/mo</span></del>',
    '<span style="text-decoration:line-through">$99/mo</span>',
    '<span style="text-decoration-line:underline line-through">$99/mo</span>',
    '<span style="text-decoration:line-through"><span style="text-decoration:none">$99/mo</span></span>',
    '<div style="text-decoration:line-through"><div>$99/mo</div></div>',
    '<span style="text-decoration:line-through"><span style="position:relative">$99/mo</span></span>',
    '<style>.previous { text-decoration:line-through }</style><span class="previous">$99/mo</span>',
  ])('keeps marked old prices as separate evidence: %s', oldMarkup => {
    const prices = readPrices(`<div data-charge>${oldMarkup}<strong>$55/mo</strong></div>`);
    expect(prices.map(item => item.amountText)).toEqual(['$99/mo', '$55/mo']);
    expect(prices[0]).toMatchObject({ numericValue: 99, isPreselected: true, amountKind: 'charge', includedInTotals: false });
    expect(prices[0].exclusionReason).toBe('Previous or crossed-out price; confirm the current charge.');
    expect(prices[1]).toMatchObject({ numericValue: 55, includedInTotals: true });
    expect(receiptTotals(prices)).toEqual({ totalImmediateDue: 0, totalRecurringMonthly: 55 });
    expect(document.querySelector(`[data-clearview-id="${prices[0].clearviewId}"]`)?.textContent).toBe('$99/mo');
  });

  it.each(['display:inline-block', 'display:inline-table', 'display:inline-flex', 'display:inline-grid',
    'position:absolute', 'position:fixed', 'float:left'])('does not propagate a CSS line across %s', boundary => {
    const prices = readPrices(`<div style="text-decoration:line-through"><span style="${boundary}"><span>$99/mo</span></span></div><p>$55/mo</p>`);
    expect(prices.every(item => item.includedInTotals)).toBe(true);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(154);
  });

  it('uses a boundary element’s own decoration and ignores decoration on display:contents', () => {
    const prices = readPrices('<span style="display:inline-block;text-decoration:line-through">$99/mo</span><span style="display:contents;text-decoration:line-through"><span>$55/mo</span></span>');
    expect(prices.map(item => item.includedInTotals)).toEqual([false, true]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(55);
  });

  it.each(['Was', 'Previous price:', 'Original price:', 'Regular price:', 'List price:', 'MSRP:', 'Compare at'])('keeps an explicitly labeled %s price out of the current total', label => {
    const prices = readPrices(`<p data-charge>${label} $99/mo; current price $55/mo</p>`);
    expect(prices.map(item => item.includedInTotals)).toEqual([false, true]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(55);
  });

  it('keeps identical previous/current amounts bound to their own text positions', () => {
    const prices = readPrices('<div data-charge><span>Previous price: </span><b>$55/mo</b><span>Current price: </span><b>$55/mo</b></div>');
    expect(prices.map(item => item.includedInTotals)).toEqual([false, true]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(55);
  });

  it('does not confuse ordinary prior context or an underline with a previous price', () => {
    const prices = readPrices('<p>Previous balance fee $10 due today</p><p>This plan was selected at $55/mo</p><p style="text-decoration:underline">Fee $5 due today</p>');
    expect(prices.every(item => item.includedInTotals)).toBe(true);
    expect(receiptTotals(prices)).toEqual({ totalImmediateDue: 15, totalRecurringMonthly: 55 });
  });

  it('preserves credit, refund, future and unselected-option exclusions', () => {
    const prices = readPrices('<p>Discount $20/mo</p><p>Refund -$5 due today</p><p>Future rate $89/mo after 12 months</p><label><input type="checkbox">Membership $10/mo</label><p>Base plan $55/mo</p>');
    expect(prices.map(item => item.includedInTotals)).toEqual([false, false, false, false, true]);
    expect(prices[0].amountKind).toBe('credit');
    expect(prices[1].amountKind).toBe('refund');
    expect(prices[2].exclusionReason).toContain('Future');
    expect(prices[3].isPreselected).toBe(false);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(55);
  });

  it('keeps one-time previous prices separate without hiding their source evidence', () => {
    const prices = readPrices('<div data-charge>Setup fee <del>$99</del><strong>$55</strong> due today</div><p>Activation fee $5</p>');
    expect(prices).toHaveLength(3);
    expect(receiptTotals(prices).totalImmediateDue).toBe(60);
  });

  it('does not treat crossed-out text as a cancelled choice during Apply and Restore', () => {
    document.body.innerHTML = '<label data-charge><input type="checkbox" checked>Monthly membership <s>$30/mo</s><strong>$10/mo</strong></label>';
    const before = scanDocument(document.body);
    expect(before.summary.totalRecurringMonthly).toBe(10);
    expect(document.querySelector('input')!.checked).toBe(true);
    const financial = before.findings.find(item => item.ruleId === 'DP-001')!;
    const snapshot = applySafeMode(document.body, before, { findingIds: [financial.id] });
    const after = scanDocument(document.body);
    expect(after.summary.totalRecurringMonthly).toBe(0);
    expect(after.financialCommitments.map(item => item.isPreselected)).toEqual([false, false]);
    expect(after.financialCommitments.map(item => item.amountKind)).toEqual(['charge', 'charge']);
    revertSafeMode(document.body, snapshot);
    expect(document.querySelector('input')!.checked).toBe(true);
    expect(scanDocument(document.body).summary.totalRecurringMonthly).toBe(10);
  });

  it('keeps a marked price excluded through a readability repair, without changing its selection', () => {
    document.body.innerHTML = '<label data-charge><input type="checkbox" checked>Monthly membership <s style="font-size:9px">$30/mo</s><strong>$10/mo</strong></label>';
    const before = scanDocument(document.body);
    const finding = before.findings.find(item => item.ruleId === 'DP-002' && item.evidenceText.includes('$30'))!;
    const snapshot = applySafeMode(document.body, before, { findingIds: [finding.id] });
    expect(scanDocument(document.body).summary.totalRecurringMonthly).toBe(10);
    expect(document.querySelector('input')!.checked).toBe(true);
    revertSafeMode(document.body, snapshot);
    expect(scanDocument(document.body).summary.totalRecurringMonthly).toBe(10);
  });
});
