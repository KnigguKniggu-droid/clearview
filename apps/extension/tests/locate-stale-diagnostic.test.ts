import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditReport } from '@clearview/analyzer';
import type { GuardRequest, GuardResponse } from '../src/protocol';

type Listener = (message: unknown, sender: { id: string }, reply: (response: GuardResponse) => void) => boolean;
type Success = Extract<GuardResponse, { ok: true }>;
const extensionId = 'clearview-stale-diagnostic-test';
const privateMarker = 'SYNTHETIC_PRIVATE_DIAGNOSTIC_VALUE';
let listener: Listener;
let analyzer: typeof import('@clearview/analyzer');
let reports: AuditReport[];
let events: string[];
let controller: AbortController;
let reaction: (() => void) | undefined;
let nextTag = 0;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  window.history.replaceState(null, '', '/diagnostic-fixture');
  const tag = `cv-stale-diagnostic-${nextTag++}`;
  customElements.define(tag, class extends HTMLElement {
    static observedAttributes = ['style'];
    attributeChangedCallback() {
      if (!reaction || !this.style.outline) return;
      const callback = reaction; reaction = undefined; callback();
    }
  });
  document.body.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  document.body.innerHTML = `<form action="/original-order"><label><input id="choice" type="checkbox" checked>Optional membership <${tag} id="price">$29.99/mo</${tag}></label></form>`
    + `<${tag} id="control" role="button" tabindex="2"><img alt="Synthetic private control name"></${tag}>`
    + '<p id="contrast" style="color:#888;background-color:#fff;font-size:16px;font-weight:400">Unrelated text</p>'
    + '<label for="private">Private fixture field</label><input id="private" type="password">'
    + '<p data-countdown>Offer ends in 09:00</p>';
  document.querySelector<HTMLInputElement>('#private')!.value = privateMarker;
  reports = []; events = []; reaction = undefined;
  controller = new AbortController();
  for (const event of ['input', 'change', 'submit']) document.addEventListener(event, () => events.push(event), { signal: controller.signal });
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  vi.stubGlobal('chrome', { runtime: { id: extensionId, onMessage: { addListener: (value: Listener) => { listener = value; } } } });
  analyzer = await import('@clearview/analyzer');
  const scan = analyzer.scanDocument;
  vi.spyOn(analyzer, 'scanDocument').mockImplementation((...args) => {
    const report = scan(...args); reports.push(report); return report;
  });
  vi.spyOn(analyzer, 'highlightElement'); // Real analyzer and real highlight; no fabricated reports.
  await import('../src/contentScript');
});

afterEach(() => {
  reaction = undefined;
  vi.runOnlyPendingTimers();
  controller.abort();
  vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  document.body.replaceChildren(); document.body.removeAttribute('style');
  window.history.replaceState(null, '', '/');
});

function request(message: GuardRequest): Promise<GuardResponse> {
  return new Promise(resolve => listener(message, { id: extensionId }, resolve));
}
function success(value: GuardResponse): Success {
  expect(value.ok).toBe(true);
  if (!value.ok) throw new Error(value.error);
  return value;
}
async function scan() { return success(await request({ source: 'clearview-panel', action: 'scan' })); }
function locate(current: Success, target = document.querySelector<HTMLElement>('#price')!) {
  return request({ source: 'clearview-panel', action: 'locate', reportId: current.reportId, documentToken: current.documentToken, clearviewId: target.dataset.clearviewId });
}
function diagnostic(response: GuardResponse, phase: string, category: string) {
  expect(response).toEqual({ ok: false, code: 'STALE_REPORT',
    error: category === 'report-identity'
      ? 'This report does not match the latest scan. Scan this page again before locating a source or using these results.'
      : 'The page changed after this scan. Scan page again before locating a source or using these results.',
    locateStale: { phase, category } });
  expect(response).not.toHaveProperty('report');
  expect(JSON.stringify(response)).not.toContain(privateMarker);
  expect(JSON.stringify(response)).not.toContain('Synthetic private control name');
  expect(JSON.stringify(response)).not.toContain(location.href);
  expect(JSON.stringify(response)).not.toContain('$29.99');
}
function choiceState() {
  return { checked: document.querySelector<HTMLInputElement>('#choice')!.checked,
    privateValue: document.querySelector<HTMLInputElement>('#private')!.value, events: [...events] };
}
async function applied() {
  const original = await scan();
  const pending = request({ source: 'clearview-panel', action: 'apply', documentToken: original.documentToken,
    reportId: original.reportId, findingIds: original.report.findings.filter(finding => finding.ruleId === 'DP-001').map(finding => finding.id) });
  await vi.advanceTimersByTimeAsync(80);
  const current = success(await pending);
  expect(current.report.repairState).toBe('active');
  expect(current.report.summary.totalRecurringMonthly).toBe(0);
  return current;
}

