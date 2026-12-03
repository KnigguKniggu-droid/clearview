import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

test.describe.configure({ retries: 0 });

type Order = 'scan-before-click' | 'click-before-scan';
type Mutation = 'none' | 'changed-price' | 'replacement' | 'replacement-newer-focus' | 'replacement-newer-focus-lost' | 'replacement-unfocused' | 'replacement-newer-scroll' | 'replacement-departed' | 'explicit-rescan';
type Probe = {
  ready: () => { captured: number; due: boolean; cancelled: boolean };
  run: (order: Order, mutation: Mutation) => void;
  outlined: () => boolean;
  dispose: () => Record<string, unknown>;
};
type ProbeWindow = Window & {
  c112LocateProbe?: Probe;
  c112ResizeEvent?: Event;
  c112DisposeResize?: () => void;
};

for (const [order, mutation] of [
  ['scan-before-click', 'none'], ['click-before-scan', 'none'],
  ['click-before-scan', 'changed-price'], ['click-before-scan', 'replacement'], ['click-before-scan', 'explicit-rescan'],
  ['click-before-scan', 'replacement-newer-focus'], ['click-before-scan', 'replacement-newer-focus-lost'],
  ['click-before-scan', 'replacement-unfocused'], ['click-before-scan', 'replacement-newer-scroll'], ['click-before-scan', 'replacement-departed'],
] as const) {
  const title = mutation === 'none' ? `C112 Locate survives controlled passive scan overlap: ${order}`
    : `C112 Locate rejects pending work after ${mutation}`;
  test(title, async ({ page }, testInfo) => {
    // The final, real resize supplies the application event whose timer we hold.
    await page.setViewportSize({ width: 319, height: 640 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      // Window resize is AT_TARGET. Register before the application listener,
      // so its synchronous setTimeout sees the event while dispatch is active.
      const probeWindow = window as ProbeWindow;
      const observeResize = (event: Event) => { probeWindow.c112ResizeEvent = event; };
      window.addEventListener('resize', observeResize, true);
      probeWindow.c112DisposeResize = () => {
        window.removeEventListener('resize', observeResize, true);
        delete probeWindow.c112ResizeEvent;
        delete probeWindow.c112DisposeResize;
      };
    });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(page.locator('.source-selection')).toHaveCount(0);
    const opener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
    const source = page.getByTestId('facility-fee');
    const originalStyle = await source.getAttribute('style');
    const originalSourceId = await source.getAttribute('data-clearview-id');
    const isReplacement = mutation.startsWith('replacement');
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
        const originalTargetText = target.textContent;
        let replacement: HTMLElement | undefined;
        let replacementHadOriginalId = false;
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
        const mutations: { node: 'original' | 'replacement'; oldValue: string | null; value: string | null }[] = [];
        const collect = (records: MutationRecord[]) => {
          for (const mutation of records) mutations.push({ node: mutation.target === target ? 'original' : 'replacement',
            oldValue: mutation.oldValue, value: (mutation.target as HTMLElement).getAttribute('style') });
        };
        const observer = new MutationObserver(collect);
        observer.observe(target, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
        const hasOutline = (node?: 'original' | 'replacement') => {
          const scratch = document.createElement('div');
          return mutations.some(mutation => (!node || mutation.node === node) && [mutation.oldValue, mutation.value].some(value => {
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
        let captured = 0, armed = true, scanWalks = 0;
        let held: { id: number; callback: () => void; due: boolean; cancelled: boolean; executed: boolean } | undefined;
        const onResize = (event: Event) => {
          record('resize-event', event.isTrusted);
        };
        window.addEventListener('resize', onResize, true);
        const hookedSetTimeout: typeof window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
          const resizeEvent = (window as ProbeWindow).c112ResizeEvent;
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
          (window as ProbeWindow).c112DisposeResize?.();
        };
        let actionOrder: Order | undefined;
        let fixtureMutation: Mutation = 'none';
        let beforeLocate: ReturnType<typeof geometry> | undefined;
        (window as ProbeWindow).c112LocateProbe = {
          ready: () => ({ captured, due: held?.due ?? false, cancelled: held?.cancelled ?? false }),
          outlined: () => { collect(observer.takeRecords()); return hasOutline(); },
          run: (requestedOrder, requestedMutation) => {
            if (captured !== 1 || !held?.due || held.cancelled || held.executed) throw new Error('C112 setup: no single due, uncancelled passive callback');
            if (!button.isConnected || button.disabled || root.querySelector('[data-testid="facility-fee"]') !== target) throw new Error('C112 setup: source/action identity changed');
            beforeLocate = geometry();
            if (beforeLocate.visible) throw new Error('C112 setup: target was already visible');
            actionOrder = requestedOrder;
            fixtureMutation = requestedMutation;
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
            const change = () => {
              if (requestedMutation === 'none') return;
              record('fixture-' + requestedMutation + '-start');
              if (requestedMutation === 'changed-price') {
                if (target.textContent !== 'Administrative Facility Fee: $149.00') throw new Error('C112 setup: unexpected fee text');
                target.textContent = 'Administrative Facility Fee: $159.00';
              } else if (requestedMutation.startsWith('replacement')) {
                replacement = target.cloneNode(true) as HTMLElement;
                replacementHadOriginalId = replacement.dataset.clearviewId === sourceId;
                observer.observe(replacement, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
                target.replaceWith(replacement);
                if (requestedMutation.startsWith('replacement-newer-focus')) {
                  const other = document.querySelector<HTMLButtonElement>('[data-testid="reset-portal"]');
                  if (!other) throw new Error('Missing newer-focus control');
                  other.focus({ preventScroll: true });
                  if (requestedMutation === 'replacement-newer-focus-lost') other.blur();
                } else if (requestedMutation === 'replacement-newer-scroll') {
                  // Controlled host event, not a physical-wheel claim.
                  const wheel = new WheelEvent('wheel', { deltaY: 100, bubbles: true });
                  document.dispatchEvent(wheel);
                  record('controlled-wheel-event', wheel.isTrusted);
                  window.scrollBy(0, 100);
                } else if (requestedMutation === 'replacement-departed') {
                  // Lifecycle simulation covers departure-then-return bookkeeping.
                  // It is not evidence of a native tab/window switch.
                  window.dispatchEvent(new Event('blur'));
                  window.dispatchEvent(new Event('focus'));
                }

              } else {
                const rescan = document.querySelector<HTMLButtonElement>('button[aria-label="Rescan portal"]');
                if (!rescan || rescan.disabled) throw new Error('C112 setup: unavailable actual Rescan');
                const onRescan = (event: MouseEvent) => record('explicit-rescan-event', event.isTrusted);
                rescan.addEventListener('click', onRescan, { once: true });
                try { rescan.click(); } finally { rescan.removeEventListener('click', onRescan); }
              }
              record('fixture-' + requestedMutation + '-end');
            };
            // Deliberately one browser task, without awaiting a render between calls.
            record('controlled-task-start');
            if (requestedOrder === 'scan-before-click') { flush(); click(); } else { click(); change(); flush(); }
            record('controlled-task-end');
          },
          dispose: () => {
            collect(observer.takeRecords()); observer.disconnect();
            restoreTimers();
            if (held && !held.executed) nativeClearTimeout.call(window, held.id);
            for (const name of ['input', 'change', 'submit']) root.removeEventListener(name, onSourceEvent);
            button.removeEventListener('click', onClick);
            const outlineObserved = hasOutline();
            const current = state();
            return { model: 'Controlled callback scheduling and programmatic click; no React-state replacement or trusted-pointer claim',
              actionOrder, fixtureMutation, events,
              actionSequence: events.filter(event => /^(scan-callback-|locate-click-)/.test(event.name)).map(event => event.name),
              captured, due: held?.due, cancelled: held?.cancelled, executed: held?.executed,
              scanWalks, timerHooksRestored: window.setTimeout === nativeSetTimeout && window.clearTimeout === nativeClearTimeout,
              sourceId, sameSource: root.querySelector('[data-testid="facility-fee"]') === target && target.dataset.clearviewId === sourceId,
              original, current, originalStyle: originalTargetStyle, finalStyle: target.getAttribute('style'),
              controlsUnchanged: JSON.stringify(current.inputs) === JSON.stringify(original.inputs),
              onlyExpectedFeeTextChanged: current.text === original.text?.replace('Administrative Facility Fee: $149.00', 'Administrative Facility Fee: $159.00'),
              originalTargetText, currentTargetText: root.querySelector('[data-testid="facility-fee"]')?.textContent,
              originalOutlined: hasOutline('original'), replacementOutlined: hasOutline('replacement'),
              replacementHadOriginalId, replacementIsCurrent: !!replacement && root.querySelector('[data-testid="facility-fee"]') === replacement,
              replacementCurrentId: replacement?.dataset.clearviewId, replacementStyle: replacement?.getAttribute('style'),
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
      if (mutation === 'replacement-unfocused') await expect(opener).not.toBeFocused();
      else await opener.focus();
      const beforeRequestScroll = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
      const beforeRequestPosition = await opener.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, top: rect.top };
      });
      await page.evaluate(({ requestedOrder, requestedMutation }) => (window as ProbeWindow).c112LocateProbe!.run(requestedOrder, requestedMutation), { requestedOrder: order, requestedMutation: mutation });
      if (mutation === 'none') {
        await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $149.00');
        await expect.poll(() => page.evaluate(() => (window as ProbeWindow).c112LocateProbe!.outlined()), {
          message: 'The actual source must receive its Locate outline within the normal assertion window.',
        }).toBe(true);
        await expect(source).toHaveAttribute('style', originalStyle!); // Actual product pulse cleanup, if a pulse occurred.
      } else {
        if (mutation === 'changed-price') {
          await expect(page.getByTestId('receipt-due')).toHaveText('$344.00');
          await expect(page.locator('.source-location-error')).not.toBeEmpty();
        } else if (isReplacement) {
          await expect(opener).not.toHaveAttribute('data-cv-source', originalSourceId!);
          await expect(page.locator('.session-notice')).toHaveAttribute('role', 'status');
          await expect(page.locator('.session-notice')).toHaveAttribute('aria-live', 'polite');
          await expect(page.locator('.session-notice')).toHaveAttribute('aria-atomic', 'true');
          await expect(page.locator('.session-notice')).toHaveText('This source changed or is no longer on the page. Rescan to review the current content.');
          await expect(page.locator('.source-location-error')).toHaveCount(0);
        } else await expect(page.locator('.session-notice')).toContainText('Scan updated.');
        await expect(page.locator('.source-selection')).toHaveCount(0);
      }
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
      expect.soft(evidence.sameSource).toBe(!isReplacement);
      if (mutation === 'changed-price') {
        expect.soft(evidence.controlsUnchanged).toBe(true);
        expect.soft(evidence.onlyExpectedFeeTextChanged).toBe(true);
        expect.soft(evidence.currentTargetText).toBe('Administrative Facility Fee: $159.00');
      } else expect.soft(evidence.current).toEqual(evidence.original);
      expect.soft(evidence.sourceEvents).toEqual([]);
      expect.soft(evidence.finalStyle).toBe(evidence.originalStyle);
      if (mutation === 'none') {
        expect.soft(evidence.outlineObserved, 'The real bound source must receive the Locate outline, including a transient pulse.').toBe(true);
        expect.soft(evidence.geometry).toMatchObject({ visible: true, centerHit: true, viewport: { width: 320, height: 640 } });
      } else {
        expect.soft(evidence.outlineObserved, 'Rejected pending work must not outline either observed source node.').toBe(false);
        expect.soft(evidence.originalOutlined).toBe(false);
        expect.soft(evidence.replacementOutlined).toBe(false);
        if (isReplacement) {
          expect.soft(evidence.replacementHadOriginalId).toBe(true);
          expect.soft(evidence.replacementIsCurrent).toBe(true);
          expect.soft(evidence.replacementCurrentId).not.toBe(originalSourceId);
          expect.soft(evidence.replacementStyle).toBe(evidence.originalStyle);
        }
      }
      if (evidence.outlineObserved === false) expect.soft(evidence.notice, 'A cancelled Locate must not claim it added an outline.').not.toContain('briefly added an outline');
      await expect(page.getByTestId('receipt-due')).toHaveText(mutation === 'changed-price' ? '$344.00' : '$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      if (mutation === 'changed-price') {
        const message = page.locator('.source-location-error');
        const recoveryMessage = await message.innerText();
        const messageElement = await message.elementHandle();
        const rescan = page.getByRole('button', { name: 'Rescan portal', exact: true });
        await rescan.focus();
        const beforePassive = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
        await page.getByTestId('portal-root').evaluate(root => {
          const marker = document.createElement('span');
          marker.tabIndex = 2;
          marker.textContent = 'Connected error persistence fixture';
          root.append(marker);
        });
        const passiveFinding = page.locator('.finding')
          .filter({ has: page.locator('code').filter({ hasText: /^WCAG-2\.4\.3$/ }) })
          .filter({ has: page.locator('.finding-evidence').filter({ hasText: 'Connected error persistence fixture' }) });
        await expect(passiveFinding).toHaveCount(1);
        evidence.connectedRecovery = {
          message: recoveryMessage, messageStillConnected: await messageElement!.evaluate(element => element.isConnected),
          messageAfterPassive: await message.allTextContents(),
          beforePassive, afterPassive: await page.evaluate(() => ({ x: scrollX, y: scrollY })),
        };
        await expect(message).toHaveText(recoveryMessage);
        expect(await messageElement!.evaluate(element => element.isConnected)).toBe(true);
        await expect(rescan).toBeFocused();
        expect(await page.evaluate(() => ({ x: scrollX, y: scrollY }))).toEqual(beforePassive);
        await expect(source).toHaveAttribute('style', originalStyle!);
        await rescan.press('Enter');
        await expect(message).toHaveCount(0);
        await expect(page.locator('.session-notice')).toContainText('Scan updated.');
        await expect(rescan).toBeFocused();
        await opener.click();
        await expect.poll(() => source.evaluate(element => element.style.outline)).toContain('solid');
        await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $159.00');
        await expect(source).toHaveAttribute('style', originalStyle!);
        await expect(page.getByTestId('receipt-due')).toHaveText('$344.00');
        await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
        evidence.connectedRecovery = { ...(evidence.connectedRecovery as object), newerFocusPreserved: true,
          noScrollReplay: true, explicitRescanCleared: true, freshRequestHighlightedCurrentPrice: true };
        evidence.screenshotPhase = 'Fresh explicit Locate after connected-error persistence and keyboard Rescan';
      }
      if (isReplacement) {
        // The original action was removed with its receipt row. Its recovery
        // result must survive a later real scan without taking newer focus.
        const status = page.locator('.session-notice');
        const recoveryMessage = await status.innerText();
        evidence.recoveryOriginalViewport = await status.evaluate(element => {
          const rect = element.getBoundingClientRect();
          return { viewport: { width: innerWidth, height: innerHeight },
            rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
            fullyVisible: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight,
            activeElement: document.activeElement?.tagName, activeText: document.activeElement?.textContent?.slice(0, 160) };
        });
        await page.screenshot({ path: testInfo.outputPath('replacement-original-viewport.png') });
        const recoveryControl = page.getByRole('button', { name: 'Rescan portal', exact: true });
        if (mutation === 'replacement') {
          await expect(recoveryControl).toBeFocused();
          await expect(recoveryControl).toHaveAttribute('aria-describedby', 'clearview-session-notice');
          await expect(status).toBeInViewport({ ratio: 1 });
          await expect(recoveryControl).toBeInViewport({ ratio: 1 });
          expect((evidence.recoveryOriginalViewport as { fullyVisible: boolean }).fullyVisible).toBe(true);
        } else {
          const currentScroll = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
          const currentPosition = await opener.evaluate(element => {
            const rect = element.getBoundingClientRect();
            return { left: rect.left, top: rect.top };
          });
          if (mutation === 'replacement-newer-focus') await expect(page.getByTestId('reset-portal')).toBeFocused();
          else expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
          // The new status changes document height. Browser scroll anchoring
          // may adjust scrollY to keep the receipt in the same visual position.
          // Verify that position, including the explicit newer scroll, instead
          // of confusing a document-coordinate change with attention theft.
          expect(currentScroll.x).toBe(beforeRequestScroll.x);
          expect(currentPosition.left).toBeCloseTo(beforeRequestPosition.left, 0);
          expect(currentPosition.top).toBeCloseTo(beforeRequestPosition.top
            - (mutation === 'replacement-newer-scroll' ? 100 : 0), 0);
          if (mutation === 'replacement-newer-scroll') expect(evidence.events).toEqual(expect.arrayContaining([
            expect.objectContaining({ name: 'controlled-wheel-event', trusted: false }),
          ]));
          evidence.newerAttention = { mutation, preserved: true, before: beforeRequestScroll, after: currentScroll,
            beforePosition: beforeRequestPosition, afterPosition: currentPosition,
            scope: 'Controlled same-task focus/wheel/departure events; no physical-wheel or native-window-switch claim' };
        }
        await status.scrollIntoViewIfNeeded(); // Evidence framing, not an application focus/scroll claim.
        await page.screenshot({ path: testInfo.outputPath('replacement-rejected-status.png') });
        const rescan = page.getByRole('button', { name: 'Rescan portal', exact: true });
        await rescan.focus();
        await page.getByTestId('portal-root').evaluate(root => {
          const marker = document.createElement('span');
          marker.tabIndex = 2;
          marker.textContent = 'Passive scan recovery fixture';
          root.append(marker);
        });
        const passiveFinding = page.locator('.finding')
          .filter({ has: page.locator('code').filter({ hasText: /^WCAG-2\.4\.3$/ }) })
          .filter({ has: page.locator('.finding-evidence').filter({ hasText: 'Passive scan recovery fixture' }) });
        await expect(passiveFinding).toHaveCount(1);
        await expect(status).toHaveText(recoveryMessage);
        await expect(rescan).toBeFocused();
        await expect(source).toHaveAttribute('style', originalStyle!);
        evidence.recovery = { message: recoveryMessage, survivedPassiveScan: true, newerFocusPreserved: true };

        await rescan.press('Enter');
        await expect(status).toContainText('Scan updated.');
        await expect(status).not.toContainText(recoveryMessage);
        await expect(rescan).toBeFocused();
        await expect(page.locator('.source-location-error')).toHaveCount(0);

        // Rescan makes a current source available. A new, explicit request may
        // locate that new element; the rejected request must never do so.
        await opener.click();
        await expect.poll(() => source.evaluate(element => element.style.outline)).toContain('solid');
        await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $149.00');
        await expect(status).toContainText('Matching source found.');
        await expect(source).toHaveAttribute('data-clearview-id', evidence.replacementCurrentId as string);
        evidence.recovery = { ...(evidence.recovery as object), rescanReplacedRecovery: true,
          freshRequestHighlightedReplacement: true, replacementSourceId: await source.getAttribute('data-clearview-id') };
        evidence.screenshotPhase = 'Fresh explicit Locate retry after successful Rescan; initial rejection is replacement-rejected-status.png';
        await expect(source).toHaveAttribute('style', originalStyle!);
        await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
        await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
        await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
      }
    } finally {
      evidence ??= await page.evaluate(() => (window as ProbeWindow).c112LocateProbe?.dispose() ?? { setupIncomplete: true });
      const evidencePath = testInfo.outputPath('passive-scan-locate.json');
      await writeFile(evidencePath, JSON.stringify(evidence, null, 2));
      await testInfo.attach('passive-scan-locate.json', { path: evidencePath, contentType: 'application/json' });
      await page.screenshot({ path: testInfo.outputPath('passive-scan-locate.png'), fullPage: false });
    }
  });
}
