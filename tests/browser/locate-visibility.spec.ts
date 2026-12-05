import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

async function saveGeometry(testInfo: TestInfo, name: string, geometry: unknown) {
  // CI retains test-results even when successful traces are discarded.
  const evidencePath = testInfo.outputPath(name);
  await writeFile(evidencePath, JSON.stringify(geometry, null, 2));
  await testInfo.attach(name, { path: evidencePath, contentType: 'application/json' });
}

async function sourceState(page: Page) {
  return page.getByTestId('portal-root').evaluate(root => ({
    inputs: [...root.querySelectorAll('input')].map(input => ({
      name: input.name, type: input.type, checked: input.checked, value: input.value,
      attributes: [...input.attributes].map(attribute => [attribute.name, attribute.value]).sort()
    })),
    monthly: root.querySelector('[data-testid="portal-monthly"]')?.textContent,
    badges: root.querySelectorAll('[data-clearview-badge]').length
  }));
}

async function sourceGeometry(page: Page, id: string) {
  return page.evaluate(sourceId => {
    const portal = document.querySelector('[data-testid="portal-root"]')!;
    const targets = [...portal.querySelectorAll<HTMLElement>('[data-clearview-id]')].filter(element => element.dataset.clearviewId === sourceId);
    if (targets.length !== 1) return { found: targets.length, visible: false };
    const target = targets[0], rect = target.getBoundingClientRect();
    const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const ancestors = [];
    for (let element = target.parentElement; element && element !== document.body; element = element.parentElement) {
      const style = getComputedStyle(element), bounds = element.getBoundingClientRect();
      const clipsX = /^(auto|scroll|hidden|clip)$/.test(style.overflowX);
      const clipsY = /^(auto|scroll|hidden|clip)$/.test(style.overflowY);
      if (!clipsX && !clipsY) continue;
      const boundsInsideBorder = { left: bounds.left + element.clientLeft, top: bounds.top + element.clientTop,
        right: bounds.left + element.clientLeft + element.clientWidth, bottom: bounds.top + element.clientTop + element.clientHeight };
      ancestors.push({ className: element.className, ...boundsInsideBorder });
      if (clipsX) { clip.left = Math.max(clip.left, boundsInsideBorder.left); clip.right = Math.min(clip.right, boundsInsideBorder.right); }
      if (clipsY) { clip.top = Math.max(clip.top, boundsInsideBorder.top); clip.bottom = Math.min(clip.bottom, boundsInsideBorder.bottom); }
    }
    const centerHit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return { found: 1, sourceId, text: target.textContent, rect: rect.toJSON(), clip, ancestors,
      centerHit: centerHit ? { tag: centerHit.tagName, sourceId: centerHit.getAttribute('data-clearview-id'), targetOrChild: target.contains(centerHit) } : null,
      viewport: { width: innerWidth, height: innerHeight }, scrollY,
      portalScrollTop: document.querySelector('.portal-viewport')?.scrollTop,
      visible: rect.width > 0 && rect.height > 0 && rect.left >= clip.left - 1 && rect.right <= clip.right + 1
        && rect.top >= clip.top - 1 && rect.bottom <= clip.bottom + 1 };
  }, id);
}

