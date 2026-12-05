import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument } from '@clearview/analyzer';
import type { AuditFinding, AuditReport } from '@clearview/analyzer';
import { parseAuditExport } from '@clearview/reporting';
import { SidePanelApp } from '../src/sidepanel/SidePanelApp';
import type { GuardRequest, GuardResponse, OperationResult } from '../src/protocol';
let root: Root;
let report: AuditReport;
let sendMessage: ReturnType<typeof vi.fn>;
let failedApply = false;
let selectedMonthlyOptionIds: string[] = [];
let removedMonthlyOptionIds: string[] = [];
const response = (operation?: OperationResult): GuardResponse => ({ ok: true, documentToken: 'document-1', reportId: 'report-1', url: 'https://example.test/checkout', title: 'Checkout', report, selectedMonthlyOptionIds, removedMonthlyOptionIds, operation });
beforeEach(async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = '<label><input type="checkbox" checked> Monthly membership $29/mo</label><input placeholder="Account number">';
  document.body.append(source);
  report = scanDocument(source);
  source.remove();
  failedApply = false;
  selectedMonthlyOptionIds = [];
  removedMonthlyOptionIds = [];
  sendMessage = vi.fn(async (_id: number, message: GuardRequest): Promise<GuardResponse> => failedApply && message.action === 'apply' ? { ok: false, code: 'STALE_REPORT', error: 'The page changed after this review. Scan page again.' } : response());
  const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });
  vi.stubGlobal('chrome', { tabs: { query: vi.fn(async () => [{ id: 1, windowId: 1, url: 'https://example.test/checkout', title: 'Checkout' }]), sendMessage, onActivated: event(), onUpdated: event(), onRemoved: event() }, scripting: { executeScript: vi.fn(async () => []) } });
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => { root.render(createElement(SidePanelApp)); });
  await click('.scan-button');
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  if (vi.isFakeTimers()) await vi.runOnlyPendingTimersAsync();
  vi.useRealTimers();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});
async function click(selector: string) { await act(async () => { (document.querySelector(selector) as HTMLElement).click(); }); }

it('C238 keeps a compact header and actual source identity before and after Scan', async () => {
  const page = { id: 1, windowId: 1, url: 'https://example.test/checkout', title: 'Your clinic statement' } as chrome.tabs.Tab;
  vi.mocked(chrome.tabs.query).mockResolvedValue([page]);
  sendMessage.mockResolvedValue({ ...response(), title: page.title });
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c238-header' })); });
  const header = document.querySelector('.brand')!;
  const initialHeader = header.innerHTML;
  const status = document.querySelector('.notice[role="status"][aria-live="polite"][aria-atomic="true"]');
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  const help = document.querySelector<HTMLDetailsElement>('.how-to-help')!;
  expect(header.querySelector('h1')?.textContent).toBe('ClearView Assistant');
  expect(header.querySelector('p')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe(page.title);
  expect(document.querySelector('.host')?.textContent).toBe('example.test');
  expect(scan.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(help.open).toBe(false);
  expect(status).not.toBeNull();
  expect(document.querySelector('#summary-title')).toBeNull();
  scan.focus();
  await click('.scan-button');
  expect(document.querySelector('.brand')).toBe(header);
  expect(header.innerHTML).toBe(initialHeader);
  expect(document.querySelector('.page-context strong')?.textContent).toBe(page.title);
  expect(document.querySelector('.host')?.textContent).toBe('example.test');
  expect(document.querySelector('.scan-button')).toBe(scan);
  expect(document.querySelector('.how-to-help')).toBe(help);
  expect(document.querySelector('.notice')).toBe(status);
  expect(document.querySelector('.scan-snapshot time')?.getAttribute('datetime')).toBe(report.timestamp);
  expect(document.querySelector('.scan-snapshot')?.textContent).toContain('Scan again if the page changes.');
  expect(document.activeElement).toBe(document.querySelector('#summary-title'));
});

it('C238 gives the fresh overview one issue count without changing Review consent', async () => {
  const sourceEvidence = JSON.stringify(report);
  const status = document.querySelector('.notice[role="status"][aria-live="polite"][aria-atomic="true"]');
  expect(status?.textContent).toBe('Scan complete. Scanning did not apply changes.');
  expect(document.querySelector('#summary-title')?.textContent).toBe(`${report.findings.length} possible issues to review`);
  expect(document.querySelector('.summary-card > p')?.textContent).toBe('These checks can miss problems. Check the page before choosing changes.');
  expect(document.querySelector('.first-step')).toBeNull();
  expect(document.querySelector('.action-scope')?.textContent).toBe('Opening the review does not change the page.');
  sendMessage.mockClear();
  await click('.safe-button');
  const review = document.querySelector<HTMLElement>('#change-review')!;
  expect(review.hidden).toBe(false);
  expect(document.querySelector('.notice')).toBe(status);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('Nothing applied yet');
  expect(document.querySelector('.apply-button')?.textContent).toBe('Apply Selected Changes');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(JSON.stringify(report)).toBe(sourceEvidence);
  await click('.cancel-review');
  expect(document.querySelector('#change-review')).toBe(review);
  expect(review.hidden).toBe(true);
  expect(document.querySelector('.notice')).toBe(status);
  expect(sendMessage).not.toHaveBeenCalled();
});

const c208LoadingHint = 'This page is still loading. Wait for it to finish for a more complete scan.';

it.each(['active', 'bound', 'popup'] as const)('C208 explains known loading before an explicit Scan in %s mode', async mode => {
  const bound = mode !== 'active';
  window.history.replaceState(null, '', bound ? '/?targetTabId=17' + (mode === 'popup' ? '&presentation=popup' : '') : '/');
  const tab = { id: bound ? 17 : 1, windowId: 1, title: 'Loading page', url: 'https://example.test/checkout', status: 'loading' } as chrome.tabs.Tab;
  chrome.tabs.get = vi.fn().mockResolvedValue(tab);
  vi.mocked(chrome.tabs.query).mockResolvedValue([tab]);
  sendMessage.mockClear(); vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c208-initial-' + mode })); });
  const hint = document.querySelector('.page-loading-hint');
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  expect(hint?.textContent).toBe(c208LoadingHint);
  expect(hint?.closest('[role="alert"],[aria-live],.error')).toBeNull();
  expect(scan.getAttribute('aria-describedby')).toBe(hint?.id);
  expect(scan.disabled).toBe(false);
  expect(scan.textContent).toBe(bound ? 'Scan this page' : 'Scan active tab');
  expect(document.querySelector('.loading-snapshot,#summary-title')).toBeNull();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it.each([undefined, 'complete', 'unloaded', 'unexpected'])('C208 does not invent a loading hint for status %s', async status => {
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 1, windowId: 1, title: 'Page', url: 'https://example.test/checkout', status } as chrome.tabs.Tab]);
  sendMessage.mockClear(); vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c208-unknown-' + status })); });
  expect(document.querySelector('.page-loading-hint')).toBeNull();
  expect(document.querySelector('.scan-button')?.hasAttribute('aria-describedby')).toBe(false);
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it.each(['complete', 'unloaded', 'unexpected'])('C208 status %s changes metadata only and retains a partial scan and explicit review choices', async status => {
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 1, windowId: 1, title: 'Page', url: 'https://example.test/checkout', status: 'loading' } as chrome.tabs.Tab]);
  sendMessage.mockResolvedValue({ ...response(), pageLoading: true });
  await click('.scan-button');
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  const heading = document.querySelector('#summary-title')?.textContent;
  const snapshot = document.querySelector('.loading-snapshot')?.textContent;
  const totals = document.querySelector('.totals')?.textContent;
  const notice = document.querySelector('.notice')?.textContent;
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  sendMessage.mockClear(); vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { updated(99, { status: 'complete' }, { id: 99 } as chrome.tabs.Tab); });
  expect(document.querySelector('.page-loading-hint')?.textContent).toBe(c208LoadingHint);
  await act(async () => { updated(1, { title: 'Renamed page' }, { id: 1 } as chrome.tabs.Tab); });
  expect(document.querySelector('.page-loading-hint')?.textContent).toBe(c208LoadingHint);
  await act(async () => { updated(1, { status, title: 'Finished page' }, { id: 1 } as chrome.tabs.Tab); });
  expect(document.querySelector('.page-loading-hint')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Finished page');
  expect(document.querySelector('#summary-title')?.textContent).toBe(heading);
  expect(document.querySelector('.loading-snapshot')?.textContent).toBe(snapshot);
  expect(snapshot).toContain('The page was still loading when scanned.');
  expect(document.querySelector('.totals')?.textContent).toBe(totals);
  expect(document.querySelector('.notice')?.textContent).toBe(notice);
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(true);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it.each([false, true])('C208 a completion event supersedes older pending initial lookup metadata (bound=%s)', async bound => {
  if (bound) window.history.replaceState(null, '', '/?targetTabId=17');
  const id = bound ? 17 : 1;
  let finish!: (tab: chrome.tabs.Tab) => void;
  const pending = new Promise<chrome.tabs.Tab>(resolve => { finish = resolve; });
  if (bound) chrome.tabs.get = vi.fn().mockReturnValueOnce(pending);
  else vi.mocked(chrome.tabs.query).mockImplementationOnce(() => pending.then(tab => [tab]));
  sendMessage.mockClear(); vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c208-pending-' + bound })); });
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(id, { status: 'complete' }, { id } as chrome.tabs.Tab); });
  await act(async () => { finish({ id, title: 'Resolved page', url: 'https://example.test/checkout', status: 'loading' } as chrome.tabs.Tab); });
  expect(document.querySelector('.page-loading-hint')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Resolved page');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it.each(['source lookup', 'source confirmation'])('C208 completion during %s is not overwritten by its older tab snapshot', async phase => {
  const tab = { id: 1, windowId: 1, title: 'Page', url: 'https://example.test/checkout', status: 'loading' } as chrome.tabs.Tab;
  vi.mocked(chrome.tabs.query).mockResolvedValue([tab]);
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c208-scan-race' })); });
  let finish!: (tabs: chrome.tabs.Tab[]) => void;
  if (phase === 'source confirmation') vi.mocked(chrome.tabs.query).mockResolvedValueOnce([tab]);
  vi.mocked(chrome.tabs.query).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  sendMessage.mockClear(); vi.mocked(chrome.scripting.executeScript).mockClear();
  sendMessage.mockResolvedValue({ ...response(), pageLoading: true });
  await click('.scan-button');
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(1, { status: 'complete' }, tab); });
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ ...tab, status: 'complete' }]);
  await act(async () => { finish([tab]); });
  expect(document.querySelector('.page-loading-hint')).toBeNull();
  expect(document.querySelector('.loading-snapshot')?.textContent).toContain('The page was still loading when scanned.');
  expect(sendMessage.mock.calls.map(([, request]) => request.action)).toEqual(['scan']);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
});

it('C208 completion does not clear PAGE_NOT_READY or start a retry', async () => {
  const tab = { id: 1, windowId: 1, title: 'Page', url: 'https://example.test/checkout', status: 'loading' } as chrome.tabs.Tab;
  vi.mocked(chrome.tabs.query).mockResolvedValue([tab]);
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c208-not-ready' })); });
  sendMessage.mockClear(); vi.mocked(chrome.scripting.executeScript).mockClear();
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'PAGE_NOT_READY', error: 'This page is still loading. ClearView cannot confirm a result yet. Wait for loading to finish. Then select the scan button to start a new scan.' });
  await click('.scan-button');
  const error = document.querySelector('.error')?.textContent;
  expect(document.querySelector('.page-loading-hint')?.textContent).toBe(c208LoadingHint);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(1, { status: 'complete' }, tab); });
  expect(document.querySelector('.page-loading-hint')).toBeNull();
  expect(document.querySelector('.error')?.textContent).toBe(error);
  expect(error).toContain('cannot confirm a result yet');
  expect(document.querySelector('.totals,#summary-title,.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  expect(document.querySelector('.scan-button')?.textContent).toBe('Scan this page again');
  expect(sendMessage.mock.calls.map(([, request]) => request.action)).toEqual(['scan']);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ ...tab, status: 'complete' }]);
  await click('.scan-button');
  expect(document.querySelector('.error,.page-loading-hint')).toBeNull();
  expect(document.querySelector('#summary-title')).not.toBeNull();
  expect(sendMessage.mock.calls.map(([, request]) => request.action)).toEqual(['scan', 'scan']);
});

it('names the clicked receipt option when multiple charges share a native select source', async () => {
  const source = document.createElement('section');
  source.innerHTML = '<label>Plan<select><option>PlanAlpha $12/mo</option><option selected>PlanBeta $317/mo</option></select></label>';
  document.body.append(source);
  report = scanDocument(source);
  const options = report.financialCommitments;
  expect(options).toHaveLength(2);
  expect(options[0].clearviewId).toBe(options[1].clearviewId);
  source.remove();
  await click('.scan-button');
  sendMessage.mockClear();
  await click('button[aria-label="Find on Page: PlanBeta $317/mo"]');
  const notices = [...document.querySelectorAll('[role="status"]')].map(element => element.textContent).join(' ');
  expect(notices).toContain('Matching source found: PlanBeta $317/mo.');
  expect(notices).not.toContain('Matching source found: PlanAlpha');
  expect(sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({ action: 'locate', clearviewId: options[1].clearviewId }));
  expect(sendMessage.mock.calls.every(([, request]) => request.action === 'locate')).toBe(true);
  expect(report.summary.totalRecurringMonthly).toBe(317);
});

it('loading scan injects immediately into the exact source only for an explicit scan', async () => {
  expect(chrome.scripting.executeScript).toHaveBeenLastCalledWith({ target: { tabId: 1 }, files: ['contentScript.js'], injectImmediately: true });
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await click('.source-link');
  await click('.safe-button');
  await click('.apply-button');
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it('loading scan bounds pending injection and ignores its late completion before explicit recovery', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let finish!: (value: chrome.scripting.InjectionResult[]) => void;
  vi.mocked(chrome.scripting.executeScript).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  sendMessage.mockClear();
  await click('.scan-button');
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.error')?.textContent).toContain('within 15 seconds');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  await act(async () => { finish([]); });
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(document.querySelector('.error')).toBeNull();
});

it.each([false, true])('loading scan readiness failure requires a fresh scan (previous report=%s)', async previous => {
  if (!previous) await act(async () => { root.render(createElement(SidePanelApp, { key: 'unscanned-readiness' })); });
  sendMessage.mockClear();
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'PAGE_NOT_READY', error: 'This page is still loading. Then select the scan button to start a new scan.' });
  await click('.scan-button');
  expect(document.querySelector('.error')?.getAttribute('role')).toBe('alert');
  expect(document.querySelector('.error')?.textContent).toContain('select the scan button');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  expect(document.querySelector('.scan-button')?.textContent).toBe('Scan this page again');
  expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe('Scan this page again.');
  expect(document.querySelector('.safe-button')).toBeNull();
  if (previous) {
    expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
    expect(document.querySelector<HTMLButtonElement>('.source-link')!.disabled).toBe(true);
  } else {
    expect(document.querySelector('#summary-title')).toBeNull();
    expect(document.querySelector('.totals')).toBeNull();
  }
  expect(sendMessage.mock.calls.map(([, message]) => message.action)).toEqual(['scan']);
  await click('.scan-button');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('#summary-title')?.textContent).not.toContain('Previous scan');
});

it.each(['active', 'bound', 'popup'] as const)('keeps first-scan recovery instructions aligned with the explicit action (%s)', async mode => {
  const bound = mode !== 'active';
  if (bound) {
    window.history.replaceState(null, '', `/?targetTabId=17${mode === 'popup' ? '&presentation=popup' : ''}`);
    chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, title: 'Original checkout', url: 'https://example.test/checkout' });
  }
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: `first-scan-recovery-${mode}` })); });
  const button = document.querySelector<HTMLButtonElement>('.scan-button')!;
  const firstLabel = bound ? 'Scan this page' : 'Scan active tab';
  expect(button.textContent).toBe(firstLabel);
  expect(document.querySelector('.intro strong')?.textContent).toBe(firstLabel);
  expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe(`${firstLabel}.`);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();

  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.scan-button');
  expect(button.disabled).toBe(true);
  expect(button.textContent).toBe('Checking this page…');
  expect(document.querySelector('.intro')?.textContent).toContain('Wait for the result before starting another scan.');
  expect(document.querySelector('.intro')?.textContent).not.toContain(`Select ${firstLabel}`);
  expect(document.querySelector('.how-to-help li:first-child')?.textContent).toBe('Checking this page… Wait for the result before starting another scan.');

  await act(async () => { finish({ ok: false, code: 'PAGE_NOT_READY', error: 'This page is still loading. Then select the scan button to start a new scan.' }); });
  expect(button.disabled).toBe(false);
  expect(button.textContent).toBe('Scan this page again');
  expect(document.querySelector('.intro')).toBeNull();
  expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe(`${button.textContent}.`);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.totals')).toBeNull();
  expect(document.querySelector('.safe-button, .recovery-scan, .apply-button')).toBeNull();
  const error = document.querySelector('.error')?.textContent;
  await click('.how-to-help > summary');
  expect(document.querySelector('.error')?.textContent).toBe(error);
  expect(sendMessage.mock.calls.map(([id, message]) => [id, message.action])).toEqual([[bound ? 17 : 1, 'scan']]);

  await click('.scan-button');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.intro')).toBeNull();
  expect(document.querySelector('#summary-title')?.textContent).not.toContain('Previous scan');
  expect(document.querySelector('.scan-button')?.textContent).toBe('Scan this page again');
  expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe('Scan this page again.');
  expect(sendMessage.mock.calls.map(([id, message]) => [id, message.action])).toEqual([[bound ? 17 : 1, 'scan'], [bound ? 17 : 1, 'scan']]);
});

it('loading scan caveat stays visible across title updates and Locate until a new scan', async () => {
  const loadingNote = 'The page was still loading when scanned. These results cover the content available then. After loading finishes, select the scan button to start a new scan.';
  expect(document.querySelector('.notice')?.textContent).not.toContain(loadingNote);
  sendMessage.mockResolvedValue({ ...response(), pageLoading: true });
  await click('.scan-button');
  expect(document.querySelector('.loading-snapshot')?.textContent).toContain('After loading finishes, select the scan button to start a new scan.');
  const status = document.querySelector('.notice[role="status"][aria-live="polite"][aria-atomic="true"]');
  expect(status?.textContent).toBe(`Scan complete. Scanning did not apply changes. ${loadingNote}`);
  const qualifier = status?.querySelector('.sr-only');
  expect(qualifier?.textContent).toBe(` ${loadingNote}`);
  expect(qualifier?.hasAttribute('aria-hidden')).toBe(false);
  expect(status?.firstChild?.textContent).toBe('Scan complete. Scanning did not apply changes.');
  expect(document.querySelector('.loading-snapshot')?.closest('[role="status"],[aria-live]')).toBeNull();
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(1, { status: 'complete', title: 'Finished page' }, { id: 1 } as chrome.tabs.Tab); });
  expect(document.querySelector('.loading-snapshot')).not.toBeNull();
  await click('.source-link');
  expect(document.querySelector('.loading-snapshot')).not.toBeNull();
  expect(status?.textContent).toContain('Matching source found:');
  expect(status?.textContent).not.toContain(loadingNote);
  sendMessage.mockResolvedValue(response());
  await click('.scan-button');
  expect(document.querySelector('.loading-snapshot')).toBeNull();
  expect(status?.textContent).toContain('Scanning did not apply changes.');
  expect(status?.textContent).not.toContain(loadingNote);
});

it.each([
  { bound: false, sameUrl: false }, { bound: false, sameUrl: true },
  { bound: true, sameUrl: false }, { bound: true, sameUrl: true },
])('loading scan invalidates pending injection on navigation (bound=$bound sameUrl=$sameUrl)', async ({ bound, sameUrl }) => {
  const id = bound ? 17 : 1;
  const original = { id, windowId: 1, url: 'https://example.test/checkout', title: 'Original page' } as chrome.tabs.Tab;
  if (bound) window.history.replaceState(null, '', '/?targetTabId=17');
  chrome.tabs.get = vi.fn().mockResolvedValue(original);
  vi.mocked(chrome.tabs.query).mockResolvedValue([original]);
  await act(async () => { root.render(createElement(SidePanelApp, { key: `injection-race-${bound}-${sameUrl}` })); });
  let finish!: (value: chrome.scripting.InjectionResult[]) => void;
  vi.mocked(chrome.scripting.executeScript).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  sendMessage.mockClear();
  await click('.scan-button');
  const next = { ...original, url: sameUrl ? original.url : 'https://example.test/next', title: 'New document' };
  vi.mocked(chrome.tabs.query).mockResolvedValue([next]);
  vi.mocked(chrome.tabs.get).mockResolvedValue(next);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(id, { status: 'loading', ...(sameUrl ? {} : { url: next.url }) }, next); });
  await act(async () => { finish([]); });
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('#summary-title')).toBeNull();
  sendMessage.mockResolvedValue({ ...response(), url: next.url, title: next.title, documentToken: 'new-document', reportId: 'new-report' });
  await click('.scan-button');
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('New document');
  await click('.source-link');
  expect(sendMessage.mock.calls.at(-1)).toEqual([id, expect.objectContaining({ action: 'locate', documentToken: 'new-document', reportId: 'new-report' })]);
});

it.each([false, true])('distinguishes zero findings from identified charges without changing the report (charge=%s)', async hasCharge => {
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = hasCharge ? '<p data-charge>Monthly service $55/mo</p>' : '<p>Welcome to this page.</p>';
  document.body.append(source);
  report = scanDocument(source);
  source.remove();
  expect(report.findings).toHaveLength(0);
  expect(report.financialCommitments).toHaveLength(hasCharge ? 1 : 0);
  const evidence = JSON.stringify(report);
  sendMessage.mockClear();
  await click('.scan-button');
  expect(document.querySelector('#summary-title')?.textContent).toBe('No issues found in these checks');
  expect(document.querySelector('.notice')?.textContent).toBe('Scan complete. Scanning did not apply changes.');
  expect(document.querySelector('.summary-card')?.textContent).toContain('Other issues may still be present.');
  expect(document.querySelector<HTMLButtonElement>('.safe-button')?.disabled).toBe(true);
  expect(JSON.stringify(report)).toBe(evidence);
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls[0][1]).toMatchObject({ action: 'scan' });
  if (hasCharge) {
    expect(document.querySelector('.receipt .totals')?.textContent).toContain('$55.00');
    expect(document.querySelector('.receipt')?.textContent).toContain('Monthly service $55/mo');
    await click('.receipt button');
    expect(sendMessage.mock.calls.at(-1)![1]).toMatchObject({ action: 'locate', clearviewId: report.financialCommitments[0].clearviewId });
  } else {
    expect(document.querySelector('.receipt .totals')).toBeNull();
    expect(document.querySelector('.receipt')?.textContent).toContain('This does not mean the page is free.');
  }
  expect(sendMessage.mock.calls.some(([, message]) => message.action === 'apply')).toBe(false);
});

it('states when the installed build identity is unavailable', () => {
  expect(document.querySelector('.installed-build')?.textContent).toBe('Installed build unavailable');
});

it('reads the installed identity from the runtime manifest without a network request', async () => {
  chrome.runtime = { getManifest: vi.fn(() => ({ version: '1.0.0', version_name: '1.0.0 (cv-0123456789abcdef)' })) } as unknown as typeof chrome.runtime;
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'identified-build' })); });
  expect(document.querySelector('.installed-build')?.textContent).toBe('Installed build cv-0123456789abcdef');
  expect(document.querySelector('[data-testid="installed-build-id"]')?.textContent).toBe('cv-0123456789abcdef');
  expect(chrome.runtime.getManifest).toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

it.each(['1.0.0', '1.0.0 (cv-ABCDEF0123456789)', '2.0.0 (cv-0123456789abcdef)', '1.0.0 (cv-0123456789abcdef) extra'])('does not invent an installed identity for malformed metadata: %s', async version_name => {
  chrome.runtime = { getManifest: vi.fn(() => ({ version: '1.0.0', version_name })) } as unknown as typeof chrome.runtime;
  await act(async () => { root.render(createElement(SidePanelApp, { key: version_name })); });
  expect(document.querySelector('.installed-build')?.textContent).toBe('Installed build unavailable');
});

