import { test, expect, type Page } from '@playwright/test';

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

for (const viewport of [{ width: 640, height: 360 }, { width: 320, height: 640 }, { width: 1440, height: 900 }]) {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`Locate reveals its actual fee at ${viewport.width}x${viewport.height}, motion ${reducedMotion}`, async ({ page }, testInfo) => {
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion }); await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      const opener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
      const sourceId = await opener.getAttribute('data-cv-source');
      expect(sourceId).toMatch(/^cv-\d+$/);
      const source = page.getByTestId('facility-fee');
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
        await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $149.00');
        await expect(source).not.toHaveAttribute('style', originalStyle!);
        await expect(source).toHaveAttribute('style', originalStyle!); // Product highlight cleanup, not a test delay or correction.
        const geometry = await sourceGeometry(page, sourceId!);
        await testInfo.attach(`located-fee-${attempt + 1}.json`, { body: JSON.stringify(geometry, null, 2), contentType: 'application/json' });
        await page.screenshot({ path: testInfo.outputPath(`located-fee-${attempt + 1}.png`), fullPage: false, caret: 'initial' });
        expect.soft(geometry.visible, 'The actual bound fee must remain inside the viewport and clipping ancestors after Locate settles.').toBe(true);
        expect.soft(geometry.centerHit?.targetOrChild, 'The actual fee center must not be covered by another element.').toBe(true);
        expect(await sourceState(page)).toEqual(originalState);
        expect(await page.evaluate(() => Reflect.get(window, '__clearviewLocateEvents'))).toEqual([]);
        await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
        await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
        await page.getByRole('button', { name: 'Back to the finding I opened' }).click();
        await expect(opener).toBeFocused();
        await expect(page.locator('.source-selection')).toHaveCount(0);
      }
    });
  }
}
