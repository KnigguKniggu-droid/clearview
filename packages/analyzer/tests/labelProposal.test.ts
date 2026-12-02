import { afterEach, describe, expect, it } from 'vitest';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

function fixture(html: string) {
  document.body.innerHTML = `<section style="color:#111827;background:#fff;font-size:16px">${html}</section>`;
  return document.querySelector('section')!;
}
function labelFinding(root: HTMLElement, target = root.querySelector('input,select,textarea')!) {
  const report = scanDocument(root);
  const finding = report.findings.find(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === target.getAttribute('data-clearview-id'))!;
  expect(finding).toBeDefined();
  return { report, finding };
}
afterEach(() => { document.body.innerHTML = ''; });

describe('reviewed accessible-name proposal', () => {
  it.each([
    ['placeholder priority', '<span>Sibling</span><input placeholder="  Account  number " name="account" id="account-id">', 'Account number'],
    ['name priority', '<span>Sibling</span><input name="account" id="account-id">', 'account'],
    ['ID priority', '<span>Sibling</span><input id="account-id">', 'account id'],
    ['sibling fallback', '<span>Phone number</span><input>', 'Phone number'],
    ['empty sibling fallback', '<span></span><input>', 'Unlabeled field — confirm its purpose'],
    ['no sibling fallback', '<input>', 'Unlabeled field — confirm its purpose'],
    ['existing sibling truncation', `<span>${'S'.repeat(100)}</span><input>`, 'S'.repeat(80)],
  ])('shows and applies the exact %s', (_name, html, expected) => {
    const root = fixture(html);
    const { report, finding } = labelFinding(root);
    expect(finding).toMatchObject({ proposedAccessibleName: expected, isAutoRepairable: true });
    const input = root.querySelector('input')!;
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(input.getAttribute('aria-label')).toBe(expected);
    expect(snapshot.outcomes).toEqual([{ findingId: finding.id, clearviewId: finding.clearviewId, status: 'applied' }]);
    revertSafeMode(root, snapshot);
    expect(input.hasAttribute('aria-label')).toBe(false);
  });

  it.each(['placeholder', 'name', 'id'])('keeps an over-limit %s manual without silently truncating it', attribute => {
    const root = fixture(`<span>Shorter fallback</span><input ${attribute}="${'A'.repeat(201)}">`);
    const { report, finding } = labelFinding(root);
    expect(finding.isAutoRepairable).toBe(false);
    expect(finding).not.toHaveProperty('proposedAccessibleName');
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes[0].status).toBe('skipped');
    expect(root.querySelector('input')!.hasAttribute('aria-label')).toBe(false);
  });

  it('accepts the exact 200-character boundary and does not use entered values', () => {
    const name = 'A'.repeat(200), root = fixture(`<input placeholder="${name}">`);
    root.querySelector('input')!.value = 'PRIVATE-ENTERED-VALUE';
    const { report, finding } = labelFinding(root);
    expect(finding).toHaveProperty('proposedAccessibleName', name);
    expect(JSON.stringify(report)).not.toContain('PRIVATE-ENTERED-VALUE');
  });

  it.each(['text', 'identity', 'following-text', 'placeholder', 'name', 'id'] as const)('rejects changed %s context and permits a fresh review', change => {
    const root = fixture('<span>Phone number</span><input>');
    if (change === 'following-text') root.querySelector('span')!.textContent = 'P'.repeat(80) + ' old context';
    const input = root.querySelector('input')!;
    const { report, finding } = labelFinding(root);
    const sibling = input.previousElementSibling!;
    if (change === 'text') sibling.textContent = 'Membership status';
    else if (change === 'identity') sibling.replaceWith(sibling.cloneNode(true));
    else if (change === 'following-text') sibling.textContent = 'P'.repeat(80) + ' new context';
    else input.setAttribute(change, 'New name');
    const rejected = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(rejected.outcomes[0]).toMatchObject({ status: 'skipped' });
    expect(input.hasAttribute('aria-label')).toBe(false);
    const fresh = labelFinding(root);
    const applied = applySafeMode(root, fresh.report, { findingIds: [fresh.finding.id] });
    expect(applied.outcomes[0].status).toBe('applied');
    expect(input.getAttribute('aria-label')).toBe(Reflect.get(fresh.finding, 'proposedAccessibleName'));
    revertSafeMode(root, applied);
  });

  it('rechecks the later label proposal after an earlier selected action changes its sibling', () => {
    const root = fixture('<label data-charge><input type="checkbox" checked>Optional membership $10/mo</label><div><span>Phone number</span><input type="text"></div>');
    const choice = root.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const field = root.querySelector<HTMLInputElement>('input[type=text]')!;
    const { report, finding } = labelFinding(root, field);
    const financial = report.findings.find(item => item.ruleId === 'DP-001')!;
    choice.addEventListener('change', () => { field.previousElementSibling!.textContent = 'New host context'; });
    const snapshot = applySafeMode(root, report, { findingIds: [financial.id, finding.id] });
    expect(snapshot.outcomes.find(item => item.findingId === financial.id)?.status).toBe('applied');
    expect(snapshot.outcomes.find(item => item.findingId === finding.id)?.status).toBe('skipped');
    expect(field.hasAttribute('aria-label')).toBe(false);
    revertSafeMode(root, snapshot);
    expect(choice.checked).toBe(true);
  });

  it('does not accept a changed serialized proposal as review authority', () => {
    const root = fixture('<span>Phone number</span><input>');
    const { report, finding } = labelFinding(root);
    Reflect.set(finding, 'proposedAccessibleName', 'Unreviewed name');
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes[0].status).toBe('skipped');
    expect(root.querySelector('input')!.hasAttribute('aria-label')).toBe(false);
  });

  it('preserves meaningful names and later host names while leaving unselected choices intact', () => {
    const root = fixture('<input aria-label="Known account" placeholder="Guess"><label data-charge><input type="checkbox" checked>Optional membership $10/mo</label><div><span>Phone number</span><input type="text"></div>');
    const field = root.querySelector<HTMLInputElement>('div input')!;
    const { report, finding } = labelFinding(root, field);
    expect(report.findings.some(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === root.querySelector('input')!.dataset.clearviewId)).toBe(false);
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(root.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
    field.setAttribute('aria-label', 'Host-verified name');
    revertSafeMode(root, snapshot);
    expect(field.getAttribute('aria-label')).toBe('Host-verified name');
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'aria-label', status: 'conflict' }));
    expect(root.querySelector('input')!.getAttribute('aria-label')).toBe('Known account');
  });
});
