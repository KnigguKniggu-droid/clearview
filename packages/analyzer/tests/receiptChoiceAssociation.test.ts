import { afterEach, describe, expect, it } from 'vitest';
import { resolvePriceChoice, scanDocument } from '../src/index';
import type { AuditReport } from '../src/types';

const roots: HTMLElement[] = [];
function setup(markup: string) {
  const root = document.createElement('section');
  root.innerHTML = markup;
  document.body.append(root);
  roots.push(root);
  return root;
}
afterEach(() => { for (const root of roots.splice(0)) root.remove(); });

function amounts(report: AuditReport) {
  return report.financialCommitments.map(item => ({
    amount: item.numericValue, selected: item.isPreselected, included: item.includedInTotals,
  }));
}

describe('receipt price-to-checkbox association', () => {
  it('keeps ambiguous shared-row prices separate before and after reordering the same controls', () => {
    const root = setup('<div data-price-row><input id="membership" type="checkbox" checked><span>Membership $10/mo</span><input id="protection" type="checkbox"><span>Protection $20/mo</span></div>');
    const row = root.firstElementChild!;
    const membership = root.querySelector<HTMLInputElement>('#membership')!;
    const protection = root.querySelector<HTMLInputElement>('#protection')!;
    const prices = [...root.querySelectorAll('span')];
    const before = scanDocument(root);
    row.insertBefore(protection, membership);
    const after = scanDocument(root);
    expect([membership.checked, protection.checked]).toEqual([true, false]);
    expect(before.financialCommitments.map(item => item.clearviewId)).toEqual(prices.map(price => price.getAttribute('data-clearview-id')));
    expect(after.financialCommitments.map(item => item.clearviewId)).toEqual(before.financialCommitments.map(item => item.clearviewId));
    for (const report of [before, after]) {
      expect(amounts(report)).toEqual([
        { amount: 10, selected: false, included: false },
        { amount: 20, selected: false, included: false },
      ]);
      expect(report.summary.totalImmediateDue).toBe(0);
      expect(report.summary.totalRecurringMonthly).toBe(0);
      for (const item of report.financialCommitments) expect(item.exclusionReason).toMatch(/choice|ambiguous|association/i);
    }
  });

  it('uses the intended checked state for separate wrapping labels inside one row', () => {
    const root = setup('<div data-price-row><label><input id="membership" type="checkbox" checked><span>Membership $10/mo</span></label><label><input id="protection" type="checkbox"><span>Protection $20/mo</span></label></div>');
    const before = scanDocument(root);
    expect(amounts(before)).toEqual([
      { amount: 10, selected: true, included: true },
      { amount: 20, selected: false, included: false },
    ]);
    expect(before.summary.totalRecurringMonthly).toBe(10);
    const membership = root.querySelector<HTMLInputElement>('#membership')!;
    const protection = root.querySelector<HTMLInputElement>('#protection')!;
    membership.checked = false;
    protection.checked = true;
    const after = scanDocument(root);
    expect(amounts(after)).toEqual([
      { amount: 10, selected: false, included: false },
      { amount: 20, selected: true, included: true },
    ]);
    expect(after.summary.totalRecurringMonthly).toBe(20);
  });

  it('uses explicit for-label associations despite opposite control order', () => {
    const root = setup('<div data-price-row><input id="protection" type="checkbox"><input id="membership" type="checkbox" checked><label for="membership"><span>Membership $10/mo</span></label><label for="protection"><span>Protection $20/mo</span></label></div>');
    const before = scanDocument(root);
    expect(amounts(before)).toEqual([
      { amount: 10, selected: true, included: true },
      { amount: 20, selected: false, included: false },
    ]);
    expect(before.summary.totalRecurringMonthly).toBe(10);
    const row = root.firstElementChild!;
    const membership = root.querySelector<HTMLInputElement>('#membership')!;
    const protection = root.querySelector<HTMLInputElement>('#protection')!;
    row.insertBefore(membership, protection);
    const after = scanDocument(root);
    expect(amounts(after)).toEqual(amounts(before));
    expect(after.summary.totalRecurringMonthly).toBe(10);
  });

  const ambiguousLabels = [
    ['broad implicit label', '<label><input type="checkbox" checked>Membership $10/mo<input type="checkbox" checked>Protection $20/mo</label>'],
    ['mixed-state broad implicit label', '<label><input type="checkbox" checked>Membership $10/mo<input type="checkbox">Protection $20/mo</label>'],
    ['explicit label with two descendant choices', '<label for="a"><input id="a" type="checkbox" checked>Membership $10/mo<input type="checkbox" checked>Protection $20/mo</label>'],
    ['external for-target contradicts descendant checkbox', '<input id="outside" type="checkbox" checked><label for="outside"><input type="checkbox">Protection $20/mo</label>'],
    ['unresolved explicit for with descendant checkbox', '<label for="missing"><input type="checkbox" checked>Membership $10/mo</label>'],
    ['non-checkbox explicit control with descendant checkbox', '<input id="account"><label for="account"><input type="checkbox" checked>Membership $10/mo</label>'],
    ['non-checkbox implicit control before checkbox', '<label><input name="account"><input type="checkbox" checked>Membership $10/mo</label>'],
    ['duplicate external control IDs', '<input id="duplicate" type="checkbox" checked><input id="duplicate" type="checkbox"><label for="duplicate">Membership $10/mo</label>'],
    ['contradictory enclosing label outside a nested price context', '<input id="outside" type="checkbox" checked><label for="outside"><div data-price-row><input type="checkbox" checked><span>Membership $10/mo</span></div></label>'],
  ];
  it.each(ambiguousLabels)('does not use an arbitrary checkbox from %s', (_name, markup) => {
    const root = setup(markup);
    const report = scanDocument(root);
    expect(report.financialCommitments.length).toBeGreaterThan(0);
    for (const item of report.financialCommitments) {
      expect(item).toMatchObject({ isPreselected: false, includedInTotals: false,
        exclusionReason: 'This price cannot be linked to one choice. Check the page before choosing.' });
    }
    expect(report.summary.totalRecurringMonthly).toBe(0);
  });

  it('keeps two prices bound to the same unique checkbox context', () => {
    const root = setup('<div data-price-row><label><input type="checkbox" checked>Membership</label><span>Setup fee $5</span><span>$10/mo</span></div>');
    const before = scanDocument(root);
    expect(before.summary).toMatchObject({ totalImmediateDue: 5, totalRecurringMonthly: 10 });
    expect(before.financialCommitments.every(item => item.includedInTotals && item.isPreselected)).toBe(true);
    root.querySelector('input')!.checked = false;
    const after = scanDocument(root);
    expect(after.summary).toMatchObject({ totalImmediateDue: 0, totalRecurringMonthly: 0 });
    expect(after.financialCommitments.every(item => !item.includedInTotals && !item.isPreselected)).toBe(true);
  });

  it.each(['$10/mo', 'USD 10/month', 'CA$10/month', '€10/month'])('does not lend a separately priced label checkbox to its neighboring base price (%s)', addonPrice => {
    const root = setup(`<div data-price-row><span id="base-price">Base plan $50/mo</span><label><input id="addon" type="checkbox" checked>Device membership <span id="addon-price">${addonPrice}</span></label></div>`);
    const base = root.querySelector<HTMLElement>('#base-price')!;
    const inside = root.querySelector<HTMLElement>('#addon-price')!;
    const checkbox = root.querySelector<HTMLInputElement>('#addon')!;
    const before = scanDocument(root);
    expect(resolvePriceChoice(base)).toMatchObject({ kind: 'ambiguous', checkbox: null });
    expect(resolvePriceChoice(inside)).toMatchObject({ kind: 'unique', checkbox });
    const baseBefore = before.financialCommitments.find(item => item.numericValue === 50)!;
    expect(baseBefore).toMatchObject({ isPreselected: false, includedInTotals: false,
      exclusionReason: 'This price cannot be linked to one choice. Check the page before choosing.' });
    expect(before.summary.totalRecurringMonthly).toBe(addonPrice.startsWith('CA') || addonPrice.startsWith('€') ? 0 : 10);
    checkbox.checked = false;
    const after = scanDocument(root);
    expect(after.financialCommitments.find(item => item.id === baseBefore.id)).toEqual(baseBefore);
    expect(after.financialCommitments.find(item => item.numericValue === 10)).toMatchObject({ isPreselected: false, includedInTotals: false,
      exclusionReason: 'Option is not selected or is only suggested.' });
    expect(after.summary.totalRecurringMonthly).toBe(0);
  });

  it('keeps both prices inside one checkbox label associated with that choice', () => {
    const root = setup('<div data-price-row><label><input type="checkbox" checked>Membership <span>$50/mo</span> and protection <span>$10/mo</span></label></div>');
    const checkbox = root.querySelector('input')!;
    for (const source of root.querySelectorAll('span')) expect(resolvePriceChoice(source)).toMatchObject({ kind: 'unique', checkbox });
    expect(scanDocument(root).summary.totalRecurringMonthly).toBe(60);
    checkbox.checked = false;
    expect(scanDocument(root).summary.totalRecurringMonthly).toBe(0);
  });

  it('does not treat hidden label prices or field values as visible price boundaries', () => {
    const root = setup('<div data-price-row><label><input id="choice" type="checkbox" checked>Membership <span hidden>$100/mo</span><input value="$90/mo"></label><span id="outside-price">$10/mo</span></div>');
    const source = root.querySelector<HTMLElement>('#outside-price')!;
    expect(resolvePriceChoice(source)).toMatchObject({ kind: 'unique', checkbox: root.querySelector('#choice') });
    expect(scanDocument(root).summary.totalRecurringMonthly).toBe(10);
  });

  it('keeps ordinary fixed charges with no checkbox context', () => {
    const root = setup('<div data-charge><span>Setup fee $5</span></div><p>Base plan $10/mo</p>');
    expect(scanDocument(root).summary).toMatchObject({ totalImmediateDue: 5, totalRecurringMonthly: 10 });
  });

  const resolutionCases = [
    { name: 'paragraph itself', markup: '<p id="context" data-price>Base plan $10/mo</p>', kind: 'none' },
    { name: 'inline parent with one checkbox', markup: '<div id="context"><input id="choice" type="checkbox"><span data-price>Membership $10/mo</span></div>', kind: 'unique' },
    { name: 'explicit external checkbox', markup: '<input id="choice" type="checkbox"><label id="context" for="choice"><span data-price>Membership $10/mo</span></label>', kind: 'unique' },
    { name: 'wrapping label around a nested price context', markup: '<label><div id="context" data-price-row><input id="choice" type="checkbox"><span data-price>Membership $10/mo</span></div></label>', kind: 'unique' },
    { name: 'non-checkbox label without a choice', markup: '<input id="account"><label id="context" for="account"><span data-price>Setup fee $5</span></label>', kind: 'none' },
    { name: 'label without a control or explicit for', markup: '<label id="context"><span data-price>Setup fee $5</span></label>', kind: 'none' },
    { name: 'unresolved explicit label without descendants', markup: '<label id="context" for="missing"><span data-price>Membership $10/mo</span></label>', kind: 'ambiguous' },
  ];
  it.each(resolutionCases)('returns the original context and exact control without DOM tagging: $name', ({ markup, kind }) => {
    const root = setup(markup);
    const source = root.querySelector<HTMLElement>('[data-price]')!;
    const before = root.innerHTML;
    const resolved = resolvePriceChoice(source);
    expect(resolved.context).toBe(root.querySelector('#context'));
    expect(resolved.kind).toBe(kind);
    expect(resolved.checkbox).toBe(kind === 'unique' ? root.querySelector('#choice') : null);
    expect(root.innerHTML).toBe(before);
    expect(root.querySelectorAll('[data-clearview-id]')).toHaveLength(0);
  });
});
