import { afterEach, describe, expect, it, vi } from 'vitest';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';
import type { AuditReport, RepairSnapshot } from '../src/types';

const sessions: { root: HTMLElement; snapshot?: RepairSnapshot }[] = [];
const bases: HTMLBaseElement[] = [];
function setInitialBase() {
  const base = document.createElement('base');
  base.href = 'https://billing.example/original/';
  document.head.prepend(base);
  bases.push(base);
  return base;
}
function setup(markup: string) {
  const root = document.createElement('section');
  root.innerHTML = markup;
  document.body.append(root);
  sessions.push({ root });
  return root;
}
function apply(root: HTMLElement, report: AuditReport, all = false) {
  const snapshot = applySafeMode(root, report, { findingIds: report.findings.filter(item => all ? item.isAutoRepairable : item.ruleId === 'DP-001').map(item => item.id) });
  sessions.find(session => session.root === root)!.snapshot = snapshot;
  return snapshot;
}
function listen(input: HTMLInputElement) {
  const inputEvent = vi.fn();
  const changeEvent = vi.fn();
  input.addEventListener('input', inputEvent);
  input.addEventListener('change', changeEvent);
  return { inputEvent, changeEvent };
}
function expectNoEvents(events: ReturnType<typeof listen>) {
  expect(events.inputEvent).not.toHaveBeenCalled();
  expect(events.changeEvent).not.toHaveBeenCalled();
}
function replaceRow(input: HTMLInputElement) {
  const row = input.closest('[data-price-row]')!;
  const replacement = row.cloneNode(true) as HTMLElement;
  replacement.querySelector('input')!.replaceWith(input);
  row.replaceWith(replacement);
}

afterEach(() => {
  for (const { root, snapshot } of sessions.splice(0)) {
    if (snapshot) revertSafeMode(root, snapshot);
    root.remove();
  }
  for (const base of bases.splice(0)) base.remove();
});

describe('resolved form destination', () => {
  it('rejects a changed relative action destination after review', () => {
    const base = setInitialBase();
    const root = setup('<form action="enroll" method="post"><label><input type="checkbox" checked>Membership $20/mo</label></form>');
    const input = root.querySelector('input')!;
    const form = input.form!;
    const events = listen(input);
    const report = scanDocument(root);
    expect(form.action).toBe('https://billing.example/original/enroll');
    base.href = 'https://billing.example/different/';
    expect(input.form).toBe(form);
    expect(form.getAttribute('action')).toBe('enroll');
    expect(form.action).toBe('https://billing.example/different/enroll');
    const snapshot = apply(root, report);
    expect(input.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
  });

  it('rejects a later relative action after the first selected choice changes the base', () => {
    const base = setInitialBase();
    const root = setup('<form action="https://billing.example/fixed" method="post"><label><input type="checkbox" checked>Protection $8/mo</label></form><form action="enroll" method="post"><label><input type="checkbox" checked>Membership $20/mo</label></form>');
    const [first, second] = [...root.querySelectorAll('input')];
    const events = listen(second);
    const report = scanDocument(root);
    first.addEventListener('change', () => { base.href = 'https://billing.example/different/'; }, { once: true });
    const snapshot = apply(root, report);
    expect(first.checked).toBe(false);
    expect(second.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'skipped']);
    revertSafeMode(root, snapshot);
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.revertOutcomes).toEqual([expect.objectContaining({ property: 'checked', status: 'restored' })]);
  });

  it('does not restore a relative-action choice into a changed destination', () => {
    const base = setInitialBase();
    const root = setup('<form action="enroll" method="post"><label><input type="checkbox" checked>Membership $20/mo</label></form>');
    const input = root.querySelector('input')!;
    const snapshot = apply(root, scanDocument(root));
    expect(input.checked).toBe(false);
    const events = listen(input);
    base.href = 'https://billing.example/different/';
    const status = scanDocument(root);
    revertSafeMode(root, snapshot);
    expect(input.checked).toBe(false);
    expectNoEvents(events);
    expect(status).toMatchObject({ safeModeActive: false, repairState: 'expired', repairSummary: { nodes: 0 } });
    expect(snapshot.revertOutcomes).toEqual([expect.objectContaining({ property: 'checked', status: 'conflict' })]);
  });

  it('keeps an unchanged absolute action authorized when the unrelated base changes', () => {
    const base = setInitialBase();
    const root = setup('<form action="https://billing.example/fixed" method="post"><label><input type="checkbox" checked>Membership $20/mo</label></form>');
    const input = root.querySelector('input')!;
    const events = listen(input);
    const report = scanDocument(root);
    base.href = 'https://billing.example/different/';
    expect(input.form!.action).toBe('https://billing.example/fixed');
    const snapshot = apply(root, report);
    expect(input.checked).toBe(false);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'applied' })]);
    base.href = 'https://other.example/another/';
    expect(scanDocument(root)).toMatchObject({ safeModeActive: true, repairState: 'active' });
    revertSafeMode(root, snapshot);
    expect(input.checked).toBe(true);
    expect(snapshot.revertOutcomes).toEqual([expect.objectContaining({ property: 'checked', status: 'restored' })]);
    expect(events.inputEvent).toHaveBeenCalledTimes(2);
    expect(events.changeEvent).toHaveBeenCalledTimes(2);
  });
});

