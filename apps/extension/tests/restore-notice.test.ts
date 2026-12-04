import { afterEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as analyzer from '@clearview/analyzer';
import { SidePanelApp } from '../src/sidepanel/SidePanelApp';
import type { GuardRequest, GuardResponse } from '../src/protocol';

type PageListener = (message: unknown, sender: { id: string }, reply: (response: GuardResponse) => void) => boolean;
let root: Root | undefined;

afterEach(async () => {
  if (root) await act(async () => { root!.unmount(); });
  root = undefined;
  document.body.replaceChildren();
  document.body.style.cssText = '';
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('describes two skipped changes on one removed element using real content-script and analyzer outcomes', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.body.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  document.body.innerHTML = '<div id="continue" data-clickable>Continue</div><input id="account" placeholder="Account number"><label><input id="membership" type="checkbox" checked>Monthly membership $29.99/mo</label>';
  const removed = document.querySelector<HTMLElement>('#continue')!;
  const account = document.querySelector<HTMLInputElement>('#account')!;
  const membership = document.querySelector<HTMLInputElement>('#membership')!;
  const financialEvents = vi.fn();
  membership.addEventListener('input', financialEvents);
  membership.addEventListener('change', financialEvents);
  const applied = vi.spyOn(analyzer, 'applySafeMode');
  const panel = document.createElement('div');
  const extensionId = 'clearview-restore-outcome-test';
  let listener: PageListener | undefined;
  let lastDelivery: Promise<GuardResponse> | undefined;
  const requests: GuardRequest[] = [];
  const replies: GuardResponse[] = [];
  // Only Chrome transport is adapted. Every report and operation result below
  // comes from the actual content script and analyzer; none is fabricated.
  const sendMessage = vi.fn((tabId: number, message: GuardRequest) => {
    expect(tabId).toBe(1);
    lastDelivery = new Promise<GuardResponse>(resolve => {
      if (!listener) throw new Error('Actual content-script listener missing');
      const request = JSON.parse(JSON.stringify(message)) as GuardRequest;
      requests.push(request);
      listener(request, { id: extensionId }, response => {
        const copy = JSON.parse(JSON.stringify(response)) as GuardResponse;
        replies.push(copy);
        resolve(copy);
      });
    });
    return lastDelivery;
  });
  const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });
  vi.stubGlobal('chrome', {
    runtime: { id: extensionId, onMessage: { addListener: (callback: PageListener) => { listener = callback; } } },
    tabs: {
      query: vi.fn(async () => [{ id: 1, windowId: 1, url: location.href, title: 'Fictional checkout' }]),
      sendMessage, onActivated: event(), onUpdated: event(), onRemoved: event(),
    },
    scripting: { executeScript: vi.fn(async () => []) },
  });
  await import('../src/contentScript');
  expect(listener).toBeDefined();
  // The detached inspector is excluded from the real source document. This is
  // component/message integration, not native Chrome transport or focus proof.
  root = createRoot(panel);
  await act(async () => { root!.render(createElement(SidePanelApp)); });
  expect(document.contains(panel)).toBe(false);
  async function press(selector: string, sendsRequest = false) {
    const count = sendMessage.mock.calls.length;
    const control = panel.querySelector<HTMLButtonElement>(selector)!;
    expect(control).not.toBeNull();
    await act(async () => {
      control.click();
      if (sendsRequest) {
        await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(count + 1), { timeout: 1000, interval: 1 });
        await lastDelivery;
      }
    });
  }

  await press('.scan-button', true);
  const initial = replies[0];
  if (!initial.ok) throw new Error(initial.error);
  expect(initial.report.summary.totalRecurringMonthly).toBe(29.99);
  await press('.safe-button');
  expect(panel.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  await press('.apply-button', true);
  expect(applied).toHaveBeenCalledOnce();
  const snapshot = applied.mock.results[0].value as analyzer.RepairSnapshot;
  expect(removed.getAttribute('role')).toBe('button');
  expect(removed.getAttribute('tabindex')).toBe('0');
  expect(account.getAttribute('aria-label')).toBeTruthy();
  expect(membership.checked).toBe(true);
  const removedId = removed.dataset.clearviewId!;
  removed.remove();
  await press('.scan-button', true);
  const partial = replies.at(-1)!;
  if (!partial.ok) throw new Error(partial.error);
  expect(partial.report.repairState).toBe('partial');
  expect(partial.report.safeModeActive).toBe(true);
  expect(panel.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  await press('.safe-button', true);
  const restored = replies.at(-1)!;
  if (!restored.ok) throw new Error(restored.error);
  const detached = snapshot.revertOutcomes.filter(outcome => outcome.status === 'detached');
  expect(detached).toEqual([
    { clearviewId: removedId, property: 'role', status: 'detached' },
    { clearviewId: removedId, property: 'tabindex', status: 'detached' },
  ]);
  expect(new Set(detached.map(outcome => outcome.clearviewId)).size).toBe(1);
  expect(snapshot.revertOutcomes.filter(outcome => outcome.status === 'restored')).toEqual([
    { clearviewId: account.dataset.clearviewId, property: 'aria-label', status: 'restored' },
  ]);
  expect(restored.operation).toEqual({ action: 'revert', restored: 1, conflicted: 0, detached: 2 });
  expect(document.querySelector('#continue')).toBeNull();
  expect(removed.isConnected).toBe(false);
  expect(account.hasAttribute('aria-label')).toBe(false);
  expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
  expect(membership.checked).toBe(true);
  expect(financialEvents).not.toHaveBeenCalled();
  expect(restored.report.summary.totalRecurringMonthly).toBe(29.99);
  expect(requests.map(request => request.action)).toEqual(['scan', 'apply', 'scan', 'revert']);
  expect(restored.documentToken).toBe(initial.documentToken);
  const text = 'ClearView undid 1 of its changes. It skipped 2 of its changes because the affected page content is no longer available.';
  expect(panel.querySelector('.notice')?.textContent).toBe(text);
  expect(panel.querySelector('.operation-result')?.textContent).toBe(text);
  expect(panel.querySelector('.notice')?.getAttribute('role')).toBe('status');
  expect(panel.querySelector('.notice')?.getAttribute('aria-live')).toBe('polite');
  expect(panel.querySelector('.notice')?.getAttribute('aria-atomic')).toBe('true');
  expect(panel.querySelector('.operation-result')?.hasAttribute('role')).toBe(false);
});