it.each([false, true])('retries a failed initial page lookup without scanning automatically (bound=%s)', async bound => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const target = { id: bound ? 17 : 1, title: 'Checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  if (bound) {
    window.history.replaceState(null, '', '/?targetTabId=17');
    chrome.tabs.get = vi.fn().mockRejectedValueOnce(new Error('Temporary lookup failure')).mockResolvedValue(target);
  } else vi.mocked(chrome.tabs.query).mockRejectedValueOnce(new Error('Temporary lookup failure')).mockResolvedValue([target]);
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  vi.mocked(chrome.tabs.query).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'lookup-failure' })); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Page unavailable');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(true);
  expect(document.querySelector('.intro')).toBeNull();
  expect(document.querySelector('.error')?.textContent).not.toContain('no longer available');
  if (bound) expect(document.querySelector('.error p')?.textContent).toBe('ClearView could not reach the original page. If it is still open, select Try finding page again. If you closed it, open a webpage and select the ClearView toolbar icon.');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await act(async () => { document.querySelector<HTMLButtonElement>('.retry-page')!.focus(); });
  await click('.retry-page');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Checkout');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(false);
  expect(document.querySelector('.intro h2')?.textContent).toBe('Start with a scan.');
  expect(document.querySelector('.intro strong')?.textContent).toBe(bound ? 'Scan this page' : 'Scan active tab');
  expect(document.activeElement).toBe(document.querySelector('.scan-button'));
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  if (bound) {
    expect(chrome.tabs.get).toHaveBeenLastCalledWith(17);
    expect(chrome.tabs.query).not.toHaveBeenCalled();
  }
  await click('.scan-button');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(target.id);
});

async function c92PendingRetry() {
  // This models a foreground panel and a pending Chrome API response, not native input.
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  window.history.replaceState(null, '', '/?targetTabId=17');
  const source = { id: 17, windowId: 1, title: 'Original checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  let resolveLookup!: (tab: chrome.tabs.Tab) => void;
  let rejectLookup!: (error: Error) => void;
  const pendingLookup = new Promise<chrome.tabs.Tab>((resolve, reject) => { resolveLookup = resolve; rejectLookup = reject; });
  const get = vi.fn().mockRejectedValueOnce(new Error('Temporary lookup failure')).mockReturnValueOnce(pendingLookup);
  chrome.tabs.get = get;
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  vi.mocked(chrome.tabs.query).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c92-delayed-explicit-retry' })); });
  const retry = document.querySelector<HTMLButtonElement>('.retry-page')!;
  const help = document.querySelector<HTMLElement>('.how-to-help > summary')!;
  expect(retry).not.toBeNull();
  await act(async () => { retry.focus(); });
  expect(document.activeElement).toBe(retry);
  await click('.retry-page');
  expect(retry.isConnected).toBe(false);
  expect(document.querySelector('.retry-page')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  expect(document.activeElement).toBe(document.body);
  return { source, get, help, hasFocus, hidden, resolveLookup, rejectLookup };
}

it.each([
  { outcome: 'success', attention: 'Help' },
  { outcome: 'failure', attention: 'Help' },
  { outcome: 'success', attention: 'untouched' },
  { outcome: 'failure', attention: 'untouched' },
] as const)('C92 delayed explicit Retry: $outcome with $attention attention', async ({ outcome, attention }) => {
  const { source, get, help, resolveLookup, rejectLookup } = await c92PendingRetry();
  if (attention === 'Help') {
    await act(async () => { help.focus(); });
    expect(document.activeElement).toBe(help);
  }
  await act(async () => {
    if (outcome === 'success') resolveLookup(source);
    else rejectLookup(new Error('Temporary lookup failure'));
  });
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  const nextRetry = document.querySelector<HTMLButtonElement>('.retry-page');
  expect(get.mock.calls).toEqual([[17], [17]]);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(document.querySelector('#summary-title, #change-review, .apply-button')).toBeNull();
  expect(document.querySelector('.how-to-help > summary')).toBe(help);
  if (outcome === 'success') {
    expect(document.querySelector('.page-context strong')?.textContent).toBe(source.title);
    expect(scan.disabled).toBe(false);
    expect(document.querySelector('.error')).toBeNull();
    expect(nextRetry).toBeNull();
  } else {
    expect(scan.disabled).toBe(true);
    expect(nextRetry).not.toBeNull();
    expect(document.querySelector('.error p')?.textContent).toContain('could not reach the original page');
  }
  expect(document.activeElement).toBe(attention === 'Help' ? help : outcome === 'success' ? scan : nextRetry);
});

it.each(['Tab', 'nonzero wheel', 'scroll key', 'outside pointer', 'window blur', 'hidden', 'other tab'] as const)(
  'C92 delayed explicit Retry cancels recovery after %s and permits a fresh Retry', async movement => {
    const pending = await c92PendingRetry();
    await act(async () => {
      if (movement === 'Tab' || movement === 'scroll key') {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: movement === 'Tab' ? 'Tab' : 'PageDown', bubbles: true }));
      } else if (movement === 'nonzero wheel') {
        document.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
      } else if (movement === 'outside pointer') {
        pending.help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      } else if (movement === 'window blur') {
        pending.hasFocus.mockReturnValue(false);
        window.dispatchEvent(new Event('blur'));
        pending.hasFocus.mockReturnValue(true);
      } else if (movement === 'hidden') {
        pending.hidden.mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        pending.hidden.mockReturnValue(false);
      } else {
        const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
        activated({ tabId: 99, windowId: 1 });
      }
    });
    await act(async () => { pending.rejectLookup(new Error('Temporary lookup failure')); });
    const retry = document.querySelector<HTMLButtonElement>('.retry-page')!;
    expect(retry).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
    expect(pending.get.mock.calls).toEqual([[17], [17]]);
    expect(sendMessage).not.toHaveBeenCalled();
    expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
    pending.get.mockResolvedValueOnce(pending.source);
    await act(async () => { retry.focus(); });
    await click('.retry-page');
    expect(document.activeElement).toBe(document.querySelector('.scan-button'));
    expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
    expect(pending.get.mock.calls).toEqual([[17], [17], [17]]);
    expect(chrome.tabs.query).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalled();
    expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  }
);

it('C92 delayed explicit Retry ignores a zero-delta wheel without discarding its focus intent', async () => {
  const pending = await c92PendingRetry();
  await act(async () => { document.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 0, deltaZ: 0, bubbles: true })); });
  await act(async () => { pending.resolveLookup(pending.source); });
  expect(document.activeElement).toBe(document.querySelector('.scan-button'));
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it('C92 delayed explicit Retry cannot transfer its focus intent to a replacement panel', async () => {
  const pending = await c92PendingRetry();
  const replacement = { ...pending.source, id: 23, title: 'Replacement source', url: 'https://example.test/replacement' };
  window.history.replaceState(null, '', '/?targetTabId=23');
  pending.get.mockResolvedValueOnce(replacement);
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c92-replacement-panel' })); });
  const help = document.querySelector<HTMLElement>('.how-to-help > summary')!;
  await act(async () => { help.focus(); });
  await act(async () => { pending.resolveLookup(pending.source); });
  expect(document.activeElement).toBe(help);
  expect(document.querySelector('.page-context strong')?.textContent).toBe(replacement.title);
  expect(pending.get.mock.calls).toEqual([[17], [17], [23]]);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it('C92 delayed explicit Retry cannot transfer its focus intent to a later active-tab lookup', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  let resolveRetry!: (tabs: chrome.tabs.Tab[]) => void;
  const pendingRetry = new Promise<chrome.tabs.Tab[]>(resolve => { resolveRetry = resolve; });
  const next = { id: 23, windowId: 1, title: 'New active page', url: 'https://example.test/new' } as chrome.tabs.Tab;
  vi.mocked(chrome.tabs.query).mockReset().mockRejectedValueOnce(new Error('Temporary lookup failure'))
    .mockReturnValueOnce(pendingRetry).mockResolvedValueOnce([next]);
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c92-active-tab-retry' })); });
  await act(async () => { document.querySelector<HTMLButtonElement>('.retry-page')!.focus(); });
  await click('.retry-page');
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: next.id!, windowId: 1 }); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe(next.title);
  expect(document.activeElement).toBe(document.body);
  await act(async () => { resolveRetry([{ id: 17, windowId: 1, title: 'Late old page', url: 'https://example.test/old' } as chrome.tabs.Tab]); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe(next.title);
  expect(document.activeElement).toBe(document.body);
  expect(chrome.tabs.query).toHaveBeenCalledTimes(3);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it('keeps a failed bound lookup on the original source instead of switching to a working active tab', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  window.history.replaceState(null, '', '/?targetTabId=17');
  chrome.tabs.get = vi.fn().mockRejectedValue(new Error('No tab with id: 17'));
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'missing-bound-source' })); });
  vi.mocked(chrome.tabs.query).mockClear();
  sendMessage.mockClear();
  await act(async () => { document.querySelector<HTMLButtonElement>('.retry-page')!.focus(); });
  await click('.retry-page');
  expect(chrome.tabs.get).toHaveBeenCalledTimes(2);
  expect(chrome.tabs.get).toHaveBeenLastCalledWith(17);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(true);
  expect(document.querySelector('.error p')?.textContent).toBe('ClearView could not reach the original page. If it is still open, select Try finding page again. If you closed it, open a webpage and select the ClearView toolbar icon.');
  expect(document.querySelector('.intro')).toBeNull();
  expect(document.activeElement).toBe(document.querySelector('.retry-page'));
});

it('retries an expired initial lookup and ignores its late response', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let finish: (value: chrome.tabs.Tab[]) => void = () => {};
  vi.mocked(chrome.tabs.query).mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>(resolve => { finish = resolve; }));
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'lookup-timeout' })); });
  expect(document.querySelector('.intro h2')?.textContent).toBe('Finding a page…');
  expect(document.querySelector('.intro p')?.textContent).toBe('Wait while ClearView finds the page. Scan is not available yet.');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(true);
  expect(document.querySelector('.intro strong')).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.retry-page')).not.toBeNull();
  expect(document.querySelector('.error')?.textContent).toContain('The page did not respond in time.');
  expect(document.querySelector('.error')?.textContent).not.toContain('no longer available');
  expect(document.querySelector('.intro')).toBeNull();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await click('.retry-page');
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Checkout');
  await act(async () => { finish([{ id: 99, title: 'Late unrelated page', url: 'https://wrong.test/' } as chrome.tabs.Tab]); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Checkout');
  expect(document.querySelector('.intro h2')?.textContent).toBe('Start with a scan.');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(1);
});

it('cancels review without applying or discarding the report and keeps explicit choices on reopening', async () => {
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  const summary = document.querySelector('#summary-title')?.textContent;
  sendMessage.mockClear();
  await click('.cancel-review');
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(true);
  expect(document.querySelector('#summary-title')?.textContent).toBe(summary);
  expect(document.activeElement).toBe(document.querySelector('.safe-button'));
  expect(document.querySelector('.safe-button')?.getAttribute('aria-expanded')).toBe('false');
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(true);
  await click('.apply-button');
  expect(sendMessage.mock.calls.at(-1)![1].findingIds).toContain(report.findings.find(item => item.ruleId === 'DP-001')!.id);
});

it('returns a stale review to Scan without removing the stale guard', async () => {
  failedApply = true;
  await click('.safe-button');
  await click('.apply-button');
  const error = document.querySelector('.error')?.textContent;
  expect(document.querySelector('.cancel-review')?.textContent).toBe('Close Review');
  sendMessage.mockClear();
  await click('.cancel-review');
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(true);
  expect(document.querySelector('.error')?.textContent).toBe(error);
  expect(document.activeElement).toBe(document.querySelector('.scan-button'));
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('does not imply cancellation of an Apply operation that was already sent', async () => {
  await click('.safe-button');
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.apply-button');
  const calls = sendMessage.mock.calls.length;
  expect(document.querySelector<HTMLButtonElement>('.cancel-review')?.disabled).toBe(true);
  await click('.cancel-review');
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(sendMessage).toHaveBeenCalledTimes(calls);
  await act(async () => { finish(response()); });
});

it('offers an optional first-use guide without automatically scanning or changing the page', async () => {
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'first-use' })); });
  expect(document.querySelector('.intro h2')?.textContent).toBe('Start with a scan.');
  expect(document.querySelector('.intro')?.textContent).toContain('Scan active tab');
  const help = document.querySelector<HTMLDetailsElement>('.how-to-help')!;
  expect(help.open).toBe(false);
  await click('.how-to-help > summary');
  expect(help.open).toBe(true);
  expect(help.textContent).toContain('Options to uncheck extras start unselected');
  expect(help.textContent).toContain('does not cancel a subscription');
  expect(help.textContent).toContain('does not upload page content');
  expect(help.querySelectorAll('button, input')).toHaveLength(0);
  const guideLinks = help.querySelectorAll('a');
  expect(guideLinks).toHaveLength(1);
  expect(guideLinks[0].href).toBe('https://clearview-brown.vercel.app/?view=install&setup=update');
  expect(guideLinks[0].target).toBe('_blank');
  expect(guideLinks[0].relList.contains('noopener')).toBe(true);
  expect(guideLinks[0].relList.contains('noreferrer')).toBe(true);
  expect(document.getElementById(guideLinks[0].getAttribute('aria-describedby')!)?.textContent).toBe('Opens in a new tab.');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(sendMessage.mock.calls.at(-1)![1].action).toBe('scan');
  expect(document.querySelector('#summary-title')).not.toBeNull();
});

it.each([false, true])('explains the original page instead of the active tab in bound help (popup=%s)', async popup => {
  window.history.replaceState(null, '', `/?targetTabId=17${popup ? '&presentation=popup' : ''}`);
  chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, title: 'Original checkout', url: 'https://example.test/checkout' });
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'bound-first-use' })); });
  expect(document.querySelector('.intro')?.textContent).toContain('Scan this page');
  expect(document.querySelector('.intro')?.textContent).not.toContain('Scan active tab');
  sendMessage.mockClear();
  await click('.how-to-help > summary');
  const sourceHelp = document.querySelector('.help-source')?.textContent;
  expect(sourceHelp).toContain(popup ? 'Reopen ClearView there and scan again' : 'even when another tab is active');
  expect(sourceHelp).not.toContain('checks your active webpage');
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(17);
});

it('keeps a report, located source, filter, and explicit review choices when help is opened and closed', async () => {
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  await click('.filters button[data-filter="money"]');
  await click('.receipt .source-link');
  const summary = document.querySelector('#summary-title')?.textContent;
  const notice = document.querySelector('.notice')?.textContent;
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await click('.how-to-help > summary');
  await click('.how-to-help > summary');
  expect(document.querySelector('#summary-title')?.textContent).toBe(summary);
  expect(document.querySelector('.notice')?.textContent).toBe(notice);
  expect(document.querySelector('.receipt .source-location-confirmation')).not.toBeNull();
  expect(document.querySelector('.filters button[data-filter="money"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(true);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await click('.apply-button');
  expect(sendMessage.mock.calls.at(-1)![1].findingIds).toContain(report.findings.find(item => item.ruleId === 'DP-001')!.id);
});

it('does not clear a stale-report error or enable Apply through help', async () => {
  failedApply = true;
  await click('.safe-button');
  await click('.apply-button');
  const error = document.querySelector('.error')?.textContent;
  sendMessage.mockClear();
  await click('.how-to-help > summary');
  expect(document.querySelector('.error')?.textContent).toBe(error);
  expect(document.querySelector<HTMLButtonElement>('.apply-button')?.disabled).toBe(true);
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('keeps applied changes in place until the actual Restore action is selected', async () => {
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await click('.scan-button');
  sendMessage.mockClear();
  await click('.how-to-help > summary');
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Your selected changes were applied');
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.safe-button');
  expect(sendMessage.mock.calls.at(-1)![1].action).toBe('revert');
});

it('does not tell a bound inspector to scan an unrelated active tab after a connection error', async () => {
  window.history.replaceState(null, '', '/?targetTabId=17');
  chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, title: 'Original checkout', url: 'https://example.test/checkout' });
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'bound-error' })); });
  sendMessage.mockRejectedValueOnce(new Error('Receiving end does not exist'));
  await click('.scan-button');
  expect(document.querySelector('.error')?.textContent).toContain('Scan this page again');
  expect(document.querySelector('.error')?.textContent).not.toContain('active tab');
  await click('.how-to-help > summary');
  expect(document.querySelector('.help-source')?.textContent).toContain('original page shown above');
});

it('explains missing page access without calling an ordinary webpage restricted', async () => {
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 1, title: 'Checkout' } as chrome.tabs.Tab]);
  let finishLookup: (tabs: chrome.tabs.Tab[]) => void = () => {};
  vi.mocked(chrome.tabs.query).mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>(resolve => { finishLookup = resolve; }));
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'missing-page-access' })); });
  expect(document.querySelector('.page-access-help')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Finding your active tab…');
  expect(sendMessage).not.toHaveBeenCalled();
  await act(async () => { finishLookup([{ id: 1, title: 'Checkout' } as chrome.tabs.Tab]); });
  expect(document.querySelector('.host')?.textContent).toBe('Page address unavailable');
  expect(document.querySelector('.page-access-help')?.textContent).toContain('If the page is still loading, wait for it to finish.');
  expect(document.querySelector('.page-access-help')?.textContent).toContain('Then click the ClearView toolbar icon on that page again.');
  expect(document.querySelector('.page-access-help')?.textContent).toContain('Use the scan button in the inspector.');
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(document.querySelector('.error')?.textContent).toContain('Page access is not available');
  expect(document.querySelector('.error')?.textContent).toContain('If the page is still loading, wait for it to finish.');
  expect(document.querySelector('.error')?.textContent).toContain('Then click the ClearView toolbar icon on that page again.');
  expect(document.querySelector('.error')?.textContent).toContain('Use the scan button in the inspector.');
  expect(document.querySelector('.error')?.textContent).not.toContain('Browser pages cannot');
  expect(document.querySelector('.page-access-help')).toBeNull();
  expect(document.querySelector('.intro')).toBeNull();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
});

it('offers the same explicit recovery after a browser access error without sending a page command', async () => {
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockRejectedValueOnce(new Error('Cannot access contents of url https://example.test/checkout. Missing host permission.'));
  await click('.scan-button');
  expect(document.querySelector('.host')?.textContent).toBe('example.test');
  expect(document.querySelector('.error')?.textContent).toContain('If the page is still loading, wait for it to finish.');
  expect(document.querySelector('.error')?.textContent).toContain('Then click the ClearView toolbar icon on that page again.');
  expect(document.querySelector('.error')?.textContent).toContain('Use the scan button in the inspector.');
  expect(sendMessage).not.toHaveBeenCalled();
});

it('C103 gallery rejection gives a different-page recovery and requires explicit scan after an unbound page switch', async () => {
  const gallery = { id: 41, windowId: 1, title: 'Extensions catalog', url: 'https://example.test/gallery' } as chrome.tabs.Tab;
  const supported = { id: 42, windowId: 1, title: 'Checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  vi.mocked(chrome.tabs.query).mockResolvedValue([gallery]);
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c103-unscanned-gallery' })); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Extensions catalog');
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();

  vi.mocked(chrome.scripting.executeScript).mockRejectedValueOnce(new Error('The extensions gallery cannot be scripted.'));
  await click('.scan-button');
  const rejection = document.querySelector('.error');
  const rejectionText = rejection?.querySelector('p')?.textContent;
  expect(rejection?.getAttribute('role')).toBe('alert');
  expect(chrome.scripting.executeScript).toHaveBeenCalledOnce();
  expect(chrome.scripting.executeScript).toHaveBeenLastCalledWith({ target: { tabId: 41 }, files: ['contentScript.js'], injectImmediately: true });
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector('.apply-button')).toBeNull();
  expect(document.querySelector('.export-button')).toBeNull();
  expect(document.querySelector('.intro')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Extensions catalog');

  vi.mocked(chrome.tabs.query).mockResolvedValue([supported]);
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 42, windowId: 1 }); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Checkout');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(false);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(sendMessage).not.toHaveBeenCalled();

  await click('.scan-button');
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(2);
  expect(chrome.scripting.executeScript).toHaveBeenLastCalledWith({ target: { tabId: 42 }, files: ['contentScript.js'], injectImmediately: true });
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls[0][0]).toBe(42);
  expect(sendMessage.mock.calls[0][1].action).toBe('scan');
  expect(document.querySelector('#summary-title')).not.toBeNull();
  expect(document.querySelector('.error')).toBeNull();
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  expect(sendMessage.mock.calls.map(([, message]) => message.action)).toEqual(['scan']);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(2);

  // Keep this assertion last so RED also exercises recovery and safety controls.
  expect(rejectionText).toBe('The browser does not allow ClearView to check this page. Open a regular webpage and select the ClearView toolbar icon on that page. Then use the scan button in the inspector.');
});

it('keeps known browser-page rejection separate from missing-access recovery', async () => {
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 1, title: 'New tab', url: 'chrome://newtab/' } as chrome.tabs.Tab]);
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'known-browser-page' })); });
  expect(document.querySelector('.intro')).not.toBeNull();
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(document.querySelector('.error')?.textContent).toContain('Browser pages cannot be audited.');
  expect(document.querySelector('.error')?.textContent).not.toContain('If the page is still loading');
  expect(document.querySelector('.intro')).toBeNull();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
});

it('ends a stalled scan and ignores its late response until a fresh scan succeeds', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.scan-button');
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.error')?.textContent).toContain('did not respond');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(false);
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  await act(async () => { finish(response()); });
  expect(document.querySelector('.error')?.textContent).toContain('did not respond');
  await click('.scan-button');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.safe-button')?.disabled).toBe(false);
});

it('never retries a timed-out mutation and requires a rescan before another change', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await click('.safe-button');
  sendMessage.mockClear();
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(() => {}));
  await click('.apply-button');
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.error')?.textContent).toContain('may still be finishing');
  expect(sendMessage).toHaveBeenCalledTimes(1);
  expect(document.querySelector<HTMLButtonElement>('.apply-button')?.disabled).toBe(true);
  await click('.apply-button');
  expect(sendMessage).toHaveBeenCalledTimes(1);
  await click('.scan-button');
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).action).toBe('scan');
});

it('explains popup closure and binds its next scan to the original source', async () => {
  window.history.replaceState(null, '', '/?targetTabId=17&presentation=popup');
  chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, title: 'Checkout', url: 'https://example.test/checkout' });
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'popup' })); });
  expect(document.querySelector('.popup-help')?.textContent).toContain('closes when you return to the page');
  await click('.scan-button');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(17);
});

it('keeps fallback scan and repair requests attached to the toolbar source page', async () => {
  window.history.replaceState(null, '', '/?targetTabId=17');
  const get = vi.fn().mockResolvedValue({ id: 17, title: 'Original checkout', url: 'https://example.test/checkout' });
  chrome.tabs.get = get;
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 99 } as chrome.tabs.Tab]);
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'fallback' })); });
  expect(document.querySelector('.scan-button')?.textContent).toBe('Scan this page');
  await click('.scan-button');
  expect(chrome.scripting.executeScript).toHaveBeenLastCalledWith({ target: { tabId: 17 }, files: ['contentScript.js'], injectImmediately: true });
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  expect(document.querySelector('#summary-title')).not.toBeNull();
  await click('.safe-button');
  await click('.apply-button');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(17);
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).action).toBe('apply');
});

it('discards a fallback report when its original page closes', async () => {
  window.history.replaceState(null, '', '/?targetTabId=17');
  const get = vi.fn().mockResolvedValue({ id: 17, title: 'Checkout', url: 'https://example.test/checkout' });
  chrome.tabs.get = get;
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'fallback' })); });
  await click('.scan-button');
  get.mockRejectedValue(new Error('No tab with id: 17'));
  const removed = vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0];
  await act(async () => { removed(17, { windowId: 1, isWindowClosing: false }); });
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.error')?.textContent).toContain('original page');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
});

