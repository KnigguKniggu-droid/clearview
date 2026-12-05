import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';

let reactRoot: Root;
let container: HTMLDivElement;
let reducedMotion = false;
const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
const scrollToDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');
const animateDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
const plans = '<label>Plan <select><option>PlanAlpha $12/mo</option><option selected>PlanBeta $317/mo</option></select></label>';

beforeEach(() => {
  reducedMotion = false;
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reducedMotion })));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: vi.fn(() => ({ cancel: vi.fn() })) });
  // This suite checks the scroll contract. The browser lane checks real exposure.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 100, 44)] as unknown as DOMRectList);
  history.replaceState(null, '', '/');
  container = document.createElement('div');
  document.body.append(container);
  reactRoot = createRoot(container);
});

afterEach(async () => {
  await act(async () => reactRoot.unmount());
  vi.clearAllTimers();
  vi.useRealTimers();
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
  if (scrollDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  if (scrollToDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollTo', scrollToDescriptor);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
  if (animateDescriptor) Object.defineProperty(HTMLElement.prototype, 'animate', animateDescriptor);
  else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function button(name: string, scope: ParentNode = container): HTMLButtonElement {
  const found = [...scope.querySelectorAll<HTMLButtonElement>('button')].find(control =>
    (control.getAttribute('aria-label') ?? control.textContent ?? '').trim() === name);
  expect(found, `Expected button: ${name}`).toBeDefined();
  return found!;
}
async function click(control: HTMLElement) {
  await act(async () => { control.focus(); control.click(); });
}
function financialState(portal: HTMLElement) {
  return {
    controls: [...portal.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')].map(control => ({
      value: control.value,
      checked: control instanceof HTMLInputElement ? control.checked : undefined,
      selectedIndex: control instanceof HTMLSelectElement ? control.selectedIndex : undefined,
    })),
    due: container.querySelector('[data-testid="receipt-due"]')?.textContent,
    monthly: container.querySelector('[data-testid="receipt-monthly"]')?.textContent,
    badges: portal.querySelectorAll('[data-clearview-badge]').length,
  };
}
async function setupPlan() {
  await act(async () => reactRoot.render(createElement(App)));
  const portal = container.querySelector<HTMLElement>('[data-testid="portal-root"]')!;
  await act(async () => { portal.innerHTML = plans; });
  await click(button('Rescan portal'));
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  const opener = button('Find on Page: PlanBeta $317/mo');
  const targets = [...portal.querySelectorAll<HTMLElement>('[data-clearview-id]')]
    .filter(element => element.dataset.clearviewId === opener.dataset.cvSource);
  expect(targets).toHaveLength(1);
  return { portal, opener, target: targets[0] };
}

function scrollport(element: HTMLElement, top: number, left = 0) {
  element.style.overflowY = 'auto';
  Object.defineProperties(element, {
    scrollHeight: { configurable: true, value: 1200 },
    clientHeight: { configurable: true, value: 600 },
  });
  element.scrollTop = top;
  element.scrollLeft = left;
  return element;
}

it('stops source scroll containers and document at their current positions before Back removes the banner, then reveals the opener', async () => {
  const { portal, opener } = await setupPlan();
  // Zero offset still matters: a queued smooth scroll may not have started.
  scrollport(portal, 0, 3);
  const viewport = scrollport(container.querySelector<HTMLElement>('.portal-viewport')!, 74, 5);
  const assistant = scrollport(container.querySelector<HTMLElement>('#clearview-review')!, 400);
  vi.stubGlobal('scrollX', 13);
  vi.stubGlobal('scrollY', 2230);
  await click(opener);
  const beforeFinancial = financialState(portal);
  const events: string[] = [];
  for (const type of ['input', 'change', 'submit']) portal.addEventListener(type, event => events.push(event.type));
  const operations: { target: HTMLElement | Window; options: unknown; selectionPresent: boolean }[] = [];
  vi.mocked(HTMLElement.prototype.scrollTo).mockImplementation(function (this: HTMLElement, options: unknown) {
    operations.push({ target: this, options, selectionPresent: !!container.querySelector('.source-selection') });
  });
  vi.mocked(window.scrollTo).mockImplementation((options: unknown) => {
    operations.push({ target: window, options, selectionPresent: !!container.querySelector('.source-selection') });
  });
  vi.mocked(HTMLElement.prototype.scrollIntoView).mockImplementation(function (this: HTMLElement, options) {
    operations.push({ target: this, options, selectionPresent: !!container.querySelector('.source-selection') });
  });
  await click(button('Back to the finding I opened'));
  expect(operations).toHaveLength(4);
  expect(operations.map(operation => operation.target === portal ? 'source' : operation.target === viewport ? 'viewport' : operation.target === window ? 'document' : operation.target === opener ? 'opener' : 'other'))
    .toEqual(['source', 'viewport', 'document', 'opener']);
  expect(operations.map(operation => operation.options)).toEqual([
    { left: 3, top: 0, behavior: 'instant' },
    { left: 5, top: 74, behavior: 'instant' },
    { left: 13, top: 2230, behavior: 'instant' },
    { block: 'nearest', behavior: 'instant' },
  ]);
  expect(operations.map(operation => operation.selectionPresent)).toEqual([true, true, true, false]);
  expect(document.activeElement).toBe(opener);
  expect(assistant.scrollTop).toBe(400);
  expect(financialState(portal)).toEqual(beforeFinancial);
  expect(events).toEqual([]);
});

it.each(['focus', 'wheel', 'departure'] as const)('does not cancel later scrolling or recover focus after newer %s during source scroll cancellation', async attention => {
  const { portal, opener } = await setupPlan();
  scrollport(portal, 36);
  scrollport(container.querySelector<HTMLElement>('.portal-viewport')!, 74);
  await click(opener);
  const next = button('Rescan portal');
  const stop = vi.mocked(HTMLElement.prototype.scrollTo);
  stop.mockImplementationOnce(() => {
    if (attention === 'focus') next.focus();
    else if (attention === 'wheel') document.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 }));
    else window.dispatchEvent(new Event('blur'));
  });
  const reveal = vi.mocked(HTMLElement.prototype.scrollIntoView);
  reveal.mockClear();
  await click(button('Back to the finding I opened'));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(stop.mock.contexts[0]).toBe(portal);
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(reveal).not.toHaveBeenCalled();
  expect(document.activeElement).not.toBe(opener);
  if (attention === 'focus') expect(document.activeElement).toBe(next);
  expect(container.querySelector('.source-selection')).toBeNull();
});

