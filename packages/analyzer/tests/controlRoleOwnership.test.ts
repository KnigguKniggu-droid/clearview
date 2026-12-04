import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditAria, canRepairKeyboardControl } from '../src/ariaAudit';
import { findElement } from '../src/dom';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });
const ownerRoles = ['button', ' button ', 'button link', 'not-a-role BUTTON', 'widget button', 'BUTTON'];

function fixture(role: string) {
  document.body.innerHTML = '<div id="owner"><section id="scope"><span id="child" data-clickable>Separate action</span></section></div><label><input id="choice" type="checkbox" checked>Membership $20/mo</label>';
  const owner = document.getElementById('owner')!;
  owner.setAttribute('role', role);
  const scope = document.getElementById('scope')!;
  const child = document.getElementById('child')!;
  return { owner, scope, child, choice: document.querySelector<HTMLInputElement>('#choice')! };
}

describe('control ownership follows the first recognized explicit role', () => {
  it.each(ownerRoles)('does not add a nested control below an out-of-scope owner with role=%j', role => {
    const { owner, scope, child, choice } = fixture(role);
    const financialEvent = vi.fn();
    choice.addEventListener('input', financialEvent);
    choice.addEventListener('change', financialEvent);
    const click = vi.fn();
    child.addEventListener('click', click);
    const report = scanDocument(scope);
    const keyboard = report.findings.filter(item => item.ruleId === 'WCAG-2.1.1');
    expect(keyboard).toHaveLength(1);
    expect(keyboard[0]).toMatchObject({ title: 'Check keyboard access for this nested action', isAutoRepairable: false });
    expect(findElement(scope, keyboard[0].clearviewId)).toBe(child);
    expect(canRepairKeyboardControl(scope, child)).toBe(false);
    const source = owner.outerHTML;
    const snapshot = applySafeMode(scope, report, { findingIds: keyboard.map(item => item.id) });
    expect(snapshot.records).toHaveLength(0);
    child.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    child.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(click).not.toHaveBeenCalled();
    expect(owner.outerHTML).toBe(source);
    expect(choice.checked).toBe(true);
    expect(financialEvent).not.toHaveBeenCalled();
    revertSafeMode(scope, snapshot);
    expect(owner.outerHTML).toBe(source);
  });

  it.each(ownerRoles)('does not convert a click wrapper containing role=%j into a button', role => {
    document.body.innerHTML = '<div id="wrapper" data-clickable><div id="control" aria-label="Open account"></div></div>';
    const control = document.getElementById('control')!;
    control.setAttribute('role', role);
    const target = document.getElementById('wrapper')!;
    const report = scanDocument(target);
    const keyboard = report.findings.filter(item => item.ruleId === 'WCAG-2.1.1');
    expect(keyboard).toHaveLength(1);
    expect(keyboard[0]).toMatchObject({ isAutoRepairable: false, title: 'Check keyboard access for this nested action' });
    expect(canRepairKeyboardControl(target, target)).toBe(false);
    const before = target.outerHTML;
    const snapshot = applySafeMode(target, report, { findingIds: keyboard.map(item => item.id) });
    expect(snapshot.records).toHaveLength(0);
    expect(target.outerHTML).toBe(before);
    revertSafeMode(target, snapshot);
  });

  it.each(['group button', 'not-a-role', 'button\u00a0link'])('does not skip an earlier concrete role or split a non-ASCII token: %j', role => {
    const { scope, child } = fixture(role);
    const keyboard = auditAria(scope).filter(item => item.ruleId === 'WCAG-2.1.1');
    expect(keyboard).toHaveLength(1);
    expect(keyboard[0].isAutoRepairable).toBe(true);
    expect(canRepairKeyboardControl(scope, child)).toBe(true);
  });

  it.each(['not-a-role', 'group button', 'BUTTON', 'button link'])('does not overwrite a target\'s authored role=%j', role => {
    const { scope, child, owner } = fixture('group');
    owner.removeAttribute('role');
    child.setAttribute('role', role);
    const report = scanDocument(scope);
    const keyboard = report.findings.filter(item => item.ruleId === 'WCAG-2.1.1');
    expect(keyboard.every(item => !item.isAutoRepairable)).toBe(true);
    expect(canRepairKeyboardControl(scope, child)).toBe(false);
    const before = child.outerHTML;
    const snapshot = applySafeMode(scope, report, { findingIds: keyboard.map(item => item.id) });
    expect(snapshot.records).toHaveLength(0);
    expect(child.outerHTML).toBe(before);
    revertSafeMode(scope, snapshot);
  });

  it('rechecks an ancestor role change before applying a previously offered repair', () => {
    const { owner, scope, child } = fixture('group');
    const report = scanDocument(scope);
    const keyboard = report.findings.find(item => item.ruleId === 'WCAG-2.1.1')!;
    expect(keyboard.isAutoRepairable).toBe(true);
    owner.setAttribute('role', 'button link');
    const before = owner.outerHTML;
    const snapshot = applySafeMode(scope, report, { findingIds: [keyboard.id] });
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ findingId: keyboard.id, status: 'skipped' })]);
    expect(scanDocument(scope).repairSummary.nodes).toBe(0);
    expect(owner.outerHTML).toBe(before);
    expect(child.hasAttribute('role')).toBe(false);
    expect(child.hasAttribute('tabindex')).toBe(false);
    revertSafeMode(scope, snapshot);
  });

  it('retires owned keyboard activation if an ancestor becomes a recognized control', () => {
    const { owner, scope, child } = fixture('group');
    const click = vi.fn();
    child.addEventListener('click', click);
    const report = scanDocument(scope);
    const keyboard = report.findings.find(item => item.ruleId === 'WCAG-2.1.1')!;
    const snapshot = applySafeMode(scope, report, { findingIds: [keyboard.id] });
    expect(child.getAttribute('role')).toBe('button');
    expect(child.getAttribute('tabindex')).toBe('0');
    owner.setAttribute('role', 'BUTTON link');
    child.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    child.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(click).not.toHaveBeenCalled();
    revertSafeMode(scope, snapshot);
    expect(child.hasAttribute('role')).toBe(false);
    expect(child.hasAttribute('tabindex')).toBe(false);
    expect(owner.getAttribute('role')).toBe('BUTTON link');
  });
});
