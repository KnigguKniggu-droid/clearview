import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

test.describe.configure({ retries: 0 });

type Box = { top: number; right: number; bottom: number; left: number; width: number; height: number };
type NodeDescription = { tag: string; id: string; label: string; text: string; connected: boolean;
  sourceId: string | null; withinFee: boolean; withinPayment: boolean; feeTarget: boolean; paymentTarget: boolean; back: boolean } | null;
type ScrollState = { top: number; left: number; scrollHeight: number; scrollWidth: number; clientHeight: number; clientWidth: number;
  behavior: string; paddingTop: string; paddingBottom: string; overflowAnchor: string };
type ScrollMargins = { top: string; right: string; bottom: string; left: string };
type Snapshot = { viewport: { width: number; height: number }; scroll: { x: number; y: number };
  scrollContainers: { document: ScrollState; portal: ScrollState; hud: ScrollState }; paymentScrollMargins: ScrollMargins; sourceActionsReserve: string;
  feeConnected: boolean; paymentConnected: boolean; targetConnected: boolean; paymentBox: Box;
  paymentSourceId: string | null; targetSourceId: string | null; active: NodeDescription;
  center: { x: number; y: number; hitsPayment: boolean; hit: NodeDescription };
  notice: string; selection: string; repeats: number };
type FinancialState = { inputs: { name: string; type: string; value: string; checked: boolean; attributes: string[][] }[];
  due: string | null; monthly: string | null; portalText: string | null; badges: number };
type EventRecord = { phase: string; type: string; trusted?: boolean; x?: number; y?: number;
  scrollCall?: { id: number; argumentCount: number; options: boolean | null | Record<string, string>;
    receiver: NodeDescription; receiverBox: Box; receiverMargins: ScrollMargins; nativeReturned?: boolean };
  target?: NodeDescription; hitAtPointer?: NodeDescription; path?: NodeDescription[]; snapshot: Snapshot; at: number };
type Probe = { mark: (phase: string) => Snapshot; snapshot: () => Snapshot; positionPayment: () => Snapshot;
  settle: () => Promise<{ settled: boolean; frames: number; snapshot: Snapshot }>;
  financial: () => FinancialState; records: () => EventRecord[];
  finish: () => { records: EventRecord[]; dropped: number; observationErrors: number; scrollCalls: number; scrollIntoViewRestored: boolean;
    sourceEvents: string[]; original: FinancialState; current: FinancialState; snapshot: Snapshot } };
type ProbeWindow = Window & { clearviewPointerProbe?: Probe };

