import { beforeEach, describe, expect, it } from 'vitest';
import { applySafeMode, resolvePriceChoice, revertSafeMode, scanDocument } from '../src/index';
import { extractReceipt, receiptTotals } from '../src/receiptExtractor';

const split = (integer: string, cents = '.99') => `<span>$</span><strong>${integer}</strong><sup>${cents}</sup><span>/mo</span>`;
beforeEach(() => { document.body.innerHTML = ''; });
function receipt(markup: string) { document.body.innerHTML = markup; return extractReceipt(document.body); }

describe('bounded inline price fragments', () => {
  it('recognizes a whole inline price and cites its smallest whole source element', () => {
    const prices = receipt(`<div data-charge>Membership <span id="price">${split('29')}</span></div>`);
    expect(prices).toHaveLength(1);
    expect(prices[0]).toMatchObject({ amountText: '$29.99/mo', numericValue: 29.99, cadence: 'monthly', includedInTotals: true });
    expect(document.querySelector('#price')!.getAttribute('data-clearview-id')).toBe(prices[0].clearviewId);
    expect(prices[0].label).toBe('Membership $ 29 .99 /mo');
  });
  it('recognizes nested inline markup and a bounded run beside ordinary label text', () => {
    const prices = receipt(`<label><input type="checkbox" checked>Membership <span><b>${split('29')}</b></span></label><p>Other rate ${split('19')}</p>`);
    expect(prices.map(item => item.numericValue)).toEqual([29.99, 19.99]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(49.98);
  });
  it('suppresses only the overlapping old partial token, not a separate complete amount', () => {
    const prices = receipt('<div data-charge><span id="whole"><span>$29</span><sup>.99</sup><span>/mo</span></span> plus <span>$5/mo</span></div>');
    expect(prices.map(item => item.numericValue)).toEqual([29.99, 5]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(34.99);
  });
  it('preserves source whitespace separately from canonical numeric parsing', () => {
    const prices = receipt('<span><span>$</span> <strong>29</strong> <sup>.99</sup> <span>/mo</span></span>');
    expect(prices[0]).toMatchObject({ amountText: '$ 29 .99 /mo', numericValue: 29.99, cadence: 'monthly' });
  });
  it('includes visually present aria-hidden price fragments', () => {
    const prices = receipt(`<span aria-hidden="true">${split('29')}</span>`);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(29.99);
  });
  it('retains two equal visible charges instead of deduplicating by value', () => {
    const prices = receipt(`<p><span>${split('29')}</span></p><p><span>${split('29')}</span></p>`);
    expect(prices).toHaveLength(2);
    expect(prices[0].clearviewId).not.toBe(prices[1].clearviewId);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(59.98);
  });
  it.each(['position:absolute;clip:rect(0px,0px,0px,0px)', 'clip-path:inset(50%)',
    'clip-path:inset(0% 50%)', 'clip-path:inset(100% 0% 0%)'])('excludes a fully clipped price copy with %s', style => {
    const prices = receipt(`<span style="width:1px;height:1px;overflow:hidden;${style}">$29.99/mo</span><span id="visible">${split('29')}</span>`);
    expect(prices).toHaveLength(1);
    expect(prices[0].clearviewId).toBe(document.querySelector('#visible')!.getAttribute('data-clearview-id'));
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(29.99);
  });
  it('reports no identified visible price when only a fully clipped copy exists', () => {
    expect(receipt('<span style="position:absolute;clip:rect(0px,0px,0px,0px)">$29.99/mo</span>')).toEqual([]);
  });
  it.each(['clip:rect(0px,0px,0px,0px)', 'position:absolute;clip:rect(0px,10px,10px,0px)',
    'clip-path:inset(49%)', 'clip-path:inset(1px)'])('does not infer full clipping from %s', style => {
    expect(receipt(`<span style="${style}">$29.99/mo</span>`)[0].includedInTotals).toBe(true);
  });
  it('does not infer ancestor clipping across a positioned descendant', () => {
    const prices = receipt('<div style="position:absolute;clip:rect(0px,0px,0px,0px)"><span style="position:fixed">$29.99/mo</span></div>');
    expect(prices[0].includedInTotals).toBe(true);
  });
  it('keeps non-USD fragment currencies out of USD totals', () => {
    const prices = receipt('<span><b>CAD</b><strong>29</strong><sup>.99</sup><i>/mo</i></span>');
    expect(prices[0]).toMatchObject({ amountText: 'CAD29.99/mo', numericValue: 29.99, currency: 'CAD', includedInTotals: false });
  });
  it.each([
    '<span>seats</span>', '<button>Details</button>', '<a href="#details">Details</a>',
    '<input value="29">', '<span hidden>29</span>', '<span style="display:none">29</span>',
    '<span contenteditable="true">29</span>', '<textarea>29</textarea>', '<br>',
    '<label>29</label>', '<div>29</div>',
  ])('does not join through an unrelated or excluded node: %s', barrier => {
    const prices = receipt(`<span><span>$</span>${barrier}<span>29</span><sup>.99</sup><span>/mo</span></span>`);
    expect(prices).toEqual([]);
  });
  it('does not join direct text around a control or use entered content', () => {
    expect(receipt('<span>$<button>Details</button>29/mo</span>')).toEqual([]);
    expect(receipt('<span contenteditable="true">$29/mo</span><input value="$55/mo">')).toEqual([]);
  });
  it.each(['$29.99/mo', split('29')])('does not extract plaintext-only entered content: %s', entered => {
    expect(receipt(`<div contenteditable="plaintext-only">${entered}</div>`)).toEqual([]);
  });
  it('keeps plaintext-only entered content out of adjacent price evidence and classification', () => {
    const prices = receipt(`<div data-charge><span contenteditable="plaintext-only">secret refund $999/month</span><span>${split('29')}</span></div>`);
    expect(prices).toHaveLength(1);
    expect(prices[0]).toMatchObject({ numericValue: 29.99, amountKind: 'charge', includedInTotals: true });
    expect(JSON.stringify(prices)).not.toContain('secret');
    expect(JSON.stringify(prices)).not.toContain('999');
  });
  it('does not invent a decimal point or join digit-to-digit fragments', () => {
    expect(receipt('<span><i>$</i><b>29</b><sup>99</sup><i>/mo</i></span>')).toEqual([]);
  });
  it('does not combine conflicting billing periods into one token', () => {
    expect(receipt(`<span>${split('29')}<span>/yr</span></span>`)).toEqual([]);
  });
  it('keeps two current prices and a separate future price correctly classified', () => {
    const prices = receipt(`<p><span>${split('29')}</span> plus <span>${split('19')}</span> then <span>${split('49')}</span> after 12 months.</p>`);
    expect(prices.map(item => item.numericValue)).toEqual([29.99, 19.99, 49.99]);
    expect(prices.map(item => item.includedInTotals)).toEqual([true, true, false]);
    expect(prices[2].exclusionReason).toContain('Future');
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(49.98);
  });
  it('keeps identical old/current values tied to their own positions', () => {
    const prices = receipt(`<div data-charge>Previous price <span>${split('29')}</span> Current price <span>${split('29')}</span></div>`);
    expect(prices.map(item => item.includedInTotals)).toEqual([false, true]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(29.99);
  });
  it('keeps crossed-out whole or mixed constituent prices separate', () => {
    const prices = receipt(`<div data-charge><del>${split('99', '.00')}</del><span>${split('55', '.00')}</span></div><div data-charge><span>$</span><s><b>79</b></s><sup>.00</sup><span>/mo</span></div>`);
    expect(prices.map(item => item.numericValue)).toEqual([99, 55, 79]);
    expect(prices.map(item => item.includedInTotals)).toEqual([false, true, false]);
    expect(prices[2].exclusionReason).toContain('crossed-out');
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(55);
  });
  it('keeps a narrowly labeled split option from lending its checkbox to an outside price', () => {
    const prices = receipt(`<div data-charge><span id="base">$55/mo</span><label><input type="checkbox" checked>Monthly membership <span id="option">${split('9')}</span></label></div>`);
    expect(prices.map(item => item.includedInTotals)).toEqual([false, true]);
    expect(prices[0].exclusionReason).toMatch(/choice/i);
    expect(resolvePriceChoice(document.querySelector('#option')!)).toMatchObject({ kind: 'unique' });
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(9.99);
  });
  it('preserves source IDs on a fragment edit but changes its report evidence', () => {
    const first = receipt(`<span id="price">${split('29')}</span>`)[0];
    document.querySelector('strong')!.textContent = '39';
    const second = extractReceipt(document.body)[0];
    expect(second.clearviewId).toBe(first.clearviewId);
    expect(second.id).toBe(first.id);
    expect(second.amountText).toBe('$39.99/mo');
    expect(second.numericValue).toBe(39.99);
    expect(second.label).not.toBe(first.label);
  });
  it('rejects financial Apply after a nested fragment changes', () => {
    document.body.innerHTML = `<label><input type="checkbox" checked>Monthly membership <span>${split('29')}</span></label>`;
    const reviewed = scanDocument(document.body);
    const finding = reviewed.findings.find(item => item.ruleId === 'DP-001')!;
    document.querySelector('strong')!.textContent = '39';
    const snapshot = applySafeMode(document.body, reviewed, { findingIds: [finding.id] });
    expect(document.querySelector('input')!.checked).toBe(true);
    expect(snapshot.outcomes[0].status).toBe('skipped');
  });
  it('requires explicit choice and preserves exact checkbox rollback for a split amount', () => {
    document.body.innerHTML = `<label><input type="checkbox" checked>Monthly membership <span>${split('29')}</span></label>`;
    const reviewed = scanDocument(document.body);
    expect(reviewed.summary.totalRecurringMonthly).toBe(29.99);
    const financial = reviewed.findings.find(item => item.ruleId === 'DP-001')!;
    const snapshot = applySafeMode(document.body, reviewed, { findingIds: [financial.id] });
    expect(scanDocument(document.body).summary.totalRecurringMonthly).toBe(0);
    revertSafeMode(document.body, snapshot);
    expect(document.querySelector('input')!.checked).toBe(true);
    expect(scanDocument(document.body).summary.totalRecurringMonthly).toBe(29.99);
  });
  it('ignores ClearView badges inside a nested fragment wrapper', () => {
    const prices = receipt(`<span><span>$</span><b>29<span data-clearview-badge>✓ $999/mo</span></b><sup>.99</sup><i>/mo</i></span>`);
    expect(prices.map(item => item.numericValue)).toEqual([29.99]);
  });
  it('reads fresh hidden and clipping state on every extraction invocation', () => {
    receipt(`<span id="price">${split('29')}</span>`);
    const source = document.querySelector<HTMLElement>('#price')!;
    source.hidden = true;
    expect(extractReceipt(document.body)).toEqual([]);
    source.hidden = false;
    expect(receiptTotals(extractReceipt(document.body)).totalRecurringMonthly).toBe(29.99);
    source.style.cssText = 'position:absolute;clip:rect(0px,0px,0px,0px)';
    expect(extractReceipt(document.body)).toEqual([]);
    source.style.cssText = '';
    expect(receiptTotals(extractReceipt(document.body)).totalRecurringMonthly).toBe(29.99);
  });
  it('reads new ancestor visibility and clipping rules after a prior extraction', () => {
    receipt(`<div id="row"><span>${split('29')}</span></div>`);
    const row = document.querySelector<HTMLElement>('#row')!;
    row.style.visibility = 'hidden';
    expect(extractReceipt(document.body)).toEqual([]);
    row.style.visibility = 'visible';
    row.style.clipPath = 'inset(50%)';
    expect(extractReceipt(document.body)).toEqual([]);
    row.style.clipPath = 'inset(49%)';
    expect(receiptTotals(extractReceipt(document.body)).totalRecurringMonthly).toBe(29.99);
  });
  it('keeps later price classification live after an observable source-ID write', () => {
    if (!customElements.get('cv-test-price-source')) customElements.define('cv-test-price-source', class extends HTMLElement {
      static get observedAttributes() { return ['data-clearview-id']; }
      attributeChangedCallback() {
        const later = this.ownerDocument.querySelector<HTMLElement>('#later-price');
        if (later) later.style.opacity = '0.5';
      }
    });
    const prices = receipt('<cv-test-price-source data-charge>$10/mo</cv-test-price-source><span id="later-price" data-charge>$20/mo</span>');
    expect(prices.map(item => item.numericValue)).toEqual([10, 20]);
    expect(prices.map(item => item.isHiddenOrLowContrast)).toEqual([false, true]);
    expect(receiptTotals(prices).totalRecurringMonthly).toBe(30);
  });
});
