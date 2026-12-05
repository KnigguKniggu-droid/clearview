import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';

let reactRoot: Root;
let container: HTMLDivElement;
let reducedMotion = false;
const descriptors = new Map(['scrollIntoView', 'scrollTo', 'animate'].map(name => [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)]));
type Operation = { element: HTMLElement; options: unknown };
const operations: Operation[] = [];

beforeEach(() => {
  reducedMotion = false; operations.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reducedMotion })));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn(function (this: HTMLElement, options: ScrollToOptions) {
    operations.push({ element: this, options });
    this.scrollLeft = options.left ?? this.scrollLeft;
    this.scrollTop = options.top ?? this.scrollTop;
  }) });
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: vi.fn(() => ({ cancel: vi.fn() })) });
  // These are call-contract fixtures. The unchanged browser tests measure layout.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 100, 44)] as unknown as DOMRectList);
  history.replaceState(null, '', '/');
  container = document.createElement('div'); document.body.append(container);
  reactRoot = createRoot(container);
});
afterEach(async () => {
  await act(async () => reactRoot.unmount());
  vi.clearAllTimers(); vi.useRealTimers(); document.body.replaceChildren();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, name);
  }
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});
function button(name: string): HTMLButtonElement {
  const found = [...container.querySelectorAll<HTMLButtonElement>('button')].find(control =>
    (control.getAttribute('aria-label') ?? control.textContent ?? '').trim() === name);
  expect(found, name).toBeDefined(); return found!;
}
async function click(control: HTMLElement) { await act(async () => { control.focus(); control.click(); }); }
function scrollport(element: HTMLElement, left: number, top: number) {
  element.style.overflowX = 'auto'; element.style.overflowY = 'auto';
  Object.defineProperties(element, {
    scrollHeight: { configurable: true, value: 1200 }, clientHeight: { configurable: true, value: 600 },
    scrollWidth: { configurable: true, value: 800 }, clientWidth: { configurable: true, value: 300 },
  });
  element.scrollLeft = left; element.scrollTop = top; return element;
}
async function setup() {
  await act(async () => reactRoot.render(createElement(App)));
  const root = container.querySelector<HTMLElement>('[data-testid="portal-root"]')!;
  await act(async () => { root.innerHTML = '<div class="nested"><label>Plan <select><option>PlanAlpha $12/mo</option><option selected>PlanBeta $317/mo</option></select></label></div>'; });
  await click(button('Rescan portal'));
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  const opener = button('Find on Page: PlanBeta $317/mo');
  const target = [...root.querySelectorAll<HTMLElement>('[data-clearview-id]')].find(element => element.dataset.clearviewId === opener.dataset.cvSource)!;
  const inner = scrollport(root.querySelector<HTMLElement>('.nested')!, -4, 0);
  const viewport = scrollport(container.querySelector<HTMLElement>('.portal-viewport')!, 9, 23);
  const outer = scrollport(container.querySelector<HTMLElement>('.browser-frame')!, 0, 5);
  const assistant = scrollport(container.querySelector<HTMLElement>('#clearview-review')!, 0, 401);
  viewport.style.scrollPaddingBottom = '162px'; target.style.scrollMarginTop = '17px';
  return { root, opener, target, inner, viewport, outer, assistant };
}
function nativeAlignment(state: Awaited<ReturnType<typeof setup>>, reaction?: () => void) {
  vi.mocked(HTMLElement.prototype.scrollIntoView).mockImplementation(function (this: HTMLElement, options) {
    operations.push({ element: this, options });
    if (this !== state.target) return;
    expect(container.querySelector('.source-selection')).not.toBeNull();
    expect(container.querySelector('.session-notice')?.textContent).toContain('Matching source found.');
    state.inner.scrollLeft = -24; state.inner.scrollTop = 190;
    state.viewport.scrollLeft = 55; state.viewport.scrollTop = 370;
    state.outer.scrollTop = 88;
    vi.stubGlobal('scrollX', 0); vi.stubGlobal('scrollY', 2100);
    reaction?.();
  });
}
function finance(root: HTMLElement) {
  return { due: container.querySelector('[data-testid="receipt-due"]')?.textContent,
    monthly: container.querySelector('[data-testid="receipt-monthly"]')?.textContent,
    selected: root.querySelector('select')?.selectedIndex, value: root.querySelector('select')?.value,
    badges: root.querySelectorAll('[data-clearview-badge]').length };
}

