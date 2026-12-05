import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { highlightElement, scanDocument } from '../src/index';

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ''; });
afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });

function source(reduced = false) {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reduced })));
  document.body.innerHTML = '<label><input type="checkbox" checked>Membership $20/mo</label>';
  const target = document.querySelector('input')!;
  const id = scanDocument(document).findings.find(finding => finding.ruleId === 'DP-001')!.clearviewId;
  const scroll = vi.fn(), cancel = vi.fn(), animate = vi.fn(() => ({ cancel }));
  Object.defineProperty(target, 'scrollIntoView', { configurable: true, value: scroll });
  Object.defineProperty(target, 'animate', { configurable: true, value: animate });
  return { target, id, scroll, animate, cancel };
}

it.each([false, true])('keeps default native reveal behavior for existing callers, reduced motion: %s', reduced => {
  const { target, id, scroll, animate } = source(reduced);
  expect(highlightElement(document, id)).toBe(true);
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ behavior: reduced ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
  expect(target.style.outline).toContain('3px');
  expect(animate).toHaveBeenCalledTimes(reduced ? 0 : 1);
});

it.each([false, true])('can pulse without revealing while preserving cleanup and financial state, reduced motion: %s', reduced => {
  const { target, id, scroll, animate, cancel } = source(reduced);
  const events: string[] = [];
  for (const type of ['input', 'change', 'submit']) target.addEventListener(type, event => events.push(event.type));
  const before = target.outerHTML;
  expect(highlightElement(document, id, { reveal: 'none' })).toBe(true);
  expect(scroll).not.toHaveBeenCalled();
  expect(target.checked).toBe(true);
  expect(target.style.outline).toContain('3px');
  expect(animate).toHaveBeenCalledTimes(reduced ? 0 : 1);
  vi.advanceTimersByTime(1499);
  expect(target.style.outline).toContain('3px');
  vi.advanceTimersByTime(1);
  expect(target.outerHTML).toBe(before);
  expect(cancel).toHaveBeenCalledTimes(reduced ? 0 : 1);
  expect(events).toEqual([]);
});

it('retains owned-style cleanup rules across repeated pulse-only calls', () => {
  const { target, id, scroll, cancel } = source();
  expect(highlightElement(document, id, { reveal: 'none' })).toBe(true);
  vi.advanceTimersByTime(700);
  expect(highlightElement(document, id, { reveal: 'none' })).toBe(true);
  expect(cancel).toHaveBeenCalledTimes(1);
  target.style.setProperty('outline', '5px solid green', 'important');
  vi.advanceTimersByTime(1500);
  expect(target.style.outline).toBe('5px solid green');
  expect(target.style.getPropertyPriority('outline')).toBe('important');
  expect(target.style.outlineOffset).toBe('');
  expect(cancel).toHaveBeenCalledTimes(2);
  expect(scroll).not.toHaveBeenCalled();
  expect(target.checked).toBe(true);
});

it('does not pulse or reveal an unscanned equal-looking replacement', () => {
  const { target, id, scroll } = source();
  const replacement = target.cloneNode(true) as HTMLInputElement;
  target.replaceWith(replacement);
  expect(highlightElement(document, id, { reveal: 'none' })).toBe(false);
  expect(scroll).not.toHaveBeenCalled();
  expect(replacement.style.outline).toBe('');
  expect(replacement.checked).toBe(true);
});
