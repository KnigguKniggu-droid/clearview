import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument } from '@clearview/analyzer';
import { createAuditExport, formatAuditMarkdown, parseAuditExport, serializeAuditExport } from '@clearview/reporting';
import App from '../src/App';

let root: Root;
let container: HTMLDivElement;
let blobs: Blob[];
let filenames: string[];
const NativeURL = URL;
const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
const suppliedText = 'USER SUPPLIED REPORT NOTE 42';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  // This suite tests App feedback and payloads, not native layout or downloads.
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 100, 44)] as unknown as DOMRectList);
  blobs = [];
  filenames = [];
  vi.stubGlobal('URL', class extends NativeURL {
    static createObjectURL(blob: Blob) { blobs.push(blob); return `blob:export-test-${blobs.length}`; }
    static revokeObjectURL() {}
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    filenames.push(this.download);
  });
  history.replaceState(null, '', '/?view=report');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(App)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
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
function savedReport() {
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = '<input placeholder="Account number"><label><input type="checkbox" checked>Membership $29.99/mo</label>';
  document.body.append(source);
  const scanned = scanDocument(source);
  source.remove();
  expect(scanned.findings.length).toBeGreaterThan(0);
  expect(scanned.financialCommitments.length).toBeGreaterThan(0);
  const report = createAuditExport(scanned, { sourceLabel: `Saved ${suppliedText}`, sourceKind: 'extension', origin: 'https://example.com' });
  report.report.findings[0].evidenceText = suppliedText;
  report.report.financialCommitments[0].label = `Membership ${suppliedText}`;
  return parseAuditExport(serializeAuditExport(report));
}
async function importReport(text: string) {
  await click(button('Open a ClearView report'));
  const file = new File([text], 'saved-report.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => text });
  const input = container.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(container.querySelector('.review-state')?.textContent).toBe('Saved report');
}
function receipt() {
  return ['receipt-due', 'receipt-monthly'].map(id => container.querySelector(`[data-testid="${id}"]`)?.textContent);
}
async function exportReport(format: 'json' | 'markdown') {
  const summary = container.querySelector<HTMLElement>('.export-menu summary')!;
  await click(summary);
  await click(button(format === 'json' ? 'JSON · Reopen in ClearView' : 'Markdown · Read and share'));
  expect(container.querySelector<HTMLDetailsElement>('.export-menu')?.open).toBe(false);
  expect(document.activeElement).toBe(summary);
  expect(blobs).toHaveLength(1);
  expect(filenames).toEqual([format === 'json' ? 'clearview-audit.json' : 'clearview-audit.md']);
  expect(blobs[0].type).toBe(format === 'json' ? 'application/json' : 'text/markdown;charset=utf-8');
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blobs[0]);
  });
}

it.each(['json', 'markdown'] as const)('describes preserved imported %s contents without claiming form-value redaction', async format => {
  const report = savedReport();
  await importReport(serializeAuditExport(report));
  const amounts = receipt();
  const heading = container.querySelector('main h1');
  const text = await exportReport(format);
  expect(text).toBe(format === 'json' ? serializeAuditExport(report) : formatAuditMarkdown(report));
  expect(text).toContain(suppliedText);
  expect(receipt()).toEqual(amounts);
  expect(container.querySelector('main h1')).toBe(heading);
  expect(container.querySelector('[data-testid="safe-toggle"]')).toBeNull();
  const notice = container.querySelector('.session-notice')!;
  expect(notice.getAttribute('role')).toBe('status');
  const label = format === 'json' ? 'JSON' : 'Markdown';
  expect(notice.textContent).toBe(`${label} report prepared. Check your browser’s downloads. Saved report contents are preserved. Export attempt 1.`);
  expect(notice.textContent).not.toContain('Entered form values are not included');
});

it.each(['json', 'markdown'] as const)('retains the fresh-scan %s notice and source financial state', async format => {
  await click(button('Live workspace'));
  expect(button('Review Suggested Changes').disabled).toBe(false);
  const portal = container.querySelector('[data-testid="portal-root"]')!;
  const markup = portal.innerHTML;
  const financialChoice = portal.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  expect(financialChoice.checked).toBe(true);
  const amounts = receipt();
  const text = await exportReport(format);
  expect(text.length).toBeGreaterThan(0);
  expect(portal.innerHTML).toBe(markup);
  expect(financialChoice.checked).toBe(true);
  expect(receipt()).toEqual(amounts);
  const label = format === 'json' ? 'JSON' : 'Markdown';
  expect(container.querySelector('.session-notice')?.textContent).toBe(`${label} report prepared. Check your browser’s downloads. Entered form values are not included. Export attempt 1.`);
});
