import { afterEach, describe, expect, it, vi } from 'vitest';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';
import type { RepairSnapshot } from '../src/types';

const roots: HTMLElement[] = [];
const sessions: { root: HTMLElement; snapshot: RepairSnapshot }[] = [];
function setup(markup: string): HTMLElement {
  const root = document.createElement('section');
  root.innerHTML = markup;
  document.body.append(root);
  roots.push(root);
  return root;
}
function apply(root: HTMLElement, rules?: string[]): RepairSnapshot {
  const report = scanDocument(root);
  const snapshot = applySafeMode(root, report, { findingIds: report.findings.filter(item => item.isAutoRepairable && (!rules || rules.includes(item.ruleId))).map(item => item.id) });
  sessions.push({ root, snapshot });
  return snapshot;
}
afterEach(() => {
  for (const { root, snapshot } of sessions.splice(0)) revertSafeMode(root, snapshot);
  for (const root of roots.splice(0)) root.remove();
});

describe('native disabled financial choices', () => {
  it('keeps disabled fieldset choices manual and honors only the first legend exception', () => {
    const root = setup('<fieldset disabled><legend><label><input type="checkbox" checked>Membership $10/mo</label></legend><legend><label><input type="checkbox" checked>Protection $20/mo</label></legend><label><input type="checkbox" checked>Insurance $30/mo</label></fieldset>');
    const inputs = [...root.querySelectorAll('input')];
    expect(inputs.map(input => input.disabled)).toEqual([false, false, false]);
    expect(inputs.map(input => input.matches(':disabled'))).toEqual([false, true, true]);
    expect(scanDocument(root).findings.filter(item => item.ruleId === 'DP-001').map(item => item.isAutoRepairable)).toEqual([true, false, false]);
    const snapshot = apply(root, ['DP-001']);
    expect(inputs.map(input => input.checked)).toEqual([false, true, true]);
    revertSafeMode(root, snapshot);
    expect(inputs.map(input => input.checked)).toEqual([true, true, true]);
    expect(snapshot.revertOutcomes).toEqual([expect.objectContaining({ property: 'checked', status: 'restored' })]);
  });

  it('rejects a fieldset disabled after review without emitting choice events', () => {
    const root = setup('<fieldset><label><input type="checkbox" checked>Membership $20/mo</label></fieldset>');
    const input = root.querySelector('input')!;
    const changed = vi.fn();
    input.addEventListener('change', changed);
    const report = scanDocument(root);
    root.querySelector('fieldset')!.disabled = true;
    const snapshot = applySafeMode(root, report, { findingIds: report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    sessions.push({ root, snapshot });
    expect(input.checked).toBe(true);
    expect(changed).not.toHaveBeenCalled();
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
  });
});

describe('financial rollback semantic ownership', () => {
  const changes: [string, (root: HTMLElement, input: HTMLInputElement) => void][] = [
    ['price', root => { root.querySelector('label')!.lastChild!.textContent = 'Membership $200/mo'; }],
    ['label', root => { root.querySelector('label')!.lastChild!.textContent = 'Insurance $20/mo'; }],
    ['type', (_root, input) => { input.type = 'radio'; }],
    ['name', (_root, input) => { input.name = 'new-commitment'; }],
    ['value', (_root, input) => { input.value = 'premium'; }],
    ['required', (_root, input) => { input.required = true; }],
    ['disabled', (_root, input) => { input.disabled = true; }],
    ['fieldset disabled', root => { root.querySelector('fieldset')!.disabled = true; }],
    ['aria-disabled', (_root, input) => { input.setAttribute('aria-disabled', 'true'); }],
    ['accessible label', (_root, input) => { input.setAttribute('aria-label', 'Annual insurance'); }],
    ['hidden', root => { root.querySelector('label')!.hidden = true; }],
    ['control parent', (root, input) => { root.querySelector('aside')!.append(input); }],
    ['form action', root => { root.querySelector('form')!.action = '/different-enrollment'; }],
    ['new sibling control', root => { root.querySelector('label')!.append(document.createElement('input')); }],
  ];
  it.each(changes)('preserves the unchecked choice when %s changes after Apply', (_name, change) => {
    const root = setup('<form><fieldset><label><input type="checkbox" name="membership" checked>Membership $20/mo</label><aside></aside></fieldset></form>');
    const input = root.querySelector('input')!;
    const snapshot = apply(root, ['DP-001']);
    expect(input.checked).toBe(false);
    const changed = vi.fn();
    input.addEventListener('change', changed);
    change(root, input);
    revertSafeMode(root, snapshot);
    expect(input.checked).toBe(false);
    expect(changed).not.toHaveBeenCalled();
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'checked', status: 'conflict' }));
  });

  it('protects a separate price beside a wrapping label', () => {
    const root = setup('<div><label><input type="checkbox" checked>Membership</label><span>$20/mo</span></div>');
    const snapshot = apply(root, ['DP-001']);
    root.querySelector('span:not([data-clearview-badge])')!.textContent = '$200/mo';
    revertSafeMode(root, snapshot);
    expect(root.querySelector('input')!.checked).toBe(false);
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'checked', status: 'conflict' }));
  });

  it.each(['', 'data-price-row', 'data-charge'])('protects a sibling recurring price when the label also contains an upfront price (%s)', attribute => {
    const root = setup(`<div ${attribute}><label><input type="checkbox" checked>Membership setup fee $0</label><span>$20/mo</span></div>`);
    const snapshot = apply(root, ['DP-001']);
    root.querySelector('span:not([data-clearview-badge])')!.textContent = '$200/mo';
    revertSafeMode(root, snapshot);
    expect(root.querySelector('input')!.checked).toBe(false);
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'checked', status: 'conflict' }));
  });

  it('protects changed aria-labelledby text outside the option row', () => {
    const root = setup('<p id="meaning">Membership choice</p><div><label><input type="checkbox" aria-labelledby="meaning" checked>Membership $20/mo</label></div>');
    const snapshot = apply(root, ['DP-001']);
    root.querySelector('p')!.textContent = 'Annual insurance choice';
    revertSafeMode(root, snapshot);
    expect(root.querySelector('input')!.checked).toBe(false);
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'checked', status: 'conflict' }));
  });

  it('does not bless semantic changes made by the host during the clearing event', () => {
    const root = setup('<label><input type="checkbox" checked>Membership $20/mo</label>');
    const input = root.querySelector('input')!;
    input.addEventListener('change', () => { root.querySelector('label')!.lastChild!.textContent = 'Insurance $200/mo'; });
    const snapshot = apply(root, ['DP-001']);
    revertSafeMode(root, snapshot);
    expect(input.checked).toBe(false);
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'checked', status: 'conflict' }));
  });

  it('restores multiple choices and owned label, focus, and disclosure repairs without false conflicts', () => {
    const root = setup('<div style="opacity:.6"><input type="checkbox" name="membership" tabindex="5" checked><span style="font-size:9px;color:#aaa">Membership $20/mo</span></div><label><input type="checkbox" checked>Protection $8/mo</label>');
    const before = [...root.querySelectorAll<HTMLElement>('*')].map(element => ({ element, style: element.getAttribute('style'), label: element.getAttribute('aria-label'), tab: element.getAttribute('tabindex') }));
    const snapshot = apply(root);
    expect(snapshot.outcomes.every(item => item.status === 'applied')).toBe(true);
    expect([...root.querySelectorAll('input')].map(input => input.checked)).toEqual([false, false]);
    expect(root.querySelector('input')!.getAttribute('aria-label')).toBe('membership');
    expect(scanDocument(root)).toMatchObject({ safeModeActive: true, repairState: 'active' });
    revertSafeMode(root, snapshot);
    expect(snapshot.revertOutcomes.every(item => item.status === 'restored')).toBe(true);
    expect([...root.querySelectorAll('input')].map(input => input.checked)).toEqual([true, true]);
    for (const saved of before) {
      expect(saved.element.getAttribute('style')).toBe(saved.style);
      expect(saved.element.getAttribute('aria-label')).toBe(saved.label);
      expect(saved.element.getAttribute('tabindex')).toBe(saved.tab);
    }
  });

  it.each(['data-receipt-total', ''])('restores a priced option when its surrounding order total updates after each choice event (%s)', attribute => {
    const root = setup(`<div><label><input type="checkbox" checked>Membership $20/mo</label><div ${attribute}>Monthly total <strong>$20/mo</strong></div></div>`);
    const input = root.querySelector('input')!;
    input.addEventListener('change', () => { root.querySelector('strong')!.textContent = input.checked ? '$20/mo' : '$0/mo'; });
    const snapshot = apply(root, ['DP-001']);
    expect(input.checked).toBe(false);
    expect(root.querySelector('strong')!.textContent).toBe('$0/mo');
    expect(scanDocument(root)).toMatchObject({ safeModeActive: true, repairState: 'active' });
    revertSafeMode(root, snapshot);
    expect(input.checked).toBe(true);
    expect(root.querySelector('strong')!.textContent).toBe('$20/mo');
    expect(snapshot.revertOutcomes).toEqual([expect.objectContaining({ property: 'checked', status: 'restored' })]);
  });
});

