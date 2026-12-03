import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { observePendingLocateResize, installPendingLocateProbe } from './locate-passive-probe.mjs';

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
    await page.addInitScript(observePendingLocateResize);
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
      await page.evaluate(installPendingLocateProbe);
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
