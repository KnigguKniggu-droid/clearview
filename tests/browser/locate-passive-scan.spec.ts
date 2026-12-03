import { test, expect } from '@playwright/test';

test.describe.configure({ retries: 0 });

type Order = 'scan-before-click' | 'click-before-scan';
type Probe = {
  ready: () => { captured: number; due: boolean; cancelled: boolean };
  run: (order: Order) => void;
  outlined: () => boolean;
  dispose: () => Record<string, unknown>;
};
type ProbeWindow = Window & { c112LocateProbe?: Probe };

for (const order of ['scan-before-click', 'click-before-scan'] as const) {
  test(`C112 Locate survives controlled passive scan overlap: ${order}`, async ({ page }, testInfo) => {
    // The final, real resize supplies the application event whose timer we hold.
    await page.setViewportSize({ width: 319, height: 640 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(page.locator('.source-selection')).toHaveCount(0);
    const opener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
    const source = page.getByTestId('facility-fee');
    const originalStyle = await source.getAttribute('style');
    let evidence: Record<string, unknown> | undefined;
    try {
      await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>('[data-testid="portal-root"]');
        const target = root?.querySelector<HTMLElement>('[data-testid="facility-fee"]');
        const button = document.querySelector<HTMLButtonElement>('.receipt-lines button[title*="Administrative Facility Fee"]');
        if (!root || !target || !button || !target.dataset.clearviewId || button.dataset.cvSource !== target.dataset.clearviewId) {
          throw new Error('C112 setup: missing or mismatched actual source');
        }
        const sourceId = target.dataset.clearviewId;
        const events: { name: string; at: number; trusted?: boolean }[] = [];
        const record = (name: string, trusted?: boolean) => events.push({ name, at: performance.now(), ...(trusted === undefined ? {} : { trusted }) });
        const state = () => ({ text: root.textContent, inputs: [...root.querySelectorAll('input')].map(input => ({
          name: input.name, type: input.type, value: input.value, checked: input.checked,
          attributes: [...input.attributes].map(attribute => [attribute.name, attribute.value]).sort(),
        })), monthly: root.querySelector('[data-testid="portal-monthly"]')?.textContent, badges: root.querySelectorAll('[data-clearview-badge]').length });
        const original = state();
        const originalTargetStyle = target.getAttribute('style');
        const geometry = () => {
          const rect = target.getBoundingClientRect();
          const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
          for (let parent = target.parentElement; parent; parent = parent.parentElement) {
            const style = getComputedStyle(parent), bounds = parent.getBoundingClientRect();
            if (/^(auto|scroll|hidden|clip)$/.test(style.overflowX)) {
              clip.left = Math.max(clip.left, bounds.left + parent.clientLeft);
              clip.right = Math.min(clip.right, bounds.left + parent.clientLeft + parent.clientWidth);
            }
            if (/^(auto|scroll|hidden|clip)$/.test(style.overflowY)) {
              clip.top = Math.max(clip.top, bounds.top + parent.clientTop);
              clip.bottom = Math.min(clip.bottom, bounds.top + parent.clientTop + parent.clientHeight);
            }
          }
          const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
          return { rect: rect.toJSON(), clip, scrollY, viewport: { width: innerWidth, height: innerHeight },
            visible: rect.width > 0 && rect.height > 0 && rect.left >= clip.left - 1 && rect.right <= clip.right + 1 && rect.top >= clip.top - 1 && rect.bottom <= clip.bottom + 1,
            centerHit: !!hit && target.contains(hit) };
        };
        const mutations: { oldValue: string | null; value: string | null }[] = [];
        const collect = (records: MutationRecord[]) => {
          for (const mutation of records) mutations.push({ oldValue: mutation.oldValue, value: target.getAttribute('style') });
        };
        const observer = new MutationObserver(collect);
        observer.observe(target, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
        const hasOutline = () => {
          const scratch = document.createElement('div');
          return mutations.some(mutation => [mutation.oldValue, mutation.value].some(value => {
            scratch.style.cssText = value ?? '';
            return scratch.style.getPropertyPriority('outline') === 'important' && scratch.style.outline.includes('3px');
          }));
        };
        const sourceEvents: string[] = [];
        const onSourceEvent = (event: Event) => sourceEvents.push(event.type);
        for (const name of ['input', 'change', 'submit']) root.addEventListener(name, onSourceEvent);
        const onClick = (event: MouseEvent) => record('locate-click-event', event.isTrusted);
        button.addEventListener('click', onClick);

        const nativeSetTimeout = window.setTimeout;
        const nativeClearTimeout = window.clearTimeout;
        let resizeEvent: Event | undefined;
        let captured = 0, armed = true, scanWalks = 0;
        let held: { id: number; callback: () => void; due: boolean; cancelled: boolean; executed: boolean } | undefined;
        const onResize = (event: Event) => {
          record('resize-event', event.isTrusted);
          resizeEvent = event;
        };
        window.addEventListener('resize', onResize, true);
        const hookedSetTimeout: typeof window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
          if (!armed || !resizeEvent || resizeEvent.eventPhase === Event.NONE || delay !== 80 || typeof handler !== 'function') return nativeSetTimeout.call(window, handler, delay, ...args);
          armed = false; captured++;
          record('passive-timer-captured');
          const id = nativeSetTimeout.call(window, () => { if (held) { held.due = true; record('passive-timer-due'); } }, delay);
          held = { id, callback: () => { Reflect.apply(handler, window, args); }, due: false, cancelled: false, executed: false };
          return id;
        }) as typeof window.setTimeout;
        const hookedClearTimeout: typeof window.clearTimeout = ((id?: number) => {
          if (held?.id === id && !held.executed) { held.cancelled = true; record('held-timer-cancelled'); }
          nativeClearTimeout.call(window, id);
        }) as typeof window.clearTimeout;
        window.setTimeout = hookedSetTimeout;
        window.clearTimeout = hookedClearTimeout;
        const restoreTimers = () => {
          if (window.setTimeout === hookedSetTimeout) window.setTimeout = nativeSetTimeout;
          if (window.clearTimeout === hookedClearTimeout) window.clearTimeout = nativeClearTimeout;
          window.removeEventListener('resize', onResize, true);
        };
        let actionOrder: Order | undefined;
        let beforeLocate: ReturnType<typeof geometry> | undefined;
        (window as ProbeWindow).c112LocateProbe = {
          ready: () => ({ captured, due: held?.due ?? false, cancelled: held?.cancelled ?? false }),
          outlined: () => { collect(observer.takeRecords()); return hasOutline(); },
          run: requestedOrder => {
            if (captured !== 1 || !held?.due || held.cancelled || held.executed) throw new Error('C112 setup: no single due, uncancelled passive callback');
            if (!button.isConnected || button.disabled || root.querySelector('[data-testid="facility-fee"]') !== target) throw new Error('C112 setup: source/action identity changed');
            beforeLocate = geometry();
            if (beforeLocate.visible) throw new Error('C112 setup: target was already visible');
            actionOrder = requestedOrder;
            // Restore native timers before running application code. In particular,
            // its 1500ms outline cleanup and subsequent passive scans stay real.
            restoreTimers();
            const flush = () => {
              const request = held!;
              request.executed = true;
              record('scan-callback-start');
              const query = root.querySelectorAll;
              root.querySelectorAll = ((selector: string) => {
                if (selector === '*') scanWalks++;
                return query.call(root, selector);
              }) as typeof query;
              try { request.callback(); } finally { root.querySelectorAll = query; record('scan-callback-end'); }
            };
            const click = () => { record('locate-click-start'); button.click(); record('locate-click-return'); };
            // Deliberately one browser task, without awaiting a render between calls.
            record('controlled-task-start');
            if (requestedOrder === 'scan-before-click') { flush(); click(); } else { click(); flush(); }
            record('controlled-task-end');
          },
          dispose: () => {
            collect(observer.takeRecords()); observer.disconnect();
            restoreTimers();
            if (held && !held.executed) nativeClearTimeout.call(window, held.id);
            for (const name of ['input', 'change', 'submit']) root.removeEventListener(name, onSourceEvent);
            button.removeEventListener('click', onClick);
            const outlineObserved = hasOutline();
            return { model: 'Controlled callback scheduling and programmatic click; no React-state replacement or trusted-pointer claim',
              actionOrder, events,
              actionSequence: events.filter(event => /^(scan-callback-|locate-click-)/.test(event.name)).map(event => event.name),
              captured, due: held?.due, cancelled: held?.cancelled, executed: held?.executed,
              scanWalks, timerHooksRestored: window.setTimeout === nativeSetTimeout && window.clearTimeout === nativeClearTimeout,
              sourceId, sameSource: root.querySelector('[data-testid="facility-fee"]') === target && target.dataset.clearviewId === sourceId,
              original, current: state(), originalStyle: originalTargetStyle, finalStyle: target.getAttribute('style'),
              sourceEvents, mutations, outlineObserved, beforeLocate, geometry: geometry(),
              sourceSelection: document.querySelector('.source-selection')?.textContent ?? '',
              notice: document.querySelector('.session-notice')?.textContent ?? '',
              localError: document.querySelector('.source-location-error')?.textContent ?? '' };
          },
        };
      });
      await page.setViewportSize({ width: 320, height: 640 });
      await expect.poll(() => page.evaluate(() => (window as ProbeWindow).c112LocateProbe!.ready())).toEqual({ captured: 1, due: true, cancelled: false });
      // Setup may reveal the action. Nothing scrolls the source after activation.
      await opener.scrollIntoViewIfNeeded();
      await opener.focus();
      await page.evaluate(requestedOrder => (window as ProbeWindow).c112LocateProbe!.run(requestedOrder), order);
      await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $149.00');
      await expect.poll(() => page.evaluate(() => (window as ProbeWindow).c112LocateProbe!.outlined()), {
        message: 'The actual source must receive its Locate outline within the normal assertion window.',
      }).toBe(true);
      await expect(source).toHaveAttribute('style', originalStyle!); // Actual product pulse cleanup, if a pulse occurred.
      evidence = await page.evaluate(() => (window as ProbeWindow).c112LocateProbe!.dispose());
      expect.soft(evidence.timerHooksRestored).toBe(true);
      expect.soft(evidence.events).toEqual(expect.arrayContaining([
        expect.objectContaining({ name: 'resize-event', trusted: true }),
        expect.objectContaining({ name: 'locate-click-event', trusted: false }),
      ]));
      const scanSequence = ['scan-callback-start', 'scan-callback-end'];
      const clickSequence = ['locate-click-start', 'locate-click-event', 'locate-click-return'];
      expect.soft(evidence.actionSequence).toEqual(order === 'scan-before-click' ? [...scanSequence, ...clickSequence] : [...clickSequence, ...scanSequence]);
      expect.soft(evidence.scanWalks, 'The saved callback must execute the real analyzer root walk.').toBeGreaterThan(0);
      expect.soft(evidence.sameSource).toBe(true);
      expect.soft(evidence.current).toEqual(evidence.original);
      expect.soft(evidence.sourceEvents).toEqual([]);
      expect.soft(evidence.finalStyle).toBe(evidence.originalStyle);
      expect.soft(evidence.outlineObserved, 'The real bound source must receive the Locate outline, including a transient pulse.').toBe(true);
      expect.soft(evidence.geometry).toMatchObject({ visible: true, centerHit: true, viewport: { width: 320, height: 640 } });
      if (evidence.outlineObserved === false) expect.soft(evidence.notice, 'A cancelled Locate must not claim it added an outline.').not.toContain('briefly added an outline');
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    } finally {
      evidence ??= await page.evaluate(() => (window as ProbeWindow).c112LocateProbe?.dispose() ?? { setupIncomplete: true });
      await testInfo.attach('passive-scan-locate.json', { body: JSON.stringify(evidence, null, 2), contentType: 'application/json' });
      await page.screenshot({ path: testInfo.outputPath('passive-scan-locate.png'), fullPage: false });
    }
  });
}
