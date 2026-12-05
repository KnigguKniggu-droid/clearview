import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';

let reactRoot: Root;
let container: HTMLDivElement;
const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
const plans = '<label>Plan <select><option>PlanAlpha $12/mo</option><option selected>PlanBeta $317/mo</option></select></label>';
let hostElementSequence = 0;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  // Real clipping, wrapping and native keyboard activation belong to browser tests.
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
async function elapse(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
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
  await elapse(100);
  const opener = button('Find on Page: PlanBeta $317/mo');
  const sourceId = opener.dataset.cvSource!;
  const targets = [...portal.querySelectorAll<HTMLElement>('[data-clearview-id]')].filter(element => element.dataset.clearviewId === sourceId);
  expect(targets).toHaveLength(1);
  return { portal, opener, target: targets[0] };
}
async function locatedPlan() {
  const state = await setupPlan();
  const originalStyle = state.target.getAttribute('style');
  await click(state.opener);
  expect(state.target.style.outline).not.toBe('');
  await elapse(1600);
  expect(state.target.getAttribute('style')).toBe(originalStyle);
  expect(container.querySelector('.source-selection p')?.textContent).toBe('PlanBeta $317/mo');
  return { ...state, originalStyle, repeat: button('Highlight again', container.querySelector('.source-selection')!) };
}

it('repeats the expired real outline without changing financial controls and returns to the exact receipt opener', async () => {
  const { portal, opener, target } = await setupPlan();
  const beforeMarkup = portal.innerHTML;
  const beforeFinancial = financialState(portal);
  const events: string[] = [];
  for (const type of ['input', 'change', 'submit']) portal.addEventListener(type, event => events.push(event.type));
  await click(opener);
  await elapse(1600);
  expect(portal.innerHTML).toBe(beforeMarkup);
  const repeat = button('Highlight again', container.querySelector('.source-selection')!);
  await click(repeat);
  expect(target.style.outline).not.toBe('');
  expect(document.activeElement).toBe(repeat);
  expect(container.querySelector('.source-selection p')?.textContent).toBe('PlanBeta $317/mo');
  expect(financialState(portal)).toEqual(beforeFinancial);
  await elapse(1600);
  expect(portal.innerHTML).toBe(beforeMarkup);
  expect(events).toEqual([]);
  await click(button('Back to the finding I opened'));
  expect(document.activeElement).toBe(opener);
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(financialState(portal)).toEqual(beforeFinancial);
});

it('retains the finding opener rather than replacing it with the repeat control', async () => {
  await act(async () => reactRoot.render(createElement(App)));
  const opener = [...container.querySelectorAll<HTMLButtonElement>('.finding button[data-cv-source]')]
    .find(control => control.getAttribute('aria-label')?.includes('already selected'));
  expect(opener).toBeDefined();
  await click(opener!);
  await elapse(1600);
  const originalText = container.querySelector('.source-selection p')?.textContent;
  await click(button('Highlight again'));
  expect(container.querySelector('.source-selection p')?.textContent).toBe(originalText);
  await click(button('Back to the finding I opened'));
  expect(document.activeElement).toBe(opener);
});

it('restarts the pulse during an active highlight and preserves a newer host outline at cleanup', async () => {
  const { opener, target } = await setupPlan();
  await click(opener);
  await elapse(500);
  await click(button('Highlight again'));
  await elapse(1100);
  expect(target.style.outline).not.toBe('');
  await act(async () => { target.style.setProperty('outline', '2px dotted purple', 'important'); });
  await elapse(500);
  expect(target.style.getPropertyValue('outline')).toBe('2px dotted purple');
  expect(target.style.getPropertyPriority('outline')).toBe('important');
});