// The diagnostic observes events and synchronously forwards native scrollIntoView
// once. It does not replace handlers, timers, React state, focus or event defaults.
// Geometry reads add overhead and may influence the timing of the observed race.
function installPointerProbe() {
  const portal = document.querySelector<HTMLElement>('[data-testid="portal-root"]');
  const fee = document.querySelector<HTMLButtonElement>('.receipt-lines button[title*="Administrative Facility Fee"]');
  const payment = document.querySelector<HTMLButtonElement>('button[aria-label="Find on Page: A button is hard to use with a keyboard"]');
  const target = portal?.querySelector<HTMLElement>('.portal-pay');
  if (!portal || !fee || !payment || !target) throw new Error('Missing exact pointer-test source bindings');
  const feeTargets = [...portal.querySelectorAll<HTMLElement>('[data-clearview-id]')].filter(element => element.dataset.clearviewId === fee.dataset.cvSource);
  const portalViewport = portal.closest<HTMLElement>('.portal-viewport');
  const hud = payment.closest<HTMLElement>('.hud-scroll');
  const documentScroller = document.scrollingElement;
  const scrollDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
  const nativeScrollIntoView = Element.prototype.scrollIntoView;
  if (feeTargets.length !== 1 || !portalViewport || !hud || !documentScroller || !scrollDescriptor || typeof nativeScrollIntoView !== 'function') {
    throw new Error('Missing exact scroll diagnostic bindings');
  }
  const rect = (element: Element): Box => {
    const box = element.getBoundingClientRect();
    return { top: box.top, right: box.right, bottom: box.bottom, left: box.left, width: box.width, height: box.height };
  };
  const describe = (node: EventTarget | null): NodeDescription => node instanceof Element ? {
    tag: node.tagName, id: node.id, label: node.getAttribute('aria-label') ?? '', text: node.textContent?.trim().slice(0, 100) ?? '',
    connected: node.isConnected, sourceId: node.getAttribute('data-clearview-id'), withinFee: fee.contains(node), withinPayment: payment.contains(node),
    feeTarget: feeTargets[0] === node, paymentTarget: target === node,
    back: node.closest('button')?.textContent?.includes('Back to the finding I opened') ?? false,
  } : null;
  const scrollState = (element: Element): ScrollState => {
    const style = getComputedStyle(element);
    return { top: element.scrollTop, left: element.scrollLeft, scrollHeight: element.scrollHeight, scrollWidth: element.scrollWidth,
      clientHeight: element.clientHeight, clientWidth: element.clientWidth, behavior: style.scrollBehavior,
      paddingTop: style.scrollPaddingTop, paddingBottom: style.scrollPaddingBottom, overflowAnchor: style.getPropertyValue('overflow-anchor') };
  };
  const margins = (element: Element): ScrollMargins => {
    const style = getComputedStyle(element);
    return { top: style.scrollMarginTop, right: style.scrollMarginRight, bottom: style.scrollMarginBottom, left: style.scrollMarginLeft };
  };
  const snapshot = (): Snapshot => {
    const paymentBox = rect(payment), x = (paymentBox.left + paymentBox.right) / 2, y = (paymentBox.top + paymentBox.bottom) / 2;
    const hit = document.elementFromPoint(x, y);
    return { viewport: { width: innerWidth, height: innerHeight }, scroll: { x: scrollX, y: scrollY },
      scrollContainers: { document: scrollState(documentScroller), portal: scrollState(portalViewport), hud: scrollState(hud) },
      paymentScrollMargins: margins(payment), sourceActionsReserve: document.documentElement.style.getPropertyValue('--cv-source-actions-space'),
      feeConnected: fee.isConnected, paymentConnected: payment.isConnected, targetConnected: target.isConnected, paymentBox,
      paymentSourceId: payment.dataset.cvSource ?? null, targetSourceId: target.dataset.clearviewId ?? null,
      active: describe(document.activeElement), center: { x, y, hitsPayment: !!hit && payment.contains(hit), hit: describe(hit) },
      notice: document.querySelector('.session-notice')?.textContent ?? '', selection: document.querySelector('.source-selection')?.textContent ?? '',
      repeats: [...document.querySelectorAll('button')].filter(button => button.textContent?.trim() === 'Highlight again').length };
  };
  const financial = (): FinancialState => ({ inputs: [...portal.querySelectorAll('input')].map(input => ({
    name: input.name, type: input.type, value: input.value, checked: input.checked,
    attributes: [...input.attributes].map(attribute => [attribute.name, attribute.value]).sort(),
  })), due: document.querySelector('[data-testid="receipt-due"]')?.textContent ?? null,
  monthly: document.querySelector('[data-testid="receipt-monthly"]')?.textContent ?? null,
  portalText: portal.textContent, badges: portal.querySelectorAll('[data-clearview-badge]').length });
  const original = financial(), records: EventRecord[] = [], sourceEvents: string[] = [];
  let phase = 'installed', dropped = 0, observationErrors = 0, scrollCalls = 0;
  const record = (type: string, event?: Event, scrollCall?: EventRecord['scrollCall']) => {
    if (records.length >= 400) { dropped++; return; }
    records.push({ phase, type, ...(event ? { trusted: event.isTrusted, target: describe(event.target), path: event.composedPath().slice(0, 6).map(describe) } : {}),
      ...(event instanceof MouseEvent ? { x: event.clientX, y: event.clientY,
        hitAtPointer: describe(document.elementFromPoint(event.clientX, event.clientY)) } : {}),
      ...(scrollCall ? { scrollCall } : {}), snapshot: snapshot(), at: performance.now() });
  };
  function observedScrollIntoView(this: Element, ...args: Parameters<Element['scrollIntoView']>): ReturnType<Element['scrollIntoView']> {
    const id = ++scrollCalls;
    const observe = (type: string, nativeReturned?: boolean) => {
      try {
        const option = args[0];
        // Read only plain own data fields. Do not invoke option getters before
        // the native method or stringify arbitrary caller objects.
        const options = typeof option === 'boolean' ? option : option && typeof option === 'object'
          ? Object.fromEntries(['behavior', 'block', 'inline', 'container'].map(name => {
            const descriptor = Object.getOwnPropertyDescriptor(option, name);
            return [name, descriptor && 'value' in descriptor && typeof descriptor.value === 'string' ? descriptor.value : 'UNOBSERVED'];
          })) : null;
        record(type, undefined, { id, argumentCount: args.length, options, receiver: describe(this), receiverBox: rect(this),
          receiverMargins: margins(this), ...(nativeReturned === undefined ? {} : { nativeReturned }) });
      } catch { observationErrors++; }
    };
    observe('scrollIntoView-before');
    let nativeReturned = false;
    try {
      const result = Reflect.apply(nativeScrollIntoView, this, args);
      nativeReturned = true;
      return result;
    } finally {
      // Preserve the native return or exception even if observation fails.
      observe('scrollIntoView-after', nativeReturned);
    }
  }
  const observed = ['pointerdown', 'mousedown', 'focusin', 'pointerup', 'mouseup', 'click', 'scroll'] as const;
  const onEvent = (event: Event) => record(event.type, event);
  const onSourceEvent = (event: Event) => sourceEvents.push(event.type);
  observed.forEach(name => document.addEventListener(name, onEvent, true));
  ['input', 'change', 'submit'].forEach(name => portal.addEventListener(name, onSourceEvent));
  (window as ProbeWindow).clearviewPointerProbe = {
    mark(next) { phase = next; record('phase'); return snapshot(); }, snapshot, financial, records: () => records.slice(),
    positionPayment() {
      phase = 'payment-viewport-setup';
      record('before-setup-scroll');
      // Preserve a visible center while the lower edge is ~2px outside the
      // viewport, matching the reported short-window precondition. This is
      // explicit viewport setup, not an uninterrupted owner-Chrome race claim.
      window.scrollBy({ top: Math.round(rect(payment).bottom - innerHeight - 2), behavior: 'instant' });
      record('after-setup-scroll');
      return snapshot();
    },
    async settle() {
      let previous = snapshot(), stable = 0;
      for (let frames = 1; frames <= 180; frames++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        const current = snapshot();
        stable = Math.abs(current.scroll.y - previous.scroll.y) < .1 && Math.abs(current.paymentBox.top - previous.paymentBox.top) < .1 ? stable + 1 : 0;
        if (stable >= 8) { record('back-scroll-settled'); return { settled: true, frames, snapshot: current }; }
        previous = current;
      }
      record('back-scroll-did-not-settle');
      return { settled: false, frames: 180, snapshot: snapshot() };
    },
    finish() {
      observed.forEach(name => document.removeEventListener(name, onEvent, true));
      ['input', 'change', 'submit'].forEach(name => portal.removeEventListener(name, onSourceEvent));
      if (Element.prototype.scrollIntoView === observedScrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', scrollDescriptor);
      const restoredDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');
      const scrollIntoViewRestored = restoredDescriptor?.value === nativeScrollIntoView
        && restoredDescriptor?.configurable === scrollDescriptor.configurable && restoredDescriptor?.enumerable === scrollDescriptor.enumerable
        && restoredDescriptor?.writable === scrollDescriptor.writable;
      return { records, dropped, observationErrors, scrollCalls, scrollIntoViewRestored, sourceEvents, original, current: financial(), snapshot: snapshot() };
    },
  };
  Object.defineProperty(Element.prototype, 'scrollIntoView', { ...scrollDescriptor, value: observedScrollIntoView });
}

async function mark(page: Page, phase: string) {
  const state = await page.evaluate(value => (window as ProbeWindow).clearviewPointerProbe!.mark(value), phase);
  expect(state.viewport).toEqual({ width: 320, height: 226 });
  expect(state.feeConnected && state.paymentConnected && state.targetConnected).toBe(true);
  expect(state.paymentSourceId).toBe(state.targetSourceId);
  return state;
}

async function pointerAt(page: Page, point: { x: number; y: number }) {
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  // Observe the down/up boundary without moving, focusing, or scrolling it.
  await page.evaluate(() => (window as ProbeWindow).clearviewPointerProbe!.mark('pointer-held'));
  await page.mouse.up();
}

async function backPoint(page: Page) {
  return page.getByRole('button', { name: 'Back to the finding I opened', exact: true }).evaluate(button => {
    const box = button.getBoundingClientRect(), x = (box.left + box.right) / 2, y = (box.top + box.bottom) / 2;
    const hit = document.elementFromPoint(x, y);
    return { x, y, exposed: x > 0 && x < innerWidth && y > 0 && y < innerHeight && !!hit && button.contains(hit), viewport: { width: innerWidth, height: innerHeight } };
  });
}

for (const motion of ['no-preference', 'reduce'] as const) {
  for (const timing of ['immediate', 'settled'] as const) {
    test(`partial-pointer boundary after fee Back: ${timing}, motion ${motion}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 320, height: 226 });
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      await page.evaluate(installPointerProbe);
      let delivered = false;
      let precondition: Snapshot | undefined;
      try {
        await mark(page, 'fee-find');
        // Setup may reveal the fee action. The payment action below never uses
        // locator.click(), locator.focus(), or locator scroll correction.
        await page.locator('.receipt-lines button[title*="Administrative Facility Fee"]').click();
        await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $149.00');
        const firstBack = await backPoint(page);
        expect(firstBack.viewport).toEqual({ width: 320, height: 226 });
        expect(firstBack.exposed).toBe(true);
        await mark(page, 'fee-back');
        await pointerAt(page, firstBack);
        await expect(page.locator('.source-selection')).toHaveCount(0);
        await mark(page, 'after-fee-back');
        if (timing === 'settled') {
          const result = await page.evaluate(() => (window as ProbeWindow).clearviewPointerProbe!.settle());
          expect(result.settled, 'Back geometry must settle within the bounded observation window').toBe(true);
          expect(result.snapshot.viewport).toEqual({ width: 320, height: 226 });
        }
        precondition = await page.evaluate(() => (window as ProbeWindow).clearviewPointerProbe!.positionPayment());
        expect(precondition.viewport).toEqual({ width: 320, height: 226 });
        expect(precondition.paymentBox.top).toBeGreaterThan(0);
        expect(precondition.paymentBox.bottom).toBeGreaterThan(226.5);
        expect(precondition.paymentBox.bottom).toBeLessThanOrEqual(229);
        expect(precondition.center.hitsPayment).toBe(true);
        expect(precondition.center.y).toBeLessThan(226);
        expect(precondition.selection).toBe('');
        expect(precondition.notice).toContain('Back at the finding you opened.');
        const beforePointer = await mark(page, 'payment-pointer');
        expect(beforePointer.center.hitsPayment).toBe(true);
        expect(beforePointer.paymentBox.bottom).toBeGreaterThan(226.5);
        expect(beforePointer.paymentBox.bottom).toBeLessThanOrEqual(229);
        const start = await page.evaluate(() => (window as ProbeWindow).clearviewPointerProbe!.records().length);
        await pointerAt(page, beforePointer.center);
        const afterPointer = await mark(page, 'after-payment-pointer');
        const records = await page.evaluate(() => (window as ProbeWindow).clearviewPointerProbe!.records());
        const attempt = records.slice(start);
        expect(attempt.some(event => event.type === 'pointerdown' && event.trusted && event.target?.withinPayment), 'A trusted pointerdown must hit the exact saved payment opener').toBe(true);
        delivered = attempt.some(event => event.type === 'click' && event.trusted && event.target?.withinPayment);
        expect.soft(delivered, 'The exposed partial payment button must receive the native click; an undelivered click is a diagnostic failure, not a skip').toBe(true);
        if (delivered) {
          await expect(page.locator('.source-selection')).toContainText('Submit Payment & Intake');
          await expect(page.getByRole('button', { name: 'Highlight again', exact: true })).toHaveCount(1);
          const paymentTarget = page.getByTestId('portal-root').locator('.portal-pay');
          await expect(paymentTarget).toHaveAttribute('data-clearview-id', precondition.targetSourceId!);
          await expect(paymentTarget).toHaveAttribute('style', /outline/);
          await mark(page, 'payment-delivered');
          const secondBack = await backPoint(page);
          expect(secondBack.viewport).toEqual({ width: 320, height: 226 });
          expect(secondBack.exposed).toBe(true);
          await pointerAt(page, secondBack);
          await expect(page.locator('.source-selection')).toHaveCount(0);
          const returned = await mark(page, 'after-payment-back');
          expect(returned.active?.withinPayment, 'Back must focus the exact original payment finding opener').toBe(true);
          // Inspect the first committed return without waiting for scrolling,
          // focusing the opener again, or correcting its viewport position.
          expect(returned.paymentBox.top, 'The restored focus must already be on screen').toBeGreaterThanOrEqual(0);
          expect(returned.paymentBox.bottom).toBeLessThanOrEqual(returned.viewport.height);
          expect(returned.paymentBox.left).toBeGreaterThanOrEqual(0);
          expect(returned.paymentBox.right).toBeLessThanOrEqual(returned.viewport.width);
          expect(returned.center.hitsPayment, 'The exact restored opener must be exposed immediately').toBe(true);
          expect(returned.notice).toContain('Back at the finding you opened.');
        } else {
          expect(afterPointer.selection).toBe('');
        }
        await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
        await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      } finally {
        const result = await page.evaluate(() => (window as ProbeWindow).clearviewPointerProbe!.finish());
        const evidence = { scope: 'Controlled Chromium native pointer at 320x226; explicit viewport-only partial-target setup, followed by immediate Back exposure checks. No owner-Chrome or physical-pointer claim.',
          diagnosticLimit: 'Native scrollIntoView is forwarded synchronously once. Before/after geometry and scroll-event reads add overhead and may influence race timing. A passing instrumented run does not erase the retained uninstrumented failures.',
          motion, timing, delivered, precondition, ...result };
        const path = testInfo.outputPath('short-window-pointer.json');
        await writeFile(path, JSON.stringify(evidence, null, 2));
        await testInfo.attach('short-window-pointer.json', { path, contentType: 'application/json' });
        await page.screenshot({ path: testInfo.outputPath('short-window-pointer.png'), fullPage: false, caret: 'initial' });
        expect.soft(result.dropped, 'The bounded trace must be complete').toBe(0);
        expect.soft(result.observationErrors, 'Scroll diagnostics must not silently lose observations').toBe(0);
        expect.soft(result.scrollIntoViewRestored, 'The native scrollIntoView descriptor must be restored').toBe(true);
        expect.soft(result.records.every(event => event.snapshot.viewport.width === 320 && event.snapshot.viewport.height === 226), 'Exclude every viewport-changing run').toBe(true);
        expect.soft(result.sourceEvents).toEqual([]);
        expect.soft(result.current).toEqual(result.original);
      }
    });
  }
}
