import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as analyzer from '@clearview/analyzer';
import App from '../src/App';

let root: Root;
let container: HTMLDivElement;
const dialogMethods = new Map(['showModal', 'close'].map(name => [name, Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name)]));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  // JSDOM has no native dialog modality. Analysis, Apply, Restore and the
  // MutationObserver are real; this suite does not establish browser speech.
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true, value(this: HTMLDialogElement) { this.open = true; },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true, value(this: HTMLDialogElement) { this.open = false; },
  });
  history.replaceState(null, '', '/');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => { root.render(createElement(App)); });
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  vi.clearAllTimers();
  vi.useRealTimers();
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
  for (const [name, descriptor] of dialogMethods) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function portal(): HTMLElement {
  return container.querySelector<HTMLElement>('[data-testid="portal-root"]')!;
}
function button(name: string): HTMLButtonElement {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.trim() === name || item.getAttribute('aria-label') === name);
  expect(found, `Expected button: ${name}`).toBeDefined();
  return found!;
}
async function click(control: HTMLElement) {
  await act(async () => { control.focus(); control.click(); });
}
function medicalAmountsAndChoice() {
  expect(portal().querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
  expect(container.querySelector('[data-testid="receipt-due"]')?.textContent).toBe('$334.00');
  expect(container.querySelector('[data-testid="receipt-monthly"]')?.textContent).toBe('$29.99');
}
async function applyDefaults() {
  // A pass-through spy observes the actual snapshot; it fabricates no outcome.
  const applied = vi.spyOn(analyzer, 'applySafeMode');
  await click(button('Review Suggested Changes'));
  const financial = container.querySelector<HTMLInputElement>('.choice-financial input');
  expect(financial).not.toBeNull();
  expect(financial!.checked).toBe(false);
  await click(button('Apply Selected Changes'));
  expect(applied).toHaveBeenCalledTimes(1);
  const snapshot = applied.mock.results[0].value as analyzer.RepairSnapshot;
  expect(snapshot.records.length).toBeGreaterThan(0);
  expect(snapshot.revertOutcomes).toEqual([]);
  expect(button('Restore Original Page').disabled).toBe(false);
  return snapshot;
}
function expectNotice(snapshot: analyzer.RepairSnapshot, expected: { restored: number; conflict: number; detached: number }) {
  const counts = { restored: 0, conflict: 0, detached: 0 };
  for (const outcome of snapshot.revertOutcomes) counts[outcome.status]++;
  expect(counts).toEqual(expected);
  const status = container.querySelector('.session-notice')!;
  expect(status.getAttribute('role')).toBe('status');
  expect(status.getAttribute('aria-live')).toBe('polite');
  expect(status.getAttribute('aria-atomic')).toBe('true');
  const notice = status.textContent!;
  expect(notice).not.toMatch(/original page state restored|reverted owned changes/i);
  expect(notice).toContain(expected.restored ? `${expected.restored} recorded ${expected.restored === 1 ? 'property' : 'properties'} restored.` : 'No recorded properties were restored.');
  if (expected.conflict) expect(notice).toContain(`${expected.conflict} later property ${expected.conflict === 1 ? 'change' : 'changes'} preserved.`);
  else expect(notice).not.toContain('later property');
  if (expected.detached) expect(notice).toContain(`${expected.detached} recorded ${expected.detached === 1 ? 'property' : 'properties'} skipped because ${expected.detached === 1 ? 'its element is' : 'their elements are'} no longer on the page.`);
  else expect(notice).not.toContain('skipped');
  expect(button('Review Suggested Changes')).toBe(document.activeElement);
}

it('reports only recorded property restoration after default medical Apply/Restore', async () => {
  const sourceBefore = portal().innerHTML;
  medicalAmountsAndChoice();
  const snapshot = await applyDefaults();
  expect(portal().innerHTML).not.toBe(sourceBefore);
  medicalAmountsAndChoice();
  await click(button('Restore Original Page'));
  expect(portal().innerHTML).toBe(sourceBefore);
  expect(snapshot.revertOutcomes.length).toBeGreaterThan(0);
  expectNotice(snapshot, { restored: snapshot.revertOutcomes.length, conflict: 0, detached: 0 });
  medicalAmountsAndChoice();
});

it.each(['detached', 'conflict', 'both'] as const)('reports the actual %s outcome after the medical page changes and its passive scan completes', async kind => {
  const member = portal().querySelector<HTMLInputElement>('[placeholder="Member ID"]')!;
  const dob = portal().querySelector<HTMLInputElement>('[placeholder="MM / DD / YYYY"]')!;
  const fee = portal().querySelector<HTMLElement>('[data-testid="facility-fee"]')!;
  const feeBefore = fee.getAttribute('style');
  const snapshot = await applyDefaults();
  expect(member.hasAttribute('aria-label')).toBe(true);
  expect(dob.hasAttribute('aria-label')).toBe(true);
  const memberId = member.dataset.clearviewId;
  const feeId = fee.dataset.clearviewId;
  await act(async () => {
    if (kind !== 'conflict') member.remove();
    if (kind !== 'detached') fee.style.fontSize = '18px';
  });
  // The real observer's 80ms debounce sees partial ownership before Restore.
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  expect(container.querySelector('.partial-notice')?.textContent).toContain('Some changes no longer match the page');
  medicalAmountsAndChoice();
  await click(button('Restore Original Page'));
  expect(dob.hasAttribute('aria-label')).toBe(false);
  expect(portal().querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
  if (kind !== 'conflict') {
    expect(portal().querySelector('[placeholder="Member ID"]')).toBeNull();
    expect(member.isConnected).toBe(false);
    expect(snapshot.revertOutcomes.filter(item => item.clearviewId === memberId)).toEqual([
      { clearviewId: memberId, property: 'aria-label', status: 'detached' },
    ]);
  } else expect(member.hasAttribute('aria-label')).toBe(false);
  if (kind !== 'detached') {
    expect(fee.style.fontSize).toBe('18px');
    expect(snapshot.revertOutcomes.filter(item => item.clearviewId === feeId && item.property === 'style')).toEqual([
      { clearviewId: feeId, property: 'style', status: 'conflict' },
    ]);
  } else expect(fee.getAttribute('style')).toBe(feeBefore);
  const detached = kind === 'conflict' ? 0 : 1;
  const conflict = kind === 'detached' ? 0 : 1;
  const restored = snapshot.revertOutcomes.length - detached - conflict;
  expect(restored).toBeGreaterThan(0);
  expectNotice(snapshot, { restored, conflict, detached });
  medicalAmountsAndChoice();
});

it.each(['detached', 'conflict'] as const)('does not claim any property restored when the only repair becomes %s immediately before Restore', async kind => {
  // One real repair isolates zero-restored behavior. The financial choice is
  // still reviewed through the real App and remains unselected for removal.
  await act(async () => {
    portal().innerHTML = '<section style="color:#111827;background:#fff;font-size:16px"><input placeholder="Account number"><label><input type="checkbox" checked>Monthly membership $29.99/mo</label></section>';
  });
  await click(button('Rescan portal'));
  const target = portal().querySelector<HTMLInputElement>('[placeholder="Account number"]')!;
  const snapshot = await applyDefaults();
  expect(snapshot.records).toHaveLength(1);
  expect(target.getAttribute('aria-label')).toBeTruthy();
  const restore = button('Restore Original Page');
  // Deliberately exercise a real synchronous host change before the next
  // observer scan. Do not claim a settled expired session still offers Restore.
  await act(async () => {
    restore.focus();
    if (kind === 'detached') target.remove();
    else target.setAttribute('aria-label', 'Account name supplied by the host');
    restore.click();
  });
  expect(snapshot.revertOutcomes).toEqual([
    { clearviewId: target.dataset.clearviewId, property: 'aria-label', status: kind },
  ]);
  if (kind === 'detached') expect(target.isConnected).toBe(false);
  else expect(target.getAttribute('aria-label')).toBe('Account name supplied by the host');
  expectNotice(snapshot, { restored: 0, conflict: kind === 'conflict' ? 1 : 0, detached: kind === 'detached' ? 1 : 0 });
  expect(portal().querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
  expect(container.querySelector('[data-testid="receipt-monthly"]')?.textContent).toBe('$29.99');
});