it.each(['closed', 'navigated'] as const)('C144 invalidates a pending source lookup when the same bound page is %s again', async departure => {
  window.history.replaceState(null, '', '/?targetTabId=17');
  const original = { id: 17, windowId: 1, title: 'Original checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  const intermediate = { ...original, title: 'Intermediate document', url: 'https://example.test/intermediate' };
  const latest = { ...original, title: 'Latest document', url: 'https://example.test/latest' };
  const get = vi.fn().mockResolvedValue(original);
  chrome.tabs.get = get;
  await act(async () => { root.render(createElement(SidePanelApp, { key: `c144-pending-source-${departure}` })); });
  await click('.scan-button');
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  vi.mocked(chrome.tabs.query).mockClear();
  let resolveEarlier!: (tab: chrome.tabs.Tab) => void;
  get.mockClear().mockImplementationOnce(() => new Promise<chrome.tabs.Tab>(resolve => { resolveEarlier = resolve; }));
  if (departure === 'closed') get.mockRejectedValue(new Error('No tab with id: 17'));
  else get.mockResolvedValue(latest);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  const removed = vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(17, { status: 'loading', url: intermediate.url }, intermediate); });
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  await act(async () => {
    if (departure === 'closed') removed(17, { windowId: 1, isWindowClosing: false });
    else updated(17, { status: 'loading', url: latest.url }, latest);
  });
  // Resolve the earlier snapshot after the later source event in both cases.
  // A completed old lookup must not re-enable a closed source or replace the latest URL.
  await act(async () => { resolveEarlier(intermediate); });
  expect.soft(get.mock.calls).toEqual([[17], [17]]);
  expect.soft(document.querySelector('#summary-title')).toBeNull();
  expect.soft(document.querySelector('.page-context strong')?.textContent).not.toBe(intermediate.title);
  if (departure === 'closed') {
    expect.soft(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
    expect.soft(document.querySelector('.retry-page')?.textContent).toBe('Try finding page again');
    expect.soft(document.querySelector('.error')?.textContent).toContain('original page');
  } else {
    expect.soft(document.querySelector('.page-context strong')?.textContent).toBe(latest.title);
    expect.soft(document.querySelector('.error')).toBeNull();
    expect.soft(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  }
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(chrome.tabs.query).not.toHaveBeenCalled();
});

it.each(['initial bound lookup', 'active-tab switch'] as const)('C144 tracks the requested source during %s without following unrelated events', async mode => {
  const source = { id: 17, windowId: 1, title: 'Earlier source snapshot', url: 'https://example.test/earlier' } as chrome.tabs.Tab;
  const latest = { ...source, title: 'Latest source snapshot', url: 'https://example.test/latest' };
  let resolveEarlier!: (value: chrome.tabs.Tab) => void;
  const pending = new Promise<chrome.tabs.Tab>(resolve => { resolveEarlier = resolve; });
  let requests: ReturnType<typeof vi.fn>;
  if (mode === 'initial bound lookup') {
    window.history.replaceState(null, '', '/?targetTabId=17');
    requests = vi.fn().mockReturnValueOnce(pending).mockResolvedValue(latest);
    chrome.tabs.get = requests;
    await act(async () => { root.render(createElement(SidePanelApp, { key: 'c144-initial-bound-source' })); });
  } else {
    requests = vi.mocked(chrome.tabs.query).mockClear()
      .mockImplementationOnce(async () => [await pending]).mockResolvedValue([latest]);
    const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
    await act(async () => { activated({ tabId: 17, windowId: 1 }); });
  }
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  const removed = vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0];
  await act(async () => {
    updated(99, { status: 'loading', url: 'https://other.test/' }, { id: 99 } as chrome.tabs.Tab);
    removed(99, { windowId: 2, isWindowClosing: false });
  });
  expect(requests).toHaveBeenCalledTimes(1);
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  await act(async () => { updated(17, { status: 'loading', url: latest.url }, latest); });
  await act(async () => { resolveEarlier(source); });
  expect(requests).toHaveBeenCalledTimes(2);
  expect(document.querySelector('.page-context strong')?.textContent).toBe(latest.title);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  if (mode === 'initial bound lookup') expect(requests.mock.calls).toEqual([[17], [17]]);
});

it.each([
  ['closed', 'retained'], ['navigated', 'retained'],
  ['closed', 'help'], ['navigated', 'help'],
  ['closed', 'blur'], ['navigated', 'blur']
] as const)('C144 source recovery focus after a second %s event respects %s attention', async (departure, attention) => {
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  window.history.replaceState(null, '', '/?targetTabId=17');
  const original = { id: 17, windowId: 1, title: 'Original checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  const intermediate = { ...original, title: 'Intermediate document', url: 'https://example.test/intermediate' };
  const latest = { ...original, title: 'Latest document', url: 'https://example.test/latest' };
  const get = vi.fn().mockResolvedValue(original);
  chrome.tabs.get = get;
  await act(async () => { root.render(createElement(SidePanelApp, { key: `c144-recovery-focus-${departure}-${attention}` })); });
  await click('.scan-button');
  await click('.safe-button');
  const choice = document.querySelector<HTMLInputElement>('#change-review [data-rule="DP-001"] input')!;
  const help = document.querySelector<HTMLElement>('.how-to-help > summary')!;
  await act(async () => { choice.focus(); });
  expect(choice.checked).toBe(false);
  let resolveEarlier!: (tab: chrome.tabs.Tab) => void;
  get.mockClear().mockImplementationOnce(() => new Promise<chrome.tabs.Tab>(resolve => { resolveEarlier = resolve; }));
  if (departure === 'closed') get.mockRejectedValue(new Error('No tab with id: 17'));
  else get.mockResolvedValue(latest);
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  const removed = vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(17, { status: 'loading', url: intermediate.url }, intermediate); });
  expect(choice.isConnected).toBe(false);
  expect(document.activeElement).toBe(document.body);
  await act(async () => {
    if (attention === 'help') help.focus();
    else if (attention === 'blur') {
      hasFocus.mockReturnValue(false);
      window.dispatchEvent(new Event('blur'));
      hasFocus.mockReturnValue(true);
    }
  });
  await act(async () => {
    if (departure === 'closed') removed(17, { windowId: 1, isWindowClosing: false });
    else updated(17, { status: 'loading', url: latest.url }, latest);
  });
  await act(async () => { resolveEarlier(intermediate); });
  const recovery = document.querySelector<HTMLButtonElement>(departure === 'closed' ? '.retry-page' : '.scan-button')!;
  expect(recovery).not.toBeNull();
  expect(recovery.disabled).toBe(false);
  expect(document.activeElement).toBe(attention === 'retained' ? recovery : attention === 'help' ? help : document.body);
  expect(get.mock.calls).toEqual([[17], [17]]);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it('updates a settled source title without discarding the review or its selected choices', async () => {
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  const originalSummary = document.querySelector('#summary-title')?.textContent;
  const originalRequests = sendMessage.mock.calls.length;
  await act(async () => { updated(1, { title: 'Finished checkout page' }, { id: 1 } as chrome.tabs.Tab); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Finished checkout page');
  expect(document.querySelector('#summary-title')?.textContent).toBe(originalSummary);
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(true);
  expect(sendMessage).toHaveBeenCalledTimes(originalRequests);
  await act(async () => { updated(99, { title: 'Unrelated page' }, { id: 99 } as chrome.tabs.Tab); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Finished checkout page');
});

it('defaults optional subscription changes off and applies only selected repair ids', async () => {
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="WCAG-3.3.2"] input')!.checked).toBe(true);
  await click('.apply-button');
  const message = sendMessage.mock.calls.at(-1)![1] as GuardRequest;
  expect(message.action).toBe('apply');
  expect(message.reportId).toBe('report-1');
  expect(message.findingIds).toEqual(report.findings.filter(item => item.isAutoRepairable && item.ruleId !== 'DP-001').map(item => item.id));
});

it('includes an optional selection only after an explicit checkbox choice', async () => {
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  await click('.apply-button');
  const message = sendMessage.mock.calls.at(-1)![1] as GuardRequest;
  expect(message.findingIds).toContain(report.findings.find(item => item.ruleId === 'DP-001')!.id);
});

it('blocks a stale Apply until the user rescans and reviews the refreshed selection', async () => {
  failedApply = true;
  await click('.safe-button');
  await click('.apply-button');
  expect(document.querySelector('.error')!.textContent).toContain('page changed');
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(true);
  expect(document.querySelector<HTMLElement>('#change-review')!.hidden).toBe(false);
  expect(document.querySelector('.scan-button')!.textContent).toBe('Scan this page again');
  expect(document.querySelector('.recovery-scan')!.textContent).toBe('Scan this page again');
  expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe('Scan this page again.');
  failedApply = false;
  await click('.scan-button');
  expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(false);
  expect(document.querySelector<HTMLElement>('#change-review')!.hidden).toBe(true);
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
});

it('downloads the actual report in the validated local import format', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let saved: Blob | undefined;
  const revoke = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL(blob: Blob) { saved = blob; return 'blob:local-report'; }
    static revokeObjectURL(url: string) { revoke(url); }
  });
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await click('.export-button');
  expect(download).toHaveBeenCalledOnce();
  const text = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsText(saved!); });
  const imported = parseAuditExport(text);
  expect(imported.source.origin).toBe('https://example.test');
  expect(imported.source.kind).toBe('extension');
  expect(imported.report.summary.totalRecurringMonthly).toBe(29);
  expect(imported.report.findings).toEqual(report.findings);
  expect(revoke).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  expect(revoke).toHaveBeenCalledOnce();
  expect(revoke).toHaveBeenCalledWith('blob:local-report');
});

function mockReportExport() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const createUrl = vi.fn(() => 'blob:local-report');
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return createUrl(); }
    static revokeObjectURL() {}
  });
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  return { createUrl, download };
}

it('updates the same atomic status region for repeated JSON export attempts without moving focus', async () => {
  const { download } = mockReportExport();
  const status = document.querySelector('.export-notice')!;
  const trigger = document.querySelector<HTMLButtonElement>('.export-button')!;
  trigger.focus();
  const changes: string[] = [];
  const observer = new MutationObserver(() => changes.push(status.textContent ?? ''));
  observer.observe(status, { childList: true, characterData: true, subtree: true });
  try {
    await click('.export-button');
    await click('.export-button');
  } finally { observer.disconnect(); }
  expect(changes).toEqual([
    'JSON report prepared. Check your browser’s downloads. Export attempt 1.',
    'JSON report prepared. Check your browser’s downloads. Export attempt 2.',
  ]);
  expect(document.querySelector('.export-notice')).toBe(status);
  expect(status.getAttribute('aria-atomic')).toBe('true');
  expect(document.activeElement).toBe(trigger);
  expect(download).toHaveBeenCalledTimes(2);
});

it('updates an atomic alert for repeated identical JSON export failures', async () => {
  const { createUrl, download } = mockReportExport();
  const trigger = document.querySelector<HTMLButtonElement>('.export-button')!;
  trigger.focus();
  createUrl.mockImplementation(() => { throw new Error('Local report preparation failed.'); });
  await click('.export-button');
  const alert = document.querySelector('.export-error')!;
  expect.soft(alert.textContent).toBe('JSON export failed. Local report preparation failed. Try exporting the report again. Export attempt 1.');
  const changes: string[] = [];
  const observer = new MutationObserver(() => changes.push(alert.textContent ?? ''));
  observer.observe(alert, { childList: true, characterData: true, subtree: true });
  try { await click('.export-button'); } finally { observer.disconnect(); }
  expect(document.querySelector('.export-error')).toBe(alert);
  expect.soft(changes).toEqual(['JSON export failed. Local report preparation failed. Try exporting the report again. Export attempt 2.']);
  expect(alert.getAttribute('role')).toBe('alert');
  expect.soft(alert.getAttribute('aria-atomic')).toBe('true');
  expect.soft(document.querySelector('.export-notice')?.textContent).toBe('');
  expect(document.activeElement).toBe(trigger);
  expect(download).not.toHaveBeenCalled();
});

it('keeps one export message beside the same focused Save control through failure and recovery', async () => {
  const { createUrl, download } = mockReportExport();
  const trigger = document.querySelector<HTMLButtonElement>('.export-button')!;
  const feedback = document.querySelector('#export-feedback')!;
  const status = feedback.querySelector('.export-notice')!;
  const reportContent = () => Array.from(document.querySelectorAll('.summary-card,.receipt,.finding-list,.score-details,#change-review'), element => element.outerHTML);
  const beforeReport = reportContent();
  const financialChoice = document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!;
  const beforeRequests = sendMessage.mock.calls.length;
  const beforeInjections = vi.mocked(chrome.scripting.executeScript).mock.calls.length;
  const exportAnnouncements = () => Array.from(document.querySelectorAll('[role="alert"],[role="status"]')).filter(element => element.textContent?.includes('Export attempt'));
  expect(feedback.closest('.report-tools')).not.toBeNull();
  expect(feedback.nextElementSibling).toBe(trigger);
  expect(feedback.hasAttribute('role')).toBe(false);
  expect(feedback.hasAttribute('aria-live')).toBe(false);
  expect(trigger.hasAttribute('aria-describedby')).toBe(false);
  expect(financialChoice.checked).toBe(false);
  trigger.focus();
  createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });

  await click('.export-button');

  const alert = feedback.querySelector('.export-error')!;
  expect(alert.textContent).toContain('Export attempt 1.');
  expect(exportAnnouncements()).toEqual([alert]);
  expect(trigger.getAttribute('aria-describedby')).toBe(feedback.id);
  expect(document.querySelector('.export-button')).toBe(trigger);
  expect(document.activeElement).toBe(trigger);
  expect(trigger.disabled).toBe(false);
  expect(document.querySelector('.notice')?.textContent).toBe('');
  expect(status.textContent).toBe('');
  expect(download).not.toHaveBeenCalled();
  expect(reportContent()).toEqual(beforeReport);

  await click('.export-button');

  expect(feedback.querySelector('.export-error')).toBeNull();
  expect(feedback.querySelector('.export-notice')).toBe(status);
  expect(status.textContent).toContain('Export attempt 2.');
  expect(status.getAttribute('role')).toBe('status');
  expect(status.getAttribute('aria-live')).toBe('polite');
  expect(status.getAttribute('aria-atomic')).toBe('true');
  expect(exportAnnouncements()).toEqual([status]);
  expect(trigger.getAttribute('aria-describedby')).toBe(feedback.id);
  expect(document.querySelector('.export-button')).toBe(trigger);
  expect(document.activeElement).toBe(trigger);
  expect(trigger.disabled).toBe(false);
  expect(document.querySelector('.notice')?.textContent).toBe('');
  expect(download).toHaveBeenCalledOnce();
  expect(reportContent()).toEqual(beforeReport);
  expect(financialChoice.checked).toBe(false);
  expect(sendMessage).toHaveBeenCalledTimes(beforeRequests);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(beforeInjections);

  await click('.scan-button');

  expect(document.querySelector('.export-notice')?.textContent).toBe('');
  expect(document.querySelector('.export-error')).toBeNull();
  expect(document.querySelector('.export-button')?.hasAttribute('aria-describedby')).toBe(false);
  expect(document.querySelector('.notice')?.textContent).toContain('Scanning did not apply changes.');
});

function mockExportRevealGeometry(layout: 'outside' | 'visible' | 'oversized' | 'edge' = 'outside') {
  const exporter = mockReportExport();
  const trigger = document.querySelector<HTMLButtonElement>('.export-button')!;
  const actions = document.querySelector<HTMLDivElement>('.export-actions')!;
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const groupScroll = vi.fn();
  const buttonScroll = vi.fn();
  actions.scrollIntoView = groupScroll;
  trigger.scrollIntoView = buttonScroll;
  // Only the reveal decision is measured here. Native checks establish real layout and scrolling.
  vi.spyOn(actions, 'getBoundingClientRect').mockReturnValue(layout === 'oversized'
    ? new DOMRect(10, 100, 300, window.innerHeight + 200)
    : new DOMRect(10, layout === 'visible' ? 100 : window.innerHeight - (layout === 'edge' ? 192 : 140), 300, 190));
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(10,
    layout === 'oversized' ? window.innerHeight + 252 : layout === 'visible' ? 242 : layout === 'edge' ? window.innerHeight - 50 : window.innerHeight + 2, 300, 48));
  trigger.focus();
  return { ...exporter, trigger, actions, hasFocus, hidden, groupScroll, buttonScroll };
}

it.each(['success', 'failure'] as const)('reveals committed export %s and Save together without changing focus', async outcome => {
  const pending = mockExportRevealGeometry();
  const beforeRequests = sendMessage.mock.calls.length;
  const observed: { text: string; focused: Element | null }[] = [];
  pending.groupScroll.mockImplementation(() => observed.push({ text: pending.actions.textContent ?? '', focused: document.activeElement }));
  if (outcome === 'failure') pending.createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });

  await click('.export-button');

  expect(pending.groupScroll).toHaveBeenCalledOnce();
  expect(pending.groupScroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  expect(pending.buttonScroll).not.toHaveBeenCalled();
  expect(observed[0].text).toContain(outcome === 'failure' ? 'JSON export failed.' : 'JSON report prepared.');
  expect(observed[0].text).toContain('Export attempt 1.');
  expect(observed[0].focused).toBe(pending.trigger);
  expect(document.activeElement).toBe(pending.trigger);
  expect(sendMessage).toHaveBeenCalledTimes(beforeRequests);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  // A later unrelated render cannot repeat the one-shot reveal.
  await click('.filters button[data-filter="money"]');
  expect(pending.groupScroll).toHaveBeenCalledOnce();
});

it.each(['visible', 'oversized'] as const)('keeps export feedback %s without forcing the whole group into view', async layout => {
  const pending = mockExportRevealGeometry(layout);
  pending.createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });
  await click('.export-button');
  expect(pending.groupScroll).not.toHaveBeenCalled();
  if (layout === 'oversized') {
    expect(pending.buttonScroll).toHaveBeenCalledOnce();
    expect(pending.buttonScroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  } else expect(pending.buttonScroll).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(pending.trigger);
  expect(document.querySelector('.export-error')?.textContent).toContain('Export attempt 1.');
});

it.each(['edge', 'oversized'] as const)('preserves export focus-ring room for a viewport-edge Save with an %s group', async layout => {
  const pending = mockExportRevealGeometry(layout);
  // The button border fits, but its outline plus offset needs six additional pixels.
  vi.mocked(pending.trigger.getBoundingClientRect).mockReturnValue(new DOMRect(10, window.innerHeight - 50, 300, 48));
  pending.createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });
  await click('.export-button');
  expect(layout === 'edge' ? pending.groupScroll : pending.buttonScroll).toHaveBeenCalledOnce();
  expect(layout === 'edge' ? pending.buttonScroll : pending.groupScroll).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(pending.trigger);
});

it.each(['other focus', 'body focus', 'Tab', 'nonzero wheel', 'scroll key', 'outside pointer', 'window blur', 'hidden', 'other tab'] as const)(
  'cancels an export reveal after %s even if Save regains attention before commit', async movement => {
    const pending = mockExportRevealGeometry();
    const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
    pending.createUrl.mockImplementationOnce(() => {
      if (movement === 'other focus') { help.focus(); pending.trigger.focus(); }
      else if (movement === 'body focus') { pending.trigger.blur(); pending.trigger.focus(); }
      else if (movement === 'Tab' || movement === 'scroll key') document.dispatchEvent(new KeyboardEvent('keydown', { key: movement === 'Tab' ? 'Tab' : 'PageDown', bubbles: true }));
      else if (movement === 'nonzero wheel') document.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
      else if (movement === 'outside pointer') help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      else if (movement === 'window blur') {
        pending.hasFocus.mockReturnValue(false); window.dispatchEvent(new Event('blur')); pending.hasFocus.mockReturnValue(true);
      } else if (movement === 'hidden') {
        pending.hidden.mockReturnValue(true); document.dispatchEvent(new Event('visibilitychange')); pending.hidden.mockReturnValue(false);
      } else {
        const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
        activated({ tabId: 99, windowId: 90 });
      }
      throw new Error('Local report preparation failed.');
    });

    await click('.export-button');

    expect(pending.groupScroll).not.toHaveBeenCalled();
    expect(pending.buttonScroll).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(pending.trigger);
    expect(document.querySelector('.export-error')?.textContent).toContain('Export attempt 1.');
  },
);

it.each(['not focused', 'background', 'hidden'] as const)('does not acquire export reveal intent from a %s activation', async initial => {
  const pending = mockExportRevealGeometry();
  if (initial === 'not focused') document.querySelector<HTMLElement>('.how-to-help summary')!.focus();
  else if (initial === 'background') pending.hasFocus.mockReturnValue(false);
  else pending.hidden.mockReturnValue(true);
  pending.createUrl.mockImplementationOnce(() => {
    pending.hasFocus.mockReturnValue(true); pending.hidden.mockReturnValue(false); pending.trigger.focus();
    throw new Error('Local report preparation failed.');
  });
  await click('.export-button');
  expect(pending.groupScroll).not.toHaveBeenCalled();
  expect(pending.buttonScroll).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(pending.trigger);
});

it.each(['new scan', 'source navigation'] as const)('discards export reveal intent superseded by %s', async supersession => {
  const pending = mockExportRevealGeometry();
  pending.createUrl.mockImplementationOnce(() => {
    if (supersession === 'new scan') document.querySelector<HTMLButtonElement>('.scan-button')!.click();
    else {
      const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
      updated(1, { status: 'loading' }, {} as chrome.tabs.Tab);
    }
    throw new Error('Local report preparation failed.');
  });
  await click('.export-button');
  expect(pending.groupScroll).not.toHaveBeenCalled();
  expect(pending.buttonScroll).not.toHaveBeenCalled();
  expect(sendMessage.mock.calls.every(([, request]) => request.action === 'scan')).toBe(true);
});

it('replaces export success and failure feedback on each attempt while retaining operation history', async () => {
  await applyResult({ ...completeApply, skipped: 1 }, { repairState: 'partial' });
  const history = document.querySelector('.operation-result')?.textContent;
  const { createUrl, download } = mockReportExport();
  await click('.export-button');
  expect.soft(document.querySelector('.export-notice')?.textContent).toContain('Export attempt 1.');
  createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });
  await click('.export-button');
  expect.soft(document.querySelector('.export-notice')?.textContent).toBe('');
  expect.soft(document.querySelector('.export-error')?.textContent).toContain('Export attempt 2.');
  await click('.export-button');
  expect.soft(document.querySelector('.export-error')).toBeNull();
  expect.soft(document.querySelector('.export-notice')?.textContent).toBe('JSON report prepared. Check your browser’s downloads. Export attempt 3.');
  expect(document.querySelector('.operation-result')?.textContent).toBe(history);
  expect(document.querySelector<HTMLButtonElement>('.safe-button')?.disabled).toBe(false);
  expect(download).toHaveBeenCalledTimes(2);
});

it('preserves page-change errors, stale guards and operation history through export failure and recovery', async () => {
  await applyResult();
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'STALE_REPORT', error: 'The page changed. Scan again.' });
  await click('.safe-button');
  const history = document.querySelector('.operation-result')?.textContent;
  const { createUrl } = mockReportExport();
  createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });
  await click('.export-button');
  expect(document.querySelector('.error')?.textContent).toContain('The page changed. Scan again.');
  expect(document.querySelector('.export-error')?.textContent).toContain('Export attempt 1.');
  await click('.export-button');
  expect(document.querySelector('.export-error')).toBeNull();
  expect(document.querySelector('.error')?.textContent).toContain('The page changed. Scan again.');
  expect(document.querySelector('.operation-result')?.textContent).toBe(history);
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('.export-button')?.textContent).toContain('Save last-scanned report JSON');
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  expect(document.querySelector('.export-notice')?.textContent).toContain('Export attempt 2.');
});

it('preserves an unrelated generic page error after a successful export', async () => {
  sendMessage.mockResolvedValueOnce({ ok: false, error: 'Could not refresh this scan.' });
  await click('.scan-button');
  mockReportExport();
  await click('.export-button');
  expect(document.querySelector('.error')?.textContent).toContain('Could not refresh this scan.');
  expect(document.querySelector('.export-notice')?.textContent).toContain('Export attempt 1.');
});

it('keeps export attempt numbering across rescans and does not count a disabled busy click', async () => {
  const { createUrl } = mockReportExport();
  createUrl.mockImplementationOnce(() => { throw new Error('Local report preparation failed.'); });
  await click('.export-button');
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.scan-button');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.export-button')?.disabled).toBe(true);
  await click('.export-button');
  expect(createUrl).toHaveBeenCalledOnce();
  await act(async () => { finish(response()); });
  await click('.export-button');
  expect(document.querySelector('.export-notice')?.textContent).toContain('Export attempt 2.');
});

it('resets export attempts only when the existing tab-context reset runs', async () => {
  mockReportExport();
  await click('.export-button');
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 2, windowId: 1, url: 'https://example.test/checkout', title: 'Second checkout' } as chrome.tabs.Tab]);
  const onActivated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls[0][0];
  await act(async () => { onActivated({ tabId: 2, windowId: 1 }); });
  expect(document.querySelector('.export-button')).toBeNull();
  expect(document.querySelector('.notice')?.textContent).toBe('');
  await click('.scan-button');
  expect(document.querySelector('.export-notice')?.textContent).toBe('');
  expect(document.querySelector('.export-button')?.hasAttribute('aria-describedby')).toBe(false);
  await click('.export-button');
  expect(document.querySelector('.export-notice')?.textContent).toContain('Export attempt 1.');
});

