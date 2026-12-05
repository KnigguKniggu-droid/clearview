import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isGuardRequest } from '../src/protocol';
import type { GuardRequest, GuardResponse } from '../src/protocol';
import { createAuditExport } from '@clearview/reporting';

type Listener = (request: unknown, sender: { id: string }, callback: (response: GuardResponse) => void) => boolean;
let listener: Listener;
let registrations = 0;
const extensionId = 'clearview-unit-test';

beforeEach(async () => {
  vi.resetModules();
  window.history.replaceState(null, '', '/');
  document.body.innerHTML = '<label><input type="checkbox" checked> Monthly membership $29.99/mo</label><input placeholder="Account number"><div data-clickable>Continue</div>';
  document.body.style.cssText = 'color:#111827;background:#ffffff;font-size:16px';
  delete (window as Window & { __clearviewGuardInstalled?: boolean }).__clearviewGuardInstalled;
  registrations = 0;
  vi.stubGlobal('chrome', { runtime: { id: extensionId, onMessage: { addListener: (callback: Listener) => { listener = callback; registrations += 1; } } } });
  await import('../src/contentScript');
});

function request(message: GuardRequest): Promise<GuardResponse> {
  return new Promise(resolve => listener(message, { id: extensionId }, resolve));
}

describe('reviewed accessible-name proposal', () => {
  it.each(['text', 'identity'] as const)('does not apply an old proposal after sibling %s changes, then permits fresh review and Restore', async change => {
    document.body.innerHTML = '<div><span>Phone number</span><input type="text"></div><label><input type="checkbox" checked>Optional care $10/mo</label>';
    const field = document.querySelector<HTMLInputElement>('input[type=text]')!;
    const checkbox = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    field.value = 'PRIVATE-ENTERED-VALUE';
    const events = vi.fn();
    field.addEventListener('input', events); checkbox.addEventListener('change', events);
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
    expect(finding).toHaveProperty('proposedAccessibleName', 'Phone number');
    expect(JSON.stringify(scan.report)).not.toContain('PRIVATE-ENTERED-VALUE');
    const sibling = field.previousElementSibling!;
    if (change === 'text') sibling.textContent = 'Membership status';
    else sibling.replaceWith(sibling.cloneNode(true));
    const stale = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [finding.id] });
    if (stale.ok) {
      expect(stale.operation).toMatchObject({ applied: 0, skipped: 1 });
      expect(stale.report.safeModeActive).toBe(false);
    } else expect(stale.code).toBe('STALE_REPORT');
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(checkbox.checked).toBe(true);
    const fresh = await request({ source: 'clearview-panel', action: 'scan' });
    if (!fresh.ok) throw new Error(fresh.error);
    const refreshed = fresh.report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
    const proposed = change === 'text' ? 'Membership status' : 'Phone number';
    expect(refreshed).toHaveProperty('proposedAccessibleName', proposed);
    const applied = await request({ source: 'clearview-panel', action: 'apply', documentToken: fresh.documentToken, reportId: fresh.reportId, findingIds: [refreshed.id] });
    expect(applied.ok).toBe(true);
    expect(field.getAttribute('aria-label')).toBe(proposed);
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: fresh.documentToken });
    expect(restored.ok).toBe(true);
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(checkbox.checked).toBe(true);
    expect(field.value).toBe('PRIVATE-ENTERED-VALUE');
    expect(events).not.toHaveBeenCalled();
  });
});

