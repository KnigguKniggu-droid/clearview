import { afterEach, describe, expect, it, vi } from 'vitest';
import { applySafeMode, highlightElement, revertSafeMode, scanDocument } from '../src/index';
import type { RepairSnapshot } from '../src/types';

const sessions: Array<{ root: HTMLElement; snapshot?: RepairSnapshot }> = [];
function setup(html: string): HTMLElement {
  const root = document.createElement('section');
  root.innerHTML = html;
  document.body.append(root);
  sessions.push({ root });
  return root;
}
function apply(root: HTMLElement): RepairSnapshot {
  const report = scanDocument(root);
  const snapshot = applySafeMode(root, report, { findingIds: report.findings.filter(item => item.ruleId === 'WCAG-2.1.1' || item.ruleId === 'DP-002').map(item => item.id) });
  sessions.find(session => session.root === root)!.snapshot = snapshot;
  return snapshot;
}
afterEach(() => {
  for (const { root, snapshot } of sessions.splice(0)) {
    if (snapshot) revertSafeMode(root, snapshot);
    root.remove();
  }
  vi.useRealTimers();
});

describe('Locate ownership after host changes', () => {
  it.each(['10px', '2px'])('does not overwrite a host offset changed to %s important during the outline write', hostOffset => {
    vi.useFakeTimers();
    const root = setup('<p style="outline:1px solid green;outline-offset:2px">Fee $10</p>');
    const target = root.querySelector('p')!;
    const setProperty = target.style.setProperty.bind(target.style);
    let replaced = false;
    // This bounded interception models a host callback between the two writes.
    vi.spyOn(target.style, 'setProperty').mockImplementation((name, value, priority) => {
      setProperty(name, value, priority);
      if (name !== 'outline' || replaced) return;
      replaced = true;
      setProperty('outline-offset', hostOffset, 'important');
    });
    highlightElement(root, scanDocument(root).financialCommitments[0].clearviewId);
    expect(target.style.outlineOffset).toBe(hostOffset);
    expect(target.style.getPropertyPriority('outline-offset')).toBe('important');
    vi.advanceTimersByTime(1500);
    expect(target.style.outlineOffset).toBe(hostOffset);
    expect(target.style.getPropertyPriority('outline-offset')).toBe('important');
    expect(target.style.outline).toBe('1px solid green');
  });

  it.each(['outline', 'outline-offset'] as const)('does not acquire a synchronous host %s change during a style write', property => {
    vi.useFakeTimers();
    const root = setup('<p style="outline:1px solid green;outline-offset:2px">Fee $10</p>');
    const target = root.querySelector('p')!;
    const hostValue = property === 'outline' ? '5px solid blue' : '10px';
    const setProperty = target.style.setProperty.bind(target.style);
    let replaced = false;
    // Bounded interception models a synchronous host replacement after CSSOM
    // accepts the write. JSDOM's reentrant CE/style reaction does not model that
    // ordering reliably; a native custom-element regression lives in browser QA.
    vi.spyOn(target.style, 'setProperty').mockImplementation((name, value, priority) => {
      setProperty(name, value, priority);
      if (name !== property || replaced) return;
      replaced = true;
      setProperty(property, hostValue, 'important');
    });
    highlightElement(root, scanDocument(root).financialCommitments[0].clearviewId);
    expect(target.style.getPropertyValue(property)).toBe(hostValue);
    vi.advanceTimersByTime(1500);
    expect(target.style.getPropertyValue(property)).toBe(hostValue);
    expect(target.style.getPropertyPriority(property)).toBe('important');
    expect(target.style.getPropertyValue(property === 'outline' ? 'outline-offset' : 'outline')).toBe(property === 'outline' ? '2px' : '1px solid green');
  });

  it.each(['outline', 'outline-offset'] as const)('preserves a newer host %s while restoring the other locator property', property => {
    vi.useFakeTimers();
    const root = setup('<p style="outline:1px solid green;outline-offset:2px">Fee $10</p>');
    const target = root.querySelector('p')!;
    const id = scanDocument(root).financialCommitments[0].clearviewId;
    highlightElement(root, id);
    target.style.setProperty(property, property === 'outline' ? '5px solid blue' : '10px', 'important');
    vi.advanceTimersByTime(1500);
    expect(target.style.getPropertyValue(property)).toBe(property === 'outline' ? '5px solid blue' : '10px');
    expect(target.style.getPropertyPriority(property)).toBe('important');
    expect(target.style.getPropertyValue(property === 'outline' ? 'outline-offset' : 'outline')).toBe(property === 'outline' ? '2px' : '1px solid green');
  });

  it('treats a priority-only locator change as host ownership', () => {
    vi.useFakeTimers();
    const root = setup('<p>Fee $10</p>');
    const target = root.querySelector('p')!;
    highlightElement(root, scanDocument(root).financialCommitments[0].clearviewId);
    const value = target.style.getPropertyValue('outline');
    target.style.setProperty('outline', value);
    vi.advanceTimersByTime(1500);
    expect(target.style.getPropertyValue('outline')).toBe(value);
    expect(target.style.getPropertyPriority('outline')).toBe('');
    expect(target.style.getPropertyValue('outline-offset')).toBe('');
  });

  it.each(['timeout', 'restore'] as const)('does not mask a host style conflict during a pulse or overwrite it on %s', finish => {
    vi.useFakeTimers();
    const root = setup('<p style="font-size:9px;color:#111827">Setup fee $10</p>');
    const target = root.querySelector('p')!;
    const snapshot = apply(root);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'applied' })]);
    highlightElement(root, target.dataset.clearviewId!);
    target.style.setProperty('outline', '5px solid blue', 'important');
    target.style.setProperty('outline-offset', '10px', 'important');
    expect(scanDocument(root)).toMatchObject({ safeModeActive: false, repairState: 'expired' });
    if (finish === 'timeout') vi.advanceTimersByTime(1500);
    revertSafeMode(root, snapshot);
    expect(target.style.outline).toBe('5px solid blue');
    expect(target.style.getPropertyPriority('outline')).toBe('important');
    expect(target.style.outlineOffset).toBe('10px');
    expect(target.style.fontSize).toBe('16px');
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'style', status: 'conflict' }));
  });

  it('uses the newer host style as the baseline for a repeated Locate', () => {
    vi.useFakeTimers();
    const root = setup('<p style="outline:1px solid green">Fee $10</p>');
    const target = root.querySelector('p')!;
    const id = scanDocument(root).financialCommitments[0].clearviewId;
    highlightElement(root, id);
    target.style.setProperty('outline', '5px solid blue', 'important');
    highlightElement(root, id);
    vi.advanceTimersByTime(1500);
    expect(target.style.outline).toBe('5px solid blue');
    expect(target.style.getPropertyPriority('outline')).toBe('important');
    expect(target.style.outlineOffset).toBe('');
  });
});