it.each(['replace', 'amount', 'duplicate', 'remove'] as const)('rejects %s before the passive scan and leaves stable failure feedback', async change => {
  const { portal, target, repeat } = await locatedPlan();
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  const callsBefore = scroll.mock.calls.length;
  let replacement: HTMLElement | undefined;
  await act(async () => {
    if (change === 'replace') {
      replacement = target.cloneNode(true) as HTMLElement;
      target.replaceWith(replacement);
    } else if (change === 'amount') {
      const option = portal.querySelectorAll('option')[1];
      option.textContent = 'PlanBeta $999/mo';
    } else if (change === 'duplicate') {
      replacement = target.cloneNode(true) as HTMLElement;
      target.after(replacement);
    } else target.remove();
    // No timer advances between the host change and the explicit repeat action.
    repeat.focus(); repeat.click();
  });
  expect(target.style.outline).toBe('');
  expect(replacement?.style.outline ?? '').toBe('');
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(container.querySelector('#clearview-session-notice')?.textContent).toMatch(/changed|no longer/i);
  expect(container.querySelector('#clearview-session-notice')?.textContent).not.toContain('Matching source found');
  expect(document.activeElement).toBe(button('Rescan portal'));
  // A failure may reveal its recovery control, but must not scroll the stale source.
  const newTargets = scroll.mock.contexts.slice(callsBefore);
  expect(newTargets).not.toContain(target);
  if (replacement) expect(newTargets).not.toContain(replacement);
  await elapse(100);
  expect(container.querySelector('#clearview-session-notice')?.textContent).toMatch(/changed|no longer/i);
});

it('reports a fresh-scan exception without highlighting and recovers the removed repeat focus to Rescan', async () => {
  const { portal, target, repeat } = await locatedPlan();
  const beforeFinancial = financialState(portal);
  const query = portal.querySelectorAll;
  let rejectedTraversal = false;
  const injectedFailure = vi.spyOn(portal, 'querySelectorAll').mockImplementation(selector => {
    // The identity precheck still works; a new traversal of the host DOM fails.
    if (selector === '*' && !rejectedTraversal) {
      rejectedTraversal = true;
      throw new Error('Host DOM traversal failed');
    }
    return query.call(portal, selector);
  });
  await click(repeat);
  injectedFailure.mockRestore();
  expect(rejectedTraversal).toBe(true);
  expect(target.style.outline).toBe('');
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(container.querySelector('#clearview-session-notice')?.textContent).toContain('This source could not be checked.');
  expect(document.activeElement).toBe(button('Rescan portal'));
  expect(financialState(portal)).toEqual(beforeFinancial);
  await elapse(100);
  expect(container.querySelector('#clearview-session-notice')?.textContent).toContain('This source could not be checked.');
});

it.each([false, true])('keeps passive-scan failure visible when repeating without a current report (newer attention: %s)', async newerAttention => {
  const { portal, target, repeat } = await locatedPlan();
  const beforeMarkup = portal.innerHTML;
  const query = portal.querySelectorAll;
  let rejectedTraversal = false;
  const injectedFailure = vi.spyOn(portal, 'querySelectorAll').mockImplementation(selector => {
    if (selector === '*' && !rejectedTraversal) {
      rejectedTraversal = true;
      throw new Error('Passive host scan failed');
    }
    return query.call(portal, selector);
  });
  // A resize schedules the ordinary passive scan without changing the source.
  await act(async () => { window.dispatchEvent(new Event('resize')); });
  await elapse(100);
  injectedFailure.mockRestore();
  expect(rejectedTraversal).toBe(true);
  expect(container.querySelector('.error-message')?.textContent).toContain('Passive host scan failed');
  expect(repeat.isConnected).toBe(true);
  expect(portal.innerHTML).toBe(beforeMarkup);
  const laterControl = button('Reset Demo');
  await act(async () => {
    repeat.focus(); repeat.click();
    if (newerAttention) laterControl.focus();
  });
  expect(container.querySelector('#clearview-session-notice')?.textContent).toContain('This source could not be checked.');
  expect(container.querySelector('.error-message')?.textContent).toContain('Passive host scan failed');
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(document.activeElement).toBe(newerAttention ? laterControl : button('Rescan portal'));
  expect(target.style.outline).toBe('');
  expect(portal.innerHTML).toBe(beforeMarkup);
  await elapse(100);
  expect(container.querySelector('#clearview-session-notice')?.textContent).toContain('This source could not be checked.');
  expect(container.querySelector('.error-message')?.textContent).toContain('Passive host scan failed');
});