describe('live action preconditions', () => {
  it('retains a real label supplied by the preceding checkbox change handler', () => {
    const root = setup('<div><input type="checkbox" checked>Membership $20/mo</div>');
    const input = root.querySelector('input')!;
    input.addEventListener('change', () => input.setAttribute('aria-label', 'Host-confirmed membership choice'));
    const snapshot = apply(root, ['DP-001', 'WCAG-3.3.2']);
    expect(input.getAttribute('aria-label')).toBe('Host-confirmed membership choice');
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'skipped']);
  });

  it.each(['detach', 'hide', 'positive tabindex changed'])('skips later actions when the host causes %s', change => {
    const root = setup('<div><input type="checkbox" tabindex="5" checked>Membership $20/mo</div>');
    const input = root.querySelector('input')!;
    input.addEventListener('change', () => {
      if (change === 'detach') input.remove();
      else if (change === 'hide') input.parentElement!.hidden = true;
      else input.tabIndex = -1;
    });
    const snapshot = apply(root, ['DP-001', 'WCAG-3.3.2', 'WCAG-2.4.3']);
    expect(input.hasAttribute('aria-label')).toBe(false);
    expect(input.tabIndex).toBe(change === 'positive tabindex changed' ? -1 : 5);
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'skipped', 'skipped']);
  });

  it('revalidates keyboard ownership added by a preceding choice event', () => {
    const root = setup('<label><input type="checkbox" checked>Membership $20/mo</label><section><div data-clickable>Continue</div></section>');
    root.querySelector('input')!.addEventListener('change', () => root.querySelector('section')!.setAttribute('role', 'button'));
    const snapshot = apply(root, ['DP-001', 'WCAG-2.1.1']);
    const control = root.querySelector('div')!;
    expect(control.hasAttribute('role')).toBe(false);
    expect(control.hasAttribute('tabindex')).toBe(false);
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'skipped']);
  });

  it('does not clear a later choice after the host changes its price', () => {
    const root = setup('<label><input type="checkbox" checked>Protection $8/mo</label><label><input type="checkbox" checked>Membership $20/mo</label>');
    const inputs = root.querySelectorAll('input');
    inputs[0].addEventListener('change', () => { root.querySelectorAll('label')[1].lastChild!.textContent = 'Membership $200/mo'; });
    const snapshot = apply(root, ['DP-001']);
    expect([...inputs].map(input => input.checked)).toEqual([false, true]);
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'skipped']);
  });
});

