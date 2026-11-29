import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument } from '@clearview/analyzer';
import type { AuditReport } from '@clearview/analyzer';
import { parseAuditExport } from '@clearview/reporting';
import { SidePanelApp } from '../src/sidepanel/SidePanelApp';
import type { GuardRequest, GuardResponse } from '../src/protocol';
let root: Root;
let report: AuditReport;
let sendMessage: ReturnType<typeof vi.fn>;
let failedApply = false;
let selectedMonthlyOptionIds: string[] = [];
let removedMonthlyOptionIds: string[] = [];
const response = (): GuardResponse => ({ ok: true, documentToken: 'document-1', reportId: 'report-1', url: 'https://example.test/checkout', title: 'Checkout', report, selectedMonthlyOptionIds, removedMonthlyOptionIds });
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
  vi.stubGlobal('chrome', { tabs: { query: vi.fn(async () => [{ id: 1, url: 'https://example.test/checkout', title: 'Checkout' }]), sendMessage, onActivated: event(), onUpdated: event(), onRemoved: event() }, scripting: { executeScript: vi.fn(async () => []) } });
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
});
async function click(selector: string) { await act(async () => { (document.querySelector(selector) as HTMLElement).click(); }); }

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
  expect(document.querySelector<HTMLButtonElement>('.safe-button')!.disabled).toBe(true);
  expect(document.querySelector<HTMLButtonElement>('.apply-button')!.disabled).toBe(true);
  expect(document.querySelector<HTMLElement>('#change-review')!.hidden).toBe(false);
  expect(document.querySelector('.scan-button')!.textContent).toContain('Rescan changed page');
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

it('shows the plain-language summary and keeps technical references collapsed', () => {
  expect(document.querySelector('h1')?.textContent).toBe('ClearView Assistant');
  expect(document.querySelector('#summary-title')?.textContent).toMatch(/potential money traps and \d+ accessibility barriers/);
  expect(document.querySelector('.safe-button')?.textContent).toBe('Review Suggested Changes');
  expect(document.querySelector('#receipt-title')?.textContent).toBe('Charges We Could Identify');
  expect(document.querySelector('.receipt-scope')?.textContent).toContain('not a verified bill');
  const references = [...document.querySelectorAll<HTMLDetailsElement>('.technical-reference')];
  expect(references.length).toBeGreaterThan(0);
  expect(references.every(reference => !reference.open)).toBe(true);
  expect(references[0].querySelector('summary')?.textContent).toBe('Rule ID & WCAG Reference');
  expect(document.querySelector<HTMLDetailsElement>('.score-details')?.open).toBe(false);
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

it('shows selected and removed extra amounts only when the content response verifies their identities', async () => {
  expect(document.querySelector('.extra-summary')).toBeNull();
  const extra = report.financialCommitments.find(item => item.cadence === 'monthly')!;
  selectedMonthlyOptionIds = [extra.id];
  await click('.scan-button');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('$29.00/month in currently selected extras');
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 }, financialCommitments: report.financialCommitments.map(item => item.id === extra.id ? { ...item, includedInTotals: false, isPreselected: false, exclusionReason: 'Option is not selected or is only suggested.' } : item), summary: { ...report.summary, totalRecurringMonthly: 0 } };
  selectedMonthlyOptionIds = [];
  await click('.scan-button');
  expect(document.querySelector('.extra-summary')).toBeNull();
  expect(document.querySelector('.receipt s')).toBeNull();
  removedMonthlyOptionIds = [extra.id];
  await click('.scan-button');
  expect(document.querySelector('#summary-title')?.textContent).toBe('Your selected changes are applied');
  expect(document.querySelector('.safe-button')?.textContent).toBe('Restore Original Page');
  expect(document.querySelector('.extra-summary')?.textContent).toContain('selected monthly extras removed from this page');
  expect(document.querySelector('.removed-extras s')?.textContent).toBe(extra.amountText);
  expect(document.querySelector('.removed-extras')?.closest('details')).toBeNull();
});

it('explains the first step and distinguishes selected proposals from applied changes', async () => {
  expect(document.querySelector('.first-step')?.textContent).toContain('Start here');
  expect(document.querySelector('.first-step')?.textContent).toContain('No page changes');
  sendMessage.mockClear();
  await click('.safe-button');
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('Nothing applied yet');
  expect(document.querySelector('.selection-explanation')?.textContent).toContain('Apply Selected Changes');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-outcome')?.textContent).toContain('screen readers');
  expect(document.querySelector('[data-rule="WCAG-3.3.2"] .repair-outcome')?.textContent).toContain('visible label may stay the same');
  expect(document.querySelector<HTMLInputElement>('[data-rule="DP-001"] input')?.checked).toBe(false);
  expect(sendMessage).not.toHaveBeenCalled();
});

it('keeps a locate-only confirmation beside the source until the report changes', async () => {
  expect(document.querySelector('.locate-help')?.textContent).toContain('does not remove a fee');
  await click('.receipt .source-link');
  expect((sendMessage.mock.calls.at(-1)![1] as GuardRequest).action).toBe('locate');
  const confirmation = document.querySelector('.receipt .source-location-confirmation');
  expect(confirmation?.textContent).toContain('Source located');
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

it('gives concrete checkout checks and nonvisual repair expectations without promising a payment change', async () => {
  expect(document.querySelector('.receipt-scope')?.textContent).toContain('final checkout or payment summary');
  expect(document.querySelector('.receipt-scope')?.textContent).toContain('amount due now and each recurring charge');
  report = { ...report, safeModeActive: true, repairState: 'active', repairSummary: { applied: 1, nodes: 1, skipped: 0, conflicted: 0 } };
  await click('.scan-button');
  expect(document.querySelector('.nonvisual-outcome')?.textContent).toContain('may not change visible text');
  expect(document.querySelector('.nonvisual-outcome')?.textContent).toContain('Use Tab to check');
  expect(document.querySelector('.nonvisual-outcome')?.textContent).not.toMatch(/Enter|Space/);
});
