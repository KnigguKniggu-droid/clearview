import { afterEach, describe, expect, it } from 'vitest';
import { scanDocument } from '../src/index';
import type { AuditReport } from '../src/types';

const roots: HTMLElement[] = [];
function scan(markup: string): { root: HTMLElement; report: AuditReport } {
  const root = document.createElement('section');
  root.innerHTML = markup;
  document.body.append(root);
  roots.push(root);
  const sourceText = root.textContent;
  const report = scanDocument(root);
  expect(root.textContent).toBe(sourceText);
  return { root, report };
}
afterEach(() => { for (const root of roots.splice(0)) root.remove(); });

function expectOnlySeparateFiveDollarCharge(root: HTMLElement, report: AuditReport): void {
  const included = report.financialCommitments.filter(item => item.includedInTotals);
  // Unsupported expressions may be omitted or retained as excluded evidence.
  // Neither treatment permits a truncated prefix to enter the total.
  expect(included).toHaveLength(1);
  expect(included[0]).toMatchObject({ amountText: '$5/mo', numericValue: 5, currency: 'USD', cadence: 'monthly' });
  expect(included[0].clearviewId).toBe(root.querySelector('[data-fixture="valid"]')!.getAttribute('data-clearview-id'));
  expect(report.summary.totalRecurringMonthly).toBe(5);
  expect(report.summary.totalImmediateDue).toBe(0);
  for (const excluded of report.financialCommitments.filter(item => !item.includedInTotals)) {
    expect(excluded.exclusionReason?.trim().length).toBeGreaterThan(0);
  }
}