describe('loading readiness', () => {
  async function withState(state: DocumentReadyState, run: () => Promise<void>) {
    const ready = vi.spyOn(document, 'readyState', 'get').mockReturnValue(state);
    try { await run(); } finally { ready.mockRestore(); }
  }

  it('declines a missing body without accepting a report, then permits an explicit scan', async () => {
    const body = document.body;
    body.remove();
    try {
      const result = await request({ source: 'clearview-panel', action: 'scan' });
      expect(result).toMatchObject({ ok: false, code: 'PAGE_NOT_READY' });
      expect(result).not.toHaveProperty('report');
      expect(result).not.toHaveProperty('reportId');
    } finally { document.documentElement.append(body); }
    expect((await request({ source: 'clearview-panel', action: 'scan' })).ok).toBe(true);
  });

  it.each(['loading', 'interactive'] as const)('declines an unfinished empty shell immediately (%s)', async state => {
    document.body.innerHTML = '<main><div id="app"><div></div></div></main>';
    await withState(state, async () => {
      const result = await request({ source: 'clearview-panel', action: 'scan' });
      expect(result).toMatchObject({ ok: false, code: 'PAGE_NOT_READY' });
      expect(result).not.toHaveProperty('report');
      if (result.ok) throw new Error('An unfinished empty shell must not produce a report');
      expect(result.error).toContain('select the scan button');
    });
  });

  it('conservatively declines clean visible content until loading completes', async () => {
    document.body.innerHTML = '<p>Welcome to this page.</p>';
    await withState('interactive', async () => {
      expect(await request({ source: 'clearview-panel', action: 'scan' })).toMatchObject({ ok: false, code: 'PAGE_NOT_READY' });
    });
    await withState('complete', async () => {
      const result = await request({ source: 'clearview-panel', action: 'scan' });
      expect(result).toMatchObject({ ok: true, pageLoading: false });
      if (!result.ok) throw new Error(result.error);
      expect(result.report.findings).toHaveLength(0);
      expect(result.report.financialCommitments).toHaveLength(0);
    });
  });

  it('retains the bounded zero-result behavior for a completed empty document', async () => {
    document.body.innerHTML = '';
    await withState('complete', async () => {
      const result = await request({ source: 'clearview-panel', action: 'scan' });
      expect(result).toMatchObject({ ok: true, pageLoading: false });
      if (!result.ok) throw new Error(result.error);
      expect(result.report.findings).toHaveLength(0);
      expect(result.report.financialCommitments).toHaveLength(0);
    });
  });

  it('returns an explicitly caveated loading snapshot without changing choices and exports the caveat', async () => {
    await withState('interactive', async () => {
      const result = await request({ source: 'clearview-panel', action: 'scan' });
      expect(result).toMatchObject({ ok: true, pageLoading: true });
      if (!result.ok) throw new Error(result.error);
      expect(result.report.findings.length).toBeGreaterThan(0);
      expect(document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(true);
      expect(document.querySelector('input[placeholder]')!.hasAttribute('aria-label')).toBe(false);
      const exported = createAuditExport(result.report, { sourceLabel: 'Synthetic fixture', sourceKind: 'extension', origin: 'https://example.test/' });
      expect(exported.report.limitations).toContain('The page was still loading when scanned. These results cover the content available then. After loading finishes, select the scan button to start a new scan.');
    });
  });

  it('accepts identifiable charges during loading even when no issue is found', async () => {
    document.body.innerHTML = '<p data-charge>Monthly service $55/mo</p>';
    await withState('interactive', async () => {
      const result = await request({ source: 'clearview-panel', action: 'scan' });
      expect(result).toMatchObject({ ok: true, pageLoading: true });
      if (!result.ok) throw new Error(result.error);
      expect(result.report.findings).toHaveLength(0);
      expect(result.report.financialCommitments).toHaveLength(1);
    });
  });

  it('keeps loading metadata with the accepted report through Locate until an explicit completed scan', async () => {
    await withState('interactive', async () => {
      const scan = await request({ source: 'clearview-panel', action: 'scan' });
      if (!scan.ok) throw new Error(scan.error);
      await withState('complete', async () => {
        const locate = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: scan.report.findings[0].clearviewId });
        expect(locate).toMatchObject({ ok: true, pageLoading: true, reportId: scan.reportId });
        if (!locate.ok) throw new Error(locate.error);
        expect(locate.report).toBe(scan.report);
        const next = await request({ source: 'clearview-panel', action: 'scan' });
        expect(next).toMatchObject({ ok: true, pageLoading: false, documentToken: scan.documentToken });
        if (!next.ok) throw new Error(next.error);
        expect(next.reportId).not.toBe(scan.reportId);
        expect(next.report.limitations.some(line => line.includes('page was still loading'))).toBe(false);
      });
    });
  });

  it('does not replace an accepted review after a failed readiness check', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const body = document.body;
    body.remove();
    try { expect(await request({ source: 'clearview-panel', action: 'scan' })).toMatchObject({ ok: false, code: 'PAGE_NOT_READY' }); }
    finally { document.documentElement.append(body); }
    const locate = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: scan.report.findings[0].clearviewId });
    expect(locate).toMatchObject({ ok: true, reportId: scan.reportId });
    if (!locate.ok) throw new Error(locate.error);
    expect(locate.report).toBe(scan.report);
  });

  it('preserves repair history through failed readiness and a fresh scan before Restore', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(f => f.ruleId === 'WCAG-3.3.2').map(f => f.id) });
    if (!apply.ok) throw new Error(apply.error);
    const field = document.querySelector('input[placeholder]')!;
    expect(field.hasAttribute('aria-label')).toBe(true);
    const body = document.body;
    body.remove();
    try { expect(await request({ source: 'clearview-panel', action: 'scan' })).toMatchObject({ ok: false, code: 'PAGE_NOT_READY' }); }
    finally { document.documentElement.append(body); }
    const next = await request({ source: 'clearview-panel', action: 'scan' });
    if (!next.ok) throw new Error(next.error);
    expect(next.report.safeModeActive).toBe(true);
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: next.documentToken });
    expect(restored.ok).toBe(true);
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(true);
  });
});