for (const viewport of [{ width: 640, height: 360 }, { width: 320, height: 360 }, { width: 320, height: 640 },
  { width: 768, height: 800 }, { width: 768, height: 801 }, { width: 1440, height: 900 }]) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    for (const targetKind of (viewport.width === 320 && viewport.height === 360 ? ['fee', 'payment control'] : ['fee'])) {
    test(`Locate reveals its actual ${targetKind} at ${viewport.width}x${viewport.height}, motion ${reducedMotion}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion }); await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      if (viewport.width === 320 && viewport.height === 360) {
        await page.addStyleTag({ content: '.source-selection { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } .source-selection p { margin-bottom: 2em !important; } .source-selection button { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }' });
      }
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      const opener = targetKind === 'fee' ? page.locator('.receipt-lines button[title*="Administrative Facility Fee"]')
        : page.getByRole('button', { name: 'Find on Page: A button is hard to use with a keyboard', exact: true });
      const sourceId = await opener.getAttribute('data-cv-source');
      expect(sourceId).toMatch(/^cv-\d+$/);
      const source = targetKind === 'fee' ? page.getByTestId('facility-fee') : page.getByTestId('portal-root').locator('.portal-pay');
      await expect(source).toHaveAttribute('data-clearview-id', sourceId!);
      const originalStyle = await source.getAttribute('style');
      const originalState = await sourceState(page);
      await page.getByTestId('portal-root').evaluate(root => {
        const events: string[] = []; Reflect.set(window, '__clearviewLocateEvents', events);
        for (const name of ['input', 'change', 'submit']) root.addEventListener(name, event => events.push(event.type));
      });
      for (let attempt = 0; attempt < 2; attempt++) {
        // Locator click may reveal the source action. Nothing scrolls the target after this action.
        await opener.click();
        await expect(page.locator('.source-selection')).toContainText(targetKind === 'fee' ? 'Administrative Facility Fee: $149.00' : 'Submit Payment & Intake');
        await expect(source).toHaveAttribute('style', /outline/);
        // Wait for product highlight cleanup, not a test delay or scroll correction.
        if (originalStyle === null) await expect(source).not.toHaveAttribute('style');
        else await expect(source).toHaveAttribute('style', originalStyle);
        const geometry = await sourceGeometry(page, sourceId!);
        await saveGeometry(testInfo, `located-source-${attempt + 1}.json`, geometry);
        await page.screenshot({ path: testInfo.outputPath(`located-source-${attempt + 1}.png`), fullPage: false, caret: 'initial' });
        expect.soft(geometry.visible, 'The actual bound source must remain inside the viewport and clipping ancestors after Locate settles.').toBe(true);
        expect.soft(geometry.centerHit?.targetOrChild, 'The actual source center must not be covered by another element.').toBe(true);
        expect(await sourceState(page)).toEqual(originalState);
        expect(await page.evaluate(() => Reflect.get(window, '__clearviewLocateEvents'))).toEqual([]);
        await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
        await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
        const returnButton = page.getByRole('button', { name: 'Back to the finding I opened' });
        // Measure before click: locator.click() can conceal an offscreen return control by scrolling it into view.
        const returnGeometry = await returnButton.evaluate(button => {
          const rect = button.getBoundingClientRect();
          return { rect: rect.toJSON(), viewport: { width: innerWidth, height: innerHeight },
            visible: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
            centerHit: button.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)),
            fontSize: parseFloat(getComputedStyle(button).fontSize) };
        });
        await saveGeometry(testInfo, `return-control-${attempt + 1}.json`, returnGeometry);
        expect.soft(returnGeometry.visible, 'The return control must be visible while the located source is visible.').toBe(true);
        expect.soft(returnGeometry.centerHit, 'The return control must be reachable without scrolling or being covered.').toBe(true);
        expect(returnGeometry.rect.height).toBeGreaterThanOrEqual(44);
        expect(returnGeometry.fontSize).toBeGreaterThanOrEqual(16);
        const sourceRect = geometry.rect, backRect = returnGeometry.rect;
        // Reserve both the return focus ring (6px) and the source pulse (11px).
        expect.soft(sourceRect && (sourceRect.bottom + 17 <= backRect.top || sourceRect.top - 17 >= backRect.bottom
          || sourceRect.right + 17 <= backRect.left || sourceRect.left - 17 >= backRect.right),
        'The return focus ring and source highlight must not overlap.').toBe(true);
        const repeat = page.getByRole('button', { name: 'Highlight again', exact: true });
        const repeatGeometry = await repeat.evaluate(button => {
          const rect = button.getBoundingClientRect();
          return { rect: rect.toJSON(), visible: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
            centerHit: button.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)),
            reserve: getComputedStyle(document.documentElement).getPropertyValue('--cv-source-actions-space') };
        });
        await saveGeometry(testInfo, `repeat-control-${attempt + 1}.json`, repeatGeometry);
        expect.soft(repeatGeometry.visible, 'Repeat must be visible beside Back without a test scroll correction.').toBe(true);
        expect.soft(repeatGeometry.centerHit, 'Repeat must not be covered.').toBe(true);
        expect(repeatGeometry.rect.height).toBeGreaterThanOrEqual(44);
        const repeatRect = repeatGeometry.rect;
        expect.soft(repeatRect.bottom <= backRect.top || repeatRect.top >= backRect.bottom
          || repeatRect.right <= backRect.left || repeatRect.left >= backRect.right, 'The source actions must not overlap.').toBe(true);
        await returnButton.focus();
        await returnButton.press('Tab');
        await expect(repeat).toBeFocused();
        await repeat.press(attempt === 0 ? 'Enter' : 'Space');
        await expect(source).toHaveAttribute('style', /outline/);
        await expect(repeat).toBeFocused();
        if (originalStyle === null) await expect(source).not.toHaveAttribute('style');
        else await expect(source).toHaveAttribute('style', originalStyle);
        const repeatedGeometry = await sourceGeometry(page, sourceId!);
        await saveGeometry(testInfo, `repeated-source-${attempt + 1}.json`, repeatedGeometry);
        expect.soft(repeatedGeometry.visible).toBe(true);
        expect.soft(repeatedGeometry.centerHit?.targetOrChild).toBe(true);
        expect(await sourceState(page)).toEqual(originalState);
        expect(await page.evaluate(() => Reflect.get(window, '__clearviewLocateEvents'))).toEqual([]);
        await page.screenshot({ path: testInfo.outputPath(`repeated-source-${attempt + 1}.png`), caret: 'initial' });
        await returnButton.click();
        await expect(opener).toBeFocused();
        await expect(page.locator('.source-selection')).toHaveCount(0);
        try {
          await expect.poll(() => opener.evaluate(button => {
            const rect = button.getBoundingClientRect();
            return rect.top >= 6 && rect.bottom <= innerHeight - 6 && rect.left >= 6 && rect.right <= innerWidth - 6;
          }), { message: 'Return must reveal the original action and its complete focus ring after layout changes.' }).toBe(true);
        } finally {
          const returned = await opener.evaluate(button => ({ rect: button.getBoundingClientRect().toJSON(),
            viewport: { width: innerWidth, height: innerHeight }, focused: document.activeElement === button,
            outline: getComputedStyle(button).outline, outlineOffset: getComputedStyle(button).outlineOffset,
            scrollY, inspectorScrollTop: document.querySelector('.hud-scroll')?.scrollTop }));
          await saveGeometry(testInfo, `returned-opener-${attempt + 1}.json`, returned);
        }
      }
    });
    }
  }
}
