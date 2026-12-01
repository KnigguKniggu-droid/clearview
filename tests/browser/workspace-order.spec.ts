import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function tabTo(page: Page, selector: string, text?: string) {
  for (let step = 0; step < 220; step++) {
    if (await page.evaluate(({ selector, text }) => document.activeElement?.matches(selector) && (!text || document.activeElement.textContent?.trim() === text), { selector, text })) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Keyboard could not reach ${selector}: ${text ?? ''}`);
}
async function exportJson(page: Page) {
  await tabTo(page, 'summary[aria-label="Export report"]'); await page.keyboard.press('Enter');
  await tabTo(page, '.export-menu button', 'JSON · Reopen in ClearView');
  const pending = page.waitForEvent('download'); await page.keyboard.press('Enter');
  const download = await pending; expect(await download.failure()).toBeNull();
  await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
  return readFile((await download.path())!, 'utf8');
}
async function sourceState(page: Page) {
  return page.getByTestId('portal-root').evaluate(root => ({
    html: root.outerHTML,
    inputs: Array.from(root.querySelectorAll('input,select,textarea')).map(node => {
      const input = node as HTMLInputElement;
      return { value: input.value, checked: input.checked, disabled: input.disabled };
    })
  }));
}
async function focusedRegion(page: Page) {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element?.closest('.guard-column')) return 'assistant';
    if (element?.closest('.portal-column')) return 'source';
    if (element?.closest('.page-footer')) return 'footer';
    return 'other';
  });
}
async function footer(page: Page, label: string) {
  await tabTo(page, '.page-footer button', label); await page.keyboard.press('Enter');
}
async function chooseFile(page: Page, label: string, key: 'Enter' | 'Space', buffer: Buffer) {
  await tabTo(page, 'button', label);
  const pending = page.waitForEvent('filechooser'); await page.keyboard.press(key);
  await (await pending).setFiles({ name: 'keyboard-retry.json', mimeType: 'application/json', buffer });
}

for (const width of [320, 768, 1440]) {
  test(`closed Export follows assistant then source without a clipped input stop at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    const original = await sourceState(page); await exportJson(page);
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Rescan portal' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect.soft(await page.evaluate(() => !!document.activeElement?.closest('.topbar'))).toBe(true);
    expect.soft(await page.evaluate(() => document.activeElement?.matches('input[type=file]'))).toBe(false);
    await tabTo(page, 'summary[aria-label="Export report"]');
    await page.keyboard.press('Tab');
    await expect.soft(page.getByTestId('safe-toggle')).toBeFocused();
    const regions: string[] = [];
    for (let step = 0; step < 160; step++) {
      const region = await focusedRegion(page);
      if (region === 'footer') break;
      if (regions.at(-1) !== region) regions.push(region);
      await page.keyboard.press('Tab');
    }
    await testInfo.attach('actual-region-order', { body: JSON.stringify({ width, regions }), contentType: 'application/json' });
    expect(regions).toEqual(['assistant', 'source']);
    expect(await focusedRegion(page)).toBe('footer');
    expect(await sourceState(page)).toEqual(original);
    const source = await page.locator('#source-panel').boundingBox();
    const assistant = await page.locator('#clearview-review').boundingBox();
    expect(source).not.toBeNull(); expect(assistant).not.toBeNull();
    if (width < 1000) expect(assistant!.y + assistant!.height).toBeLessThanOrEqual(source!.y);
    else { expect(source!.x + source!.width).toBeLessThan(assistant!.x); expect(Math.abs(source!.y - assistant!.y)).toBeLessThan(1); }
  });
}

test('native skip links focus the assistant and sample without intercepting Tab', async ({ page }) => {
  await page.goto('/'); await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to inspector', exact: true })).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#clearview-review')).toBeFocused();
  await page.keyboard.press('Tab'); await expect(page.getByTestId('safe-toggle')).toBeFocused();
  await page.goto('/'); await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to sample page', exact: true })).toBeFocused();
  await page.keyboard.press('Enter'); await expect(page.locator('#source-panel')).toBeFocused();
  await page.keyboard.press('Tab'); await expect(page.getByRole('link', { name: 'Open sample', exact: true })).toBeFocused();
});

test('Skip to inspector uses main when help or the empty report has no assistant', async ({ page }) => {
  await page.goto('/'); await tabTo(page, '.header-get-extension'); await page.keyboard.press('Enter');
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to sample page', exact: true })).toHaveCount(0);
  await tabTo(page, '.skip-link', 'Skip to inspector'); await page.keyboard.press('Enter');
  await expect(page.locator('#live-audit')).toBeFocused();
  await footer(page, 'Open report');
  await expect(page.getByRole('heading', { name: 'Keep the evidence in view.' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to sample page', exact: true })).toHaveCount(0);
  await tabTo(page, '.skip-link', 'Skip to inspector'); await page.keyboard.press('Enter');
  await expect(page.locator('#live-audit')).toBeFocused();
});

for (const width of [320, 1440]) {
  test(`visible import controls support Enter, Space and same-file error retry at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    const json = await exportJson(page); await footer(page, 'Open report');
    const input = page.getByLabel('Open ClearView report file', { exact: true });
    const badFile = Buffer.from('{broken');
    await chooseFile(page, 'Open a ClearView report', 'Enter', badFile);
    await expect(page.getByRole('alert')).toContainText('not valid JSON'); await expect(input).toHaveValue('');
    await tabTo(page, 'button[aria-label="Dismiss error"]'); await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await chooseFile(page, 'Open a ClearView report', 'Space', badFile);
    await expect(page.getByRole('alert')).toContainText('not valid JSON'); await expect(input).toHaveValue('');
    await chooseFile(page, 'Open a ClearView report', 'Enter', Buffer.from(json));
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
    await chooseFile(page, 'Open another', 'Space', Buffer.from(json));
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
    await expect(page.getByRole('link', { name: 'Skip to sample page', exact: true })).toHaveCount(0);
    await tabTo(page, '.skip-link', 'Skip to inspector'); await page.keyboard.press('Enter');
    await expect(page.locator('#clearview-review')).toBeFocused();
  });
}