describe('synchronous attribute callbacks', () => {
  let customId = 0;
  function customCheckbox(change: (input: HTMLInputElement) => void): string {
    const name = `cv-repair-safety-${++customId}`;
    customElements.define(name, class extends HTMLInputElement {
      static observedAttributes = ['aria-label'];
      attributeChangedCallback(_attribute: string, _before: string | null, after: string | null): void {
        if (after === 'membership') change(this);
      }
    }, { extends: 'input' });
    return name;
  }

  it('does not authorize another option whose price changes during a label write', () => {
    const name = customCheckbox(input => { input.closest('section')!.querySelector('label')!.lastChild!.textContent = 'Protection $200/mo'; });
    const root = setup(`<div><input is="${name}" name="membership" type="checkbox" checked>Membership $20/mo</div><label><input type="checkbox" checked>Protection $8/mo</label>`);
    const snapshot = apply(root, ['DP-001', 'WCAG-3.3.2']);
    expect([...root.querySelectorAll('input')].map(input => input.checked)).toEqual([false, true]);
    expect(snapshot.outcomes.at(-1)).toMatchObject({ status: 'skipped' });
  });

  const changes: [string, (input: HTMLInputElement) => void][] = [
    ['price', input => { input.parentElement!.lastChild!.textContent = 'Membership $200/mo'; }],
    ['name', input => { input.name = 'other-choice'; }],
    ['type', input => { input.type = 'radio'; }],
    ['required', input => { input.required = true; }],
    ['disabled', input => { input.disabled = true; }],
    ['label references', input => { input.setAttribute('aria-labelledby', 'changed-meaning'); }],
  ];
  it.each(changes)('does not authorize a same-target %s change during a label write', (_name, change) => {
    const name = customCheckbox(change);
    const root = setup(`<p id="changed-meaning">Annual insurance</p><div><input is="${name}" name="membership" type="checkbox" tabindex="5" checked>Membership $20/mo</div>`);
    const input = root.querySelector('input')!;
    const snapshot = apply(root, ['DP-001', 'WCAG-3.3.2', 'WCAG-2.4.3']);
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'conflict', 'skipped']);
    expect(input.tabIndex).toBe(5);
    revertSafeMode(root, snapshot);
    expect(input.checked).toBe(false);
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'checked', status: 'conflict' }));
  });

  it('does not claim or restore a label that the host replaces inside the callback', () => {
    const name = customCheckbox(input => input.setAttribute('aria-label', 'Host-verified membership'));
    const root = setup(`<div><input is="${name}" name="membership" type="checkbox" checked>Membership $20/mo</div>`);
    const input = root.querySelector('input')!;
    const snapshot = apply(root, ['DP-001', 'WCAG-3.3.2']);
    expect(input.getAttribute('aria-label')).toBe('Host-verified membership');
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'conflict']);
    revertSafeMode(root, snapshot);
    expect(input.getAttribute('aria-label')).toBe('Host-verified membership');
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'aria-label', status: 'conflict' }));
  });

  it.each(['parent control', 'nested control', 'removed click handler', 'parent control after tabindex'])('rechecks keyboard eligibility after an attribute callback creates %s', change => {
    const name = `cv-keyboard-safety-${++customId}`;
    const observed = change === 'parent control after tabindex' ? 'tabindex' : 'role';
    customElements.define(name, class extends HTMLDivElement {
      static observedAttributes = [observed];
      attributeChangedCallback(_attribute: string, _before: string | null, after: string | null): void {
        if (after !== (observed === 'role' ? 'button' : '0') || !this.isConnected) return;
        if (change === 'nested control') this.append(document.createElement('button'));
        else if (change === 'removed click handler') this.onclick = null;
        else this.parentElement!.setAttribute('role', 'button');
      }
    }, { extends: 'div' });
    const root = setup(`<div><div is="${name}">Continue</div></div>`);
    const target = root.querySelector<HTMLElement>('[is]')!;
    const clicked = vi.fn();
    target.onclick = clicked;
    const snapshot = apply(root, ['WCAG-2.1.1']);
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(clicked).not.toHaveBeenCalled();
    expect(target.getAttribute('tabindex')).toBe(observed === 'role' ? null : '0');
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'conflict' })]);
  });
});
