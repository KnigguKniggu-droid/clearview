import { beforeEach, describe, expect, it } from 'vitest';
import { accessibleName, ownText, visibleText } from '../src/dom';
import { scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });
const sentinel = 'SYNTHETIC_C44_PRIVATE_TEXT';
const editableValues = ['true', 'TRUE', 'TrUe', '', 'plaintext-only', 'PLAINTEXT-ONLY', 'PlainText-Only'];

describe('editable-value privacy in complete audit reports', () => {
  it.each(editableValues.flatMap(value => [[value, false], [value, true]] as const))('excludes %j editable text (inherited=%s) from the complete report', (value, inherited) => {
    const content = `<span id="private" ${inherited ? '' : `contenteditable="${value}"`} style="color:#aaa">${sentinel} $317/mo</span>`;
    document.body.innerHTML = `<section style="background:white;color:#111827">${inherited ? `<div contenteditable="${value}"><div>${content}</div></div>` : content}</section>`;
    const source = document.querySelector('#private')!, before = source.textContent;
    const report = scanDocument(document);
    expect(JSON.stringify(report)).not.toContain(sentinel);
    expect(report.financialCommitments).toEqual([]);
    expect(report.findings).toEqual([]);
    expect(report.summary.totalRecurringMonthly).toBe(0);
    expect(ownText(source)).toBe(''); expect(visibleText(source)).toBe(''); expect(accessibleName(source)).toBe('');
    expect(document.querySelector('#private')).toBe(source);
    expect(source.textContent).toBe(before);
  });

  it.each(['plaintext-only', 'PLAINTEXT-ONLY'])('keeps an adjacent public price while excluding %s evidence and price context', value => {
    document.body.innerHTML = `<div data-price-row style="background:white;color:#111827"><span>Public plan $12/mo</span><span id="private" contenteditable="${value}" style="color:#aaa">${sentinel} $317/mo</span></div>`;
    const source = document.querySelector('#private')!, before = source.textContent;
    const report = scanDocument(document);
    expect(JSON.stringify(report)).not.toContain(sentinel);
    expect(report.findings).toEqual([]);
    expect(report.financialCommitments).toEqual([expect.objectContaining({ label: 'Public plan $12/mo', amountText: '$12/mo', numericValue: 12, includedInTotals: true })]);
    expect(report.summary.totalRecurringMonthly).toBe(12);
    expect(source.textContent).toBe(before);
  });

  it.each(['true', '', 'plaintext-only'])('preserves conservative ancestor exclusion for false child controls inside %j', value => {
    document.body.innerHTML = `<div contenteditable="${value}"><button id="private" contenteditable="false" style="background:white;color:#aaa">${sentinel} $317/mo</button></div>`;
    const source = document.querySelector('#private')!, before = source.textContent;
    const report = scanDocument(document);
    expect(JSON.stringify(report)).not.toContain(sentinel);
    expect(report.financialCommitments).toEqual([]);
    expect(source.textContent).toBe(before);
  });

  it('still analyzes authored noneditable public content outside an editor', () => {
    document.body.innerHTML = '<div contenteditable="false" style="background:white;color:#111827">Public plan $12/mo</div>';
    const report = scanDocument(document);
    expect(report.financialCommitments).toEqual([expect.objectContaining({ label: 'Public plan $12/mo', numericValue: 12 })]);
    expect(report.summary.totalRecurringMonthly).toBe(12);
  });

  it('keeps input and textarea values out of the report without changing the values', () => {
    document.body.innerHTML = `<input id="field"><textarea id="notes">${sentinel} $317/mo</textarea><input id="password" type="password">`;
    const field = document.querySelector<HTMLInputElement>('#field')!, notes = document.querySelector<HTMLTextAreaElement>('#notes')!, password = document.querySelector<HTMLInputElement>('#password')!;
    field.value = `${sentinel} $317/mo`; password.value = sentinel;
    const before = [field.value, notes.value, password.value];
    const report = scanDocument(document);
    expect(JSON.stringify(report)).not.toContain(sentinel);
    expect(report.financialCommitments).toEqual([]);
    expect([field.value, notes.value, password.value]).toEqual(before);
  });
});