it.each(['replace', 'focus'] as const)('respects a synchronous host %s reaction during fresh source registration', async reaction => {
  const { portal, target, repeat } = await locatedPlan();
  const other = button('Rescan portal');
  let reacted = false;
  let replacement: HTMLElement | undefined;
  const tag = `cv-repeat-host-${++hostElementSequence}`;
  customElements.define(tag, class extends HTMLElement {
    static observedAttributes = ['data-clearview-id'];
    attributeChangedCallback() {
      if (reacted) return;
      reacted = true;
      if (reaction === 'replace') {
        replacement = target.cloneNode(true) as HTMLElement;
        target.replaceWith(replacement);
      } else other.focus();
    }
  });
  const newPrice = document.createElement(tag);
  newPrice.textContent = 'Separate service $7.00/mo';
  await act(async () => {
    // Attribute registration invokes the actual custom-element lifecycle
    // synchronously during a scan, before its caller can act on the result.
    portal.append(newPrice);
    repeat.focus(); repeat.click();
  });
  expect(reacted).toBe(true);
  expect(newPrice.hasAttribute('data-clearview-id')).toBe(true);
  expect(target.style.outline).toBe('');
  expect(replacement?.style.outline ?? '').toBe('');
  expect(container.querySelector('#clearview-session-notice')?.textContent).not.toContain('Matching source found');
  expect(document.activeElement).toBe(other);
  if (reaction === 'replace') {
    expect(container.querySelector('.source-selection')).toBeNull();
    expect(container.querySelector('#clearview-session-notice')?.textContent).toMatch(/changed|no longer/i);
  } else {
    expect(container.querySelector('.source-selection')).not.toBeNull();
    expect(container.querySelector('#clearview-session-notice')?.textContent).toContain('Highlight canceled.');
  }
});

it('does not reclaim newer attention when a stale repeat is canceled before commit', async () => {
  const { portal, target, repeat } = await locatedPlan();
  const other = button('Rescan portal');
  await act(async () => {
    portal.querySelectorAll('option')[1].textContent = 'PlanBeta $999/mo';
    repeat.focus(); repeat.click();
    other.focus();
  });
  expect(target.style.outline).toBe('');
  expect(document.activeElement).toBe(other);
  expect(container.querySelector('#clearview-session-notice')?.textContent).toContain('Highlight canceled.');
  await elapse(100);
  expect(target.style.outline).toBe('');
  expect(document.activeElement).toBe(other);
});

it.each(['focus', 'blur', 'wheel'] as const)('does not highlight after %s changes attention before the repeat commits', async attention => {
  const { target, repeat } = await locatedPlan();
  const other = button('Rescan portal');
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  const sourceCalls = scroll.mock.contexts.filter(context => context === target).length;
  await act(async () => {
    repeat.focus(); repeat.click();
    if (attention === 'focus') other.focus();
    else if (attention === 'blur') window.dispatchEvent(new Event('blur'));
    else document.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }));
  });
  expect(target.style.outline).toBe('');
  expect(scroll.mock.contexts.filter(context => context === target)).toHaveLength(sourceCalls);
  if (attention === 'focus') expect(document.activeElement).toBe(other);
});

it('clears the repeat selection on Reset Demo and cannot replay the former source', async () => {
  const { repeat, target } = await locatedPlan();
  await click(button('Reset Demo'));
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(repeat.isConnected).toBe(false);
  expect(target.isConnected).toBe(false);
  await elapse(2000);
  expect(container.querySelector('.source-selection')).toBeNull();
  expect(container.querySelector('[data-testid="receipt-monthly"]')?.textContent).toBe('$29.99');
});