it('keeps an applied report and Restore when a different window activates a tab', async () => {
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await click('.scan-button');
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Your selected changes were applied');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await click('.safe-button');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(1);
  expect(sendMessage.mock.calls.at(-1)![1].action).toBe('revert');
});

it.each([1, 99])('keeps review consent and export history when activation does not change this inspector source (tab=%s)', async activatedTabId => {
  mockReportExport();
  await click('.export-button');
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  await click('.filters button[data-filter="money"]');
  sendMessage.mockClear();
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: activatedTabId, windowId: activatedTabId === 1 ? 1 : 90 }); });
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(true);
  expect(document.querySelector('.filters button[data-filter="money"]')?.getAttribute('aria-pressed')).toBe('true');
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.export-button');
  expect(document.querySelector('.export-notice')?.textContent).toContain('Export attempt 2.');
});

it('accepts a pending Apply reply when another window activates a tab', async () => {
  await click('.safe-button');
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.apply-button');
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(true);
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await act(async () => { finish(response()); });
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(false);
});

it.each([1, undefined])('invalidates a pending Apply before its stale initial lookup resolves after activation (window=%s)', async windowId => {
  const original = { id: 1, windowId, url: 'https://example.test/checkout', title: 'Checkout' } as chrome.tabs.Tab;
  const next = { id: 2, windowId: 1, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab;
  vi.mocked(chrome.tabs.query).mockResolvedValue([original]);
  await click('.scan-button');
  await click('.safe-button');
  sendMessage.mockClear();
  let finishApplyLookup!: (value: chrome.tabs.Tab[]) => void;
  let finishActivationLookup!: (value: chrome.tabs.Tab[]) => void;
  vi.mocked(chrome.tabs.query)
    .mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>(resolve => { finishApplyLookup = resolve; }))
    .mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>(resolve => { finishActivationLookup = resolve; }))
    .mockResolvedValue([next]);
  await click('.apply-button');
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 2, windowId: 1 }); });
  await act(async () => { finishApplyLookup([original]); });
  const mutationCalls = sendMessage.mock.calls.filter(([, message]) => message.action === 'apply');
  await act(async () => { finishActivationLookup([next]); });
  expect(mutationCalls).toEqual([]);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Other page');
});

it('closes the old review immediately while the newly activated source lookup is pending', async () => {
  await click('.safe-button');
  let finish!: (value: chrome.tabs.Tab[]) => void;
  vi.mocked(chrome.tabs.query)
    .mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>(resolve => { finish = resolve; }))
    .mockResolvedValue([{ id: 2, windowId: 1, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab]);
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  sendMessage.mockClear();
  await act(async () => { activated({ tabId: 2, windowId: 1 }); });
  expect(document.querySelector('.apply-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(true);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('#summary-title')).toBeNull();
  await act(async () => { finish([{ id: 2, windowId: 1, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab]); });
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('#summary-title')).toBeNull();
});

it('does not let a late initial lookup replace a newer source activation', async () => {
  let finish!: (value: chrome.tabs.Tab[]) => void;
  vi.mocked(chrome.tabs.query)
    .mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>(resolve => { finish = resolve; }))
    .mockResolvedValue([{ id: 2, windowId: 1, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab]);
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'initial-activation-race' })); });
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 2, windowId: 1 }); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Other page');
  await act(async () => { finish([{ id: 1, windowId: 1, url: 'https://example.test/checkout', title: 'Old page' } as chrome.tabs.Tab]); });
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Other page');
});

it('shows the plain-language summary and keeps technical references collapsed', () => {
  expect(document.querySelector('h1')?.textContent).toBe('ClearView Assistant');
  expect(document.querySelector('#summary-title')?.textContent).toMatch(/possible issues? to review/);
  expect(document.querySelector('.safe-button')?.textContent).toBe('Review Suggested Changes');
  expect(document.querySelector('#receipt-title')?.textContent).toBe('Charges We Could Identify');
  expect(document.querySelector('.receipt-scope')?.textContent).toContain('not a verified bill');
  const references = [...document.querySelectorAll<HTMLDetailsElement>('.technical-reference')];
  expect(references.length).toBeGreaterThan(0);
  expect(references.every(reference => !reference.open)).toBe(true);
  expect(references[0].querySelector('summary')?.textContent).toBe('Rule ID & WCAG Reference');
  expect(document.querySelector<HTMLDetailsElement>('.score-details')?.open).toBe(false);
});

it.each([
  { label: 'missing image alternative', markup: '<img id="context-target">', rule: 'WCAG-1.1.1', image: true,
    action: 'The site author should provide a meaningful text alternative or mark the image decorative.' },
  { label: 'decorative image with focus setting', markup: '<img id="context-target" role="presentation" alt="" tabindex="0">', rule: 'WCAG-1.1.1', image: true,
    action: 'The site author should check whether the image needs a meaningful text alternative or an unnecessary focus setting should be removed. No automatic change is offered.' },
  { label: 'decorative image with global ARIA', markup: '<img id="context-target" role="presentation" alt="" aria-live="polite">', rule: 'WCAG-1.1.1', image: true,
    action: 'The site author should resolve the conflicting accessibility settings and provide a meaningful text alternative when needed. No automatic change is offered.' },
  { label: 'actual visible img text on a possible control', markup: '<span id="context-target" style="cursor:pointer">img</span>', rule: 'WCAG-2.1.1', image: false,
    action: 'Check whether this element performs an action and whether the keyboard can reach and activate it. No automatic change is offered.' },
])('distinguishes generated image context from quoted text: $label', async scenario => {
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = scenario.markup + '<label><input id="context-membership" type="checkbox" checked>Membership $29.99/mo</label>';
  document.body.append(source);
  report = scanDocument(source);
  const target = source.querySelector<HTMLElement>('#context-target')!;
  const matches = report.findings.filter(finding => finding.ruleId === scenario.rule && finding.clearviewId === target.getAttribute('data-clearview-id'));
  expect(matches).toHaveLength(1);
  const finding = matches[0];
  expect(finding.isAutoRepairable).toBe(false);
  expect(finding.evidenceText).toBe('img');
  expect(finding.recommendedAction).toBe(scenario.action);
  if (scenario.image) expect(finding.title).toBe("Check this image's text alternative");
  else expect(target.textContent).toBe('img');
  expect(report.summary.totalRecurringMonthly).toBe(29.99);
  const scannedReport = JSON.stringify(report), originalSource = source.outerHTML;
  await click('.scan-button');
  const cards = [...document.querySelectorAll<HTMLElement>('.finding')].filter(card => card.querySelector('h4')?.textContent === finding.title);
  expect(cards).toHaveLength(1);
  const card = cards[0];
  expect(card.querySelector('p')?.textContent).toBe(finding.plainLanguageExplanation);
  expect(card.querySelector('.recommendation')?.textContent).toBe(scenario.action);
  expect(card.querySelector('.finding-bottom')?.textContent).toContain('Needs a manual check');
  if (scenario.image) {
    expect(card.querySelector('div.finding-context')?.textContent).toBe('Image to review');
    expect(card.querySelector('blockquote')).toBeNull();
  } else {
    expect(card.querySelector('.finding-context')).toBeNull();
    expect(card.querySelectorAll('blockquote')).toHaveLength(1);
    expect(card.querySelector('blockquote')?.textContent).toBe('img');
  }
  const trigger = card.querySelector<HTMLButtonElement>('.finding-bottom button')!;
  expect(trigger.getAttribute('aria-label')).toBe(`Find on Page: ${finding.title}`);
  sendMessage.mockClear();
  await act(async () => { trigger.click(); });
  expect(sendMessage).toHaveBeenCalledTimes(1);
  expect(sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({
    source: 'clearview-panel', action: 'locate', documentToken: 'document-1', reportId: 'report-1', clearviewId: finding.clearviewId,
  }));
  await click('.safe-button');
  expect(document.querySelector(`#change-review [data-rule="${scenario.rule}"]`)).toBeNull();
  expect(document.querySelector<HTMLInputElement>('#change-review [data-rule="DP-001"] input')?.checked).toBe(false);
  await click('.cancel-review');
  expect(sendMessage.mock.calls.map(([, request]) => request.action)).toEqual(['locate']);
  expect(JSON.stringify(report)).toBe(scannedReport);
  expect(report.findings.find(item => item.id === finding.id)?.evidenceText).toBe('img');
  expect(source.outerHTML).toBe(originalSource);
  expect(source.querySelector<HTMLInputElement>('#context-membership')?.checked).toBe(true);
  expect(report.summary.totalRecurringMonthly).toBe(29.99);
});

function manualKeyboardFinding(index: number): AuditFinding {
  return {
    ...report.findings[0], id: `manual-${index}`, clearviewId: `control-${index}`,
    ruleId: 'WCAG-2.1.1', category: 'accessibility', severity: 'warning',
    title: 'This item may need a keyboard check', evidenceText: `Menu ${index}`,
    plainLanguageExplanation: 'A pointer cursor alone cannot establish how this item works.',
    recommendedAction: 'Use Tab to check whether this item is reachable. Do not activate it unless you intend to use it.',
    isAutoRepairable: false
  };
}

it('preserves the manual keyboard explanation without offering an unsupported repair', async () => {
  const finding = manualKeyboardFinding(1);
  report = { ...report, findings: [finding], summary: { ...report.summary, totalFindings: 1 } };
  await click('.scan-button');
  expect(document.querySelector('.finding-heading')?.textContent).toBe(finding.title);
  expect(document.querySelector('.finding .recommendation')?.textContent).toBe(finding.recommendedAction);
  expect(document.querySelector('.finding')?.textContent).not.toContain('Proposed change:');
  expect(document.querySelector('.finding-bottom')?.textContent).toContain('Needs a manual check');
  expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(true);
});

it('groups a large report and reveals the next bounded set without losing source controls', async () => {
  const findings = Array.from({ length: 25 }, (_, index) => manualKeyboardFinding(index + 1));
  report = { ...report, findings, summary: { ...report.summary, totalFindings: findings.length } };
  await click('.scan-button');
  expect(document.querySelectorAll('.finding')).toHaveLength(12);
  expect(document.querySelector('.finding-group-heading')?.textContent).toContain('Keyboard access');
  expect(document.querySelector('.finding-group-heading')?.textContent).toContain('25');
  expect(document.querySelector('.finding-count')?.textContent).toBe('Showing 12 of 25 issues');
  expect(document.querySelector('.show-more-findings')?.textContent).toBe('Show next 12 issues');
  await click('.show-more-findings');
  expect(document.querySelectorAll('.finding')).toHaveLength(24);
  expect(document.activeElement).toBe(document.querySelectorAll('.finding')[12]);
  expect(document.querySelector('.show-more-findings')?.textContent).toBe('Show next 1 issue');
  await click('.show-more-findings');
  expect(document.querySelectorAll('.finding')).toHaveLength(25);
  expect(document.querySelector('.show-more-findings')).toBeNull();
  expect(document.querySelectorAll('.finding button[aria-label^="Find on Page:"]')).toHaveLength(25);
  const lastSource = document.querySelectorAll<HTMLButtonElement>('.finding-bottom button')[24];
  await act(async () => { lastSource.click(); });
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).clearviewId).toBe('control-25');
  expect(document.querySelectorAll('.finding')).toHaveLength(25);
});

it('C236 resets findings on filter changes but retains expansion on a same-document Scan with fresh consent', async () => {
  const financial = report.findings.find(item => item.ruleId === 'DP-001')!;
  const findings = [financial, ...Array.from({ length: 25 }, (_, index) => manualKeyboardFinding(index + 1))];
  report = { ...report, findings, summary: { ...report.summary, totalFindings: findings.length } };
  await click('.scan-button');
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  await click('.show-more-findings');
  await click('.filters button[data-filter="money"]');
  expect(document.querySelectorAll('.finding')).toHaveLength(1);
  expect(document.querySelector('.show-more-findings')).toBeNull();
  await click('.filters button[data-filter="readability"]');
  expect(document.querySelectorAll('.finding')).toHaveLength(12);
  expect(document.querySelector('.finding-count')?.textContent).toBe('Showing 12 of 25 issues');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(true);
  await click('.show-more-findings');
  const originalFinding = document.querySelectorAll('.finding')[12];
  sendMessage.mockResolvedValueOnce({ ...response(), reportId: 'report-after-expansion' });
  await click('.scan-button');
  expect(document.querySelector<HTMLElement>('#change-review')!.hidden).toBe(true);
  expect(document.querySelector('.filters button[data-filter="readability"]')?.getAttribute('aria-pressed')).toBe('true');
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  expect(document.querySelectorAll('.finding')).toHaveLength(24);
  expect(document.querySelectorAll('.finding')[12]).toBe(originalFinding);
});

it('keeps non-total price disclosures visible and does not show an invented zero bill', async () => {
  const price = report.financialCommitments[0];
  report = { ...report, financialCommitments: [{ ...price, includedInTotals: false, exclusionReason: 'The billing period is not clear.' }] };
  await click('.scan-button');
  expect(document.querySelector('.totals')).toBeNull();
  expect(document.querySelector('.empty-line')?.textContent).toContain('does not mean the page is free');
  const line = document.querySelector('.other-prices .receipt-line');
  expect(line?.textContent).toContain(price.amountText);
  expect(line?.textContent).toContain('The billing period is not clear.');
  expect(line?.closest('details')).toBeNull();
  expect(line?.querySelector('.source-link')).not.toBeNull();
});

it('explains how to return to the source when the host keeps the inspector tab open', async () => {
  window.history.replaceState(null, '', '/?targetTabId=17');
  chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, title: 'Checkout', url: 'https://example.test/checkout' });
  chrome.tabs.update = vi.fn().mockResolvedValue({ id: 17 });
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'fallback' })); });
  await click('.scan-button');
  document.querySelector<HTMLButtonElement>('.receipt .source-link')!.focus();
  await click('.receipt .source-link');
  expect(document.querySelector('.notice')?.textContent).toContain('Select the example.test tab');
  expect(document.querySelector('.notice')?.textContent).not.toContain('Returned to');
  expect(chrome.tabs.update).toHaveBeenCalledWith(17, { active: true });
});

it('C236 retains expanded other amounts on a same-document Scan without hiding selected charges or source access', async () => {
  const current = report.financialCommitments[0];
  const other = Array.from({ length: 9 }, (_, index) => ({ ...current, id: `other-${index}`, clearviewId: `price-${index}`, includedInTotals: false, label: `Future price ${index}`, exclusionReason: 'Future pricing is not a current fixed charge.' }));
  report = { ...report, financialCommitments: [current, ...other] };
  await click('.scan-button');
  expect(document.querySelectorAll('.receipt > ul .receipt-line')).toHaveLength(1);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(4);
  expect(document.querySelector('.price-count')?.textContent).toBe('Showing 4 of 9 amounts');
  await click('.show-more-prices');
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(8);
  expect(document.activeElement).toBe(document.querySelectorAll('.other-prices .source-link')[4]);
  expect(document.querySelector('.show-more-prices')?.textContent).toBe('Show next 1 amount');
  await click('.show-more-prices');
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(9);
  expect(document.querySelector('.show-more-prices')).toBeNull();
  const originalPrice = document.querySelectorAll('.other-prices .receipt-line')[4];
  sendMessage.mockResolvedValueOnce({ ...response(), reportId: 'report-after-price-expansion' });
  await click('.scan-button');
  expect(document.querySelectorAll('.receipt > ul .receipt-line')).toHaveLength(1);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(9);
  expect(document.querySelectorAll('.other-prices .source-link')).toHaveLength(9);
  expect(document.querySelector('.price-count')?.textContent).toBe('Showing 9 of 9 amounts');
  expect(document.querySelectorAll('.other-prices .receipt-line')[4]).toBe(originalPrice);
});

async function c236ExpandedReport() {
  const current = report.financialCommitments[0];
  const findings = [...report.findings, ...Array.from({ length: 25 }, (_, index) => manualKeyboardFinding(index + 1))];
  const other = Array.from({ length: 9 }, (_, index) => ({ ...current, id: `c236-other-${index}`, clearviewId: `c236-price-${index}`,
    includedInTotals: false, label: `Future price ${index}`, exclusionReason: 'Future pricing is not a current fixed charge.' }));
  report = { ...report, findings, financialCommitments: [current, ...other], summary: { ...report.summary, totalFindings: findings.length } };
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c236-pagination' })); });
  expect(document.querySelector('.finding,.other-prices')).toBeNull();
  await click('.scan-button');
  expect(document.querySelectorAll('.finding')).toHaveLength(12);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(4);
  await click('.show-more-findings');
  await click('.show-more-prices');
  expect(document.querySelectorAll('.finding')).toHaveLength(24);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(8);
}

it.each(['tab', 'url', 'document'] as const)('C236 resets both expanded lists when the Scan source %s changes', async change => {
  await c236ExpandedReport();
  const next = { id: change === 'tab' ? 2 : 1, windowId: 1, url: change === 'url' ? 'https://example.test/other' : 'https://example.test/checkout', title: 'Checkout' };
  vi.mocked(chrome.tabs.query).mockResolvedValue([next]);
  sendMessage.mockResolvedValueOnce({ ...response(), url: next.url, documentToken: change === 'document' ? 'document-2' : 'document-1', reportId: 'new-source-report' });
  sendMessage.mockClear();
  await click('.scan-button');
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[next.id, 'scan']]);
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelectorAll('.finding')).toHaveLength(12);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(4);
  expect(document.querySelector('.filters button[data-filter="all"]')?.getAttribute('aria-pressed')).toBe('true');
});

it.each([17, 0])('C236 renders only the fresh shorter report after a same-source Scan (%i findings)', async size => {
  await c236ExpandedReport();
  const oldFinding = document.querySelectorAll('.finding')[12];
  const oldPrice = document.querySelectorAll('.other-prices .receipt-line')[4];
  const findings = Array.from({ length: size }, (_, index) => manualKeyboardFinding(index + 101));
  const prices = report.financialCommitments.filter(item => !item.includedInTotals).slice(0, size ? 6 : 0)
    .map((item, index) => ({ ...item, id: `fresh-price-${index}`, clearviewId: `fresh-price-source-${index}`, label: `Updated future price ${index}` }));
  report = { ...report, findings, financialCommitments: prices, summary: { ...report.summary, totalFindings: size, totalImmediateDue: 0, totalRecurringMonthly: 0 } };
  sendMessage.mockResolvedValueOnce({ ...response(), reportId: 'shorter-report' });
  await click('.scan-button');
  expect(oldFinding.isConnected).toBe(false);
  expect(oldPrice.isConnected).toBe(false);
  expect.soft([...document.querySelectorAll('.finding blockquote')].map(node => node.textContent)).toEqual(findings.map(item => item.evidenceText));
  expect.soft([...document.querySelectorAll('.other-prices .receipt-source-quote')].map(node => node.textContent)).toEqual(prices.map(item => item.label));
  expect.soft(document.querySelectorAll('.finding')).toHaveLength(size);
  expect.soft(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(prices.length);
  expect.soft(document.querySelector('.show-more-findings,.show-more-prices')).toBeNull();
});

it('C236 still resets expanded lists after Apply and Restore and keeps financial consent off', async () => {
  await c236ExpandedReport();
  const original = report;
  const financial = original.findings.find(item => item.ruleId === 'DP-001')!;
  const selected = original.findings.filter(item => item.isAutoRepairable && item.ruleId !== 'DP-001').map(item => item.id);
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  sendMessage.mockClear();
  sendMessage.mockImplementation(async (_id: number, request: GuardRequest) => {
    report = request.action === 'apply'
      ? { ...original, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } }
      : original;
    return response(request.action === 'apply'
      ? { action: 'apply', applied: 1, appliedNodes: 1, skipped: 0, conflicted: 0 }
      : { action: 'revert', restored: 1, conflicted: 0, detached: 0 });
  });
  await click('.apply-button');
  expect(sendMessage.mock.calls[0][1]).toMatchObject({ action: 'apply', findingIds: selected });
  expect(sendMessage.mock.calls[0][1].findingIds).not.toContain(financial.id);
  expect(document.querySelector('#change-review')).toBeNull();
  expect(document.querySelectorAll('.finding')).toHaveLength(12);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(4);
  await click('.show-more-findings');
  await click('.show-more-prices');
  expect(document.querySelectorAll('.finding')).toHaveLength(24);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(8);
  await click('.safe-button');
  expect(sendMessage.mock.calls.map(([, request]) => request.action)).toEqual(['apply', 'revert']);
  expect(document.querySelectorAll('.finding')).toHaveLength(12);
  expect(document.querySelectorAll('.other-prices .receipt-line')).toHaveLength(4);
  expect(document.querySelector<HTMLElement>('#change-review')!.hidden).toBe(true);
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
});

it.each(['stale', 'busy'] as const)('keeps keyboard focus with the newly revealed amount while source actions are %s', async state => {
  const current = report.financialCommitments[0];
  const other = Array.from({ length: 5 }, (_, index) => ({ ...current, id: `other-${index}`, clearviewId: `cv-${9000 + index}`, includedInTotals: false, label: `Future price ${index}`, exclusionReason: 'Future pricing is not a current fixed charge.' }));
  report = { ...report, financialCommitments: [current, ...other] };
  await click('.scan-button');
  let finish: ((value: GuardResponse) => void) | undefined;
  if (state === 'stale') sendMessage.mockResolvedValueOnce({ ok: false, code: 'STALE_REPORT', error: 'The page changed. Scan again.' });
  else sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.receipt .source-link');
  try {
    const reveal = document.querySelector<HTMLButtonElement>('.show-more-prices')!;
    expect(reveal.textContent).toBe('Show next 1 amount');
    reveal.focus();
    expect(document.activeElement).toBe(reveal);
    const commandsBeforePaging = sendMessage.mock.calls.length;
    await click('.show-more-prices');
    const rows = document.querySelectorAll<HTMLElement>('.other-prices .receipt-line');
    const revealed = rows[4];
    expect(rows).toHaveLength(5);
    expect(document.querySelector('.show-more-prices')).toBeNull();
    expect(revealed.textContent).toContain('Future price 4');
    expect(revealed.textContent).toContain('Future pricing is not a current fixed charge.');
    expect(revealed.querySelector<HTMLButtonElement>('.source-link')?.disabled).toBe(true);
    expect(sendMessage).toHaveBeenCalledTimes(commandsBeforePaging);
    expect({ activeTag: document.activeElement?.tagName, focusInsideNewAmount: revealed.contains(document.activeElement), revealButtonPresent: Boolean(document.querySelector('.show-more-prices')) }).toMatchObject({ focusInsideNewAmount: true, revealButtonPresent: false });
  } finally {
    if (finish) await act(async () => { finish!(response()); });
  }
});

it('opens and focuses the labeled review without sending a page command', async () => {
  const scroll = vi.fn();
  const review = document.querySelector<HTMLElement>('#change-review')!;
  const primary = document.querySelector<HTMLButtonElement>('.safe-button')!;
  review.scrollIntoView = scroll;
  expect(review.hidden).toBe(true);
  expect(primary.getAttribute('aria-expanded')).toBe('false');
  expect(primary.getAttribute('aria-controls')).toBe(review.id);
  expect(review.getAttribute('aria-labelledby')).toBe('repair-title');
  sendMessage.mockClear();
  await click('.safe-button');
  expect(review.hidden).toBe(false);
  expect(primary.getAttribute('aria-expanded')).toBe('true');
  expect(document.activeElement?.id).toBe('change-review');
  expect(scroll).toHaveBeenCalledOnce();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('.apply-button')?.textContent).toBe('Apply Selected Changes');
  primary.focus();
  await click('.safe-button');
  expect(document.activeElement).toBe(review);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('keeps review available when no changes are selected and prevents an empty Apply', async () => {
  await click('.safe-button');
  for (const input of document.querySelectorAll<HTMLInputElement>('.repair-option input:checked')) {
    await act(async () => { input.click(); });
  }
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(true);
  expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(false);
  sendMessage.mockClear();
  await click('.apply-button');
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.safe-button');
  expect(document.activeElement?.id).toBe('change-review');
  await click('[data-rule="WCAG-3.3.2"] input');
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(false);
});

it('returns focus to Restore after Apply and preserves the rollback action', async () => {
  await click('.safe-button');
  const originalReport = report;
  sendMessage.mockImplementation(async (_id: number, message: GuardRequest) => {
    report = message.action === 'apply'
      ? { ...originalReport, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } }
      : originalReport;
    return response();
  });
  document.querySelector<HTMLButtonElement>('.apply-button')!.focus();
  await click('.apply-button');
  const primary = document.querySelector<HTMLButtonElement>('.safe-button')!;
  expect(primary.textContent).toBe('Restore Original Page');
  expect(document.activeElement).toBe(primary);
  expect(document.querySelector('#change-review')).toBeNull();
  await click('.safe-button');
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).action).toBe('revert');
  expect(primary.textContent).toBe('Review Suggested Changes');
  expect(document.querySelector<HTMLElement>('#change-review')!.hidden).toBe(true);
});