describe('keyboard repair ownership after host changes', () => {
  it.each([false, true])('leaves one host activation after role takeover (rescan: %s)', rescan => {
    const root = setup('<div data-clickable>Continue</div>');
    const target = root.querySelector('div')!;
    const clicked = vi.fn();
    target.addEventListener('click', clicked);
    const snapshot = apply(root);
    target.setAttribute('role', 'link');
    target.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); target.click(); }
    });
    if (rescan) expect(scanDocument(root).repairState).toBe('partial');
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(clicked).toHaveBeenCalledTimes(1);
    revertSafeMode(root, snapshot);
    expect(target.getAttribute('role')).toBe('link');
    expect(target.hasAttribute('tabindex')).toBe(false);
  });

  it.each(['tabindex', 'nested control', 'new child control', 'outside root', 'lost click evidence'] as const)('retires activation after %s changes', change => {
    const root = setup('<div data-clickable>Continue</div><aside></aside>');
    const target = root.querySelector('div')!;
    const clicked = vi.fn();
    target.addEventListener('click', clicked);
    apply(root);
    if (change === 'tabindex') target.setAttribute('tabindex', '-1');
    else if (change === 'nested control') {
      const owner = root.querySelector('aside')!;
      owner.setAttribute('role', 'button');
      owner.append(target);
    } else if (change === 'new child control') target.append(document.createElement('button'));
    else if (change === 'outside root') document.body.append(target);
    else target.removeAttribute('data-clickable');
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(clicked).not.toHaveBeenCalled();
    if (change !== 'outside root') expect(scanDocument(root).repairState).toBe('partial');
    // Losing ownership retires the listener; restoring attributes alone must not revive it.
    target.setAttribute('tabindex', '0');
    target.setAttribute('data-clickable', '');
    target.replaceChildren('Continue');
    root.prepend(target);
    target.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    expect(clicked).not.toHaveBeenCalled();
  });

  it('retires a newly nested control during rescan before any key is pressed', () => {
    const root = setup('<div data-clickable>Continue</div><aside></aside>');
    const target = root.querySelector('div')!;
    const owner = root.querySelector('aside')!;
    const clicked = vi.fn();
    target.addEventListener('click', clicked);
    apply(root);
    owner.setAttribute('role', 'button');
    owner.append(target);
    expect(scanDocument(root).repairState).toBe('partial');
    root.prepend(target);
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(clicked).not.toHaveBeenCalled();
  });

  it.each(['disabled', 'aria-disabled'])('honors dynamic %s without retiring an otherwise unchanged control', attribute => {
    const root = setup('<div data-clickable>Continue</div>');
    const target = root.querySelector('div')!;
    const clicked = vi.fn();
    target.addEventListener('click', clicked);
    apply(root);
    target.setAttribute(attribute, 'true');
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(clicked).not.toHaveBeenCalled();
    target.removeAttribute(attribute);
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('does not activate an already handled key but retains ordinary Enter and Space support', () => {
    const root = setup('<div data-clickable tabindex="0">Continue</div>');
    const target = root.querySelector('div')!;
    const clicked = vi.fn();
    target.addEventListener('click', clicked);
    const snapshot = apply(root);
    const handled = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    handled.preventDefault();
    target.dispatchEvent(handled);
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));
    expect(clicked).not.toHaveBeenCalled();
    for (const key of ['Enter', ' ']) target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    expect(clicked).toHaveBeenCalledTimes(2);
    expect(scanDocument(root).repairState).toBe('active');
    revertSafeMode(root, snapshot);
    expect(target.getAttribute('tabindex')).toBe('0');
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(clicked).toHaveBeenCalledTimes(2);
  });
});
