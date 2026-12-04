import { beforeEach, describe, expect, it } from 'vitest';
import { findElement } from '../src/dom';
import { applySafeMode, scanDocument } from '../src/index';
import { extractReceipt, receiptTotals } from '../src/receiptExtractor';

beforeEach(() => { document.body.innerHTML = ''; });
function setup(markup: string) {
  document.body.innerHTML = markup;
  return document.querySelector('select')!;
}
const read = () => extractReceipt(document);

describe('native select receipt choices', () => {
  it('counts only the selected plan and keeps each option context separate', () => {
    const select = setup('<label>Plan <select><option>PlanAlpha $12/mo</option><option selected>PlanBeta $317/mo</option></select></label>');
    const receipt = read();
    expect(receiptTotals(receipt).totalRecurringMonthly).toBe(317);
    expect(receipt.map(item => [item.label, item.isPreselected, item.includedInTotals])).toEqual([
      ['PlanAlpha $12/mo', false, false], ['PlanBeta $317/mo', true, true]
    ]);
    select.selectedIndex = 0;
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(12);
    expect(select.options[1].hasAttribute('selected')).toBe(true);
    expect(select.selectedIndex).toBe(0);
  });

  it('uses live selected properties for multiple selection and after deselection', () => {
    const select = setup('<select multiple><option selected>Alpha $12/mo</option><option>Beta $317/mo</option><option selected>Gamma $5/mo</option></select>');
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(17);
    select.options[0].selected = false;
    select.options[1].selected = true;
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(322);
    expect(read().map(item => item.isPreselected)).toEqual([false, true, true]);
    expect(select.options[0].hasAttribute('selected')).toBe(true);
    expect(select.options[1].hasAttribute('selected')).toBe(false);
  });

  it.each(['', 'multiple'])('excludes all options when a %s select has no selection', attribute => {
    const select = setup(`<select ${attribute}><option selected>Alpha $12/mo</option><option>Beta $317/mo</option></select>`);
    select.selectedIndex = -1;
    expect(read()).toHaveLength(2);
    expect(read().every(item => !item.isPreselected && !item.includedInTotals)).toBe(true);
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(0);
  });

  it('locates the visible select and keeps distinct option IDs stable when options move', () => {
    const select = setup('<select multiple><option selected>Alpha $12/mo</option><option selected>Beta $12/mo</option><option>Gamma $12/mo</option></select>');
    const before = read();
    expect(new Set(before.map(item => item.id)).size).toBe(3);
    for (const item of before) expect(findElement(document, item.clearviewId)).toBe(select);
    const ids = new Map(before.map(item => [item.label, item.id]));
    select.prepend(select.options[2]);
    for (const item of read()) expect(item.id).toBe(ids.get(item.label));
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(24);
  });

  it('uses the authored displayed label rather than option value or overridden text', () => {
    setup('<select><option value="PRIVATE_VALUE $999/mo" label="Displayed plan $12/mo" selected>Overridden text $317/mo</option></select>');
    const receipt = read();
    expect(receipt).toHaveLength(1);
    expect(receipt[0]).toMatchObject({ label: 'Displayed plan $12/mo', amountText: '$12/mo', numericValue: 12, includedInTotals: true });
    expect(JSON.stringify(receipt)).not.toContain('PRIVATE_VALUE');
    expect(JSON.stringify(receipt)).not.toContain('Overridden');
  });

  it('does not read hidden fallback text when a nonempty option label has no price', () => {
    setup('<select><option label="Contact us" selected>Internal plan $317/mo</option></select>');
    expect(read()).toEqual([]);
  });

  it('uses option text when its label attribute is empty', () => {
    setup('<select><option label="" selected>Current plan $12/mo</option></select>');
    expect(read()).toEqual([expect.objectContaining({ label: 'Current plan $12/mo', numericValue: 12, includedInTotals: true })]);
  });

  it.each([
    '<select disabled><option>Alpha $12/mo</option><option selected>Current $317/mo</option></select>',
    '<select><option>Alpha $12/mo</option><option disabled selected>Current $317/mo</option></select>',
    '<select><option>Alpha $12/mo</option><optgroup label="Existing plan" disabled><option selected>Current $317/mo</option></optgroup></select>',
    '<fieldset disabled><select><option>Alpha $12/mo</option><option selected>Current $317/mo</option></select></fieldset>'
  ])('keeps a selected current plan even when its control or option is disabled: %s', markup => {
    const select = setup(markup);
    const before = [...select.options].map(option => option.selected);
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(317);
    expect(read().find(item => item.numericValue === 317)).toMatchObject({ isPreselected: true, includedInTotals: true });
    expect([...select.options].map(option => option.selected)).toEqual(before);
  });

  it.each(['hidden', 'style="display:none"'])('keeps the selected label of a visible select when its option is %s', attribute => {
    const select = setup(`<select><option ${attribute}>Hidden alternative $90/mo</option><option ${attribute} selected>Current $317/mo</option><option>Alpha $12/mo</option></select>`);
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(317);
    expect(read().map(item => item.numericValue)).toEqual([317, 12]);
    expect(read()[0]).toMatchObject({ label: 'Current $317/mo', isPreselected: true, includedInTotals: true });
    expect(select.selectedIndex).toBe(1);
  });

  it.each(['multiple', 'size="4"', 'multiple size="4"'])('excludes hidden selected options from a %s listbox without changing selection', attribute => {
    const select = setup(`<select ${attribute}><option hidden selected>Hidden plan $317/mo</option><option>Visible plan $12/mo</option></select>`);
    select.options[0].selected = true;
    if (select.multiple) select.options[1].selected = true;
    const selected = [...select.options].map(option => option.selected);
    expect(read().map(item => item.numericValue)).toEqual([12]);
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(select.multiple ? 12 : 0);
    expect([...select.options].map(option => option.selected)).toEqual(selected);
    select.options[1].selected = true;
    const changed = [...select.options].map(option => option.selected);
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(12);
    expect([...select.options].map(option => option.selected)).toEqual(changed);
  });

  it.each(['data-clearview-ignore', 'data-clearview-badge', 'contenteditable="true"'])('does not let selected hidden options bypass their %s private boundary', attribute => {
    const select = setup(`<select><optgroup ${attribute} label="Private"><option hidden selected>Private plan $317/mo</option></optgroup><option>Visible plan $12/mo</option></select>`);
    expect(read().map(item => item.numericValue)).toEqual([12]);
    expect(receiptTotals(read()).totalRecurringMonthly).toBe(0);
    expect(select.selectedIndex).toBe(0);
  });

  it('does not import neighboring currency, refund or annual context into a selected option', () => {
    setup('<label>Pick a plan <select><option>Refund CAD $90/year</option><option selected>Current USD $12/mo</option><option>Conditional fee up to $300</option></select></label>');
    const receipt = read();
    expect(receiptTotals(receipt)).toEqual({ totalImmediateDue: 0, totalRecurringMonthly: 12 });
    expect(receipt[1]).toMatchObject({ currency: 'USD', amountKind: 'charge', cadence: 'monthly', includedInTotals: true, label: 'Current USD $12/mo' });
  });

  it('retains current financial exclusions for selected option prices', () => {
    setup('<select multiple><option selected>Current USD $12/mo then $30/mo after 12 months</option><option selected>Annual USD $120/year</option><option selected>Refund $20 one-time</option><option selected>Late fee $35 may apply</option><option selected>Plan CAD $8/mo</option><option selected>Service $5/seat</option><option selected>Plan $6/mo billed annually</option></select>');
    const receipt = read();
    expect(receiptTotals(receipt)).toEqual({ totalImmediateDue: 0, totalRecurringMonthly: 12 });
    expect(receipt.filter(item => item.includedInTotals).map(item => item.numericValue)).toEqual([12]);
    expect(receipt.filter(item => !item.includedInTotals).every(item => item.exclusionReason)).toBe(true);
    expect(receipt.find(item => item.numericValue === 30)?.exclusionReason).toMatch(/future/i);
    expect(receipt.find(item => item.numericValue === 6)?.exclusionReason).toMatch(/annual bill/i);
  });

  it('does not let native option text alter a neighboring static charge', () => {
    setup('<div data-price-row>Setup fee $99 <select><option>Annual refund $120/year</option><option selected>Plan $12/mo</option></select></div>');
    const receipt = read();
    expect(receiptTotals(receipt)).toEqual({ totalImmediateDue: 99, totalRecurringMonthly: 12 });
    expect(receipt[0]).toMatchObject({ label: 'Setup fee $99', cadence: 'one-time', amountKind: 'charge', includedInTotals: true });
  });

  it('does not borrow an unrelated checkbox selection or change choices during repair', () => {
    const select = setup('<div data-price-row><label><input type="checkbox" checked>Extra $5/mo</label><label>Plan<select><option>Alpha $12/mo</option><option selected>Beta $317/mo</option></select></label></div>');
    const report = scanDocument(document);
    expect(report.summary.totalRecurringMonthly).toBe(322);
    const snapshot = applySafeMode(document, report, { findingIds: [] });
    expect(select.selectedIndex).toBe(1);
    expect(document.querySelector('input')!.checked).toBe(true);
    expect(snapshot.records).toHaveLength(0);
  });

  it.each(['hidden', 'style="display:none"', 'contenteditable="true"'])('keeps a select inside %s outside receipt collection', attribute => {
    setup(`<div ${attribute}><select><option selected>Private plan $317/mo</option></select></div>`);
    expect(read()).toEqual([]);
  });
});