it.each(['.how-to-help summary', '.filters button[data-filter="money"]'])('preserves moved focus after a delayed Apply completes at %s', async selector => {
  await click('.safe-button');
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  document.querySelector<HTMLButtonElement>('.apply-button')!.focus();
  await click('.apply-button');
  const destination = document.querySelector<HTMLElement>(selector)!;
  destination.focus();
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await act(async () => { finish(response()); });
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.activeElement).toBe(destination);
});

it.each(['Tab', 'window blur', 'outside pointer'] as const)('does not return Apply focus after attention moves via %s', async movement => {
  await click('.safe-button');
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const trigger = document.querySelector<HTMLButtonElement>('.apply-button')!;
  trigger.focus();
  await click('.apply-button');
  if (movement === 'Tab') trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else document.querySelector('.how-to-help')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  focusDocumentBody();
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.body);
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
});

it('returns Apply focus after native disabling moves focus to the body without user movement', async () => {
  await click('.safe-button');
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  document.querySelector<HTMLButtonElement>('.apply-button')!.focus();
  await click('.apply-button');
  focusDocumentBody();
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.querySelector('.safe-button'));
});

for (const action of ['apply', 'revert'] as const) it.each(['transport', 'confirmation', 'different tab', 'invalid response', 'page failure'] as const)('requires a new scan after an uncertain dispatched ' + action + ' (%s)', async failure => {
  const extra = report.financialCommitments.find(item => item.cadence === 'monthly')!;
  if (action === 'revert') {
    removedMonthlyOptionIds = [extra.id];
    await applyResult(completeApply, { financialCommitments: report.financialCommitments.map(item => item.id === extra.id ? { ...item, includedInTotals: false, isPreselected: false } : item) });
  } else {
    selectedMonthlyOptionIds = [extra.id];
    await click('.scan-button');
    await click('.safe-button');
    await click('[data-rule="DP-001"] input');
  }
  const selector = action === 'apply' ? '.apply-button' : '.safe-button';
  const trigger = document.querySelector<HTMLButtonElement>(selector)!;
  trigger.focus();
  let finish!: (value: GuardResponse) => void;
  let fail!: (reason: Error) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>((resolve, reject) => { finish = resolve; fail = reject; }));
  if (failure === 'confirmation' || failure === 'different tab') {
    vi.mocked(chrome.tabs.query).mockResolvedValueOnce([{ id: 1, windowId: 1, url: 'https://example.test/checkout' } as chrome.tabs.Tab]);
    if (failure === 'confirmation') vi.mocked(chrome.tabs.query).mockRejectedValueOnce(new Error('Page lookup failed.'));
    else vi.mocked(chrome.tabs.query).mockResolvedValueOnce([{ id: 2, windowId: 1, url: 'https://example.test/checkout' } as chrome.tabs.Tab]);
  }
  sendMessage.mockClear();
  await click(selector);
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls[0][1].action).toBe(action);
  focusDocumentBody();
  await act(async () => {
    if (failure === 'transport') fail(new Error('The message port closed before a response was received.'));
    else if (failure === 'invalid response') finish(undefined as unknown as GuardResponse);
    else if (failure === 'page failure') finish({ ok: false, error: 'The page could not be inspected.' });
    else finish(response());
  });
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('.error')?.textContent).toContain('Scan');
  expect(document.querySelector('.error')?.textContent).toContain('may');
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  expect(document.activeElement).toBe(failure === 'different tab' ? document.body : document.querySelector('.recovery-scan'));
  expect(document.querySelector<HTMLButtonElement>('.source-link')?.disabled).toBe(true);
  if (action === 'revert') {
    expect(document.querySelector('.extra-summary')?.textContent).toContain('extras recorded as unchecked at the last scan');
    expect(document.querySelector('.operation-result')?.textContent).toContain('Previous operation.');
  } else {
    expect(document.querySelector<HTMLButtonElement>('.apply-button')?.disabled).toBe(true);
    expect(document.querySelector('#change-review')?.textContent).not.toContain('Nothing applied yet');
    await click('.apply-button');
    expect(sendMessage).toHaveBeenCalledOnce();
  }
  await click('.recovery-scan');
  expect(sendMessage.mock.calls.map(([, message]) => message.action)).toEqual([action, 'scan']);
  expect(document.querySelector('.recovery-scan')).toBeNull();
});

it.each(['apply', 'revert'] as const)('keeps a known pre-dispatch %s lookup failure recoverable', async action => {
  if (action === 'revert') await applyResult();
  else await click('.safe-button');
  sendMessage.mockClear();
  vi.mocked(chrome.tabs.query).mockRejectedValueOnce(new Error('Page lookup failed.'));
  await click(action === 'apply' ? '.apply-button' : '.safe-button');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector('.error')?.textContent).toBe('Page lookup failed.');
  expect(document.querySelector<HTMLButtonElement>(action === 'apply' ? '.apply-button' : '.safe-button')?.disabled).toBe(false);
});

async function pendingMutationLookup(action: 'apply' | 'revert', bound = false) {
  if (bound) {
    window.history.replaceState(null, '', '/?targetTabId=17');
    chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, windowId: 1, url: 'https://example.test/checkout', title: 'Checkout' });
    await act(async () => { root.render(createElement(SidePanelApp, { key: 'c234-bound-mutation-' + action })); });
    await click('.scan-button');
  }
  if (action === 'revert') await applyResult();
  else {
    await click('.safe-button');
    await click('[data-rule="DP-001"] input');
  }
  const selector = action === 'apply' ? '.apply-button' : '.safe-button';
  const trigger = document.querySelector<HTMLButtonElement>(selector)!;
  const retained = {
    summary: document.querySelector('#summary-title')?.textContent,
    totals: document.querySelector('.totals')?.textContent,
    operation: document.querySelector('.operation-result')?.textContent,
    choices: [...document.querySelectorAll<HTMLInputElement>('#change-review input')].map(input => input.checked),
  };
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  let fail!: (reason: Error) => void;
  if (bound) vi.mocked(chrome.tabs.get).mockImplementationOnce(() => new Promise<chrome.tabs.Tab>((_resolve, reject) => { fail = reject; }));
  else vi.mocked(chrome.tabs.query).mockImplementationOnce(() => new Promise<chrome.tabs.Tab[]>((_resolve, reject) => { fail = reject; }));
  trigger.focus();
  await click(selector);
  expect(trigger.disabled).toBe(true);
  expect(sendMessage).not.toHaveBeenCalled();
  focusDocumentBody();
  return { trigger, selector, retained, fail };
}

for (const action of ['apply', 'revert'] as const) it.each([false, true])('C234 pre-dispatch ' + action + ' failure restores the exact retained trigger (bound=%s)', async bound => {
  const { trigger, selector, retained, fail } = await pendingMutationLookup(action, bound);
  await act(async () => { fail(new Error('Page lookup failed.')); });
  expect(document.activeElement).toBe(trigger);
  expect(document.querySelector(selector)).toBe(trigger);
  expect(trigger.isConnected).toBe(true);
  expect(trigger.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  expect(document.querySelector('.error')?.textContent).toContain(bound ? 'could not reach the original page' : 'Page lookup failed.');
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector('#summary-title')?.textContent).toBe(retained.summary);
  expect(document.querySelector('.totals')?.textContent).toBe(retained.totals);
  expect(document.querySelector('.operation-result')?.textContent).toBe(retained.operation);
  expect([...document.querySelectorAll<HTMLInputElement>('#change-review input')].map(input => input.checked)).toEqual(retained.choices);
});

for (const action of ['apply', 'revert'] as const) it.each(['help', 'Tab', 'PageDown', 'wheel', 'window blur', 'outside pointer'] as const)('C234 pre-dispatch ' + action + ' failure respects newer attention via %s', async movement => {
  const { trigger, fail } = await pendingMutationLookup(action);
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  if (movement === 'help') help.focus();
  else if (movement === 'Tab' || movement === 'PageDown') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: movement, bubbles: true }));
  else if (movement === 'wheel') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  await act(async () => { fail(new Error('Page lookup failed.')); });
  expect(document.activeElement).toBe(movement === 'help' ? help : document.body);
  expect(trigger.disabled).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(document.querySelector('.error')?.textContent).toBe('Page lookup failed.');
});

it.each(['apply', 'revert'] as const)('C234 pre-dispatch %s failure cannot recover a trigger from a superseded source', async action => {
  const { trigger, fail } = await pendingMutationLookup(action);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(1, { status: 'loading' }, {} as chrome.tabs.Tab); });
  expect(trigger.isConnected).toBe(false);
  await act(async () => { fail(new Error('Old page lookup failed.')); });
  expect(document.activeElement).not.toBe(trigger);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.error')).toBeNull();
  expect(sendMessage).not.toHaveBeenCalled();
});

it.each(['apply', 'revert'] as const)('C234 pre-dispatch %s timeout keeps stale recovery and ignores a late rejection', async action => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const { fail } = await pendingMutationLookup(action);
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  const recovery = document.querySelector<HTMLButtonElement>('.recovery-scan');
  expect(recovery).not.toBeNull();
  expect(document.activeElement).toBe(recovery);
  expect(recovery?.textContent).toBe('Scan this page again');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  const error = document.querySelector('.error')?.textContent;
  expect(error).toContain('did not respond');
  expect(sendMessage).not.toHaveBeenCalled();
  await act(async () => { fail(new Error('Late lookup failure.')); });
  expect(document.querySelector('.error')?.textContent).toBe(error);
  expect(document.activeElement).toBe(recovery);
  expect(sendMessage).not.toHaveBeenCalled();
});

async function pendingRestore() {
  const original = report;
  await applyResult();
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const trigger = document.querySelector<HTMLButtonElement>('.safe-button')!;
  trigger.focus();
  await click('.safe-button');
  expect(trigger.disabled).toBe(true);
  focusDocumentBody();
  return { original, trigger, finish };
}

it.each(['success', 'no remaining changes', 'PAGE_CHANGED', 'timeout'] as const)('recovers Restore focus after native disabling (%s)', async outcome => {
  if (outcome === 'timeout') vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const { original, finish } = await pendingRestore();
  if (outcome === 'timeout') await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  else await act(async () => {
    if (outcome === 'PAGE_CHANGED') finish({ ok: false, code: 'PAGE_CHANGED', error: 'The page changed. Scan again.' });
    else {
      report = outcome === 'no remaining changes' ? { ...original, findings: [] } : original;
      finish(response({ action: 'revert', restored: 7, conflicted: 0, detached: 0 }));
    }
  });
  const target = outcome === 'no remaining changes' ? '#summary-title' : outcome === 'success' ? '.safe-button' : '.recovery-scan';
  expect(document.activeElement).toBe(document.querySelector(target));
});

for (const outcome of ['success', 'PAGE_CHANGED'] as const) it.each(['help', 'Tab', 'outside pointer', 'window blur', 'wheel', 'PageDown', 'other tab'] as const)('does not take Restore ' + outcome + ' focus after attention moves via %s', async movement => {
  const { original, finish } = await pendingRestore();
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  if (movement === 'help') help.focus();
  else if (movement === 'Tab' || movement === 'PageDown') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: movement, bubbles: true }));
  else if (movement === 'outside pointer') help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else if (movement === 'wheel') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 50, bubbles: true }));
  else {
    const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
    await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  }
  await act(async () => {
    report = original;
    finish(outcome === 'success' ? response() : { ok: false, code: 'PAGE_CHANGED', error: 'The page changed. Scan again.' });
  });
  expect(document.activeElement).toBe(movement === 'help' ? help : document.body);
});

it.each(['navigation', 'closure'] as const)('discards late Restore focus and results after source %s', async departure => {
  const { original, finish } = await pendingRestore();
  await act(async () => {
    if (departure === 'navigation') vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0](1, { status: 'loading' }, { id: 1 } as chrome.tabs.Tab);
    else vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0](1, { windowId: 1, isWindowClosing: false });
  });
  await act(async () => { report = original; finish(response()); });
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.activeElement).toBe(document.body);
});

it.each([
  { bottomInset: 0, moved: false, reveal: true },
  { bottomInset: 12, moved: false, reveal: false },
  { bottomInset: 0, moved: true, reveal: false },
])('reveals the complete Restore recovery ring only for retained focus ($bottomInset px, moved=$moved)', async ({ bottomInset, moved, reveal }) => {
  const { finish } = await pendingRestore();
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return this.matches('.recovery-scan')
      ? new DOMRect(12, window.innerHeight - 52 - bottomInset, 360, 52)
      : originalRect.call(this);
  });
  const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
  try {
    if (moved) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    await act(async () => { finish({ ok: false, code: 'PAGE_CHANGED', error: 'The page changed. Scan again.' }); });
    expect(scroll).toHaveBeenCalledTimes(reveal ? 1 : 0);
    if (reveal) {
      expect(scroll.mock.instances[0]).toBe(document.querySelector('.recovery-scan'));
      expect(scroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    expect(document.activeElement).toBe(moved ? document.body : document.querySelector('.recovery-scan'));
  } finally {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
});

it('shows selected and removed extra amounts only when the content response verifies their identities', async () => {
  expect(document.querySelector('.extra-summary')).toBeNull();
  const extra = report.financialCommitments.find(item => item.cadence === 'monthly')!;
  selectedMonthlyOptionIds = [extra.id];
  await click('.scan-button');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('$29.00/month in extras selected on the website');
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 }, financialCommitments: report.financialCommitments.map(item => item.id === extra.id ? { ...item, includedInTotals: false, isPreselected: false, exclusionReason: 'Option is not selected or is only suggested.' } : item), summary: { ...report.summary, totalRecurringMonthly: 0 } };
  selectedMonthlyOptionIds = [];
  await click('.scan-button');
  expect(document.querySelector('.extra-summary')).toBeNull();
  expect(document.querySelector('.receipt s')).toBeNull();
  removedMonthlyOptionIds = [extra.id];
  await click('.scan-button');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Your selected changes were applied');
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect.soft(document.querySelector('.extra-summary')?.textContent).toContain('$29.00/month in selected extras unchecked on this page');
  expect.soft(document.querySelector('.removed-extras .receipt-status')?.textContent).toBe('Selected extra unchecked on this page');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('Check the site’s final checkout summary for the amount due now and recurring charges. This does not cancel a subscription.');
  expect(document.querySelector('.removed-extras s')?.textContent).toBe(extra.amountText);
  expect(document.querySelector('.removed-extras')?.closest('details')).toBeNull();
});

it('keeps an ambiguous price separate without implying it is free or removed', async () => {
  const price = report.financialCommitments[0];
  const reason = 'This price cannot be linked to one choice. Check the page before choosing.';
  report = { ...report, financialCommitments: [{ ...price, isPreselected: false, includedInTotals: false, exclusionReason: reason }], summary: { ...report.summary, totalImmediateDue: 0, totalRecurringMonthly: 0 } };
  await click('.scan-button');
  expect(document.querySelector('.totals')).toBeNull();
  expect(document.querySelector('.empty-line')?.textContent).toContain('This does not mean the page is free.');
  expect(document.querySelector('.other-prices .exclusion')?.textContent).toBe(reason);
  expect(document.querySelector('.receipt-association-note')?.textContent).toContain('1 price could not be linked to a choice.');
  expect(document.querySelector('.receipt-association-note')?.textContent).toContain('not included in the totals');
  expect(document.querySelector('.other-prices .receipt-meta strong')?.textContent).toBe(price.amountText);
  expect(document.querySelector('.extra-summary')).toBeNull();
  expect(document.querySelector('.receipt s')).toBeNull();
  sendMessage.mockClear();
  await click('.other-prices .source-link');
  expect(sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({ action: 'locate', clearviewId: price.clearviewId }));
});

it('explains the first step and distinguishes selected proposals from applied changes', async () => {
  expect(document.querySelector('.action-scope')?.textContent).toBe('Opening the review does not change the page.');
  sendMessage.mockClear();
  await click('.safe-button');
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('Nothing applied yet');
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('Apply Selected Changes');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-outcome')?.textContent).toContain('screen readers');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-outcome')?.textContent).toContain('visible label may stay the same');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-proposed-name')?.textContent).toContain('Proposed screen-reader name:');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-proposed-name')?.textContent).toContain('Account number');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('renders the exact proposed name as plain text without changing review consent', async () => {
  const finding = report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
  const proposed = '<img src=x onerror="alert(1)"> Account';
  Reflect.set(finding, 'proposedAccessibleName', proposed);
  await click('.scan-button');
  sendMessage.mockClear();
  await click('.safe-button');
  const preview = document.querySelector('[data-rule="WCAG-3.3.2"] .repair-proposed-name');
  expect(preview?.textContent).toContain(proposed);
  expect(preview?.querySelector('img')).toBeNull();
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('C150 gives repair checkboxes short explicit names and visible source, consequence and proposed-name descriptions', async () => {
  const field = report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
  const keyboard: AuditFinding = { ...field, id: 'review-keyboard', clearviewId: 'cv-9900', ruleId: 'WCAG-2.1.1', title: 'Control cannot be reached with a keyboard', evidenceText: 'Submit this payment', proposedAccessibleName: undefined };
  report = { ...report, findings: [...report.findings, keyboard] };
  await click('.scan-button');
  const originalReport = JSON.stringify(report);
  sendMessage.mockClear();
  await click('.safe-button');
  const names: Record<string, string> = { 'DP-001': 'Uncheck this option', 'WCAG-3.3.2': 'Add a screen-reader name', 'WCAG-2.1.1': 'Enable keyboard access' };
  for (const finding of report.findings.filter(item => item.isAutoRepairable)) {
    const label = document.querySelector<HTMLLabelElement>(`.repair-option[data-rule="${finding.ruleId}"]`)!;
    const input = label.querySelector<HTMLInputElement>('input')!;
    const name = document.getElementById(input.getAttribute('aria-labelledby')!)!;
    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-label')).toBeNull();
    expect(name.textContent).toBe(names[finding.ruleId] ?? finding.title);
    expect(name).toBe(label.querySelector('strong'));
    const ids = input.getAttribute('aria-describedby')!.split(/\s+/);
    expect(new Set(ids).size).toBe(ids.length);
    const descriptions = ids.map(id => document.getElementById(id)!);
    for (const description of descriptions) {
      expect(description).not.toBeNull();
      expect(description.closest('details, [hidden], [aria-hidden="true"]')).toBeNull();
    }
    expect(descriptions.map(node => node.textContent)).toContain(finding.evidenceText || finding.recommendedAction);
    expect(descriptions).toContain(label.querySelector('.repair-outcome'));
    if (finding.proposedAccessibleName !== undefined) {
      expect(descriptions).toContain(label.querySelector('.repair-proposed-name'));
      expect(label.querySelector('.repair-proposed-name q')?.textContent).toBe(finding.proposedAccessibleName);
    }
  }
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-outcome')?.textContent).toContain('inferred name');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-outcome')?.textContent).toContain('Check that the spoken name describes the field correctly.');
  expect(document.querySelector('[data-rule="WCAG-2.1.1"] .repair-outcome')?.textContent).toContain('Activate it only when you intend to perform its action.');
  expect(document.querySelector('[data-rule="DP-001"] .repair-outcome')?.textContent).toContain('Check the final checkout totals. It does not cancel a subscription.');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  expect(JSON.stringify(report)).toBe(originalReport);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('C150 shares identical contrast guidance while preserving each source, choice and explicit financial consent', async () => {
  const base = report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
  const outcome = 'Optional page change: add dark text on a light background and enlarge small text.';
  const contrast = ['Service charge $12 (2.20:1)', 'Billing period (2.40:1)'].map((evidenceText, index): AuditFinding => ({
    ...base, id: `review-contrast-${index}`, clearviewId: `cv-${9901 + index}`, ruleId: 'WCAG-1.4.3', title: 'Text is difficult to read', evidenceText, recommendedAction: outcome, proposedAccessibleName: undefined
  }));
  report = { ...report, findings: [...report.findings, ...contrast] };
  await click('.scan-button');
  const originalReport = JSON.stringify(report);
  sendMessage.mockClear();
  await click('.safe-button');
  const group = document.querySelector<HTMLFieldSetElement>('.repair-contrast-group')!;
  expect(group.querySelector('legend')?.textContent).toBe('Text contrast');
  expect(document.querySelectorAll('.repair-shared-outcome')).toHaveLength(1);
  const description = group.querySelector<HTMLParagraphElement>('.repair-shared-outcome')!;
  expect(description.textContent).toBe(outcome);
  expect(group.querySelectorAll('.repair-outcome')).toHaveLength(0);
  const choices = Array.from(group.querySelectorAll<HTMLInputElement>('input'));
  expect(choices).toHaveLength(2);
  expect(Array.from(group.querySelectorAll('.repair-source'), node => node.textContent)).toEqual(contrast.map(item => item.evidenceText));
  for (const input of choices) {
    expect(input.checked).toBe(true);
    expect(input.getAttribute('aria-describedby')?.split(/\s+/)).toContain(description.id);
    expect(document.getElementById(input.getAttribute('aria-labelledby')!)?.textContent).toBe('Improve text contrast');
  }
  const optional = document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!;
  expect(optional.checked).toBe(false);
  await act(async () => { choices[0].focus(); choices[0].click(); });
  expect(document.activeElement).toBe(choices[0]);
  expect(choices[0].checked).toBe(false);
  expect(choices[1].checked).toBe(true);
  expect(optional.checked).toBe(false);
  expect(JSON.stringify(report)).toBe(originalReport);
  expect(sendMessage).not.toHaveBeenCalled();
  await act(async () => { optional.click(); });
  expect(sendMessage).not.toHaveBeenCalled();
  await click('.apply-button');
  expect(sendMessage).toHaveBeenCalledOnce();
  const message = sendMessage.mock.calls[0][1] as GuardRequest;
  expect(message.action).toBe('apply');
  expect(message.documentToken).toBe('document-1');
  expect(message.reportId).toBe('report-1');
  expect(message.findingIds).toContain(contrast[1].id);
  expect(message.findingIds).not.toContain(contrast[0].id);
  expect(message.findingIds).toContain(report.findings.find(item => item.ruleId === 'DP-001')!.id);
});

it.each([1, 2])('C150 keeps %s contrast choices with distinct outcomes as ordinary rows', async count => {
  const base = report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
  const choices = Array.from({ length: count }, (_, index): AuditFinding => ({
    ...base, id: `distinct-contrast-${index}`, clearviewId: `cv-${9901 + index}`, ruleId: 'WCAG-1.4.3', title: 'Text is difficult to read', evidenceText: `Exact page evidence ${index}`, recommendedAction: index === 0 ? 'Use dark text on a light background.' : 'Keep this larger text size and change its colors.', proposedAccessibleName: undefined
  }));
  report = { ...report, findings: [...report.findings, ...choices] };
  await click('.scan-button');
  await click('.safe-button');
  expect(document.querySelector('.repair-contrast-group')).toBeNull();
  const rows = Array.from(document.querySelectorAll('.repair-option[data-rule="WCAG-1.4.3"]'));
  expect(rows).toHaveLength(count);
  expect(rows.map(row => row.querySelector('.repair-outcome')?.textContent)).toEqual(choices.map(item => item.recommendedAction));
  for (const row of rows) {
    const input = row.querySelector('input')!;
    expect(input.getAttribute('aria-describedby')?.split(/\s+/)).toContain(row.querySelector('.repair-outcome')?.id);
  }
});

it('describes Locate as a matched source and attempted scroll without claiming visibility', async () => {
  await click('.receipt .source-link');
  const text = document.querySelector('.source-location-confirmation')?.textContent;
  expect(text).toContain('Matching source found');
  expect(text).toContain('tried to scroll');
  expect(text).not.toContain('The page scrolled to it');
});

it('keeps a locate-only confirmation beside the source until the report changes', async () => {
  expect(document.querySelector('.locate-help')?.textContent).toContain('does not remove a fee');
  await click('.receipt .source-link');
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).action).toBe('locate');
  const confirmation = document.querySelector('.receipt .source-location-confirmation');
  expect(confirmation?.textContent).toContain('Matching source found');
  expect(confirmation?.textContent).toContain('No fees or choices changed');
  await click('.filters button:last-child');
  await click('.safe-button');
  expect(document.querySelector('.receipt .source-location-confirmation')?.textContent).toBe(confirmation?.textContent);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  await click('.scan-button');
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
});