it.each([false, true])('retains native document alignment and replays only measured source boxes, reduced motion: %s', async reduced => {
  reducedMotion = reduced;
  const state = await setup(); nativeAlignment(state);
  const before = finance(state.root), events: string[] = [];
  for (const type of ['input', 'change', 'submit']) state.root.addEventListener(type, event => events.push(event.type));
  await click(state.opener);
  expect(operations[0].element).toBe(state.target);
  expect(operations[0].options).toEqual({ behavior: 'instant', block: 'center', inline: 'nearest' });
  expect(HTMLElement.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  expect(operations.map(operation => operation.element === state.target ? 'source' : operation.element === state.inner ? 'inner' : operation.element === state.viewport ? 'viewport' : 'other'))
    .toEqual(reduced ? ['source'] : ['source', 'inner', 'viewport', 'inner', 'viewport']);
  expect(operations.slice(1).map(operation => operation.options)).toEqual(reduced ? [] : [
    { left: -4, top: 0, behavior: 'instant' }, { left: 9, top: 23, behavior: 'instant' },
    { left: -24, top: 190, behavior: 'smooth' }, { left: 55, top: 370, behavior: 'smooth' },
  ]);
  expect(window.scrollY).toBe(2100); expect(window.scrollTo).not.toHaveBeenCalled();
  expect(state.outer.scrollTop).toBe(88); expect(state.assistant.scrollTop).toBe(401);
  expect(state.viewport.style.scrollPaddingBottom).toBe('162px'); expect(state.target.style.scrollMarginTop).toBe('17px');
  expect(document.activeElement).toBe(state.opener);
  expect(state.target.style.outline).toContain('3px');
  expect(finance(state.root)).toEqual(before); expect(events).toEqual([]);
  await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
  expect(state.target.style.outline).toBe('');
  expect(operations).toHaveLength(reduced ? 1 : 5); // No delayed reveal or correction.
});

it('rejects a missing direct source viewport instead of falling back to all-ancestor scrolling', async () => {
  const state = await setup(); nativeAlignment(state);
  const wrapper = document.createElement('div'); state.viewport.append(wrapper); wrapper.append(state.root);
  await click(state.opener);
  expect(operations).toEqual([]);
  expect(state.target.style.outline).toBe('');
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(container.querySelector('.source-location-error')?.textContent).toContain('could not be shown in its sample pane');
});

it.each(['focus', 'departure', 'replace'] as const)('stops replay and pulse after synchronous %s during native alignment', async change => {
  const state = await setup();
  const other = button('Rescan portal');
  nativeAlignment(state, () => {
    if (change === 'focus') other.focus();
    else if (change === 'departure') window.dispatchEvent(new Event('blur'));
    else state.target.replaceWith(state.target.cloneNode(true));
  });
  await click(state.opener);
  expect(operations).toHaveLength(1);
  expect(state.target.style.outline).toBe('');
  expect(vi.mocked(HTMLElement.prototype.animate).mock.contexts.filter(context => context === state.target)).toHaveLength(0);
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(container.querySelector('.source-selection')).toBeNull();
  if (change === 'focus') expect(document.activeElement).toBe(other);
  if (change === 'replace') expect(container.querySelector('.source-location-error')?.textContent).toContain('This source changed');
});

it.each(['instant', 'smooth'] as const)('stops the finite replay when newer attention arrives during a source %s write', async mode => {
  const state = await setup(); nativeAlignment(state);
  const original = vi.mocked(HTMLElement.prototype.scrollTo).getMockImplementation()!;
  vi.mocked(HTMLElement.prototype.scrollTo).mockImplementation(function (this: HTMLElement, options: unknown) {
    Reflect.apply(original, this, [options]);
    if (this === state.inner && (options as ScrollToOptions).behavior === mode) {
      document.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 100 }));
    }
  });
  await click(state.opener);
  expect(operations).toHaveLength(mode === 'instant' ? 2 : 4);
  expect(state.target.style.outline).toBe('');
  expect(vi.mocked(HTMLElement.prototype.animate).mock.contexts.filter(context => context === state.target)).toHaveLength(0);
  expect(window.scrollY).toBe(2100); expect(window.scrollTo).not.toHaveBeenCalled();
  expect(container.querySelector('.source-selection')).toBeNull();
});

it('does not start a stale Find after newer focus before the layout commit', async () => {
  const state = await setup(); nativeAlignment(state);
  const other = button('Rescan portal');
  await act(async () => { state.opener.focus(); state.opener.click(); other.focus(); });
  expect(operations).toEqual([]);
  expect(state.target.style.outline).toBe('');
  expect(document.activeElement).toBe(other);
});
