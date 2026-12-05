// Model contentScript.ts advancing its accepted report before delivering a reply.
// These unit checks do not establish native browser behavior.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument, type AuditReport } from '@clearview/analyzer';
import { SidePanelApp } from '../src/sidepanel/SidePanelApp';
import type { GuardRequest, GuardResponse } from '../src/protocol';

let root: Root;
let acceptedReport: AuditReport;
let acceptedReportId: string;
type ScanFailure = 'transport' | 'confirmation' | 'different tab' | 'invalid response' | 'incomplete report' | 'negative reply';
let scanFailure: ScanFailure | null;
let requests: GuardRequest[];
const url = 'https://example.test/checkout';

function reportFor(amount: number): AuditReport {
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = `<label><input type="checkbox" checked> Monthly membership $${amount}/mo</label><input placeholder="Account number">`;
  document.body.append(source);
  const report = scanDocument(source);
  source.remove();
  return report;
}

function reply(): GuardResponse {
  return { ok: true, documentToken: 'same-document', reportId: acceptedReportId, url, title: 'Checkout', report: acceptedReport,
    selectedMonthlyOptionIds: acceptedReport.financialCommitments.filter(item => item.cadence === 'monthly').map(item => item.id),
    removedMonthlyOptionIds: [] };
}

async function click(selector: string) {
  await act(async () => { document.querySelector<HTMLElement>(selector)!.click(); });
}

beforeEach(async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  acceptedReport = reportFor(29);
  acceptedReportId = 'review-one';
  scanFailure = null;
  requests = [];
  const event = () => ({ addListener: vi.fn(), removeListener: vi.fn() });
  const sendMessage = vi.fn(async (_id: number, message: GuardRequest): Promise<GuardResponse> => {
    requests.push(message);
    if (message.action === 'scan' && scanFailure) {
      acceptedReport = reportFor(49);
      acceptedReportId = 'review-two';
      if (scanFailure === 'transport') throw new Error('The message port closed before a response was received.');
      if (scanFailure === 'invalid response') return undefined as unknown as GuardResponse;
      if (scanFailure === 'incomplete report') return { ...reply(), report: {} } as GuardResponse;
      if (scanFailure === 'negative reply') return { ok: false, error: 'The page could not be inspected.' };
    }
    if (message.action === 'apply' && message.reportId !== acceptedReportId) {
      return { ok: false, code: 'STALE_REPORT', error: 'The page changed after this review. Scan page again.' };
    }
    return reply();
  });
  vi.stubGlobal('chrome', { tabs: { query: vi.fn(async () => [{ id: 1, windowId: 1, url, title: 'Checkout' }]),
    sendMessage, onActivated: event(), onUpdated: event(), onRemoved: event() },
    scripting: { executeScript: vi.fn(async () => []) } });
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => { root.render(createElement(SidePanelApp)); });
  await click('.scan-button');
  await click('.safe-button');
  await click('[data-rule="DP-001"] input');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(true);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(['transport', 'confirmation', 'different tab', 'invalid response', 'incomplete report', 'negative reply'] as const)(
  'C240 makes a dispatched Scan historical after %s and requires fresh financial consent', async failure => {
  scanFailure = failure;
  const page = { id: 1, windowId: 1, url, title: 'Checkout' } as chrome.tabs.Tab;
  if (failure === 'confirmation' || failure === 'different tab') {
    vi.mocked(chrome.tabs.query).mockResolvedValueOnce([page]);
    if (failure === 'confirmation') vi.mocked(chrome.tabs.query).mockRejectedValueOnce(new Error('Confirmation lookup failed.'));
    else vi.mocked(chrome.tabs.query).mockResolvedValueOnce([{ ...page, id: 2 }]);
  }
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  expect(acceptedReportId).toBe('review-two');
  expect(document.querySelector('.error')!.textContent).toContain('ClearView could not confirm the scan.');
  expect(document.querySelector('.notice')!.textContent).not.toContain('Scan complete');
  expect(document.querySelector('#summary-title')!.textContent).toBe('Previous scan — rescan needed');
  expect(document.querySelector('#receipt-title')!.textContent).toBe('Last-Scanned Amounts');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(true);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.matches(':disabled')).toBe(true);
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(true);
  expect(document.querySelector<HTMLButtonElement>('.source-link')!.disabled).toBe(true);
  expect(document.querySelector('.extra-summary')!.textContent).toContain('$29.00/month');
  expect(document.querySelector('.extra-summary')!.textContent).toContain('extras recorded as selected at the last scan');
  const recovery = document.querySelector<HTMLButtonElement>('.recovery-scan')!;
  expect(recovery.disabled).toBe(false);
  if (failure === 'different tab') expect(document.activeElement).not.toBe(recovery);
  else expect(document.activeElement).toBe(recovery);
  await click('.apply-button');
  expect(requests.map(request => request.action)).toEqual(['scan', 'scan']);
  scanFailure = null;
  await click('.recovery-scan');
  expect(requests.map(request => request.action)).toEqual(['scan', 'scan', 'scan']);
  expect(document.querySelector('.error')).toBeNull();
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector('.extra-summary')!.textContent).toContain('$49.00/month');
  expect(document.querySelector('#change-review')!.hasAttribute('hidden')).toBe(true);
  await click('.safe-button');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(false);
  await click('.apply-button');
  const sent = requests.at(-1)!;
  expect(sent.action).toBe('apply');
  expect(sent.reportId).toBe('review-two');
  expect(sent.findingIds).not.toContain(acceptedReport.findings.find(item => item.ruleId === 'DP-001')!.id);
});