const changes: [string, (input: HTMLInputElement, root: HTMLElement) => void][] = [
  ['form action', input => { input.form!.action = '/different-enrollment'; }],
  ['form method', input => { input.form!.method = 'get'; }],
  ['implicit form owner', (input, root) => { root.querySelector('form[data-other]')!.append(input.closest('[data-price-row]')!); }],
  ['row ancestor inside the same form', input => {
    const holder = document.createElement('aside');
    input.form!.append(holder); holder.append(input.closest('[data-price-row]')!);
  }],
  ['replacement row retaining the original input', input => replaceRow(input)],
  ['same-looking sibling control identity', input => {
    const button = input.closest('[data-price-row]')!.querySelector('button')!;
    button.replaceWith(button.cloneNode(true));
  }],
];

describe('reviewed financial form and row context', () => {
  it.each(changes)('skips a changed %s after scan without choice events', (_name, change) => {
    const root = setup('<form action="/enroll" method="post"><div data-price-row><label><input type="checkbox" checked>Membership $20/mo</label><button type="button">Details</button></div></form><form data-other action="/enroll" method="post"></form>');
    const input = root.querySelector('input')!;
    const events = listen(input);
    const report = scanDocument(root);
    change(input, root);
    const snapshot = apply(root, report);
    expect(input.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped', reason: 'Page evidence changed. Rescan before choosing this repair.' })]);
    expect(snapshot.records).toHaveLength(0);
  });

  it('rejects a replacement external form with the same id and attributes', () => {
    const root = setup('<form id="membership-form" action="/enroll" method="post"></form><label><input type="checkbox" form="membership-form" checked>Membership $20/mo</label>');
    const input = root.querySelector('input')!;
    const events = listen(input);
    const report = scanDocument(root);
    const oldForm = input.form!;
    oldForm.replaceWith(oldForm.cloneNode(true));
    expect(input.form).not.toBe(oldForm);
    const snapshot = apply(root, report);
    expect(input.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
  });

  it('does not transfer reviewed authority to a replacement input with a copied source id', () => {
    const root = setup('<form><label><input type="checkbox" checked>Membership $20/mo</label></form>');
    const report = scanDocument(root);
    const original = root.querySelector('input')!;
    const replacement = original.cloneNode(true) as HTMLInputElement;
    const originalEvents = listen(original);
    const replacementEvents = listen(replacement);
    original.replaceWith(replacement);
    const snapshot = apply(root, report);
    expect(original.checked).toBe(true);
    expect(replacement.checked).toBe(true);
    expectNoEvents(originalEvents); expectNoEvents(replacementEvents);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
  });

  it.each(changes)('rechecks a later selected choice after the first action changes its %s', (_name, change) => {
    const root = setup('<form action="/first" method="post"><div data-price-row><label><input type="checkbox" checked>Protection $8/mo</label></div></form><form action="/enroll" method="post"><div data-price-row><label><input type="checkbox" checked>Membership $20/mo</label><button type="button">Details</button></div></form><form data-other action="/enroll" method="post"></form>');
    const [first, second] = [...root.querySelectorAll('input')];
    const events = listen(second);
    const report = scanDocument(root);
    first.addEventListener('change', () => change(second, root), { once: true });
    const snapshot = apply(root, report);
    expect(first.checked).toBe(false);
    expect(second.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.outcomes.map(item => item.status)).toEqual(['applied', 'skipped']);
    revertSafeMode(root, snapshot);
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expectNoEvents(events);
    expect(snapshot.revertOutcomes).toEqual([expect.objectContaining({ property: 'checked', status: 'restored' })]);
  });

  it('applies and restores unchanged form choices and ClearView-owned attribute deltas', () => {
    const root = setup('<form action="/enroll" method="post"><div data-price-row><input type="checkbox" name="membership" tabindex="5" checked><span>Membership $20/mo</span></div><div data-price-row><label><input type="checkbox" checked>Protection $8/mo</label></div></form>');
    const [first, second] = [...root.querySelectorAll('input')];
    const firstEvents = listen(first);
    const secondEvents = listen(second);
    const snapshot = apply(root, scanDocument(root), true);
    expect([first.checked, second.checked]).toEqual([false, false]);
    expect(first.getAttribute('aria-label')).toBe('membership');
    expect(first.tabIndex).toBe(0);
    expect(snapshot.outcomes.every(item => item.status === 'applied')).toBe(true);
    expect(scanDocument(root)).toMatchObject({ safeModeActive: true, repairState: 'active' });
    revertSafeMode(root, snapshot);
    expect([first.checked, second.checked]).toEqual([true, true]);
    expect(first.hasAttribute('aria-label')).toBe(false);
    expect(first.tabIndex).toBe(5);
    expect(snapshot.revertOutcomes.every(item => item.status === 'restored')).toBe(true);
    for (const events of [firstEvents, secondEvents]) {
      expect(events.inputEvent).toHaveBeenCalledTimes(2);
      expect(events.changeEvent).toHaveBeenCalledTimes(2);
    }
  });
});