it('does not retain a successful source confirmation after a failed locate', async () => {
  await click('.receipt .source-link');
  expect(document.querySelector('.source-location-confirmation')).not.toBeNull();
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'STALE_REPORT', error: 'The source changed. Scan again.' });
  await click('.receipt .source-link');
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
  expect(document.querySelector('.error')?.textContent).toContain('source changed');
});

async function boundLocateSetup() {
  window.history.replaceState(null, '', '/?targetTabId=17');
  const source = { id: 17, windowId: 5, url: 'https://example.test/checkout', title: 'Original checkout' };
  chrome.tabs.get = vi.fn().mockResolvedValue(source);
  chrome.tabs.update = vi.fn().mockResolvedValue({ ...source, windowId: 8, active: true });
  chrome.windows = { update: vi.fn().mockResolvedValue({ id: 8, focused: true }) } as unknown as typeof chrome.windows;
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'bound-locate-reveal' })); });
  await click('.scan-button');
  const trigger = document.querySelector<HTMLButtonElement>('.receipt .source-link')!;
  trigger.focus();
  sendMessage.mockClear();
  return { source, trigger };
}

it('reveals the bound source in the window returned by tab activation after it moves', async () => {
  await boundLocateSetup();
  await click('.receipt .source-link');
  expect(chrome.tabs.update).toHaveBeenCalledWith(17, { active: true });
  expect(chrome.windows.update).toHaveBeenCalledWith(8, { focused: true });
  expect(chrome.windows.update).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls.map(([, message]) => message.action)).toEqual(['locate']);
  expect(document.querySelector('.receipt .source-location-confirmation')?.textContent).toContain('Matching source found');
  expect(document.querySelector('.error')).toBeNull();
});

it.each(['tab rejected', 'window rejected', 'window missing'] as const)('preserves a successful Locate and Restore when reveal fails: %s', async failure => {
  await boundLocateSetup();
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await click('.scan-button');
  if (failure === 'tab rejected') vi.mocked(chrome.tabs.update).mockRejectedValueOnce(new Error('No tab'));
  else if (failure === 'window rejected') vi.mocked(chrome.windows.update).mockRejectedValueOnce(new Error('No window'));
  else chrome.windows = undefined as unknown as typeof chrome.windows;
  document.querySelector<HTMLButtonElement>('.receipt .source-link')!.focus();
  await click('.receipt .source-link');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector('.source-location-confirmation')?.textContent).toContain('Matching source found');
  expect(document.querySelector('.notice')?.textContent).toContain('could not bring its window forward');
});

it.each(['help', 'Tab', 'outside pointer', 'window blur', 'other tab'] as const)('does not reveal a bound source after attention moves during Locate via %s', async movement => {
  const { trigger } = await boundLocateSetup();
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  await click('.receipt .source-link');
  if (movement === 'help') document.querySelector<HTMLElement>('.how-to-help summary')!.focus();
  else if (movement === 'Tab') trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  else if (movement === 'outside pointer') document.querySelector('.how-to-help')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else {
    const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
    await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  }
  await act(async () => { finish(response()); });
  expect(chrome.tabs.update).not.toHaveBeenCalled();
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(document.querySelector('.source-location-confirmation')?.textContent).toContain('Matching source found');
});

it('does not change window focus from a normal side-panel Locate', async () => {
  chrome.tabs.update = vi.fn();
  chrome.windows = { update: vi.fn() } as unknown as typeof chrome.windows;
  document.querySelector<HTMLButtonElement>('.receipt .source-link')!.focus();
  await click('.receipt .source-link');
  expect(chrome.tabs.update).not.toHaveBeenCalled();
  expect(chrome.windows.update).not.toHaveBeenCalled();
});

it('does not cancel the window reveal because of its own source-tab activation event', async () => {
  const { source } = await boundLocateSetup();
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  vi.mocked(chrome.tabs.update).mockImplementationOnce(async () => {
    activated({ tabId: source.id, windowId: 8 });
    return { ...source, windowId: 8, active: true } as chrome.tabs.Tab;
  });
  await click('.receipt .source-link');
  expect(chrome.windows.update).toHaveBeenCalledWith(8, { focused: true });
});

it('does not focus a source window after attention moves while tab activation is pending', async () => {
  const { source } = await boundLocateSetup();
  let finish!: (value: chrome.tabs.Tab) => void;
  vi.mocked(chrome.tabs.update).mockImplementationOnce(() => new Promise<chrome.tabs.Tab>(resolve => { finish = resolve; }));
  await click('.receipt .source-link');
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  help.focus();
  await act(async () => { finish({ ...source, windowId: 8, active: true } as chrome.tabs.Tab); });
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(help);
  expect(document.querySelector('.source-location-confirmation')?.textContent).toContain('Matching source found');
});

it('does not focus or repopulate a located report after source navigation invalidates a pending activation', async () => {
  const { source } = await boundLocateSetup();
  let finish!: (value: chrome.tabs.Tab) => void;
  vi.mocked(chrome.tabs.update).mockImplementationOnce(() => new Promise<chrome.tabs.Tab>(resolve => { finish = resolve; }));
  await click('.receipt .source-link');
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  vi.mocked(chrome.tabs.get).mockResolvedValue({ ...source, url: 'https://example.test/new-page' } as chrome.tabs.Tab);
  await act(async () => { updated(17, { status: 'loading' }, source as chrome.tabs.Tab); });
  await act(async () => { finish({ ...source, windowId: 8, active: true } as chrome.tabs.Tab); });
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.notice')?.textContent).toBe('');
});

it.each([
  { id: 99, windowId: 8, url: 'https://example.test/checkout' },
  { id: 17, url: 'https://example.test/checkout' },
])('does not focus an unverified tab activation result %j', async activated => {
  await boundLocateSetup();
  vi.mocked(chrome.tabs.update as (tabId: number, updateProperties: chrome.tabs.UpdateProperties) => Promise<chrome.tabs.Tab>).mockResolvedValueOnce(activated as chrome.tabs.Tab);
  await click('.receipt .source-link');
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(document.querySelector('.notice')?.textContent).toContain('could not bring its window forward');
  expect(document.querySelector('.error')).toBeNull();
});

it('marks the report stale when activation discovers navigation before its event arrives', async () => {
  const { source } = await boundLocateSetup();
  vi.mocked(chrome.tabs.update as (tabId: number, updateProperties: chrome.tabs.UpdateProperties) => Promise<chrome.tabs.Tab>).mockResolvedValueOnce({ ...source, windowId: 8, url: 'https://example.test/new-page' } as chrome.tabs.Tab);
  await click('.receipt .source-link');
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(document.querySelector('.notice')?.textContent).toContain('source page changed after it was located');
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
});

it('keeps successful Locate and repair state when bringing the source window forward times out', async () => {
  await boundLocateSetup();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await click('.scan-button');
  vi.mocked(chrome.windows.update).mockImplementationOnce(() => new Promise<chrome.windows.Window>(() => {}));
  document.querySelector<HTMLButtonElement>('.receipt .source-link')!.focus();
  await click('.receipt .source-link');
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector<HTMLButtonElement>('.safe-button')?.disabled).toBe(false);
  expect(document.querySelector('.source-location-confirmation')?.textContent).toContain('Matching source found');
  expect(document.querySelector('.notice')?.textContent).toContain('could not bring its window forward');
  expect(document.querySelector('.error')).toBeNull();
});

it('gives concrete checkout checks and nonvisual repair expectations without promising a payment change', async () => {
  expect(document.querySelector('.receipt-checkout')?.textContent).toContain('final checkout or payment summary');
  expect(document.querySelector('.receipt-checkout')?.textContent).toContain('amount due now and each recurring charge');
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await click('.scan-button');
  const cue = document.querySelector('.nonvisual-outcome');
  expect(cue?.textContent).toBe('Some changes may not be visible. Check keyboard access and screen-reader field names before relying on them.');
  expect(cue?.closest('details')).toBeNull();
  const details = document.querySelector<HTMLDetailsElement>('.nonvisual-details');
  expect(details?.tagName).toBe('DETAILS');
  expect(details?.open).toBe(false);
  expect(details?.querySelector('summary')?.textContent).toBe('How to check label and keyboard changes');
  expect(details?.querySelector('p')?.textContent).toBe('Use Tab to check that you can reach the changed controls. Read the field names with your screen reader and check that each name describes the field correctly. Activate a control only when you intend to perform its action.');
  expect(cue?.textContent).not.toContain('Use Tab');
  expect(details?.textContent).not.toMatch(/Enter|Space/);
});

it('opens optional nonvisual instructions without a page request or a change to the visible cue', async () => {
  await applyResult();
  const details = document.querySelector<HTMLDetailsElement>('.nonvisual-details');
  const cue = document.querySelector('.nonvisual-outcome')?.textContent;
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  expect(details?.open).toBe(false);
  await click('.nonvisual-details summary');
  expect(details?.open).toBe(true);
  expect(document.querySelector('.nonvisual-outcome')?.textContent).toBe(cue);
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  await click('.nonvisual-details summary');
  expect(details?.open).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
});

it.each(['active', 'partial', 'stale'] as const)('keeps financial and state warnings outside optional nonvisual guidance (%s)', async state => {
  const extra = report.financialCommitments.find(item => item.cadence === 'monthly')!;
  removedMonthlyOptionIds = [extra.id];
  await applyResult({ ...completeApply, skipped: state === 'partial' ? 1 : 0 }, {
    repairState: state === 'partial' ? 'partial' : 'active',
    financialCommitments: report.financialCommitments.map(item => item.id === extra.id ? { ...item, includedInTotals: false, isPreselected: false, exclusionReason: 'Option is not selected.' } : item),
    summary: { ...report.summary, totalRecurringMonthly: 0 },
  });
  if (state === 'stale') {
    sendMessage.mockResolvedValueOnce({ ok: false, code: 'PAGE_CHANGED', error: 'The page changed. Scan again.' });
    await click('.safe-button');
  }
  expect(document.querySelector<HTMLDetailsElement>('.nonvisual-details')?.open).toBe(false);
  for (const selector of ['#summary-title', '.summary-card > p', '.extra-summary', '.action-scope', '.receipt-scope', '.receipt-checkout', '.nonvisual-outcome']) {
    const element = document.querySelector(selector);
    expect(element, selector).not.toBeNull();
    expect(element?.closest('details'), selector).toBeNull();
  }
  expect(document.querySelector('.extra-summary')?.textContent).toContain('This does not cancel a subscription.');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('final checkout summary');
  expect(document.querySelector('.action-scope')?.textContent).toBe(state === 'stale'
    ? 'Scan again before applying or restoring changes. Later conflicting changes are preserved.'
    : 'Restore undoes changes ClearView made when they still match. It keeps later page changes.');
  expect(document.querySelector('.receipt-checkout')?.textContent).toContain('Before you pay or agree');
  if (state === 'stale') {
    expect(document.querySelector('.nonvisual-outcome')?.textContent).toBe('Some earlier changes may not be visible. Scan again before checking keyboard access and screen-reader field names.');
    expect(document.querySelector('.summary-card > p')?.textContent).toContain('Their current state is unknown.');
    expect(document.querySelector('.action-scope')?.textContent).toContain('Scan again before applying or restoring changes.');
    expect(document.querySelector('.operation-result')?.closest('details')).toBeNull();
    expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  }
  if (state === 'partial') {
    expect(document.querySelector('.session-warning')?.closest('details')).toBeNull();
    expect(document.querySelector('.operation-result')?.closest('details')).toBeNull();
  }
});

it('keeps pre-Apply consent visible and does not show post-change nonvisual guidance before a repair', async () => {
  expect(document.querySelector('.nonvisual-outcome')).toBeNull();
  expect(document.querySelector('.nonvisual-details')).toBeNull();
  await click('.safe-button');
  expect(document.querySelector('.selection-explanation')?.closest('details')).toBeNull();
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('Nothing applied yet');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  expect(document.querySelector('.nonvisual-details')).toBeNull();
});

it('preserves an open review and explicit financial consent through unchanged Locate', async () => {
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  const selected = Array.from(document.querySelectorAll<HTMLInputElement>('#change-review input:checked')).map(input => input.closest('[data-rule]')?.getAttribute('data-rule'));
  await click('.receipt .source-link');
  expect(document.querySelector<HTMLElement>('#change-review')?.hidden).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(true);
  expect(Array.from(document.querySelectorAll<HTMLInputElement>('#change-review input:checked')).map(input => input.closest('[data-rule]')?.getAttribute('data-rule'))).toEqual(selected);
  expect(document.querySelector('.error')).toBeNull();
  await click('.apply-button');
  const applied = sendMessage.mock.calls.at(-1)![1] as GuardRequest;
  expect(applied.action).toBe('apply');
  expect(applied.reportId).toBe('report-1');
  expect(applied.findingIds).toContain(report.findings.find(item => item.ruleId === 'DP-001')!.id);
});

const completeApply: Extract<OperationResult, { action: 'apply' }> = { action: 'apply', applied: 10, appliedNodes: 7, skipped: 0, conflicted: 0 };
async function applyResult(operation = completeApply, result: Partial<AuditReport> = {}) {
  await click('.safe-button');
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: operation.applied, nodes: operation.appliedNodes, skipped: 0, conflicted: 0 }, ...result };
  sendMessage.mockResolvedValueOnce(response(operation));
  document.querySelector<HTMLButtonElement>('.apply-button')!.focus();
  await click('.apply-button');
}

it.each(['apply', 'revert'] as const)('C238 gives action-specific uncertainty when %s returns no operation details', async action => {
  const original = report;
  if (action === 'revert') await applyResult();
  else await click('.safe-button');
  const status = document.querySelector('.notice');
  const financialId = original.findings.find(item => item.ruleId === 'DP-001')!.id;
  report = original;
  const evidence = JSON.stringify(report);
  sendMessage.mockClear();
  sendMessage.mockResolvedValueOnce(response());
  await click(action === 'apply' ? '.apply-button' : '.safe-button');
  expect(document.querySelector('.notice')).toBe(status);
  expect(status?.textContent).toBe(`ClearView could not confirm what ${action === 'apply' ? 'Apply' : 'Restore'} changed. Check the page and scan again before making another change.`);
  expect(status?.textContent).not.toMatch(/Scan complete|Scanning did not apply|undid|saved|removed|cancelled/);
  expect(document.querySelector('.operation-result')).toBeNull();
  expect(document.querySelector('.extra-summary,.removed-extras')).toBeNull();
  expect(JSON.stringify(report)).toBe(evidence);
  expect(sendMessage).toHaveBeenCalledOnce();
  const sent = sendMessage.mock.calls[0][1] as GuardRequest;
  expect(sent).toMatchObject({ action, documentToken: 'document-1' });
  if (action === 'apply') expect(sent.findingIds).not.toContain(financialId);
});

it('marks stale Locate evidence historical and restores access to retained repairs after explicit Rescan', async () => {
  await applyResult();
  sendMessage.mockClear();
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'STALE_REPORT', error: 'The page changed after this scan. Scan page again before locating a source or using these results.' });
  await click('.receipt .source-link');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('#receipt-title')?.textContent).toBe('Last-Scanned Amounts');
  expect(document.querySelector('.operation-result')?.textContent).toContain('Previous operation.');
  expect(document.querySelector('.summary-card')?.classList.contains('applied')).toBe(false);
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
  expect(document.querySelector('.repair-count')).toBeNull();
  expect(document.querySelector('#summary-issues-label')?.textContent).toBe('Possible issues at the last scan');
  expect(document.querySelector('.safe-button')).toBeNull();
  expect((sendMessage.mock.calls[0][1] as GuardRequest).action).toBe('locate');
  expect(sendMessage).toHaveBeenCalledTimes(1);
  report = { ...report, repairState: 'partial', repairSummary: { ...report.repairSummary, nodes: 6 } };
  await click('.recovery-scan');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Some selected changes were applied');
  expect(document.querySelector('.repair-count strong')?.textContent).toBe('6');
  expect(document.querySelector('#summary-issues-label')?.textContent).toBe('Remaining possible issues');
  const restored = { ...report, safeModeActive: false, repairState: 'inactive' as const, repairSummary: { applied: 0, nodes: 0, skipped: 0, conflicted: 0 } };
  sendMessage.mockResolvedValueOnce({ ...response({ action: 'revert', restored: 6, conflicted: 1, detached: 0 }), report: restored });
  await click('.safe-button');
  expect(sendMessage.mock.calls.map(call => (call[1] as GuardRequest).action)).toEqual(['locate', 'scan', 'revert']);
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).documentToken).toBe('document-1');
  expect(document.querySelector('.operation-result')?.textContent).toContain('It kept 1 later page change.');
});

it('shows a complete Apply result once while preserving its mounted polite announcement, limits, and Restore focus', async () => {
  const status = document.querySelector('.notice');
  await applyResult();
  expect(document.querySelector('.notice')).toBe(status);
  expect(status?.getAttribute('role')).toBe('status');
  expect(status?.getAttribute('aria-live')).toBe('polite');
  expect(status?.textContent).toBe('7 page targets changed for 10 findings. 0 skipped. 0 could not be applied. Before you pay or agree, check the site’s final checkout or payment summary for the amount due now and each recurring charge, including its billing period.');
  expect(document.querySelector('.operation-result')).toBeNull();
  expect(document.querySelector('.summary-card')?.textContent).toContain('At the last scan, 7 page items had ClearView changes. These changes do not make the entire page safe or certified.');
  // The operation repaired 10 findings on 7 owned page items. Do not show the finding count as changed items.
  expect(document.querySelector('.repair-count strong')?.textContent).toBe('7');
  expect(document.querySelector('#summary-issues-label')?.textContent).toBe('Remaining possible issues');
  expect(document.querySelector('.review-summary')?.getAttribute('aria-labelledby')).toBe('summary-issues-label');
  const remaining = Array.from(document.querySelectorAll('.review-summary dd'), node => Number(node.textContent));
  expect(remaining.reduce((total, count) => total + count, 0)).toBe(report.findings.length);
  expect(document.querySelector('.receipt-scope')?.textContent).toContain('Amounts found on this page, not a verified bill.');
  expect(document.querySelector('.action-scope')?.textContent).toContain('Restore undoes changes ClearView made when they still match. It keeps later page changes.');
  expect(document.activeElement).toBe(document.querySelector('.safe-button'));
  expect(document.activeElement?.textContent).toBe('Restore Original Page');
});

it.each([
  { name: 'zero changes', operation: { ...completeApply, applied: 0, appliedNodes: 0 }, result: { safeModeActive: false, repairState: 'inactive' as const } },
  { name: 'no applied findings', operation: { ...completeApply, applied: 0 }, result: {} },
  { name: 'no changed targets', operation: { ...completeApply, appliedNodes: 0 }, result: {} },
  { name: 'skipped findings', operation: { ...completeApply, skipped: 2 }, result: {} },
  { name: 'conflicting findings', operation: { ...completeApply, conflicted: 1 }, result: {} },
  { name: 'partial current repairs', operation: completeApply, result: { repairState: 'partial' as const } },
  { name: 'expired current repairs', operation: completeApply, result: { safeModeActive: false, repairState: 'expired' as const } },
  { name: 'skipped repair summary', operation: completeApply, result: { repairSummary: { applied: 10, nodes: 7, skipped: 1, conflicted: 0 } } },
  { name: 'conflicting repair summary', operation: completeApply, result: { repairSummary: { applied: 10, nodes: 7, skipped: 0, conflicted: 1 } } },
])('retains persistent Apply details for $name', async ({ operation, result }) => {
  await applyResult(operation, result);
  const text = `${operation.appliedNodes} page targets changed for ${operation.applied} findings. ${operation.skipped} skipped. ${operation.conflicted} could not be applied.`;
  expect(document.querySelector('.notice')?.textContent).toContain(text);
  expect(document.querySelector('.operation-result')?.textContent).toContain(text);
  expect(document.querySelector('.operation-result')?.textContent).toContain('Before you pay or agree');
  expect(document.querySelector('.operation-result')?.hasAttribute('role')).toBe(false);
  if (result.repairState === 'partial' || result.repairState === 'expired') {
    expect(document.querySelector('.session-warning')?.getAttribute('role')).toBe('status');
    expect(document.querySelector('.session-warning')?.textContent).toContain(result.repairState === 'partial' ? 'Some recorded repairs changed or disappeared' : 'The site changed the recorded repairs');
  }
  if (result.safeModeActive === false) {
    expect(document.querySelector('.repair-count')).toBeNull();
    expect(document.querySelector('#summary-issues-label')).toBeNull();
  }
});

it('keeps partial Apply details when Locate replaces the live announcement, then clears them after a fresh scan', async () => {
  await applyResult({ ...completeApply, skipped: 2, conflicted: 1 }, { repairState: 'partial' });
  const details = document.querySelector('.operation-result')?.textContent;
  await click('.receipt .source-link');
  expect(document.querySelector('.notice')?.textContent).toContain('Matching source found:');
  expect(document.querySelector('.notice')?.textContent).toContain('No fees or choices changed.');
  expect(document.querySelector('.operation-result')?.textContent).toBe(details);
  await click('.scan-button');
  expect(document.querySelector('.operation-result')).toBeNull();
  expect(document.querySelector('.notice')?.textContent).toContain('Scanning did not apply changes.');
});

it.each([
  { operation: { action: 'revert' as const, restored: 8, conflicted: 0, detached: 0 }, text: 'ClearView undid 8 of its changes.' },
  { operation: { action: 'revert' as const, restored: 3, conflicted: 2, detached: 1 }, text: 'ClearView undid 3 of its changes. It kept 2 later page changes. It skipped 1 of its changes because the affected page content is no longer available.' },
  { operation: { action: 'revert' as const, restored: 0, conflicted: 0, detached: 0 }, text: 'ClearView did not undo any of its changes.' },
])('retains Restore outcomes after report download ($operation.restored restored, $operation.conflicted conflicts, $operation.detached detached)', async ({ operation, text }) => {
  const original = report;
  await applyResult();
  report = original;
  sendMessage.mockResolvedValueOnce(response(operation));
  await click('.safe-button');
  expect(document.querySelector('.notice')?.textContent).toBe(text);
  expect(document.querySelector('.operation-result')?.textContent).toBe(text);
  expect(document.querySelector('.safe-button')?.textContent).toBe('Review Suggested Changes');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const revoke = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return 'blob:local-report'; }
    static revokeObjectURL(url: string) { revoke(url); }
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await click('.export-button');
  expect(document.querySelector('.export-notice')?.textContent).toContain('JSON report prepared. Check your browser’s downloads. Export attempt 1.');
  expect(document.querySelector('.operation-result')?.textContent).toBe(text);
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(revoke).toHaveBeenCalledOnce();
  expect(revoke).toHaveBeenCalledWith('blob:local-report');
});

it.each([
  { partial: false, failure: 'STALE_REPORT' }, { partial: true, failure: 'STALE_REPORT' },
  { partial: false, failure: 'PAGE_CHANGED' }, { partial: true, failure: 'PAGE_CHANGED' },
  { partial: false, failure: 'timeout' }, { partial: true, failure: 'timeout' },
] as const)('labels retained Apply counts as historical after failed Restore (partial=$partial, failure=$failure)', async ({ partial, failure }) => {
  await applyResult({ ...completeApply, skipped: partial ? 1 : 0 }, { repairState: partial ? 'partial' : 'active' });
  const previousResult = document.querySelector('.notice')?.textContent;
  if (failure !== 'timeout') sendMessage.mockResolvedValueOnce({ ok: false, code: failure, error: 'The page changed after this review. Scan page again.' });
  else {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(() => {}));
  }
  await click('.safe-button');
  if (failure === 'timeout') await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.error')?.getAttribute('role')).toBe('alert');
  expect(document.querySelector('.error')?.textContent).toContain(failure !== 'timeout' ? 'page changed' : 'A change may still be finishing.');
  expect(document.querySelector('.scan-snapshot')?.textContent).toContain('The page’s current state is unknown.');
  expect(document.querySelector('.scan-snapshot')?.textContent).not.toContain('The page changed.');
  expect(document.querySelector('.notice')?.textContent).toBe('');
  const history = document.querySelector('.operation-result');
  expect(history?.textContent).toContain('Previous operation.');
  expect(history?.textContent).toContain('These counts describe an earlier operation. Scan again to check the page’s current state.');
  expect(history?.textContent).toContain(previousResult);
  expect(previousResult).toContain(`${partial ? 1 : 0} skipped`);
  expect(history?.hasAttribute('role')).toBe(false);
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('.summary-card')?.textContent).toContain('Last scan recorded 7 repaired page items. Their current state is unknown. Scan again before relying on this report.');
  expect(document.querySelector('.summary-card')?.textContent).not.toContain('currently repaired');
  expect(document.querySelector('.repair-count')).toBeNull();
  expect(document.querySelector('#summary-issues-label')?.textContent).toBe('Possible issues at the last scan');
  expect(document.querySelector('.summary-card')?.classList.contains('applied')).toBe(false);
  expect(document.querySelector('.action-scope')?.textContent).toContain('Scan again before applying or restoring changes.');
  expect(document.querySelector('#receipt-title')?.textContent).toBe('Last-Scanned Amounts');
  expect(document.querySelector('.receipt-scope')?.textContent).toContain('Amounts and choices from the last scan, not a current or verified bill.');
  expect(document.querySelector('.receipt-checkout')?.textContent).toContain('Before you pay or agree');
  expect(document.querySelector('#audit-title')?.textContent).toBe('Issues from the last scan');
  expect(document.querySelector('.finding-bottom')?.textContent).not.toContain('A local change is available');
  expect(document.querySelector('.score-details summary')?.textContent).toBe('View last-scanned check scores');
  expect(document.querySelector('.export-button')?.textContent).toContain('Save last-scanned report JSON');
  if (partial) expect(document.querySelector('.session-warning')?.textContent).toContain('At the last scan, some recorded repairs had changed or disappeared.');
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.recovery-scan')?.disabled).toBe(false);
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(false);
  await click('.scan-button');
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.operation-result')).toBeNull();
  expect(document.querySelector('#summary-title')?.textContent).toBe(partial ? 'Some selected changes were applied' : 'Your selected changes were applied');
  expect(document.querySelector('#receipt-title')?.textContent).toBe('Charges We Could Identify');
});

