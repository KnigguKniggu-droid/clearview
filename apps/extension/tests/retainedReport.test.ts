import { afterEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { SidePanelApp } from '../src/sidepanel/SidePanelApp';
import type { GuardRequest, GuardResponse } from '../src/protocol';

type PageListener = (message: unknown, sender: { id: string }, reply: (response: GuardResponse) => void) => boolean;
let root: Root | undefined;

afterEach(async () => {
  if (root) await act(async () => { root!.unmount(); });
  root = undefined;
  document.body.innerHTML = '';
  document.body.style.cssText = '';
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('C106 retained report rejects changed-price Apply after a failed rescan, then requires fresh financial consent', async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<label><input id="membership" type="checkbox" checked>Membership $20/month</label>';
  document.body.style.cssText = 'color:#111827;background:#ffffff;font-size:16px';
  const source = document.querySelector<HTMLInputElement>('#membership')!;
  const terms = source.parentElement!.lastChild!;
  const inputEvents = vi.fn();
  const changeEvents = vi.fn();
  source.addEventListener('input', inputEvents);
  source.addEventListener('change', changeEvents);

  // Keep the inspector outside the source DOM. This is component/message
  // integration, not native focus, visibility or Chrome transport evidence.
  const panel = document.createElement('div');
  const sourceUrl = window.location.href;
  const extensionId = 'clearview-c106-test';
  let pageListener: PageListener | undefined;
  let rejectNextScan = false;
  let lastDelivery: Promise<GuardResponse> | undefined;
  const delivered: GuardRequest[] = [];
  const replies: GuardResponse[] = [];
  const sendMessage = vi.fn((tabId: number, message: GuardRequest): Promise<GuardResponse> => {
    expect(tabId).toBe(1);
    // One failed delivery leaves the real content script and its report intact.
    // No STALE_REPORT response is fabricated by this adapter.
    if (rejectNextScan && message.action === 'scan') {
      rejectNextScan = false;
      lastDelivery = Promise.reject(new Error('Receiving end does not exist'));
    } else {
      lastDelivery = new Promise(resolve => {
        if (!pageListener) throw new Error('The real content-script listener was not installed');
        const request = JSON.parse(JSON.stringify(message)) as GuardRequest;
        delivered.push(request);
        pageListener(request, { id: extensionId }, response => {
          const copy = JSON.parse(JSON.stringify(response)) as GuardResponse;
          replies.push(copy);
          resolve(copy);
        });
      });
    }
    return lastDelivery;
  });
  const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });
  const executeScript = vi.fn(async (_details: { target: { tabId: number }; files: string[]; injectImmediately: boolean }) => []);
  vi.stubGlobal('chrome', {
    runtime: { id: extensionId, onMessage: { addListener: (listener: PageListener) => { pageListener = listener; } } },
    tabs: {
      query: vi.fn(async () => [{ id: 1, windowId: 1, url: sourceUrl, title: 'Fictional checkout' }]),
      sendMessage, onActivated: event(), onUpdated: event(), onRemoved: event(),
    },
    scripting: { executeScript },
  });
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  await import('../src/contentScript');
  expect(pageListener).toBeDefined();
  root = createRoot(panel);
  await act(async () => { root!.render(createElement(SidePanelApp)); });
  expect(document.contains(panel)).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();

  async function press(selector: string, sendsRequest = false) {
    const before = sendMessage.mock.calls.length;
    const control = panel.querySelector<HTMLButtonElement | HTMLInputElement>(selector);
    expect(control).not.toBeNull();
    await act(async () => {
      control!.click();
      if (sendsRequest) {
        await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(before + 1), { timeout: 1000, interval: 1 });
        await lastDelivery!.catch(() => undefined);
      }
    });
  }

  await press('.scan-button', true);
  const initial = replies[0];
  if (!initial.ok) throw new Error(initial.error);
  expect(initial.url).toBe(sourceUrl);
  expect(initial.report.summary.totalRecurringMonthly).toBe(20);
  const financial = initial.report.findings.find(item => item.ruleId === 'DP-001')!;
  expect(financial).toBeDefined();
  await press('.safe-button');
  expect(panel.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  await press('[data-rule="DP-001"] input');
  expect(panel.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(true);
  const originalSummary = panel.querySelector('#summary-title')!.textContent;
  const originalTotals = panel.querySelector('.totals')!.textContent;

  rejectNextScan = true;
  await press('.scan-button', true);
  expect(rejectNextScan).toBe(false);
  expect(delivered.map(message => message.action)).toEqual(['scan']);
  expect(replies).toHaveLength(1);
  expect(panel.querySelector('.error')!.textContent).toContain('Scan this page again');
  expect(panel.querySelector('#summary-title')!.textContent).toBe(originalSummary);
  expect(panel.querySelector('.totals')!.textContent).toBe(originalTotals);
  expect(panel.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(true);
  expect(panel.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(false);

  // The host changes terms on the SAME checkbox after the failed rescan.
  terms.textContent = 'Membership $35/month';
  const changedHostMarkup = document.body.innerHTML;
  await press('.apply-button', true);
  expect(delivered[1]).toMatchObject({ action: 'apply', documentToken: initial.documentToken, reportId: initial.reportId });
  expect(delivered[1].findingIds).toContain(financial.id);
  expect(replies[1]).toMatchObject({ ok: false, code: 'STALE_REPORT' });
  expect(document.querySelector('#membership')).toBe(source);
  expect(source.checked).toBe(true);
  expect(terms.textContent).toBe('Membership $35/month');
  expect(document.body.innerHTML).toBe(changedHostMarkup);
  expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
  expect(inputEvents).not.toHaveBeenCalled();
  expect(changeEvents).not.toHaveBeenCalled();
  expect(panel.querySelector('#summary-title')!.textContent).toBe('Previous scan — rescan needed');
  expect(panel.querySelector('.safe-button')).toBeNull();
  expect(panel.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(true);
  await press('.apply-button');
  expect(sendMessage).toHaveBeenCalledTimes(3);

  await press('.recovery-scan', true);
  const fresh = replies[2];
  if (!fresh.ok) throw new Error(fresh.error);
  expect(fresh.url).toBe(sourceUrl);
  expect(fresh.documentToken).toBe(initial.documentToken);
  expect(fresh.reportId).not.toBe(initial.reportId);
  expect(fresh.report.summary.totalRecurringMonthly).toBe(35);
  expect(fresh.report.safeModeActive).toBe(false);
  expect(initial.report.summary.totalRecurringMonthly).toBe(20);
  expect(panel.querySelector('.error')).toBeNull();
  expect(panel.querySelector('.recovery-scan')).toBeNull();
  expect(panel.querySelector<HTMLElement>('#change-review')!.hidden).toBe(true);
  await press('.safe-button');
  expect(panel.querySelector('[data-rule="DP-001"]')!.textContent).toContain('$35/month');
  expect(panel.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  expect(document.querySelector('#membership')).toBe(source);
  expect(source.checked).toBe(true);
  expect(document.body.innerHTML).toBe(changedHostMarkup);
  expect(inputEvents).not.toHaveBeenCalled();
  expect(changeEvents).not.toHaveBeenCalled();
  expect(sendMessage.mock.calls.map(([, message]) => message.action)).toEqual(['scan', 'scan', 'apply', 'scan']);
  expect(delivered.map(message => message.action)).toEqual(['scan', 'apply', 'scan']);
  expect(executeScript).toHaveBeenCalledTimes(3);
  expect(executeScript.mock.calls.every(([details]) => details.target.tabId === 1)).toBe(true);
});
