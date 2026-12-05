import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument } from '@clearview/analyzer';
import { AUDIT_EXPORT_LIMITS, createAuditExport, parseAuditExport, serializeAuditExport } from '@clearview/reporting';
import App from '../src/App';

let root: Root;
let container: HTMLDivElement;
let originalTitle: string;
const dialogMethods = new Map(['showModal', 'close'].map(name => [name, Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name)]));
const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

beforeEach(async () => {
  originalTitle = document.title;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  // Geometry and native modality are not tested by this jsdom suite.
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 100, 44)] as unknown as DOMRectList);
  for (const name of ['showModal', 'close']) Object.defineProperty(HTMLDialogElement.prototype, name, {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = name === 'showModal'; },
  });
  history.replaceState(null, '', '/?view=report');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(App)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  document.title = originalTitle;
  history.replaceState(null, '', '/');
  for (const [name, descriptor] of dialogMethods) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
  if (scrollDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function button(name: string) {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.trim() === name || item.getAttribute('aria-label') === name);
  expect(found, `Expected button: ${name}`).toBeDefined();
  return found!;
}
async function click(control: HTMLElement) {
  await act(async () => { control.focus(); control.click(); });
}
function deferred() {
  let resolve!: (value: string) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<string>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function reportText(label = 'Original saved report') {
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = '<input placeholder="Account number"><label><input type="checkbox" checked> Membership $29.99/mo</label>';
  document.body.append(source);
  const scanned = scanDocument(source);
  source.remove();
  expect(scanned.findings.length).toBeGreaterThan(0);
  const data = createAuditExport(scanned, { sourceLabel: label, sourceKind: 'extension', origin: 'https://example.com' });
  data.report.findings = Array.from({ length: 30 }, (_, index) => ({
    ...data.report.findings[0], id: `cancel-finding-${index}`, clearviewId: `cv-${index + 1}`,
    category: index < 15 ? 'hidden-fee' as const : 'accessibility' as const,
    severity: 'warning' as const, title: `Recorded issue ${index + 1}`, isAutoRepairable: false,
  }));
  Object.assign(data.report.summary, { totalFindings: 30, critical: 0, warning: 30, info: 0 });
  return serializeAuditExport(parseAuditExport(JSON.stringify(data)));
}
async function choose(read: Promise<string>, opener = 'Open a ClearView report') {
  const control = button(opener);
  await click(control);
  await deliver(read);
  return control;
}
async function deliver(read: Promise<string>, size?: number) {
  const file = new File(['fixture'], 'report.json', { type: 'application/json' });
  const readText = vi.fn(() => read);
  Object.defineProperty(file, 'text', { value: readText });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  return readText;
}
function status() { return container.querySelector('.session-notice')!; }
function title() { return container.querySelector('main h1')?.textContent; }

it('identifies imported evidence as a read-only report without adopting its recorded source title', async () => {
  expect(document.title).toBe('Open a saved report — ClearView');
  await choose(Promise.resolve(reportText('Recorded external page title')));
  expect(title()).toBe('Recorded external page title');
  expect(document.title).toBe('Saved report — Read-only — ClearView');
  expect(container.querySelector('[data-testid=safe-toggle]')).toBeNull();
  expect(container.querySelector('.portal-viewport')).toBeNull();
  await click(button('Installation & help'));
  expect(document.title).toBe('Install the extension — ClearView');
  await click(button('Open report'));
  expect(document.title).toBe('Saved report — Read-only — ClearView');
  expect(title()).toBe('Recorded external page title');
  expect(container.querySelector('[data-testid=safe-toggle]')).toBeNull();
});

it.each(['missing fields', 'unsupported fields', 'invalid JSON', 'unreadable file'] as const)('explains a rejected replacement and preserves the saved report through retry: %s', async failure => {
  await choose(Promise.resolve(reportText()));
  await click(button('Charges & choices'));
  await click(button('Show 5 more issues'));
  const heading = container.querySelector('main h1');
  const articles = [...container.querySelectorAll('.findings-feed article')];
  const amounts = container.querySelector('[data-testid=receipt-monthly]')?.textContent;
  expect(articles).toHaveLength(15);
  const replacement = deferred();
  const opener = await choose(replacement.promise, 'Open another');
  await act(async () => {
    if (failure === 'unreadable file') replacement.reject(new Error('Native read detail: fixture-local-path/report.json'));
    else replacement.resolve(failure === 'invalid JSON' ? '{broken' : failure === 'missing fields' ? '{}' : '{"private-internal-field":true}');
  });
  const alert = container.querySelector('[role=alert]')!;
  expect(alert).not.toBeNull();
  expect(alert.textContent).toContain(failure === 'unreadable file'
    ? 'ClearView could not read this file. Choose the file again, or save a fresh ClearView JSON export and try again.'
    : failure === 'invalid JSON'
      ? 'This file is not valid JSON. Choose a ClearView JSON export, or save a fresh report and try again.'
      : 'This file could not be opened as a ClearView report. Choose a ClearView JSON export, or save a fresh report and try again.');
  expect(alert.textContent).not.toMatch(/schemaVersion|Invalid audit export|private-internal-field|Native read detail|fixture-local-path/);
  expect(container.querySelector('main h1')).toBe(heading);
  expect([...container.querySelectorAll('.findings-feed article')]).toEqual(articles);
  expect(button('Charges & choices').getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelector('[data-testid=receipt-monthly]')?.textContent).toBe(amounts);
  expect(container.querySelector('.review-state')?.textContent).toBe('Saved report');
  expect(container.querySelector('[data-testid=safe-toggle]')).toBeNull();
  expect(button('JSON · Reopen in ClearView').disabled).toBe(false);
  expect(button('Markdown · Read and share').disabled).toBe(false);
  expect(opener.disabled).toBe(false);
  expect(document.activeElement).toBe(opener);
  expect(container.querySelector<HTMLInputElement>('input[type=file]')!.value).toBe('');
  expect(container.querySelector('.cancel-report-import')).toBeNull();
  expect(status().textContent).not.toContain('Reading report');

  await choose(Promise.resolve(reportText('Recovered saved report')), 'Open another');
  expect(title()).toBe('Recovered saved report');
  expect(document.activeElement).toBe(container.querySelector('main h1'));
  expect(container.querySelector('[role=alert]')).toBeNull();
  expect(container.querySelector('.review-state')?.textContent).toBe('Saved report');
  expect(container.querySelector('[data-testid=safe-toggle]')).toBeNull();
  expect(button('All issues').getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelectorAll('.findings-feed article')).toHaveLength(10);
});

it('cancels a pending empty-view read, explains the result and permits retry without navigation', async () => {
  const old = deferred();
  const opener = await choose(old.promise);
  const url = location.href;
  expect(opener.matches(':disabled')).toBe(true);
  const cancel = button('Cancel opening');
  expect(status()?.getAttribute('role')).toBe('status');
  expect(status()?.textContent).toMatch(/reading report/i);
  await click(cancel);
  expect(location.href).toBe(url);
  expect(title()).toBe('Keep the evidence in view.');
  expect(opener.matches(':disabled')).toBe(false);
  expect(document.activeElement).toBe(opener);
  expect(status().textContent).toBe('Report opening canceled. You can choose a file again.');
  expect(container.querySelectorAll('.session-notice')).toHaveLength(1);
  expect(container.textContent).not.toContain('Reading report');
  await choose(Promise.resolve(reportText('Retry report')));
  expect(title()).toBe('Retry report');
  expect(container.querySelector('.cancel-report-import')).toBeNull();
});

it('preserves the existing report, active filter and expanded batch when a replacement is canceled', async () => {
  await choose(Promise.resolve(reportText()));
  await click(button('Charges & choices'));
  await click(button('Show 5 more issues'));
  const heading = container.querySelector('main h1');
  const articles = [...container.querySelectorAll('.findings-feed article')];
  expect(articles).toHaveLength(15);
  const old = deferred();
  const opener = await choose(old.promise, 'Open another');
  await click(button('Cancel opening'));
  expect(container.querySelector('main h1')).toBe(heading);
  expect([...container.querySelectorAll('.findings-feed article')]).toEqual(articles);
  expect(button('Charges & choices').getAttribute('aria-pressed')).toBe('true');
  expect(document.activeElement).toBe(opener);
  expect(opener.disabled).toBe(false);
  expect(status().textContent).toContain('Report opening canceled');
});

it.each(['resolve', 'reject', 'invalid JSON', 'structural rejection'] as const)('ignores a canceled read with a late %s while a newer read is still pending', async outcome => {
  const old = deferred();
  await choose(old.promise);
  await click(button('Cancel opening'));
  const newer = deferred();
  const opener = await choose(newer.promise);
  const cancel = button('Cancel opening');
  cancel.focus();
  await act(async () => {
    if (outcome === 'resolve') old.resolve(reportText('Stale report'));
    else if (outcome === 'reject') old.reject(new Error('Stale failure'));
    else old.resolve(outcome === 'invalid JSON' ? '{broken' : '{}');
  });
  expect(title()).toBe('Keep the evidence in view.');
  expect(opener.disabled).toBe(true);
  expect(button('Cancel opening')).toBe(cancel);
  expect(document.activeElement).toBe(cancel);
  expect(status().textContent).toMatch(/reading report/i);
  expect(container.querySelector('[role=alert]')).toBeNull();
  await act(async () => newer.resolve(reportText('New report')));
  expect(title()).toBe('New report');
  expect(document.activeElement).toBe(container.querySelector('main h1'));
  expect(container.querySelector('.cancel-report-import')).toBeNull();
});

it('clears pending feedback after a failed retry without reviving the canceled operation', async () => {
  const old = deferred();
  await choose(old.promise);
  await click(button('Cancel opening'));
  const retry = deferred();
  const opener = await choose(retry.promise);
  await act(async () => retry.reject(new Error('New read failed')));
  expect(container.querySelector('[role=alert]')?.textContent).toContain('ClearView could not read this file. Choose the file again, or save a fresh ClearView JSON export and try again.');
  expect(container.querySelector('[role=alert]')?.textContent).not.toContain('New read failed');
  expect(status().textContent).not.toMatch(/reading report|canceled/i);
  expect(document.activeElement).toBe(opener);
  await act(async () => old.resolve(reportText('Obsolete')));
  expect(title()).toBe('Keep the evidence in view.');
  expect(container.querySelector('[role=alert]')?.textContent).toContain('ClearView could not read this file.');
  expect(container.querySelector('[role=alert]')?.textContent).not.toContain('New read failed');
});

it.each(['file bytes', 'decoded text bytes'] as const)('keeps size-specific recovery for an oversized import: %s', async boundary => {
  const opener = button('Open a ClearView report');
  await click(opener);
  const read = await deliver(Promise.resolve(boundary === 'file bytes' ? '{}' : 'é'.repeat(AUDIT_EXPORT_LIMITS.maxBytes / 2 + 1)), boundary === 'file bytes' ? AUDIT_EXPORT_LIMITS.maxBytes + 1 : undefined);
  expect(container.querySelector('[role=alert]')?.textContent).toContain('This report is too large. Choose a ClearView JSON export smaller than 1 MB.');
  expect(read).toHaveBeenCalledTimes(boundary === 'file bytes' ? 0 : 1);
  expect(title()).toBe('Keep the evidence in view.');
  expect(document.activeElement).toBe(opener);
  expect(opener.disabled).toBe(false);
});

it.each(['new focus', 'document departure'] as const)('does not steal attention after Cancel when there is %s before the commit', async attention => {
  const old = deferred();
  await choose(old.promise);
  const cancel = button('Cancel opening');
  const next = button('Get extension');
  await act(async () => {
    cancel.focus();
    cancel.click();
    if (attention === 'document departure') window.dispatchEvent(new Event('blur'));
    else next.focus();
  });
  const expectedFocus = attention === 'new focus' ? next : document.body;
  expect(document.activeElement).toBe(expectedFocus);
  expect(button('Open a ClearView report').disabled).toBe(false);
  expect(status().textContent).toContain('Report opening canceled');
  await act(async () => old.resolve(reportText('Late result')));
  expect(document.activeElement).toBe(expectedFocus);
  expect(title()).toBe('Keep the evidence in view.');
});

it.each(['navigate', 'reset', 'history'] as const)('clears the pending cancellation owner during %s and ignores its later result', async action => {
  const old = deferred();
  await choose(old.promise);
  if (action === 'navigate') await click(button('Get extension'));
  else if (action === 'reset') await click(button('Reset Demo'));
  else await act(async () => {
    history.replaceState(null, '', '/?view=report#same-view');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(container.querySelector('.cancel-report-import')).toBeNull();
  const expectedHeading = title();
  const control = button('Get extension');
  control.focus();
  await act(async () => old.resolve(reportText('Late report')));
  expect(title()).toBe(expectedHeading);
  expect(document.activeElement).toBe(control);
  expect(container.querySelector('.cancel-report-import')).toBeNull();
});

it('cancels a synthetic workspace file read without changing the live repair snapshot', async () => {
  await click(button('Live workspace'));
  await click(button('Review Suggested Changes'));
  await click(button('Apply Selected Changes'));
  const protection = container.querySelector('.protection-card')!;
  const resultText = protection.textContent;
  const portal = container.querySelector('[data-testid=portal-root]')!;
  const originalPortal = portal.innerHTML;
  const old = deferred();
  await deliver(old.promise);
  await click(button('Cancel opening'));
  expect(protection.textContent).toBe(resultText);
  expect(portal.innerHTML).toBe(originalPortal);
  expect(button('Restore Original Page').disabled).toBe(false);
  expect(document.activeElement).toBe(button('Rescan portal'));
  await act(async () => old.resolve(reportText('Late replacement')));
  expect(protection.textContent).toBe(resultText);
  expect(portal.innerHTML).toBe(originalPortal);
});

it('abandons a read on unmount without affecting a newly mounted workspace', async () => {
  const old = deferred();
  await choose(old.promise);
  await act(async () => root.render(null));
  await act(async () => root.render(createElement(App)));
  const opener = button('Open a ClearView report');
  opener.focus();
  await act(async () => old.resolve(reportText('Unmounted result')));
  expect(title()).toBe('Keep the evidence in view.');
  expect(document.activeElement).toBe(opener);
  expect(container.querySelector('.cancel-report-import')).toBeNull();
});