it('retains verified extra amounts as historical evidence after failed Restore, without claiming they are still unchecked', async () => {
  const extra = report.financialCommitments.find(item => item.cadence === 'monthly')!;
  selectedMonthlyOptionIds = [extra.id];
  await click('.scan-button');
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 10, nodes: 7, skipped: 0, conflicted: 0 }, financialCommitments: report.financialCommitments.map(item => item.id === extra.id ? { ...item, includedInTotals: false, isPreselected: false, exclusionReason: 'Option is not selected or is only suggested.' } : item), summary: { ...report.summary, totalRecurringMonthly: 0 } };
  selectedMonthlyOptionIds = [];
  removedMonthlyOptionIds = [extra.id];
  sendMessage.mockResolvedValueOnce(response(completeApply));
  await click('.apply-button');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('$29.00/month in selected extras unchecked on this page.');
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'PAGE_CHANGED', error: 'The page changed. Scan again.' });
  await click('.safe-button');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('$29.00/month in extras recorded as unchecked at the last scan.');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('This does not cancel a subscription.');
  expect(document.querySelector('.removed-extras .receipt-status')?.textContent).toBe('Recorded as unchecked at the last scan');
  expect(document.querySelector('.removed-extras s')?.textContent).toBe(extra.amountText);
  expect(document.querySelector('.removed-extras .exclusion')?.textContent).toBe('Last-scan note: Option is not selected or is only suggested.');
  expect(document.querySelector('.empty-line')?.textContent).toContain('No fixed US-dollar charges identified in the last scan.');
});

it.each(['STALE_REPORT', 'timeout'] as const)('scopes an unresolved Apply review and selected extra to the previous scan (%s)', async failure => {
  const extra = report.financialCommitments.find(item => item.cadence === 'monthly')!;
  selectedMonthlyOptionIds = [extra.id];
  await click('.scan-button');
  await click('.safe-button');
  if (failure === 'STALE_REPORT') sendMessage.mockResolvedValueOnce({ ok: false, code: failure, error: 'The page changed. Scan again.' });
  else {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(() => {}));
  }
  await click('.apply-button');
  if (failure === 'timeout') await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('$29.00/month in extras recorded as selected at the last scan.');
  expect(document.querySelector('.first-step')?.textContent).toContain('Scan again to refresh these findings before reviewing changes.');
  expect(document.querySelector('#repair-title')?.textContent).toBe('Previous review — rescan needed');
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('The earlier selection is shown below. It does not confirm which changes were applied.');
  expect(document.querySelector('#change-review')?.textContent).not.toContain('Nothing applied yet from this review.');
  expect(document.querySelector('#change-review')?.textContent).not.toContain('Only the selected changes will be applied to this page.');
  expect(document.querySelector<HTMLButtonElement>('.apply-button')?.disabled).toBe(true);
  expect(document.querySelector('.operation-result')).toBeNull();
});

it('keeps a clipped-source refusal recoverable without discarding the operation or Restore', async () => {
  await applyResult({ ...completeApply, skipped: 1 }, { repairState: 'partial' });
  const previousResult = document.querySelector('.operation-result')?.textContent;
  await click('.receipt .source-link');
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'SOURCE_CLIPPED', error: 'The page is hiding this source. Open its section on the page, then try Find on Page again.' });
  await click('.receipt .source-link');
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
  expect(document.querySelector('.source-location-error')?.getAttribute('role')).toBe('alert');
  expect(document.querySelector('.source-location-error')?.textContent).toContain('try Find on Page again');
  expect(document.querySelector('.operation-result')?.textContent).toBe(previousResult);
  expect(document.querySelector('.operation-result')?.textContent).not.toContain('Previous operation');
  expect(document.querySelector<HTMLButtonElement>('.receipt .source-link')?.disabled).toBe(false);
  expect(document.querySelector<HTMLButtonElement>('.safe-button')?.disabled).toBe(false);
  expect(document.querySelector('.safe-button')?.textContent).toContain('Restore Original Page');
  expect(document.querySelector('.recovery-scan')).toBeNull();
  await click('.receipt .source-link');
  expect(document.querySelector('.source-location-error')).toBeNull();
  expect(document.querySelector('.source-location-confirmation')).not.toBeNull();
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).reportId).toBe('report-1');
});

const clippedReply: GuardResponse = { ok: false, code: 'SOURCE_CLIPPED', error: 'The page is hiding this source. Open its section on the page, then try Find on Page again.' };

it('delivers recoverable Find feedback only beside the initiating control when a receipt and finding share a source', async () => {
  report = { ...report, findings: report.findings.map((finding, index) => index === 0 ? { ...finding, clearviewId: report.financialCommitments[0].clearviewId } : finding) };
  await click('.scan-button');
  const trigger = document.querySelector<HTMLButtonElement>('.finding button')!;
  trigger.focus();
  const financialBefore = JSON.stringify(report.financialCommitments);
  sendMessage.mockResolvedValueOnce(clippedReply);
  await act(async () => { trigger.click(); });
  const feedback = document.querySelector('.source-location-error');
  expect(feedback?.closest('.finding')).toBe(trigger.closest('.finding'));
  expect(feedback?.getAttribute('role')).toBe('alert');
  expect(feedback?.textContent).toContain('Open its section on the page');
  expect(document.querySelectorAll('.source-location-error')).toHaveLength(1);
  expect(document.querySelector('.receipt .source-location-error')).toBeNull();
  expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1);
  expect(document.querySelector('.error')).toBeNull();
  expect(trigger.getAttribute('aria-describedby')).toBe(feedback?.id);
  expect(JSON.stringify(report.financialCommitments)).toBe(financialBefore);
  expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(false);
});

it('recovers native lost focus for recoverable Find feedback and clears it for retry and a new scan', async () => {
  const { trigger, finish } = await pendingStaleLocate(false);
  const operationBefore = document.querySelector('.operation-result')?.textContent;
  await act(async () => { finish(clippedReply); });
  expect(document.activeElement).toBe(trigger);
  expect(trigger.disabled).toBe(false);
  expect(document.querySelector('.source-location-error')?.textContent).toContain('try Find on Page again');
  expect(document.querySelector('.operation-result')?.textContent).toBe(operationBefore);
  expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(false);
  await act(async () => { trigger.click(); });
  expect(document.querySelector('.source-location-error')).toBeNull();
  expect(trigger.hasAttribute('aria-describedby')).toBe(false);
  expect(document.querySelector('.source-location-confirmation')).not.toBeNull();
  sendMessage.mockResolvedValueOnce(clippedReply);
  await act(async () => { trigger.click(); });
  expect(document.querySelectorAll('.source-location-error')).toHaveLength(1);
  await click('.scan-button');
  expect(document.querySelector('.source-location-error')).toBeNull();
});

it.each(['help', 'Tab', 'outside pointer', 'window blur', 'other tab'] as const)('does not take attention for recoverable Find feedback after %s', async movement => {
  const { trigger, finish } = await pendingStaleLocate(true);
  const focus = vi.spyOn(trigger, 'focus');
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  if (movement === 'help') help.focus();
  else if (movement === 'Tab') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  else if (movement === 'outside pointer') help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else {
    const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
    await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  }
  await act(async () => { finish(clippedReply); });
  expect(document.querySelector('.source-location-error')?.textContent).toContain('The page is hiding this source.');
  expect(focus).not.toHaveBeenCalled();
  if (movement === 'help') expect(document.activeElement).toBe(help);
});

it('discards recoverable Find feedback after source navigation invalidates the pending reply', async () => {
  const { finish } = await pendingStaleLocate(false);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(1, { status: 'loading' }, {} as chrome.tabs.Tab); });
  await act(async () => { finish(clippedReply); });
  expect(document.querySelector('.source-location-error')).toBeNull();
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.receipt')).toBeNull();
});

it.each([false, true])('scrolls recoverable Find feedback only while the original attention remains (moved=%s)', async moved => {
  const { trigger, finish } = await pendingStaleLocate(false);
  const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this === trigger) return new DOMRect(10, window.innerHeight - 50, 280, 44);
    if (this.classList.contains('source-location-error')) return new DOMRect(10, window.innerHeight, 280, 120);
    return new DOMRect(0, 0, 320, window.innerHeight);
  });
  try {
    if (moved) document.querySelector<HTMLElement>('.how-to-help summary')!.focus();
    await act(async () => { finish(clippedReply); });
    if (moved) expect(scroll).not.toHaveBeenCalled();
    else {
      expect(document.activeElement).toBe(trigger);
      expect(scroll).toHaveBeenCalledOnce();
      expect(scroll).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      expect(scroll.mock.instances[0]).toBe(document.querySelector('.source-location-error'));
    }
  } finally {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
});

it('preserves explicit review choices through recoverable Find feedback and clears that feedback on export', async () => {
  await click('.safe-button');
  const choice = document.querySelector<HTMLInputElement>('.repair-option[data-rule="DP-001"] input')!;
  expect(choice.checked).toBe(false);
  await act(async () => { choice.click(); });
  const selectedBefore = Array.from(document.querySelectorAll<HTMLInputElement>('.repair-option input')).map(input => input.checked);
  const financialBefore = JSON.stringify(report.financialCommitments);
  sendMessage.mockResolvedValueOnce(clippedReply);
  await click('.receipt .source-link');
  expect(document.querySelector('.source-location-error')).not.toBeNull();
  expect(Array.from(document.querySelectorAll<HTMLInputElement>('.repair-option input')).map(input => input.checked)).toEqual(selectedBefore);
  expect(choice.checked).toBe(true);
  expect(JSON.stringify(report.financialCommitments)).toBe(financialBefore);
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(false);
  mockReportExport();
  await click('.export-button');
  expect(document.querySelector('.source-location-error')).toBeNull();
  expect(Array.from(document.querySelectorAll<HTMLInputElement>('.repair-option input')).map(input => input.checked)).toEqual(selectedBefore);
});

it.each(['wheel', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'] as const)('does not recover focus or scroll after panel scroll input %s during a delayed clipped Find', async input => {
  const { trigger, finish } = await pendingStaleLocate(false);
  const focus = vi.spyOn(trigger, 'focus');
  const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
  const scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this === trigger) return new DOMRect(10, window.innerHeight - 50, 280, 44);
    if (this.classList.contains('source-location-error')) return new DOMRect(10, window.innerHeight, 280, 120);
    return new DOMRect(0, 0, 320, window.innerHeight);
  });
  try {
    // Viewport navigation can leave native focus on BODY after Find is disabled.
    const event = input === 'wheel' ? new WheelEvent('wheel', { deltaY: 480, bubbles: true, cancelable: true })
      : new KeyboardEvent('keydown', { key: input === 'Space' ? ' ' : input, bubbles: true, cancelable: true });
    document.querySelector('main')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
    await act(async () => { finish(clippedReply); });
    expect(document.querySelector('.source-location-error')?.textContent).toContain('The page is hiding this source.');
    expect.soft(focus).not.toHaveBeenCalled();
    expect.soft(scroll).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(false);
  } finally {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  }
});

it.each(['zero-delta wheel while pending', 'wheel before request'] as const)('preserves current Locate recovery after %s', async input => {
  if (input === 'wheel before request') document.querySelector('main')!.dispatchEvent(new WheelEvent('wheel', { deltaY: 480, bubbles: true }));
  const { trigger, finish } = await pendingStaleLocate(false);
  const focus = vi.spyOn(trigger, 'focus');
  if (input === 'zero-delta wheel while pending') document.querySelector('main')!.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
  await act(async () => { finish(clippedReply); });
  expect(focus).toHaveBeenCalledOnce();
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  expect(document.activeElement).toBe(trigger);
  expect(document.querySelector('.source-location-error')?.textContent).toContain('try Find on Page again');
});

it.each(['locate', 'export'] as const)('does not relabel a retained operation because of an unrelated generic %s error', async failure => {
  await applyResult({ ...completeApply, skipped: 1 }, { repairState: 'partial' });
  const previousResult = document.querySelector('.operation-result')?.textContent;
  if (failure === 'locate') {
    sendMessage.mockResolvedValueOnce({ ok: false, error: 'Could not locate that source.' });
    await click('.receipt .source-link');
  } else {
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL(): never { throw new Error('Could not save this local report.'); }
    });
    await click('.export-button');
  }
  expect(document.querySelector(failure === 'locate' ? '.source-location-error' : '.export-error')?.getAttribute('role')).toBe('alert');
  expect(document.querySelector('.operation-result')?.textContent).toBe(previousResult);
  expect(document.querySelector('.operation-result')?.textContent).not.toContain('Previous operation');
  expect(document.querySelector<HTMLButtonElement>('.safe-button')?.disabled).toBe(false);
});

async function staleRecovery() {
  await click('.safe-button');
  sendMessage.mockResolvedValueOnce({ ok: false, code: 'STALE_REPORT', error: 'The page changed. Scan again.' });
  await click('.apply-button');
  const recovery = document.querySelector<HTMLButtonElement>('.recovery-scan');
  expect(recovery).not.toBeNull();
  return recovery!;
}

function focusDocumentBody() {
  // Model native focus loss after disabling/removing a button; jsdom's disabled .blur() is a no-op.
  const previous = document.body.getAttribute('tabindex');
  document.body.tabIndex = -1;
  document.body.focus();
  if (previous === null) document.body.removeAttribute('tabindex');
  else document.body.setAttribute('tabindex', previous);
}

async function pendingStaleLocate(bound: boolean) {
  if (bound) {
    window.history.replaceState(null, '', '/?targetTabId=17');
    chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, windowId: 1, title: 'Checkout', url: 'https://example.test/checkout' });
    await act(async () => { root.render(createElement(SidePanelApp, { key: 'stale-locate-focus' })); });
    await click('.scan-button');
  }
  await applyResult();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const trigger = document.querySelector<HTMLButtonElement>('.receipt .source-link')!;
  trigger.focus();
  await click('.receipt .source-link');
  expect(trigger.disabled).toBe(true);
  focusDocumentBody();
  return { trigger, finish };
}

it.each([false, true])('restores recovery focus after stale Locate loses native focus (bound=%s)', async bound => {
  const { finish } = await pendingStaleLocate(bound);
  await act(async () => { finish({ ok: false, code: 'STALE_REPORT', error: 'The page changed. Scan again.' }); });
  const recovery = document.querySelector<HTMLButtonElement>('.recovery-scan')!;
  expect(recovery.disabled).toBe(false);
  expect(document.activeElement).toBe(recovery);
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('.source-location-confirmation')).toBeNull();
});

for (const bound of [false, true]) it.each(['help', 'filter', 'Tab', 'outside pointer', 'window blur', 'other tab'] as const)(`does not take stale Locate recovery focus after user attention moves via %s (bound=${bound})`, async movement => {
  const { finish } = await pendingStaleLocate(bound);
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  const filter = document.querySelector<HTMLButtonElement>('.filters button[data-filter="money"]')!;
  if (movement === 'help') help.focus();
  else if (movement === 'filter') { filter.focus(); await act(async () => { filter.click(); }); }
  else if (movement === 'Tab') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  else if (movement === 'outside pointer') help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else {
    const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
    await act(async () => { activated({ tabId: 99, windowId: 90 }); });
  }
  await act(async () => { finish({ ok: false, code: 'STALE_REPORT', error: 'The page changed. Scan again.' }); });
  expect(document.querySelector('.recovery-scan')).not.toBeNull();
  expect(document.activeElement).not.toBe(document.querySelector('.recovery-scan'));
  if (movement === 'help') expect(document.activeElement).toBe(help);
  if (movement === 'filter') { expect(document.activeElement).toBe(filter); expect(filter.getAttribute('aria-pressed')).toBe('true'); }
});

it.each([false, true])('discards stale Locate recovery intent after source navigation (bound=%s)', async bound => {
  const { finish } = await pendingStaleLocate(bound);
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => { updated(bound ? 17 : 1, { status: 'loading' }, {} as chrome.tabs.Tab); });
  await act(async () => { finish({ ok: false, code: 'STALE_REPORT', error: 'Old page reply' }); });
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.error')).toBeNull();
});

it('does not move normal Locate focus on an unchanged successful response', async () => {
  const { finish } = await pendingStaleLocate(false);
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.body);
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector('.source-location-confirmation')).not.toBeNull();
});

it.each(['first scan', 'rescan', 'expired repairs'] as const)('returns ordinary Scan focus to the result after native disabling (%s)', async state => {
  if (state === 'first scan') await act(async () => { root.render(createElement(SidePanelApp, { key: 'ordinary-first-scan' })); });
  if (state === 'expired repairs') {
    await applyResult();
    report = { ...report, safeModeActive: false, repairState: 'expired', repairSummary: { applied: 0, nodes: 0, skipped: 0, conflicted: 0 } };
  }
  sendMessage.mockClear();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  expect(scan.disabled).toBe(true);
  // Native Chromium moves focus off a disabled button; JSDOM does not do so itself.
  focusDocumentBody();
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.querySelector('#summary-title'));
  expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls[0][0]).toBe(1);
  expect(sendMessage.mock.calls[0][1]).toMatchObject({ action: 'scan' });
  expect(sendMessage.mock.calls[0][1].findingIds).toBeUndefined();
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).not.toBe(true);
});

it.each([false, true])('returns ordinary Scan focus to a retry control after failure (previous report=%s)', async previous => {
  if (!previous) await act(async () => { root.render(createElement(SidePanelApp, { key: 'ordinary-failed-first-scan' })); });
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  focusDocumentBody();
  await act(async () => { finish({ ok: false, error: 'The page could not be checked. Try scanning again.' }); });
  expect(document.querySelector('.error')?.textContent).toContain('Try scanning again');
  expect(scan.disabled).toBe(false);
  expect(document.activeElement).toBe(previous ? document.querySelector('.recovery-scan') : scan);
});

it.each(['help', 'Tab', 'window blur', 'outside pointer'] as const)('does not take ordinary Scan focus after user attention moves via %s', async movement => {
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  if (movement === 'help') help.focus();
  else {
    if (movement === 'Tab') scan.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
    else help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    focusDocumentBody();
  }
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(movement === 'help' ? help : document.body);
});

const scanScrollAttentionCases = (['ordinary Scan', 'in-card rescan'] as const).flatMap(kind => [
  { kind, movement: 'wheel', outcome: 'success' },
  { kind, movement: 'PageDown', outcome: 'success' },
  { kind, movement: 'wheel', outcome: 'error' },
  { kind, movement: 'PageDown', outcome: 'timeout' },
] as const);

it.each(scanScrollAttentionCases)('C234 leaves focus after $movement during $kind when the result is $outcome', async ({ kind, movement, outcome }) => {
  if (kind === 'in-card rescan') await staleRecovery();
  if (outcome === 'timeout') vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  sendMessage.mockClear();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const selector = kind === 'ordinary Scan' ? '.scan-button' : '.recovery-scan';
  const scan = document.querySelector<HTMLButtonElement>(selector)!;
  scan.focus();
  await click(selector);
  expect(scan.disabled).toBe(true);
  // Model native disabled-button focus loss before deliberate scrolling.
  focusDocumentBody();
  if (movement === 'wheel') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));

  if (outcome === 'timeout') await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  else await act(async () => { finish(outcome === 'error'
    ? { ok: false, error: 'The page could not be checked. Try scanning again.' }
    : response()); });

  expect(document.activeElement).toBe(document.body);
  expect(document.querySelector<HTMLButtonElement>('.scan-button')?.disabled).toBe(false);
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls[0][1]).toMatchObject({ action: 'scan' });
  expect(sendMessage.mock.calls[0][1].findingIds).toBeUndefined();
  if (outcome === 'success') {
    expect(document.querySelector('.notice')?.textContent).toContain('Scanning did not apply changes.');
    expect(document.querySelector('.recovery-scan')).toBeNull();
    expect(document.querySelector('.error')).toBeNull();
  } else {
    expect(document.querySelector('.error')?.textContent).toContain(outcome === 'timeout' ? 'did not respond' : 'Try scanning again');
  }
  if (outcome === 'timeout') {
    const error = document.querySelector('.error')?.textContent;
    await act(async () => { finish(response()); });
    expect(document.activeElement).toBe(document.body);
    expect(document.querySelector('.error')?.textContent).toBe(error);
    expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  }
});

it.each(['ordinary Scan', 'in-card rescan'] as const)('C234 preserves retained-attention focus after a zero-delta wheel during %s', async kind => {
  if (kind === 'in-card rescan') await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const selector = kind === 'ordinary Scan' ? '.scan-button' : '.recovery-scan';
  const scan = document.querySelector<HTMLButtonElement>(selector)!;
  scan.focus();
  await click(selector);
  expect(scan.disabled).toBe(true);
  focusDocumentBody();
  document.body.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 0, deltaZ: 0, bubbles: true }));
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.querySelector('#summary-title'));
  expect(document.querySelector('.notice')?.textContent).toContain('Scanning did not apply changes.');
});

async function c235PendingReadingScan(kind: 'scan' | 'rescan', residual = 86.390625) {
  if (kind === 'rescan') await staleRecovery();
  const anchor = document.querySelector<HTMLElement>('.summary-card .review-summary dt')!;
  const text = anchor.textContent;
  let finish!: (value: GuardResponse) => void;
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const selector = kind === 'scan' ? '.scan-button' : '.recovery-scan';
  document.querySelector<HTMLButtonElement>(selector)!.focus();
  await click(selector);
  focusDocumentBody();
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const scroll = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  const options = { visible: true, widthChange: false, heightChange: false, onCommittedRead: null as null | (() => void) };
  const committed = () => Boolean(document.querySelector('.notice')?.textContent?.includes('Scanning did not apply changes.'));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    if (this !== anchor) return originalRect.call(this);
    const after = committed();
    if (after && options.onCommittedRead) { const callback = options.onCommittedRead; options.onCommittedRead = null; callback(); }
    return new DOMRect(20, (options.visible ? 80 : window.innerHeight + 100) + (after ? residual : 0),
      150 + (after && options.widthChange ? 1 : 0), 24 + (after && options.heightChange ? 1 : 0));
  });
  return { anchor, text, finish, scroll, options };
}

for (const kind of ['scan', 'rescan'] as const) it.each(['wheel', 'PageDown'] as const)('C235 preserves the same visible text after ' + kind + ' cancelled by %s', async movement => {
  const pending = await c235PendingReadingScan(kind);
  if (movement === 'wheel') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: movement, bubbles: true }));
  await act(async () => { pending.finish(response()); });
  expect(pending.scroll).toHaveBeenCalledOnce();
  expect(pending.scroll).toHaveBeenCalledWith({ left: 0, top: 86.390625, behavior: 'instant' });
  expect(pending.anchor.isConnected).toBe(true);
  expect(pending.anchor.textContent).toBe(pending.text);
  expect(document.activeElement).toBe(document.body);
  expect(sendMessage.mock.calls.at(-1)![1]).toMatchObject({ action: 'scan' });
  expect(sendMessage.mock.calls.at(-1)![1].findingIds).toBeUndefined();
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).not.toBe(true);
  // A later render must not repeat the compensation.
  await click('.filters button[data-filter="money"]');
  expect(pending.scroll).toHaveBeenCalledOnce();
});

