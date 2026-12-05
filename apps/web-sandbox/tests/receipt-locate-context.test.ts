import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument } from '@clearview/analyzer';
import App from '../src/App';
import { ReceiptCard } from '../src/components/ReceiptCard';
import { SourceLocateButton } from '../src/components/SourceLocateButton';

let root: Root;
let container: HTMLDivElement;
const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
const plans = '<label>Plan <select><option>PlanAlpha $12/mo</option><option selected>PlanBeta $317/mo</option></select></label>';

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  // Source geometry and browser scrolling are covered by the native/browser lane.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 100, 44)] as unknown as DOMRectList);
  history.replaceState(null, '', '/');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
  if (scrollDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function click(control: HTMLElement) {
  await act(async () => { control.focus(); control.click(); });
}
function report() {
  const source = document.createElement('section');
  source.innerHTML = plans;
  document.body.append(source);
  const scanned = scanDocument(source);
  source.remove();
  expect(scanned.financialCommitments.map(item => item.label)).toEqual(['PlanAlpha $12/mo', 'PlanBeta $317/mo']);
  expect(new Set(scanned.financialCommitments.map(item => item.clearviewId)).size).toBe(1);
  return scanned;
}

it('passes distinct receipt identity for included and separate prices sharing one source', async () => {
  const scanned = report();
  const locate = vi.fn();
  await act(async () => root.render(createElement(ReceiptCard, { report: scanned, baseline: null, onLocate: locate })));
  for (const item of scanned.financialCommitments) {
    const trigger = [...container.querySelectorAll<HTMLButtonElement>('button')].find(control => control.getAttribute('aria-label') === `Find on Page: ${item.label}`)!;
    await click(trigger);
    expect(locate).toHaveBeenLastCalledWith(item.clearviewId, trigger, { commitmentId: item.id });
  }
  expect(locate).toHaveBeenCalledTimes(2);
});

it('passes the removed receipt item identity without changing its source ID', async () => {
  const scanned = report();
  const item = scanned.financialCommitments[0];
  const locate = vi.fn();
  await act(async () => root.render(createElement(ReceiptCard, {
    report: { ...scanned, safeModeActive: true }, baseline: scanned, verifiedRemovals: [item], onLocate: locate,
  })));
  const trigger = container.querySelector<HTMLButtonElement>('.removed-charges button')!;
  await click(trigger);
  expect(locate).toHaveBeenCalledTimes(1);
  expect(locate).toHaveBeenCalledWith(item.clearviewId, trigger, { commitmentId: item.id });
});

it('keeps the existing two-argument call for finding buttons without receipt context', async () => {
  const locate = vi.fn();
  await act(async () => root.render(createElement(SourceLocateButton, { sourceId: 'finding-source', onLocate: locate }, 'Show on Page')));
  const trigger = container.querySelector('button')!;
  await click(trigger);
  expect(locate).toHaveBeenCalledTimes(1);
  expect(locate).toHaveBeenCalledWith('finding-source', trigger);
});

it('shows the clicked selected plan in the source banner and returns to its exact receipt button', async () => {
  await act(async () => root.render(createElement(App)));
  const portal = container.querySelector('[data-testid="portal-root"]')!;
  await act(async () => { portal.innerHTML = plans; });
  await click(container.querySelector<HTMLButtonElement>('[aria-label="Rescan portal"]')!);
  const select = portal.querySelector('select')!;
  expect(select.selectedIndex).toBe(1);
  const trigger = container.querySelector<HTMLButtonElement>('[aria-label="Find on Page: PlanBeta $317/mo"]')!;
  expect(trigger).not.toBeNull();
  const amount = container.querySelector('[data-testid="receipt-monthly"]')?.textContent;
  // Accessible copy is not data authority for the source explanation.
  trigger.setAttribute('aria-label', 'Find on Page: misleading DOM-only label');
  await click(trigger);
  expect(container.querySelector('.source-selection p')?.textContent).toBe('PlanBeta $317/mo');
  expect(select.selectedIndex).toBe(1);
  expect(container.querySelector('[data-testid="receipt-monthly"]')?.textContent).toBe(amount);
  const back = [...container.querySelectorAll<HTMLButtonElement>('.source-selection button')]
    .find(control => control.textContent?.trim() === 'Back to the finding I opened')!;
  await click(back);
  expect(document.activeElement).toBe(trigger);
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(select.selectedIndex).toBe(1);
});
