import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [320, 1440]) {
  test(`startup recovery remains readable without application scripts or styles at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/*', route => ['script', 'stylesheet'].includes(route.request().resourceType()) ? route.abort('failed') : route.continue());
    await page.goto('/?startup-check=preserve');
    const shell = page.locator('#clearview-startup');
    await expect(shell.getByRole('heading', { name: 'ClearView is loading' })).toBeVisible({ timeout: 1500 });
    await expect(shell).toContainText('If this message stays here');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const link = shell.getByRole('link', { name: 'Reload this page' });
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    expect(await link.evaluate(element => ({ height: element.getBoundingClientRect().height, outline: getComputedStyle(element).outlineWidth }))).toMatchObject({ outline: '3px' });
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const audit = await new AxeBuilder({ page }).include('#clearview-startup').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(audit.violations).toEqual([]);
    const screenshotPath = test.info().outputPath(`startup-${width}px.png`);
    await page.screenshot({ path: screenshotPath });
    await test.info().attach(`startup-${width}px`, { path: screenshotPath, contentType: 'image/png' });
    await page.unrouteAll();
    await link.press('Enter');
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(shell).toHaveCount(0);
    expect(new URL(page.url()).search).toBe('?startup-check=preserve');
  });
}

test('startup explains the JavaScript requirement when JavaScript is disabled', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport: { width: 320, height: 700 } });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.getByText('ClearView needs JavaScript to inspect this sample page.')).toBeVisible({ timeout: 1500 });
    await expect(page.getByRole('link', { name: 'Reload this page' })).toBeVisible();
  } finally { await context.close(); }
});