describe('coarse Locate stale diagnostics from the actual listener', () => {
  it.each([false, true])('keeps unchanged and nonrepairable countdown Locate unchanged (countdown=%s)', async countdown => {
    const current = await scan(); const target = document.querySelector<HTMLElement>('#price')!;
    expect(current.report.findings.some(finding => finding.ruleId === 'DP-004' && !finding.isAutoRepairable)).toBe(true);
    if (countdown) document.querySelector('[data-countdown]')!.textContent = 'Offer ends in 08:59';
    const before = choiceState(), markup = document.body.innerHTML;
    const located = success(await locate(current));
    expect(reports).toHaveLength(3);
    expect(located).not.toHaveProperty('locateStale');
    expect(located.report).toBe(current.report);
    expect(located.reportId).toBe(current.reportId);
    expect(located.selectedMonthlyOptionIds).toEqual(current.selectedMonthlyOptionIds);
    expect(located.removedMonthlyOptionIds).toEqual(current.removedMonthlyOptionIds);
    expect(analyzer.highlightElement).toHaveBeenCalledOnce();
    expect(target.style.outline).toContain('3px');
    vi.advanceTimersByTime(1500);
    expect(document.body.innerHTML).toBe(markup);
    expect(choiceState()).toEqual(before);
  });

  it('keeps document-token precedence, then classifies old report identity without scanning even when source and URL also change', async () => {
    const a = await scan(), b = await scan();
    const control = document.querySelector<HTMLElement>('#control')!;
    control.querySelector('img')!.alt = 'Changed private control';
    window.history.pushState(null, '', '/different-url');
    const before = choiceState();
    const wrongDocument = await request({ source: 'clearview-panel', action: 'locate', documentToken: 'wrong-document', reportId: a.reportId, clearviewId: control.dataset.clearviewId });
    expect(wrongDocument).toMatchObject({ ok: false, code: 'PAGE_CHANGED' });
    expect(wrongDocument).not.toHaveProperty('locateStale');
    diagnostic(await locate(a, control), 'before-highlight', 'report-identity');
    expect(a.reportId).not.toBe(b.reportId); expect(reports).toHaveLength(2);
    expect(analyzer.highlightElement).not.toHaveBeenCalled(); expect(choiceState()).toEqual(before);
  });

  it.each(['name', 'replacement', 'url'] as const)('preserves the first short circuit for %s without a preflight scan', async change => {
    const current = await scan(); let target = document.querySelector<HTMLElement>('#control')!;
    if (change === 'name') target.querySelector('img')!.alt = 'Changed private name';
    if (change === 'replacement') { const replacement = target.cloneNode(true) as HTMLElement; target.replaceWith(replacement); target = replacement; }
    window.history.pushState(null, '', '/changed-url'); // Source binding must win over URL when both differ.
    const before = choiceState(), markup = document.body.innerHTML;
    diagnostic(await locate(current, target), 'before-highlight', change === 'url' ? 'url' : 'source-binding');
    expect(reports).toHaveLength(1); expect(analyzer.highlightElement).not.toHaveBeenCalled();
    expect(document.body.innerHTML).toBe(markup); expect(choiceState()).toEqual(before);
  });

  it.each(['before-highlight', 'after-highlight'] as const)('classifies automatic evidence before price evidence at %s without adopting it', async phase => {
    const current = await scan(); const accepted = JSON.stringify(current);
    const change = () => { document.querySelector<HTMLElement>('#contrast')!.style.color = '#999'; document.querySelector('#price')!.textContent = '$59.99/mo'; };
    if (phase === 'before-highlight') change(); else reaction = change;
    const before = choiceState();
    diagnostic(await locate(current), phase, 'automatic-evidence');
    expect(reports).toHaveLength(phase === 'before-highlight' ? 2 : 3);
    expect(analyzer.highlightElement).toHaveBeenCalledTimes(phase === 'before-highlight' ? 0 : 1);
    expect(reports.at(-1)!.findings.find(finding => finding.ruleId === 'WCAG-1.4.3')!.evidenceText)
      .not.toBe(current.report.findings.find(finding => finding.ruleId === 'WCAG-1.4.3')!.evidenceText);
    expect(reports.at(-1)!.financialCommitments).not.toEqual(current.report.financialCommitments);
    expect(JSON.stringify(current)).toBe(accepted); expect(choiceState()).toEqual(before);
  });

  it.each(['price-evidence', 'repair-state'] as const)('classifies %s with a real repair snapshot and preserves Restore', async category => {
    const current = await applied(); const accepted = JSON.stringify(current);
    document.querySelector('form')!.action = '/changed-form';
    if (category === 'price-evidence') document.querySelector('#price')!.textContent = '$59.99/mo';
    const count = reports.length, before = choiceState();
    diagnostic(await locate(current), 'before-highlight', category);
    expect(reports).toHaveLength(count + 1); expect(analyzer.highlightElement).not.toHaveBeenCalled();
    expect(reports.at(-1)!.repairState).not.toBe(current.report.repairState);
    if (category === 'repair-state') expect(reports.at(-1)!.financialCommitments).toEqual(current.report.financialCommitments);
    expect(JSON.stringify(current)).toBe(accepted); expect(choiceState()).toEqual(before);
    const fresh = await scan();
    expect(fresh.reportId).not.toBe(current.reportId); expect(fresh.removedMonthlyOptionIds).toEqual([]);
    const pending = request({ source: 'clearview-panel', action: 'revert', documentToken: fresh.documentToken });
    await vi.advanceTimersByTimeAsync(80);
    const restored = success(await pending);
    expect(restored.operation).toMatchObject({ action: 'revert', conflicted: 1 });
    expect(document.querySelector('form')!.getAttribute('action')).toBe('/changed-form');
    expect(choiceState()).toEqual(before);
  });

  it.each(['source-binding', 'url'] as const)('uses the after-highlight %s short circuit without another scan', async category => {
    const current = await scan(); const target = document.querySelector<HTMLElement>('#control')!;
    const before = choiceState();
    reaction = () => {
      if (category === 'source-binding') target.querySelector('img')!.alt = 'Changed private name';
      window.history.pushState(null, '', '/highlight-url');
    };
    diagnostic(await locate(current, target), 'after-highlight', category);
    expect(reports).toHaveLength(2); expect(analyzer.highlightElement).toHaveBeenCalledOnce();
    expect(reaction).toBeUndefined(); expect(choiceState()).toEqual(before);
  });

  it('keeps the original refusal if optional diagnostic enrichment fails', async () => {
    const current = await scan(), accepted = JSON.stringify(current);
    document.querySelector('#price')!.textContent = '$59.99/mo';
    const before = choiceState(), originalParse = JSON.parse;
    let enrichmentAttempts = 0;
    const parse = vi.spyOn(JSON, 'parse').mockImplementation((text, reviver) => {
      if (typeof text === 'string' && text.startsWith('{"evidence":')) {
        enrichmentAttempts += 1; throw new Error('Synthetic diagnostic parser failure');
      }
      return originalParse(text, reviver);
    });
    try {
      expect(await locate(current)).toEqual({ ok: false, code: 'STALE_REPORT',
        error: 'The page changed after this scan. Scan page again before locating a source or using these results.' });
    } finally { parse.mockRestore(); }
    expect(enrichmentAttempts).toBe(1); expect(reports).toHaveLength(2);
    expect(analyzer.highlightElement).not.toHaveBeenCalled();
    expect(JSON.stringify(current)).toBe(accepted); expect(choiceState()).toEqual(before);
  });
});