it.each([0, -0.40625, 0.203125, 1, -1])('C235 leaves native anchoring alone for residual %s', async residual => {
  const pending = await c235PendingReadingScan('scan', residual);
  document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  await act(async () => { pending.finish(response()); });
  expect(pending.scroll).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(document.body);
});

it('C235 compensates a negative residual without changing horizontal scroll', async () => {
  const pending = await c235PendingReadingScan('scan', -30);
  vi.stubGlobal('scrollX', 19);
  document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true }));
  await act(async () => { pending.finish(response()); });
  expect(pending.scroll).toHaveBeenCalledOnce();
  expect(pending.scroll).toHaveBeenCalledWith({ left: 0, top: -30, behavior: 'instant' });
  expect(window.scrollX).toBe(19);
  expect(document.activeElement).toBe(document.body);
});

it.each(['Tab', 'help', 'pointer', 'blur', 'hidden'] as const)('C235 does not renew scroll compensation after generic cancellation via %s', async movement => {
  const pending = await c235PendingReadingScan('scan');
  document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  if (movement === 'Tab') document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  else if (movement === 'help') help.focus();
  else if (movement === 'pointer') help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  else if (movement === 'blur') window.dispatchEvent(new Event('blur'));
  else { vi.spyOn(document, 'hidden', 'get').mockReturnValue(true); document.dispatchEvent(new Event('visibilitychange')); vi.spyOn(document, 'hidden', 'get').mockReturnValue(false); }
  document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  await act(async () => { pending.finish(response()); });
  expect(pending.scroll).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(movement === 'help' ? help : document.body);
});

it.each(['no input', 'zero wheel', 'failed response', 'new document', 'new source', 'new epoch', 'no visible anchor', 'hidden document', 'unfocused document'] as const)('C235 rejects ineligible reading compensation: %s', async reason => {
  const pending = await c235PendingReadingScan('scan');
  if (reason === 'zero wheel') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 0, bubbles: true }));
  else if (reason !== 'no input') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  if (reason === 'no visible anchor') pending.options.visible = false;
  if (reason === 'hidden document') vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  if (reason === 'unfocused document') vi.spyOn(document, 'hasFocus').mockReturnValue(false);
  if (reason === 'new epoch') await act(async () => { vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0](1, { status: 'loading' }, { id: 1 } as chrome.tabs.Tab); });
  let reply = response();
  if (reason === 'failed response') reply = { ok: false, error: 'Scan failed.' };
  else if (reason === 'new document') reply = { ...response(), documentToken: 'document-2' };
  else if (reason === 'new source') {
    vi.mocked(chrome.tabs.query).mockResolvedValueOnce([{ id: 1, url: 'https://example.test/changed', title: 'Changed' } as chrome.tabs.Tab]);
    reply = { ...response(), url: 'https://example.test/changed' };
  }
  await act(async () => { pending.finish(reply); });
  expect(pending.scroll).not.toHaveBeenCalled();
});

it.each(['changed text', 'detached anchor', 'changed width', 'changed height', 'new input', 'new focus', 'new viewport', 'new visibility'] as const)('C235 cancels a captured reading anchor on %s before correction', async change => {
  const pending = await c235PendingReadingScan('scan');
  document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
  if (change === 'changed width') pending.options.widthChange = true;
  else if (change === 'changed height') pending.options.heightChange = true;
  else pending.options.onCommittedRead = () => {
    if (change === 'changed text') pending.anchor.textContent = 'Different information';
    else if (change === 'detached anchor') pending.anchor.remove();
    else if (change === 'new input') document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 12, bubbles: true }));
    else if (change === 'new focus') document.querySelector<HTMLElement>('.how-to-help summary')!.focus();
    else if (change === 'new viewport') vi.stubGlobal('innerHeight', window.innerHeight + 10);
    else vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  };
  await act(async () => { pending.finish(response()); });
  expect(pending.scroll).not.toHaveBeenCalled();
});

it('discards ordinary Scan focus and its late reply after the source tab changes', async () => {
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  document.querySelector<HTMLButtonElement>('.scan-button')!.focus();
  await click('.scan-button');
  focusDocumentBody();
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 99, windowId: 1, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab]);
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 99, windowId: 1 }); });
  await act(async () => { finish(response()); });
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Other page');
  expect(document.activeElement).toBe(document.body);
});

it('does not return ordinary Scan focus after an unfocused programmatic activation', async () => {
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  help.focus();
  await click('.scan-button');
  expect(document.activeElement).toBe(help);
});

it('ignores the late ordinary Scan reply and focus after timeout and deliberate attention movement', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  help.focus();
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.activeElement).toBe(help);
  expect(document.querySelector('.error')?.textContent).toContain('did not respond');
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(help);
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
});

it.each([false, true])('offers an explicit in-card rescan and focuses its result without applying changes (empty=%s)', async empty => {
  expect(document.querySelector('.recovery-scan')).toBeNull();
  const recovery = await staleRecovery();
  expect(recovery.closest('.summary-card')).not.toBeNull();
  expect(recovery.textContent).toBe('Scan this page again');
  expect(recovery.disabled).toBe(false);
  expect(document.querySelectorAll('.scan-button')).toHaveLength(2);
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  expect(sendMessage).not.toHaveBeenCalled();
  if (empty) report = { ...report, findings: [] };
  recovery.focus();
  await click('.recovery-scan');
  expect(sendMessage).toHaveBeenCalledOnce();
  expect(sendMessage.mock.calls[0][0]).toBe(1);
  expect(sendMessage.mock.calls[0][1]).toMatchObject({ source: 'clearview-panel', action: 'scan' });
  expect(sendMessage.mock.calls[0][1].findingIds).toBeUndefined();
  expect(chrome.scripting.executeScript).toHaveBeenCalledOnce();
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector('.notice')?.textContent).toContain('Scanning did not apply changes.');
  expect(document.activeElement).toBe(document.querySelector('#summary-title'));
  expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).not.toBe(true);
});

it('restores focus after the recovery control loses native focus while its scan is pending', async () => {
  const recovery = await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  recovery.focus();
  await click('.recovery-scan');
  expect(recovery.disabled).toBe(true);
  focusDocumentBody();
  expect(document.activeElement).toBe(document.body);
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.querySelector('#summary-title'));
});

it('does not steal focus when the user moves to help during a pending in-card rescan', async () => {
  const recovery = await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  recovery.focus();
  await click('.recovery-scan');
  const help = document.querySelector<HTMLElement>('.how-to-help summary')!;
  help.focus();
  await act(async () => { finish(response()); });
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.activeElement).toBe(help);
});

it.each(['Tab', 'window blur', 'outside pointer'] as const)('cancels pending recovery focus after user attention moves via %s', async movement => {
  const recovery = await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  recovery.focus();
  await click('.recovery-scan');
  if (movement === 'Tab') recovery.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  else if (movement === 'window blur') window.dispatchEvent(new Event('blur'));
  else document.querySelector('.how-to-help')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  recovery.blur();
  await act(async () => { finish(response()); });
  expect(document.activeElement).not.toBe(document.querySelector('#summary-title'));
  expect(document.querySelector('.recovery-scan')).toBeNull();
});

it('discards recovery focus and the old reply when the active source tab changes', async () => {
  const recovery = await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  recovery.focus();
  await click('.recovery-scan');
  vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 99, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab]);
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 99, windowId: 1 }); });
  await act(async () => { finish(response()); });
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('.page-context strong')?.textContent).toBe('Other page');
  expect(document.querySelector('.intro')).not.toBeNull();
});

it('does not move focus when source confirmation changes before the tab activation event arrives', async () => {
  const recovery = await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  vi.mocked(chrome.tabs.query)
    .mockResolvedValueOnce([{ id: 1, url: 'https://example.test/checkout', title: 'Checkout' } as chrome.tabs.Tab])
    .mockResolvedValueOnce([{ id: 99, url: 'https://other.test/', title: 'Other page' } as chrome.tabs.Tab]);
  recovery.focus();
  await click('.recovery-scan');
  focusDocumentBody();
  await act(async () => { finish(response()); });
  expect(document.activeElement).toBe(document.body);
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
});

it('keeps a bound recovery scan on its source but does not take focus after a different tab is activated', async () => {
  window.history.replaceState(null, '', '/?targetTabId=17');
  chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, title: 'Original checkout', url: 'https://example.test/checkout' });
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'bound-recovery' })); });
  await click('.scan-button');
  const recovery = await staleRecovery();
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  recovery.focus();
  await click('.recovery-scan');
  expect(sendMessage.mock.calls.at(-1)![0]).toBe(17);
  const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
  await act(async () => { activated({ tabId: 99, windowId: 1 }); });
  await act(async () => { finish(response()); });
  expect(document.querySelector('#summary-title')).not.toBeNull();
  expect(document.activeElement).not.toBe(document.querySelector('#summary-title'));
  expect(document.querySelector('.recovery-scan')).toBeNull();
});

it('keeps failed recovery retryable and ignores its late result until another explicit scan', async () => {
  const recovery = await staleRecovery();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let finish: (value: GuardResponse) => void = () => {};
  sendMessage.mockClear();
  sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finish = resolve; }));
  recovery.focus();
  await click('.recovery-scan');
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  expect(document.querySelector('.error')?.textContent).toContain('did not respond');
  expect(recovery.disabled).toBe(false);
  expect(document.activeElement).toBe(recovery);
  expect(document.querySelector('.safe-button')).toBeNull();
  await act(async () => { finish(response()); });
  expect(document.querySelector('#summary-title')?.textContent).toBe('Previous scan — rescan needed');
  expect(sendMessage).toHaveBeenCalledOnce();
  await click('.recovery-scan');
  expect(sendMessage).toHaveBeenCalledTimes(2);
  expect(sendMessage.mock.calls.every(call => call[1].action === 'scan')).toBe(true);
  expect(document.querySelector('.error')).toBeNull();
  expect(document.activeElement).toBe(document.querySelector('#summary-title'));
});

it.each([
  ['closed', 'retained'],
  ['closed', 'moved to help'],
  ['navigated', 'retained'],
  ['navigated', 'moved to help']
] as const)('C84 source closure keeps recovery attention after %s (attention=%s)', async (sourceEvent, attention) => {
  // This unit test models an inspector that still owns foreground attention.
  // DOM focus here is not evidence of native browser focus or spoken feedback.
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  window.history.replaceState(null, '', '/?targetTabId=17');
  const source = { id: 17, windowId: 1, title: 'Original checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  const nextSource = { ...source, title: 'New document', url: 'https://example.test/new-document' } as chrome.tabs.Tab;
  const get = vi.fn().mockResolvedValue(source);
  chrome.tabs.get = get;
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  vi.mocked(chrome.tabs.query).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c84-bound-review-' + sourceEvent + attention })); });
  await click('.scan-button');
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(chrome.scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 17 }, files: ['contentScript.js'], injectImmediately: true });
  await click('.safe-button');
  const review = document.querySelector<HTMLElement>('#change-review')!;
  const optionalChoice = review.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!;
  expect(review.hidden).toBe(false);
  expect(optionalChoice.checked).toBe(false);
  // Focus the existing optional choice without selecting it or applying anything.
  await act(async () => { optionalChoice.focus(); });
  expect(document.activeElement).toBe(optionalChoice);
  expect(optionalChoice.checked).toBe(false);
  const help = document.querySelector<HTMLElement>('.how-to-help > summary')!;

  let finishLookup!: (tab: chrome.tabs.Tab) => void;
  let failLookup!: (error: Error) => void;
  const lookup = new Promise<chrome.tabs.Tab>((resolve, reject) => { finishLookup = resolve; failLookup = reject; });
  get.mockClear();
  get.mockReturnValueOnce(lookup);
  const removed = vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0];
  const updated = vi.mocked(chrome.tabs.onUpdated.addListener).mock.calls.at(-1)![0];
  await act(async () => {
    if (sourceEvent === 'closed') removed(17, { windowId: 1, isWindowClosing: false });
    else updated(17, { status: 'loading', url: nextSource.url }, source);
  });
  // Source authority disappears before the asynchronous lookup completes.
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith(17);
  expect(review.isConnected).toBe(false);
  expect(optionalChoice.isConnected).toBe(false);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('#change-review')).toBeNull();
  expect(document.querySelector('.apply-button')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(chrome.tabs.query).not.toHaveBeenCalled();

  if (attention === 'moved to help') {
    await act(async () => { help.focus(); });
    expect(document.activeElement).toBe(help);
  }
  // Do not force focus to body: allow the test DOM to handle the removed node.
  await act(async () => {
    if (sourceEvent === 'closed') failLookup(new Error('No tab with id: 17'));
    else finishLookup(nextSource);
  });

  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  let expectedRecovery: HTMLElement;
  if (sourceEvent === 'closed') {
    const retry = document.querySelector<HTMLButtonElement>('.retry-page')!;
    expect(retry).not.toBeNull();
    expect(document.querySelector('.error p')?.textContent).toBe('ClearView could not reach the original page. If it is still open, select Try finding page again. If you closed it, open a webpage and select the ClearView toolbar icon.');
    expect(scan.disabled).toBe(true);
    expectedRecovery = retry;
  } else {
    expect(document.querySelector('.page-context strong')?.textContent).toBe('New document');
    expect(document.querySelector('.error')).toBeNull();
    expect(scan.disabled).toBe(false);
    expect(scan.textContent).toBe('Scan this page');
    expectedRecovery = scan;
  }
  expect(document.activeElement).toBe(attention === 'moved to help' ? help : expectedRecovery);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('#change-review')).toBeNull();
  expect(document.querySelector('.apply-button')).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
  // Only the explicit setup Scan is allowed. No automatic rescan or source action.
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
});

async function c84PendingSourceClosure(foreground = true) {
  // Unit-model assumptions only; native focus and input delivery need a separate run.
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  window.history.replaceState(null, '', '/?targetTabId=17');
  const source = { id: 17, windowId: 1, title: 'Original checkout', url: 'https://example.test/checkout' } as chrome.tabs.Tab;
  const get = vi.fn().mockResolvedValue(source);
  chrome.tabs.get = get;
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  vi.mocked(chrome.tabs.query).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c84-cancellation-guard' })); });
  await click('.scan-button');
  await click('.safe-button');
  const choice = document.querySelector<HTMLInputElement>('#change-review [data-rule="DP-001"] input')!;
  await act(async () => { choice.focus(); });
  expect(document.activeElement).toBe(choice);
  expect(choice.checked).toBe(false);
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  const help = document.querySelector<HTMLElement>('.how-to-help > summary')!;
  let rejectLookup!: (error: Error) => void;
  let resolveLookup!: (tab: chrome.tabs.Tab) => void;
  const lookup = new Promise<chrome.tabs.Tab>((resolve, reject) => { resolveLookup = resolve; rejectLookup = reject; });
  get.mockClear();
  get.mockReturnValueOnce(lookup);
  hasFocus.mockReturnValue(foreground);
  const removed = vi.mocked(chrome.tabs.onRemoved.addListener).mock.calls.at(-1)![0];
  await act(async () => { removed(17, { windowId: 1, isWindowClosing: false }); });
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith(17);
  expect(choice.isConnected).toBe(false);
  expect(document.querySelector('#change-review')).toBeNull();
  expect(document.querySelector('.apply-button')).toBeNull();
  expect(document.querySelector('.retry-page')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  return { source, get, help, hasFocus, hidden, rejectLookup, resolveLookup };
}

it.each(['window blur', 'hidden', 'nonzero wheel', 'scroll key', 'Tab', 'outside pointer', 'other tab'] as const)(
  'C84 source closure cancels deferred recovery after %s', async movement => {
    const pending = await c84PendingSourceClosure();
    const focusedAfterRemoval = document.activeElement;
    await act(async () => {
      if (movement === 'window blur') {
        pending.hasFocus.mockReturnValue(false);
        window.dispatchEvent(new Event('blur'));
        pending.hasFocus.mockReturnValue(true);
      } else if (movement === 'hidden') {
        pending.hidden.mockReturnValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        pending.hidden.mockReturnValue(false);
      } else if (movement === 'nonzero wheel') {
        document.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }));
      } else if (movement === 'scroll key' || movement === 'Tab') {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: movement === 'scroll key' ? 'PageDown' : 'Tab', bubbles: true }));
      } else if (movement === 'outside pointer') {
        pending.help.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      } else {
        const activated = vi.mocked(chrome.tabs.onActivated.addListener).mock.calls.at(-1)![0];
        activated({ tabId: 99, windowId: 1 });
      }
    });
    await act(async () => { pending.rejectLookup(new Error('No tab with id: 17')); });
    expect(document.querySelector('.retry-page')).not.toBeNull();
    expect(document.activeElement).toBe(focusedAfterRemoval);
    expect(document.activeElement).not.toBe(document.querySelector('.retry-page'));
    expect(document.querySelector('#summary-title')).toBeNull();
    expect(document.querySelector('.apply-button')).toBeNull();
    expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
    expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
    expect(pending.get).toHaveBeenCalledTimes(1);
    expect(chrome.tabs.query).not.toHaveBeenCalled();
  }
);

it('C84 source closure ignores a zero-delta wheel while recovery is pending', async () => {
  const pending = await c84PendingSourceClosure();
  await act(async () => { document.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 0, deltaZ: 0, bubbles: true })); });
  await act(async () => { pending.rejectLookup(new Error('No tab with id: 17')); });
  expect(document.activeElement).toBe(document.querySelector('.retry-page'));
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
});

it('C84 source closure does not acquire recovery intent from an unfocused inspector', async () => {
  const pending = await c84PendingSourceClosure(false);
  const focusedAfterRemoval = document.activeElement;
  pending.hasFocus.mockReturnValue(true);
  await act(async () => { pending.rejectLookup(new Error('No tab with id: 17')); });
  expect(document.querySelector('.retry-page')).not.toBeNull();
  expect(document.activeElement).toBe(focusedAfterRemoval);
  expect(document.activeElement).not.toBe(document.querySelector('.retry-page'));
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
});

it('C84 source closure delivers owned recovery after lookup timeout and ignores its late success', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const pending = await c84PendingSourceClosure();
  // The intermediate null tab/error render must not consume the recovery intent.
  expect(document.querySelector('.retry-page')).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(15001); });
  const retry = document.querySelector<HTMLButtonElement>('.retry-page')!;
  expect(retry).not.toBeNull();
  expect(document.activeElement).toBe(retry);
  await act(async () => { pending.resolveLookup(pending.source); });
  expect(document.activeElement).toBe(retry);
  expect(document.querySelector<HTMLButtonElement>('.scan-button')!.disabled).toBe(true);
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(pending.get).toHaveBeenCalledTimes(1);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
});

it('C86 disabled Scan labels pending and closed-source states without changing Retry authority', async () => {
  const pending = await c84PendingSourceClosure();
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  try {
    expect(scan.disabled).toBe(true);
    expect(scan.textContent).toBe('Scan unavailable');
    expect(scan.getAttribute('aria-label')).toBeNull();
    expect(scan.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    await click('.scan-button');
    expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
    expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => { pending.rejectLookup(new Error('No tab with id: 17')); });
  }
  const retry = document.querySelector<HTMLButtonElement>('.retry-page')!;
  expect(scan.textContent).toBe('Scan unavailable');
  expect(scan.disabled).toBe(true);
  expect(retry.textContent).toBe('Try finding page again');
  expect(document.activeElement).toBe(retry);
  pending.get.mockRejectedValueOnce(new Error('No tab with id: 17'));
  await click('.retry-page');
  expect(pending.get).toHaveBeenCalledTimes(2);
  expect(pending.get.mock.calls.every(([id]) => id === 17)).toBe(true);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
  expect(retry.isConnected).toBe(false);
  const currentRetry = document.querySelector<HTMLButtonElement>('.retry-page')!;
  expect(currentRetry).not.toBeNull();
  expect(currentRetry.isConnected).toBe(true);
  expect(currentRetry.disabled).toBe(false);
  expect(currentRetry.textContent).toBe('Try finding page again');
  expect(document.activeElement).toBe(currentRetry);
  expect(scan.textContent).toBe('Scan unavailable');
  expect(scan.disabled).toBe(true);
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
});

it('C86 disabled Scan preserves ready, busy and rescan labels in active, bound and popup modes', async () => {
  for (const mode of ['active', 'bound', 'popup'] as const) {
    const bound = mode !== 'active';
    window.history.replaceState(null, '', bound ? '/?targetTabId=17' + (mode === 'popup' ? '&presentation=popup' : '') : '/');
    chrome.tabs.get = vi.fn().mockResolvedValue({ id: 17, windowId: 1, title: 'Checkout', url: 'https://example.test/checkout' });
    sendMessage.mockClear();
    vi.mocked(chrome.scripting.executeScript).mockClear();
    await act(async () => { root.render(createElement(SidePanelApp, { key: 'c86-labels-' + mode })); });
    const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
    const readyLabel = bound ? 'Scan this page' : 'Scan active tab';
    expect(scan.disabled).toBe(false);
    expect(scan.textContent).toBe(readyLabel);
    expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe(readyLabel + '.');
    expect(sendMessage).not.toHaveBeenCalled();
    expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
    let finishScan!: (value: GuardResponse) => void;
    sendMessage.mockImplementationOnce(() => new Promise<GuardResponse>(resolve => { finishScan = resolve; }));
    await click('.scan-button');
    try {
      expect(scan.disabled).toBe(true);
      expect(scan.textContent).toBe('Checking this page…');
      expect(document.querySelector('.how-to-help li:first-child')?.textContent).toBe('Checking this page… Wait for the result before starting another scan.');
      await click('.scan-button');
      expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[bound ? 17 : 1, 'scan']]);
    } finally {
      await act(async () => { finishScan(response()); });
    }
    expect(scan.disabled).toBe(false);
    expect(scan.textContent).toBe('Scan this page again');
    expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe('Scan this page again.');
    expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
    await click('.safe-button');
    expect(document.querySelector<HTMLInputElement>('#change-review [data-rule="DP-001"] input')?.checked).toBe(false);
    expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[bound ? 17 : 1, 'scan']]);
  }
});

it('C86 disabled Scan does not take later Help attention when source lookup fails', async () => {
  const pending = await c84PendingSourceClosure();
  await act(async () => { pending.help.focus(); });
  expect(document.activeElement).toBe(pending.help);
  await act(async () => { pending.rejectLookup(new Error('No tab with id: 17')); });
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  expect(scan.disabled).toBe(true);
  expect(scan.textContent).toBe('Scan unavailable');
  expect(document.querySelector('.how-to-help > summary')).toBe(pending.help);
  expect(document.activeElement).toBe(pending.help);
  expect(document.querySelector('.retry-page')?.textContent).toBe('Try finding page again');
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
});

it('C86 disabled Scan restores its bound ready label after explicit transient Retry without auto-scanning', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  window.history.replaceState(null, '', '/?targetTabId=17');
  const source = { id: 17, windowId: 1, title: 'Checkout', url: 'https://example.test/checkout' };
  const get = vi.fn().mockRejectedValueOnce(new Error('Temporary lookup failure')).mockResolvedValue(source);
  chrome.tabs.get = get;
  sendMessage.mockClear();
  vi.mocked(chrome.scripting.executeScript).mockClear();
  vi.mocked(chrome.tabs.query).mockClear();
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'c86-transient-retry' })); });
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  expect(scan.disabled).toBe(true);
  expect(scan.textContent).toBe('Scan unavailable');
  expect(document.querySelector('.retry-page')?.textContent).toBe('Try finding page again');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await act(async () => { document.querySelector<HTMLButtonElement>('.retry-page')!.focus(); });
  await click('.retry-page');
  expect(get).toHaveBeenCalledTimes(2);
  expect(get.mock.calls.every(([id]) => id === 17)).toBe(true);
  expect(chrome.tabs.query).not.toHaveBeenCalled();
  expect(scan.disabled).toBe(false);
  expect(scan.textContent).toBe('Scan this page');
  expect(document.activeElement).toBe(scan);
  expect(document.querySelector('.retry-page')).toBeNull();
  expect(document.querySelector('.how-to-help li:first-child strong')?.textContent).toBe('Scan this page.');
  expect(sendMessage).not.toHaveBeenCalled();
  expect(chrome.scripting.executeScript).not.toHaveBeenCalled();
  await click('.scan-button');
  expect(sendMessage.mock.calls.map(([id, request]) => [id, request.action])).toEqual([[17, 'scan']]);
  expect(chrome.scripting.executeScript).toHaveBeenCalledTimes(1);
});