it.each(['lookup', 'injection'] as const)('C240 preserves a reviewed choice after a known pre-dispatch %s failure', async failure => {
  if (failure === 'lookup') vi.mocked(chrome.tabs.query).mockRejectedValueOnce(new Error('Page lookup failed.'));
  else vi.mocked(chrome.scripting.executeScript).mockRejectedValueOnce(new Error('Page injection failed.'));
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  expect(requests.map(request => request.action)).toEqual(['scan']);
  expect(acceptedReportId).toBe('review-one');
  expect(document.querySelector('.error')).not.toBeNull();
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(false);
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')!.checked).toBe(true);
  expect(document.activeElement).toBe(scan);
  await click('.apply-button');
  expect(requests.at(-1)!.reportId).toBe('review-one');
  expect(requests.at(-1)!.findingIds).toContain(acceptedReport.findings.find(item => item.ruleId === 'DP-001')!.id);
});

it('C240 makes retained repair history historical and disables Restore after an uncertain rescan', async () => {
  acceptedReport = { ...acceptedReport, safeModeActive: true, repairState: 'active',
    repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  vi.mocked(chrome.tabs.sendMessage).mockImplementationOnce(async (_id, message: GuardRequest) => {
    requests.push(message);
    return { ...reply(), operation: { action: 'apply', applied: 1, appliedNodes: 1, skipped: 0, conflicted: 0 } };
  });
  await click('.apply-button');
  expect(document.querySelector('.safe-button')!.textContent).toBe('Restore Original Page');
  scanFailure = 'transport';
  await click('.scan-button');
  expect(document.querySelector('.safe-button')).toBeNull();
  expect(document.querySelector('.operation-result')!.textContent).toContain('Previous operation.');
  expect(document.querySelector('.summary-card')!.textContent).toContain('Last scan recorded 1 repaired page item. Their current state is unknown.');
  expect(requests.map(request => request.action)).toEqual(['scan', 'apply', 'scan']);
  scanFailure = null;
  await click('.recovery-scan');
  expect(document.querySelector('.operation-result')).toBeNull();
  expect(document.querySelector('.safe-button')!.textContent).toBe('Review Suggested Changes');
});

it('C240 keeps a lost first Scan retryable without inventing previous report content', async () => {
  await act(async () => { root.render(createElement(SidePanelApp, { key: 'first-scan' })); });
  scanFailure = 'transport';
  const scan = document.querySelector<HTMLButtonElement>('.scan-button')!;
  scan.focus();
  await click('.scan-button');
  expect(document.querySelector('.error')!.textContent).toContain('Any previous results may be out of date.');
  expect(document.querySelector('#summary-title')).toBeNull();
  expect(document.querySelector('#change-review')).toBeNull();
  expect(document.querySelector('.recovery-scan')).toBeNull();
  expect(scan.disabled).toBe(false);
  expect(document.activeElement).toBe(scan);
});