it('does not cancel scrolling through an equal-looking replacement of the accepted source', async () => {
  const { portal, opener, target } = await setupPlan();
  scrollport(portal, 36);
  await click(opener);
  target.replaceWith(target.cloneNode(true));
  await click(button('Back to the finding I opened'));
  expect(HTMLElement.prototype.scrollTo).not.toHaveBeenCalled();
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(opener);
});

it.each([false, true])('reveals the exact receipt opener immediately after committed Back layout, reduced motion: %s', async reduce => {
  reducedMotion = reduce;
  const { portal, opener, target } = await setupPlan();
  const beforeFinancial = financialState(portal);
  const events: string[] = [];
  for (const type of ['input', 'change', 'submit']) portal.addEventListener(type, event => events.push(event.type));
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  scroll.mockClear();
  await click(opener);
  expect(container.querySelector('.source-selection p')?.textContent).toBe('PlanBeta $317/mo');
  expect(target.style.outline).not.toBe('');
  // Find aligns outer ancestors instantly. Source-pane replay preserves the
  // motion preference and is covered by source-reveal.test.ts.
  const findCall = scroll.mock.contexts.findIndex(context => context === target);
  expect(findCall).toBeGreaterThanOrEqual(0);
  expect(scroll.mock.calls[findCall][0]).toEqual({ behavior: 'instant', block: 'center', inline: 'nearest' });
  scroll.mockClear();
  const atReveal: { target: HTMLElement; active: Element | null; hasSelection: boolean; notice: string | null }[] = [];
  scroll.mockImplementation(function (this: HTMLElement) {
    atReveal.push({ target: this, active: document.activeElement, hasSelection: !!container.querySelector('.source-selection'),
      notice: container.querySelector('.session-notice')?.textContent ?? null });
  });
  await click(button('Back to the finding I opened'));
  expect(document.activeElement).toBe(opener);
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'instant' });
  expect(atReveal).toHaveLength(1);
  expect(atReveal[0].target).toBe(opener);
  expect(atReveal[0].active).toBe(opener);
  expect(atReveal[0].hasSelection).toBe(false);
  expect(atReveal[0].notice).toContain('Back at the finding you opened.');
  expect(financialState(portal)).toEqual(beforeFinancial);
  expect(events).toEqual([]);
});

it('immediately reveals the assistant fallback when the exact opener is removed, without choosing an equal-looking replacement', async () => {
  const { opener } = await setupPlan();
  await click(opener);
  const replacement = opener.cloneNode(true) as HTMLButtonElement;
  opener.replaceWith(replacement);
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  scroll.mockClear();
  await click(button('Back to the finding I opened'));
  const assistant = container.querySelector('#clearview-review');
  expect(document.activeElement).toBe(assistant);
  expect(document.activeElement).not.toBe(replacement);
  expect(scroll.mock.contexts).toHaveLength(1);
  expect(scroll.mock.contexts[0]).toBe(assistant);
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'instant' });
  expect(container.querySelector('.session-notice')?.textContent).toContain('That finding is no longer visible. You are now at ClearView Assistant.');
});

it.each(['focus', 'wheel', 'departure'] as const)('does not reveal the old opener after newer %s before the Back commit', async attention => {
  const { opener } = await setupPlan();
  await click(opener);
  const back = button('Back to the finding I opened');
  const next = button('Rescan portal');
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  scroll.mockClear();
  await act(async () => {
    back.focus(); back.click();
    if (attention === 'focus') next.focus();
    else if (attention === 'wheel') document.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 }));
    else window.dispatchEvent(new Event('blur'));
  });
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(scroll).not.toHaveBeenCalled();
  expect(document.activeElement).not.toBe(opener);
  if (attention === 'focus') expect(document.activeElement).toBe(next);
});