describe('extension boundary', () => {
  it('rejects unexpected senders and malformed page commands', () => {
    const reply = vi.fn();
    expect(listener({ source: 'clearview-panel', action: 'scan' }, { id: 'other-extension' }, reply)).toBe(false);
    expect(listener({ source: 'site', action: 'apply' }, { id: extensionId }, reply)).toBe(false);
    expect(isGuardRequest({ source: 'clearview-panel', action: 'locate', documentToken: 'a', reportId: 'current-report', clearviewId: '[onclick]' })).toBe(false);
    expect(isGuardRequest({ source: 'clearview-panel', action: 'apply' })).toBe(false);
    expect(reply).not.toHaveBeenCalled();
  });

  it.each([undefined, null, '', 42])('rejects a missing or invalid Locate report ID (%s) without accepting the command', reportId => {
    const message = { source: 'clearview-panel', action: 'locate', documentToken: 'document', reportId, clearviewId: 'cv-1' };
    const reply = vi.fn();
    expect(isGuardRequest(message)).toBe(false);
    expect(listener(message, { id: extensionId }, reply)).toBe(false);
    expect(reply).not.toHaveBeenCalled();
    expect(isGuardRequest({ ...message, reportId: 'current-report' })).toBe(true);
  });

  it('does not register a duplicate content listener after repeat injection', async () => {
    vi.resetModules();
    await import('../src/contentScript');
    expect(registrations).toBe(1);
  });

  it('scans, repairs, and restores the same document through messages', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    expect(scan.ok).toBe(true);
    if (!scan.ok) throw new Error(scan.error);
    expect(scan.report.summary.totalRecurringMonthly).toBe(29.99);
    const inputEvents = vi.fn();
    document.body.addEventListener('input', inputEvents, { once: true });
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.isAutoRepairable).map(item => item.id) });
    expect(apply.ok).toBe(true);
    if (!apply.ok) throw new Error(apply.error);
    expect(apply.report.safeModeActive).toBe(true);
    expect(apply.report.summary.totalRecurringMonthly).toBe(0);
    expect(document.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(false);
    expect(document.querySelector('input[placeholder]')?.getAttribute('aria-label')).toBe('Account number');
    expect(inputEvents).toHaveBeenCalledOnce();
    const revert = await request({ source: 'clearview-panel', action: 'revert', documentToken: scan.documentToken });
    expect(revert.ok).toBe(true);
    if (!revert.ok) throw new Error(revert.error);
    expect(revert.report.safeModeActive).toBe(false);
    expect(revert.report.summary.totalRecurringMonthly).toBe(29.99);
    expect(document.querySelector('input[placeholder]')?.hasAttribute('aria-label')).toBe(false);
    expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
  });

  it.each([false, true])('C238 returns zero Restore counts without a snapshot (previously restored=%s)', async previouslyRestored => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const checkbox = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const field = document.querySelector<HTMLInputElement>('input[placeholder]')!;
    field.value = 'Keep this entered value';
    if (previouslyRestored) {
      const extra = scan.report.findings.find(item => item.ruleId === 'DP-001')!;
      const applied = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [extra.id] });
      if (!applied.ok) throw new Error(applied.error);
      expect(applied.operation).toEqual({ action: 'apply', applied: 1, appliedNodes: 1, skipped: 0, conflicted: 0 });
      expect(checkbox.checked).toBe(false);
      const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: scan.documentToken });
      if (!restored.ok) throw new Error(restored.error);
      expect(restored.operation).toEqual({ action: 'revert', restored: 1, conflicted: 0, detached: 0 });
      expect(restored.report.summary.totalRecurringMonthly).toBe(29.99);
      expect(checkbox.checked).toBe(true);
      // A later choice must not be undone using the already-consumed snapshot.
      checkbox.checked = false;
    }
    const html = document.body.innerHTML;
    const changes = vi.fn();
    checkbox.addEventListener('input', changes); checkbox.addEventListener('change', changes);
    const wrongDocument = await request({ source: 'clearview-panel', action: 'revert', documentToken: 'another-document' });
    expect(wrongDocument).toMatchObject({ ok: false, code: 'PAGE_CHANGED' });
    const result = await request({ source: 'clearview-panel', action: 'revert', documentToken: scan.documentToken });
    if (!result.ok) throw new Error(result.error);
    expect(result.operation).toEqual({ action: 'revert', restored: 0, conflicted: 0, detached: 0 });
    expect(result.documentToken).toBe(scan.documentToken);
    expect(result.report.safeModeActive).toBe(false);
    expect(result.report.summary.totalRecurringMonthly).toBe(previouslyRestored ? 0 : 29.99);
    expect(result.removedMonthlyOptionIds).toEqual([]);
    expect(result.selectedMonthlyOptionIds).toHaveLength(previouslyRestored ? 0 : 1);
    expect(checkbox.checked).toBe(!previouslyRestored);
    expect(field.value).toBe('Keep this entered value');
    expect(document.body.innerHTML).toBe(html);
    expect(changes).not.toHaveBeenCalled();
  });

  it('rejects stale document tokens before mutation', async () => {
    const result = await request({ source: 'clearview-panel', action: 'apply', documentToken: 'old-document', reportId: 'old-report', findingIds: [] });
    expect(result.ok).toBe(false);
    expect(document.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
    expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
  });

  it('locates only an id from the current report', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const missing = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: 'cv-999999' });
    expect(missing.ok).toBe(false);
    const id = scan.report.findings[0].clearviewId;
    const locate = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: id });
    expect(locate.ok).toBe(true);
    expect((document.querySelector(`[data-clearview-id="${id}"]`) as HTMLElement).style.outline).toContain('3px');
  });

  it('refuses a provably clipped Locate without scrolling or losing the report and Restore, then permits expansion', async () => {
    document.body.innerHTML = '<div id="clip-owner" style="display:block;width:320px;height:100px"><button type="button" style="display:inline-block" tabindex="2">Review details</button></div><input placeholder="Account number"><label><input type="checkbox" checked> Monthly membership $29/mo</label>';
    const owner = document.querySelector<HTMLElement>('#clip-owner')!;
    const target = owner.querySelector<HTMLButtonElement>('button')!;
    const field = document.querySelector<HTMLInputElement>('input:not([type=checkbox])')!;
    const checkbox = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    const targetRect = new DOMRect(20, 40, 150, 44);
    const ownerRect = () => new DOMRect(20, 40, 320, owner.style.height === '0px' ? 0 : 100);
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue(targetRect);
    vi.spyOn(target, 'getClientRects').mockImplementation(() => [targetRect] as unknown as DOMRectList);
    vi.spyOn(owner, 'getBoundingClientRect').mockImplementation(ownerRect);
    vi.spyOn(owner, 'getClientRects').mockImplementation(() => [ownerRect()] as unknown as DOMRectList);
    Object.defineProperty(owner, 'clientHeight', { configurable: true, get: () => ownerRect().height });
    Object.defineProperty(owner, 'clientWidth', { configurable: true, get: () => 320 });
    const scroll = vi.fn(); target.scrollIntoView = scroll;
    const events = vi.fn(); checkbox.addEventListener('change', events); field.addEventListener('input', events);
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const label = scan.report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
    const applied = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [label.id] });
    if (!applied.ok) throw new Error(applied.error);
    expect(applied.report.safeModeActive).toBe(true);
    const finding = applied.report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    const message = { source: 'clearview-panel', action: 'locate', documentToken: applied.documentToken, reportId: applied.reportId, clearviewId: finding.clearviewId } as const;
    const styleBefore = target.getAttribute('style');
    owner.style.height = '0px'; owner.style.overflow = 'clip';
    const hidden = await request(message);
    expect(hidden).toMatchObject({ ok: false, code: 'SOURCE_CLIPPED' });
    expect(scroll).not.toHaveBeenCalled();
    expect(target.getAttribute('style')).toBe(styleBefore);
    expect(field.getAttribute('aria-label')).toBe('Account number');
    expect(checkbox.checked).toBe(true); expect(events).not.toHaveBeenCalled();
    owner.style.height = '100px';
    const visible = await request(message);
    if (!visible.ok) throw new Error(visible.error);
    expect(visible.report).toBe(applied.report);
    expect(visible.reportId).toBe(applied.reportId);
    expect(visible.documentToken).toBe(applied.documentToken);
    expect(visible.report.repairSummary).toEqual(applied.report.repairSummary);
    expect(visible.removedMonthlyOptionIds).toEqual(applied.removedMonthlyOptionIds);
    expect(scroll).toHaveBeenCalledOnce();
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: applied.documentToken });
    expect(restored.ok).toBe(true);
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(checkbox.checked).toBe(true); expect(events).not.toHaveBeenCalled();
  });

  it('reports a removed source instead of claiming it was highlighted', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const id = scan.report.findings[0].clearviewId;
    document.querySelector(`[data-clearview-id="${id}"]`)!.remove();
    const replacement = document.createElement('div');
    replacement.setAttribute('data-clearview-id', id);
    replacement.textContent = 'Unrelated replacement';
    document.body.prepend(replacement);
    const result = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: id });
    expect(result).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(replacement.style.outline).toBe('');
  });

  it('preserves intended add-ons when only accessibility changes are selected', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const findingIds = scan.report.findings.filter(item => item.isAutoRepairable && item.ruleId !== 'DP-001').map(item => item.id);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds });
    if (!apply.ok) throw new Error(apply.error);
    expect(document.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
    expect(apply.report.summary.totalRecurringMonthly).toBe(29.99);
    expect(document.querySelector('input[placeholder]')?.getAttribute('aria-label')).toBe('Account number');
    expect(apply.operation?.action).toBe('apply');
  });

  it('rejects unreviewed page changes instead of silently expanding the repair set', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    document.body.insertAdjacentHTML('beforeend', '<label><input type="checkbox" checked data-new-option> Monthly membership $99/mo</label>');
    const result = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.isAutoRepairable).map(item => item.id) });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('Expected stale report rejection');
    expect(result.code).toBe('STALE_REPORT');
    expect(document.querySelector<HTMLInputElement>('[data-new-option]')!.checked).toBe(true);
    expect(document.querySelector('input[placeholder]')?.hasAttribute('aria-label')).toBe(false);
  });

  it.each([
    ['amount', 'Membership $35/month'],
    ['cadence', 'Membership $20/year'],
    ['label', 'Priority membership $20/month'],
  ])('C89 rejects a same-checkbox %s edit until fresh financial review, then restores only the choice', async (_change, hostTerms) => {
    document.body.innerHTML = '<label><input id="choice" type="checkbox" checked>Membership $20/month</label>';
    const checkbox = document.querySelector<HTMLInputElement>('#choice')!;
    const terms = checkbox.parentElement!.lastChild!;
    const inputEvents = vi.fn();
    const changeEvents = vi.fn();
    checkbox.addEventListener('input', inputEvents);
    checkbox.addEventListener('change', changeEvents);
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'DP-001' && item.clearviewId === checkbox.dataset.clearviewId)!;
    expect(finding).toBeDefined();

    terms.textContent = hostTerms;
    const hostMarkup = document.body.innerHTML;
    const stale = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [finding.id] });
    expect(stale).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(document.querySelector('#choice')).toBe(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(terms.textContent).toBe(hostTerms);
    expect(document.body.innerHTML).toBe(hostMarkup);
    expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
    expect(inputEvents).not.toHaveBeenCalled();
    expect(changeEvents).not.toHaveBeenCalled();

    const fresh = await request({ source: 'clearview-panel', action: 'scan' });
    if (!fresh.ok) throw new Error(fresh.error);
    expect(fresh.reportId).not.toBe(scan.reportId);
    expect(fresh.report).toMatchObject({ safeModeActive: false, repairState: 'inactive' });
    expect(checkbox.checked).toBe(true);
    expect(inputEvents).not.toHaveBeenCalled();
    expect(changeEvents).not.toHaveBeenCalled();
    const freshFinding = fresh.report.findings.find(item => item.ruleId === 'DP-001' && item.clearviewId === checkbox.dataset.clearviewId)!;
    expect(freshFinding).toBeDefined();
    const applied = await request({ source: 'clearview-panel', action: 'apply', documentToken: fresh.documentToken, reportId: fresh.reportId, findingIds: [freshFinding.id] });
    if (!applied.ok) throw new Error(applied.error);
    expect(applied.operation).toMatchObject({ action: 'apply', applied: 1, skipped: 0, conflicted: 0 });
    expect(document.querySelector('#choice')).toBe(checkbox);
    expect(checkbox.checked).toBe(false);
    expect(terms.textContent).toBe(hostTerms);
    expect(inputEvents).toHaveBeenCalledTimes(1);
    expect(changeEvents).toHaveBeenCalledTimes(1);

    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: applied.documentToken });
    if (!restored.ok) throw new Error(restored.error);
    expect(restored.operation).toMatchObject({ action: 'revert', restored: 1, conflicted: 0, detached: 0 });
    expect(document.querySelector('#choice')).toBe(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(terms.textContent).toBe(hostTerms);
    expect(document.body.innerHTML).toBe(hostMarkup);
    expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
    expect(inputEvents).toHaveBeenCalledTimes(2);
    expect(changeEvents).toHaveBeenCalledTimes(2);
  });

  it('rejects an earlier review id after an explicit rescan', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    await request({ source: 'clearview-panel', action: 'scan' });
    const result = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('STALE_REPORT');
  });

  it('keeps Locate separate from a report refresh', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const result = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: scan.report.findings[0].clearviewId });
    if (!result.ok) throw new Error(result.error);
    expect(result.reportId).toBe(scan.reportId);
    expect(result.report).toBe(scan.report);
  });

  it('expires detached repairs and permits a new reviewed change set', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.isAutoRepairable).map(item => item.id) });
    document.body.innerHTML = '<input placeholder="New account field">';
    const current = await request({ source: 'clearview-panel', action: 'scan' });
    if (!current.ok) throw new Error(current.error);
    expect(current.report.safeModeActive).toBe(false);
    expect(current.report.repairState).toBe('expired');
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: current.documentToken, reportId: current.reportId, findingIds: current.report.findings.filter(item => item.isAutoRepairable).map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    expect(document.querySelector('input')?.getAttribute('aria-label')).toBe('New account field');
    expect(apply.report.repairState).toBe('active');
  });


  it('links selected monthly extras to their actual checkbox row and verifies only applied removals', async () => {
    document.body.insertAdjacentHTML('afterbegin', '<p>Base plan $55/mo</p>');
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    expect(scan.selectedMonthlyOptionIds).toHaveLength(1);
    const extra = scan.report.financialCommitments.find(item => item.id === scan.selectedMonthlyOptionIds[0])!;
    expect(extra.numericValue).toBe(29.99);
    const selected = scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: selected });
    if (!apply.ok) throw new Error(apply.error);
    expect(apply.selectedMonthlyOptionIds).toEqual([]);
    expect(apply.removedMonthlyOptionIds).toEqual([extra.id]);
    expect(apply.report.summary.totalRecurringMonthly).toBe(55);
    const revert = await request({ source: 'clearview-panel', action: 'revert', documentToken: apply.documentToken });
    if (!revert.ok) throw new Error(revert.error);
    expect(revert.removedMonthlyOptionIds).toEqual([]);
    expect(revert.selectedMonthlyOptionIds).toEqual([extra.id]);
  });

  it('does not report removal when the host rejects the checkbox change', async () => {
    const checkbox = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    checkbox.addEventListener('change', () => { checkbox.checked = true; });
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    expect(checkbox.checked).toBe(true);
    expect(apply.removedMonthlyOptionIds).toEqual([]);
  });

  it('does not attribute a broad multi-checkbox label price to the first changed option', async () => {
    document.body.innerHTML = '<label data-charge><input id="option-a" type="checkbox" checked> Option A monthly membership <span>$10.00/mo</span><input id="option-b" type="checkbox" checked> Option B monthly membership <span>$20.00/mo</span></label>';
    const first = document.querySelector<HTMLInputElement>('#option-a')!;
    const second = document.querySelector<HTMLInputElement>('#option-b')!;
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    expect(scan.report.financialCommitments).toHaveLength(2);
    expect.soft(scan.selectedMonthlyOptionIds).toEqual([]);
    const choice = scan.report.findings.find(item => item.ruleId === 'DP-001' && item.clearviewId === first.dataset.clearviewId)!;
    expect(choice).toBeDefined();
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [choice.id] });
    if (!apply.ok) throw new Error(apply.error);
    expect(first.checked).toBe(false);
    expect(second.checked).toBe(true);
    expect.soft(apply.removedMonthlyOptionIds).toEqual([]);
    expect(apply.selectedMonthlyOptionIds).toEqual([]);
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: apply.documentToken });
    if (!restored.ok) throw new Error(restored.error);
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expect(restored.removedMonthlyOptionIds).toEqual([]);
  });

  it('keeps a neighboring price out of selected and removed extras when the checkbox has its own priced label', async () => {
    document.body.innerHTML = '<div data-price-row><span id="base-price">Base plan $50/mo</span><label><input id="addon" type="checkbox" checked>Device membership <span>$10/mo</span></label></div>';
    const checkbox = document.querySelector<HTMLInputElement>('#addon')!;
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const outside = scan.report.financialCommitments.find(item => item.numericValue === 50)!;
    const option = scan.report.financialCommitments.find(item => item.numericValue === 10)!;
    expect.soft(scan.selectedMonthlyOptionIds).toEqual([option.id]);
    expect.soft(outside).toMatchObject({ includedInTotals: false, isPreselected: false, exclusionReason: 'This price cannot be linked to one choice. Check the page before choosing.' });
    const choice = scan.report.findings.find(item => item.ruleId === 'DP-001' && item.clearviewId === checkbox.dataset.clearviewId)!;
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [choice.id] });
    if (!apply.ok) throw new Error(apply.error);
    expect(checkbox.checked).toBe(false);
    expect.soft(apply.removedMonthlyOptionIds).toEqual([option.id]);
    expect(apply.selectedMonthlyOptionIds).toEqual([]);
    expect.soft(apply.report.financialCommitments.find(item => item.id === outside.id)).toMatchObject({ includedInTotals: false, isPreselected: false, exclusionReason: 'This price cannot be linked to one choice. Check the page before choosing.' });
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: apply.documentToken });
    if (!restored.ok) throw new Error(restored.error);
    expect(checkbox.checked).toBe(true);
    expect.soft(restored.selectedMonthlyOptionIds).toEqual([option.id]);
    expect(restored.removedMonthlyOptionIds).toEqual([]);
  });

  it.each(['nested', 'external'] as const)('keeps selected and removed price IDs bound to distinct %s option labels', async layout => {
    document.body.innerHTML = layout === 'nested'
      ? '<div data-charge><label><input id="option-a" type="checkbox" checked> A monthly membership <span>$10.00/mo</span></label><label><input id="option-b" type="checkbox" checked> B monthly membership <span>$20.00/mo</span></label></div>'
      : '<div data-charge><input id="option-a" type="checkbox" checked><label for="option-a">A monthly membership <span>$10.00/mo</span></label><input id="option-b" type="checkbox" checked><label for="option-b">B monthly membership <span>$20.00/mo</span></label></div>';
    const first = document.querySelector<HTMLInputElement>('#option-a')!;
    const second = document.querySelector<HTMLInputElement>('#option-b')!;
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const firstPrice = scan.report.financialCommitments.find(item => item.numericValue === 10)!;
    const secondPrice = scan.report.financialCommitments.find(item => item.numericValue === 20)!;
    expect(scan.selectedMonthlyOptionIds).toEqual([firstPrice.id, secondPrice.id]);
    const choice = scan.report.findings.find(item => item.ruleId === 'DP-001' && item.clearviewId === first.dataset.clearviewId)!;
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: [choice.id] });
    if (!apply.ok) throw new Error(apply.error);
    expect(first.checked).toBe(false);
    expect(second.checked).toBe(true);
    expect(apply.selectedMonthlyOptionIds).toEqual([secondPrice.id]);
    expect(apply.removedMonthlyOptionIds).toEqual([firstPrice.id]);
    expect(apply.report.summary.totalRecurringMonthly).toBe(20);
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: apply.documentToken });
    if (!restored.ok) throw new Error(restored.error);
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(true);
    expect(restored.selectedMonthlyOptionIds).toEqual([firstPrice.id, secondPrice.id]);
    expect(restored.removedMonthlyOptionIds).toEqual([]);
  });

  it('rejects stale Locate when the original price source changes after applying, then recovers on rescan', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    expect(apply.removedMonthlyOptionIds).toHaveLength(1);
    const label = document.querySelector('label')!;
    label.lastChild!.textContent = ' Monthly membership $59.99/mo';
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: apply.documentToken, reportId: apply.reportId, clearviewId: apply.report.financialCommitments[0].clearviewId });
    expect(located).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(label.style.outline).toBe('');
    const current = await request({ source: 'clearview-panel', action: 'scan' });
    if (!current.ok) throw new Error(current.error);
    expect(current.removedMonthlyOptionIds).toEqual([]);
    expect(current.report.financialCommitments[0].numericValue).toBe(59.99);
    expect(current.reportId).not.toBe(apply.reportId);
    const freshLocate = await request({ source: 'clearview-panel', action: 'locate', documentToken: current.documentToken, reportId: current.reportId, clearviewId: current.report.financialCommitments[0].clearviewId });
    if (!freshLocate.ok) throw new Error(freshLocate.error);
    expect(freshLocate.report).toBe(current.report);
    expect(freshLocate.reportId).toBe(current.reportId);
  });

  it('rejects stale Locate after the host rechecks a removed monthly extra without returning the old zero total', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    expect(scan.report.summary.totalRecurringMonthly).toBe(29.99);
    expect(apply.report.summary.totalRecurringMonthly).toBe(0);
    expect(apply.report.repairState).toBe('active');
    const checkbox = document.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('input', { bubbles: true }));
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: apply.documentToken, reportId: apply.reportId, clearviewId: apply.report.financialCommitments[0].clearviewId });
    expect(located).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(checkbox.checked).toBe(true);
    expect(document.querySelector('label')!.style.outline).toBe('');
    const current = await request({ source: 'clearview-panel', action: 'scan' });
    if (!current.ok) throw new Error(current.error);
    expect(current.report.summary.totalRecurringMonthly).toBe(29.99);
    expect(current.report.repairState).toBe('expired');
    expect(current.removedMonthlyOptionIds).toEqual([]);
    expect(current.selectedMonthlyOptionIds).toHaveLength(1);
    expect(current.reportId).not.toBe(apply.reportId);
    const reviewed = await request({ source: 'clearview-panel', action: 'apply', documentToken: current.documentToken, reportId: current.reportId, findingIds: current.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!reviewed.ok) throw new Error(reviewed.error);
    expect(reviewed.report.summary.totalRecurringMonthly).toBe(0);
  });

  it('rejects stale Locate after same-document URL drift even when the report evidence is unchanged', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    window.history.pushState(null, '', '/different-checkout');
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: scan.report.findings[0].clearviewId });
    expect(located).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(document.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked).toBe(true);
  });

  it('rejects stale Locate for ownership-only drift and preserves conflict-aware Restore through rescan', async () => {
    const form = document.createElement('form');
    form.setAttribute('action', '/original-checkout');
    document.body.prepend(form);
    form.append(document.querySelector('label')!);
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.isAutoRepairable).map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    const checkbox = form.querySelector<HTMLInputElement>('input')!;
    const field = document.querySelector<HTMLInputElement>('input[placeholder]')!;
    expect(apply.report.repairState).toBe('active');
    expect(field.getAttribute('aria-label')).toBe('Account number');
    form.setAttribute('action', '/changed-checkout');
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: apply.documentToken, reportId: apply.reportId, clearviewId: apply.report.financialCommitments[0].clearviewId });
    expect(located).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(checkbox.checked).toBe(false);
    expect(field.getAttribute('aria-label')).toBe('Account number');
    const current = await request({ source: 'clearview-panel', action: 'scan' });
    if (!current.ok) throw new Error(current.error);
    expect(current.report.financialCommitments).toEqual(apply.report.financialCommitments);
    expect(current.report.repairState).toBe('partial');
    expect(current.report.repairSummary.nodes).toBeLessThan(apply.report.repairSummary.nodes);
    const restored = await request({ source: 'clearview-panel', action: 'revert', documentToken: current.documentToken });
    if (!restored.ok) throw new Error(restored.error);
    expect(restored.operation?.action).toBe('revert');
    if (restored.operation?.action !== 'revert') throw new Error('Expected Restore outcomes');
    expect(restored.operation.restored).toBeGreaterThan(0);
    expect(restored.operation.conflicted).toBeGreaterThan(0);
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(checkbox.checked).toBe(false);
    expect(form.getAttribute('action')).toBe('/changed-checkout');
  });

  it('rejects Locate after a finding image name changes without adopting new review authority', async () => {
    document.body.innerHTML = '<button tabindex="2"><img alt="Original help destination"></button>';
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    const button = document.querySelector('button')!;
    document.querySelector('img')!.alt = 'Changed help destination';
    const message = { source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: finding.clearviewId } as const;
    expect(await request(message)).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(await request(message)).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(button.style.outline).toBe('');
    expect(button.tabIndex).toBe(2);
    expect(JSON.stringify(scan)).not.toContain('Original help destination');
    expect(JSON.stringify(scan)).not.toContain('Changed help destination');
  });

  it('rejects Locate when a finding image name changes during its highlight reaction', async () => {
    let armed = false;
    const tag = 'cv-locate-image-name';
    customElements.define(tag, class extends HTMLElement {
      static observedAttributes = ['style'];
      attributeChangedCallback() {
        if (!armed || !this.style.outline) return;
        armed = false;
        this.querySelector('img')!.alt = 'Changed during highlight';
      }
    });
    document.body.innerHTML = `<${tag} role="button" tabindex="2"><img alt="Original help destination"></${tag}>`;
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    armed = true;
    const result = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: finding.clearviewId });
    expect(armed).toBe(false);
    expect(result).toMatchObject({ ok: false, code: 'STALE_REPORT', locateStale: { phase: 'after-highlight', category: 'source-binding' } });
    expect(document.querySelector<HTMLElement>(tag)!.tabIndex).toBe(2);
  });

  it('keeps repeated unchanged image-name Locate on the original report despite highlight styles', async () => {
    document.body.innerHTML = '<button tabindex="2"><img alt="Original help destination"></button>';
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: finding.clearviewId });
      if (!located.ok) throw new Error(located.error);
      expect(located.report).toBe(scan.report);
      expect(located.reportId).toBe(scan.reportId);
      expect(document.querySelector('button')!.style.outline).toContain('3px');
    }
    document.querySelector('img')!.alt = 'Changed after repeated Locate';
    expect(await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: finding.clearviewId })).toMatchObject({ ok: false, code: 'STALE_REPORT' });
  });

  it('recovers finding image-name Locate only after an explicit fresh scan', async () => {
    document.body.innerHTML = '<button tabindex="2"><img alt="Original help destination"></button>';
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    document.querySelector('img')!.alt = 'Changed help destination';
    expect(await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: finding.clearviewId })).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    const current = await request({ source: 'clearview-panel', action: 'scan' });
    if (!current.ok) throw new Error(current.error);
    expect(current.reportId).not.toBe(scan.reportId);
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: current.documentToken, reportId: current.reportId, clearviewId: finding.clearviewId });
    if (!located.ok) throw new Error(located.error);
    expect(located.report).toBe(current.report);
    expect(located.reportId).toBe(current.reportId);
    expect(document.querySelector('button')!.tabIndex).toBe(2);
  });

  it('rejects finding Locate when an identical named source is replaced', async () => {
    document.body.innerHTML = '<button tabindex="2"><img alt="Original help destination"></button>';
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const finding = scan.report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    const original = document.querySelector('button')!;
    const replacement = original.cloneNode(true) as HTMLButtonElement;
    original.replaceWith(replacement);
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: finding.clearviewId });
    expect(located).toMatchObject({ ok: false, code: 'STALE_REPORT' });
    expect(replacement.style.outline).toBe('');
  });

  it('keeps an unchanged applied Locate on the same report and removal evidence', async () => {
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: apply.documentToken, reportId: apply.reportId, clearviewId: apply.report.financialCommitments[0].clearviewId });
    if (!located.ok) throw new Error(located.error);
    expect(located.report).toBe(apply.report);
    expect(located.reportId).toBe(apply.reportId);
    expect(located.removedMonthlyOptionIds).toEqual(apply.removedMonthlyOptionIds);
    expect(located.report.repairState).toBe('active');
    const repeated = await request({ source: 'clearview-panel', action: 'locate', documentToken: apply.documentToken, reportId: apply.reportId, clearviewId: apply.report.financialCommitments[0].clearviewId });
    if (!repeated.ok) throw new Error(repeated.error);
    expect(repeated.report).toBe(apply.report);
    expect(repeated.reportId).toBe(apply.reportId);
    expect(repeated.removedMonthlyOptionIds).toEqual(apply.removedMonthlyOptionIds);
  });

  it.each(['recheck', 'price', 'url', 'form-action'] as const)('rejects stale Locate when its highlight triggers a host custom-element %s change', async change => {
    let armed = false;
    const name = `cv-locate-${change}`;
    customElements.define(name, class extends HTMLElement {
      static observedAttributes = ['style'];
      attributeChangedCallback() {
        if (!armed || !this.style.outline) return;
        armed = false;
        if (change === 'recheck') document.querySelector<HTMLInputElement>('input[type=checkbox]')!.checked = true;
        if (change === 'price') this.textContent = '$59.99/mo';
        if (change === 'url') window.history.pushState(null, '', '/changed-during-locate');
        if (change === 'form-action') document.querySelector('form')!.setAttribute('action', '/changed-during-locate');
      }
    });
    document.body.innerHTML = `<form action="/original-checkout"><label data-charge><input type="checkbox" checked> Monthly membership <${name}>$29.99/mo</${name}></label></form>`;
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    const source = document.querySelector<HTMLElement>(name)!;
    expect(source.dataset.clearviewId).toBe(apply.report.financialCommitments[0].clearviewId);
    expect(apply.report.summary.totalRecurringMonthly).toBe(0);
    armed = true;
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: apply.documentToken, reportId: apply.reportId, clearviewId: source.dataset.clearviewId });
    expect(armed).toBe(false);
    const category = { recheck: 'automatic-evidence', price: 'price-evidence', url: 'url', 'form-action': 'repair-state' }[change];
    expect(located).toMatchObject({ ok: false, code: 'STALE_REPORT', locateStale: { phase: 'after-highlight', category } });
    expect(apply.report.repairState).toBe('active');
    expect(apply.report.summary.totalRecurringMonthly).toBe(0);
  });

  it('does not reject Locate or renew consent for volatile nonrepairable countdown copy', async () => {
    document.querySelector('label')!.setAttribute('data-charge', '');
    document.body.insertAdjacentHTML('beforeend', '<p data-countdown>Offer ends in 09:00</p>');
    const scan = await request({ source: 'clearview-panel', action: 'scan' });
    if (!scan.ok) throw new Error(scan.error);
    expect(scan.report.findings.some(item => item.ruleId === 'DP-004' && !item.isAutoRepairable)).toBe(true);
    document.querySelector('[data-countdown]')!.textContent = 'Offer ends in 08:59';
    const located = await request({ source: 'clearview-panel', action: 'locate', documentToken: scan.documentToken, reportId: scan.reportId, clearviewId: scan.report.financialCommitments[0].clearviewId });
    if (!located.ok) throw new Error(located.error);
    expect(located.report).toBe(scan.report);
    expect(located.reportId).toBe(scan.reportId);
    const apply = await request({ source: 'clearview-panel', action: 'apply', documentToken: scan.documentToken, reportId: scan.reportId, findingIds: scan.report.findings.filter(item => item.ruleId === 'DP-001').map(item => item.id) });
    if (!apply.ok) throw new Error(apply.error);
    expect(apply.report.summary.totalRecurringMonthly).toBe(0);
  });

});
