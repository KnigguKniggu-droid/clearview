import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import axe from 'axe-core';

const contrastSource = axe.source + ';axe.configure(' + JSON.stringify({ checks: [{ id: 'color-contrast', options: { ignoreUnicode: true, ignoreLength: false, ignorePseudo: false, boldValue: 700, boldTextPt: 14, largeTextPt: 18, contrastRatio: { normal: { expected: 7 }, large: { expected: 7 } }, pseudoSizeThreshold: .25, shadowOutlineEmMax: .1, textStrokeEmMin: .03 } }] }) + ');';

test('review brief provides working visual evidence and a keyboard path to the demo', async ({ page, request }) => {
  await page.goto('/review/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Understand the page.');
  await expect(page.getByRole('heading', { name: 'Actual screenshots of the prototype' })).toBeVisible();
  for (const image of await page.locator('figure img').all()) {
    await image.scrollIntoViewIfNeeded();
    const declaredWidth = Number(await image.getAttribute('width'));
    const declaredHeight = Number(await image.getAttribute('height'));
    expect(declaredWidth).toBeGreaterThan(0);
    expect(declaredHeight).toBeGreaterThan(0);
    await expect.poll(() => image.evaluate(node => ({
      width: (node as HTMLImageElement).naturalWidth,
      height: (node as HTMLImageElement).naturalHeight,
    }))).toEqual({ width: declaredWidth, height: declaredHeight });
    const response = await request.get('/review/' + await image.getAttribute('src'));
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toMatch(/^image\/(?:png|jpeg)(?:;|$)/);
  }
  await page.goto('/review/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to project information' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to project information' })).toHaveCSS('outline-width', '3px');
  await page.getByRole('link', { name: 'Try the live demo', exact: true }).click();
  await expect(page.getByTestId('safe-toggle')).toHaveText('Review Suggested Changes');
});

test('review brief reflows with text spacing and retains high contrast', async ({ page }) => {
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/review/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Understand the page.');
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const result = await new AxeBuilder({ page, axeSource: contrastSource }).analyze();
    await test.info().attach('review-' + width + '-axe.json', { body: JSON.stringify({ violations: result.violations, incomplete: result.incomplete }), contentType: 'application/json' });
    expect(result.violations).toEqual([]);
    expect(result.incomplete.filter(item => item.id === 'color-contrast')).toEqual([]);
    for (const action of await page.locator('header .button,.actions .button,nav a').all()) {
      const bounds = await action.boundingBox();
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
    }
  }
});