describe('complete numeric price boundaries', () => {
  it.each([
    ['dot grouping and comma decimal', '$1.234,56'],
    ['ASCII space grouping', '$1 234.56'],
    ['nonbreaking space U+00A0 grouping', '$1\u00a0234.56'],
    ['narrow nonbreaking space U+202F grouping', '$1\u202f234.56'],
  ])('does not count a truncated prefix from %s', (_name, amount) => {
    const { root, report } = scan(
      `<p data-fixture="suspect">Monthly fee ${amount}</p><p data-fixture="valid">Separate support $5/mo</p>`,
    );
    expectOnlySeparateFiveDollarCharge(root, report);
  });

  it('does not retain a plain prefix from rejected digit fragments', () => {
    const { root, report } = scan(
      '<p>Monthly fee <span data-fixture="suspect">$1</span><span>234.56</span></p><p data-fixture="valid">Separate support $5/mo</p>',
    );
    expectOnlySeparateFiveDollarCharge(root, report);
  });

  it('keeps a complete supported grouped USD amount', () => {
    const { root, report } = scan('<p data-fixture="valid">Monthly fee $1,234.56</p>');
    expect(report.financialCommitments).toHaveLength(1);
    expect(report.financialCommitments[0]).toMatchObject({
      amountText: '$1,234.56', numericValue: 1234.56, currency: 'USD', cadence: 'monthly', includedInTotals: true,
    });
    expect(report.financialCommitments[0].clearviewId).toBe(root.querySelector('[data-fixture="valid"]')!.getAttribute('data-clearview-id'));
    expect(report.summary.totalRecurringMonthly).toBe(1234.56);
    expect(report.summary.totalImmediateDue).toBe(0);
  });

  it('keeps genuinely separate adjacent prices bound to their own elements', () => {
    const { root, report } = scan(
      '<p>Monthly service <span data-fixture="first">$12/mo</span> plus <span data-fixture="second">$5/mo</span></p>',
    );
    expect(report.financialCommitments.map(item => [item.amountText, item.numericValue, item.includedInTotals]))
      .toEqual([['$12/mo', 12, true], ['$5/mo', 5, true]]);
    expect(report.financialCommitments.map(item => item.clearviewId)).toEqual([
      root.querySelector('[data-fixture="first"]')!.getAttribute('data-clearview-id'),
      root.querySelector('[data-fixture="second"]')!.getAttribute('data-clearview-id'),
    ]);
    expect(new Set(report.financialCommitments.map(item => item.clearviewId)).size).toBe(2);
    expect(report.summary.totalRecurringMonthly).toBe(17);
  });

  it.each([', including support.', '. Includes support.'])('keeps a complete amount before ordinary punctuation: %s', suffix => {
    const { report } = scan(`<p>Monthly fee $12.34${suffix}</p>`);
    expect(report.financialCommitments).toEqual([expect.objectContaining({ amountText: '$12.34', numericValue: 12.34, includedInTotals: true })]);
    expect(report.summary.totalRecurringMonthly).toBe(12.34);
  });

  it('keeps currency-delimited adjacent prices in one text node', () => {
    const { report } = scan('<p>Monthly fees $12/mo $5/mo</p>');
    expect(report.financialCommitments.map(item => [item.amountText, item.includedInTotals])).toEqual([['$12/mo', true], ['$5/mo', true]]);
    expect(report.summary.totalRecurringMonthly).toBe(17);
  });

  it('keeps ordinary punctuation outside a complete inline price', () => {
    const { report } = scan('<p>Monthly fee <span>$12.34</span>.</p>');
    expect(report.financialCommitments).toEqual([expect.objectContaining({ amountText: '$12.34', numericValue: 12.34, includedInTotals: true })]);
    expect(report.summary.totalRecurringMonthly).toBe(12.34);
  });

  it('does not confuse a separate quantity after a complete billing unit with numeric continuation', () => {
    const { report } = scan('<p>Plan $12/mo for 2 users</p>');
    expect(report.financialCommitments).toEqual([expect.objectContaining({ amountText: '$12/mo', numericValue: 12, includedInTotals: true })]);
    expect(report.summary.totalRecurringMonthly).toBe(12);
  });

  it('conservatively excludes ambiguous unpunctuated adjacent digits', () => {
    const { root, report } = scan('<p>Monthly fee $12 2</p><p data-fixture="valid">Separate support $5/mo</p>');
    expectOnlySeparateFiveDollarCharge(root, report);
  });

  it('does not retain a nested composite prefix of a rejected whole amount', () => {
    const { root, report } = scan(
      '<p>Monthly fee <span><b><i>$</i><strong>1</strong></b><i>234.56</i></span></p><p data-fixture="valid">Separate support $5/mo</p>',
    );
    expectOnlySeparateFiveDollarCharge(root, report);
  });

  it('rejects only the ambiguous amount in a run with a separate complete price', () => {
    const { root, report } = scan(
      '<p>Monthly fees <span><b>$1</b><i>234.56</i> <b data-fixture="valid">$5/mo</b></span></p>',
    );
    expectOnlySeparateFiveDollarCharge(root, report);
  });

  it('does not lend an unsupported-price option checkbox to an outside base price', () => {
    const { root, report } = scan(
      '<div data-charge><span id="base">Base plan $55/mo</span><label><input type="checkbox" checked>Optional plan $1.234,56/mo</label></div>',
    );
    const base = report.financialCommitments.find(item => item.clearviewId === root.querySelector('#base')!.getAttribute('data-clearview-id'));
    expect(base).toMatchObject({ numericValue: 55, isPreselected: false, includedInTotals: false });
    expect(base!.exclusionReason).toMatch(/linked to one choice/);
    expect(report.summary.totalRecurringMonthly).toBe(0);
    expect(root.querySelector('input')!.checked).toBe(true);
  });

  it('retains an unwrapped valid split price after an unsupported amount in the same inline run', () => {
    const { root, report } = scan('<p id="row">Monthly fees <span>$1 234.56</span> <b>$</b><i>5</i><b>/mo</b></p>');
    const row = root.querySelector('#row')!;
    expect(row.textContent).toBe('Monthly fees $1 234.56 $5/mo');
    expect(row.querySelector('span')!.textContent).toBe('$1 234.56');
    const included = report.financialCommitments.filter(item => item.includedInTotals);
    expect(included).toHaveLength(1);
    expect(included[0]).toMatchObject({ amountText: '$5/mo', numericValue: 5, currency: 'USD', cadence: 'monthly' });
    expect(included[0].clearviewId).toBe(row.getAttribute('data-clearview-id'));
    expect(report.summary.totalRecurringMonthly).toBe(5);
    expect(report.summary.totalImmediateDue).toBe(0);
  });

  it('rejects conflicting cadence fragments while keeping a separate unwrapped valid price', () => {
    const { root, report } = scan('<p id="row">Monthly fees <b>$</b><i>29</i><b>/mo</b><i>/yr</i> <b>$</b><i>5</i><b>/mo</b></p>');
    const row = root.querySelector('#row')!;
    expect(row.textContent).toBe('Monthly fees $29/mo/yr $5/mo');
    const included = report.financialCommitments.filter(item => item.includedInTotals);
    expect(included).toHaveLength(1);
    expect(included[0]).toMatchObject({ amountText: '$5/mo', numericValue: 5, cadence: 'monthly' });
    expect(included[0].clearviewId).toBe(row.getAttribute('data-clearview-id'));
    expect(report.summary.totalRecurringMonthly).toBe(5);
    expect(report.summary.totalImmediateDue).toBe(0);
  });
});
