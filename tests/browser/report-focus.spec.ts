import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function tabTo(page: Page, selector: string, text?: string) {
  for (let count = 0; count < 220; count++) {
    if (await page.evaluate(({ selector, text }) => document.activeElement?.matches(selector) && (!text || document.activeElement.textContent?.trim() === text), { selector, text })) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Keyboard could not reach ${selector}: ${text ?? ''}`);
}
async function exportJson(page: Page) {
  await tabTo(page, 'summary[aria-label="Export report"]'); await page.keyboard.press('Enter');
  await tabTo(page, '.export-menu button', 'JSON · Reopen in ClearView');
  const pending = page.waitForEvent('download'); await page.keyboard.press('Enter');
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}
async function chooseFile(page: Page, label: string, text: string) {
  await tabTo(page, 'button', label);
  const pending = page.waitForEvent('filechooser'); await page.keyboard.press('Space');
  await (await pending).setFiles({ name: 'focus-report.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}
async function footer(page: Page, label: string) {
  await tabTo(page, '.page-footer button', label); await page.keyboard.press('Enter');
}
async function delayNextRead(page: Page) {
  await page.evaluate(() => {
    const original = File.prototype.text;
    File.prototype.text = function () {
      File.prototype.text = original;
      document.documentElement.dataset.focusReadPending = 'true';
      return new Promise<string>(resolve => document.addEventListener('release-focus-read', event => resolve((event as CustomEvent<string>).detail), { once: true }));
    };
  });
}
async function releaseRead(page: Page, value: string) {
  await page.evaluate(async value => {
    document.dispatchEvent(new CustomEvent('release-focus-read', { detail: value }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, value);
}

for (const width of [320, 1440]) {
  test(`report export failure and retry replace stale feedback at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    await page.getByTestId('safe-toggle').click();
    const removal = page.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
    await expect(removal).not.toBeChecked(); await removal.check();
    await page.getByRole('button', { name: 'Apply Selected Changes' }).click();
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$0.00');
    const source = await page.getByTestId('portal-root').innerHTML();
    const downloadEvents: string[] = [];
    page.on('download', download => downloadEvents.push(download.suggestedFilename()));
    const original = JSON.parse(await exportJson(page));
    await expect(page.locator('.session-notice[role="status"]')).toContainText('JSON report downloaded.');

    await page.evaluate(() => {
      const create = URL.createObjectURL;
      URL.createObjectURL = function () {
        URL.createObjectURL = create;
        throw new Error('Could not save this local report.');
      };
    });
    await page.getByLabel('Export report', { exact: true }).press('Enter');
    await tabTo(page, '.export-menu button', 'JSON · Reopen in ClearView');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toContainText('Could not save this local report.');
    await expect.soft(page.locator('.session-notice[role="status"]')).not.toContainText('report downloaded.');
    await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
    expect(downloadEvents).toEqual(['clearview-audit.json']);
    expect(await page.getByTestId('portal-root').innerHTML()).toBe(source);
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).not.toBeChecked();
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$0.00');
    await page.screenshot({ path: testInfo.outputPath('export-failure.png'), fullPage: false, caret: 'initial' });

    const retried = JSON.parse(await exportJson(page));
    await expect.soft(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.session-notice[role="status"]')).toContainText('JSON report downloaded.');
    await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
    // Each live export has a fresh envelope timestamp; its evidence must stay identical.
    const { createdAt: originalCreatedAt, ...originalEvidence } = original;
    const { createdAt: retryCreatedAt, ...retryEvidence } = retried;
    expect(Number.isFinite(Date.parse(originalCreatedAt))).toBe(true);
    expect(Date.parse(retryCreatedAt)).toBeGreaterThanOrEqual(Date.parse(originalCreatedAt));
    expect(retryEvidence).toEqual(originalEvidence);
    expect(downloadEvents).toEqual(['clearview-audit.json', 'clearview-audit.json']);
    expect(await page.getByTestId('portal-root').innerHTML()).toBe(source);
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).not.toBeChecked();
    await expect.soft(page.getByTestId('safe-toggle')).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath('export-retry.png'), fullPage: false, caret: 'initial' });
    await tabTo(page, '[data-testid="safe-toggle"]'); await page.keyboard.press('Enter');
    await expect(page.getByTestId('safe-toggle')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(page.getByTestId('portal-root').locator('[data-clearview-badge]')).toHaveCount(0);
  });

  test(`keyboard report export returns to its summary at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    await exportJson(page);
    await expect.soft(page.getByLabel('Export report', { exact: true })).toBeFocused();
    await tabTo(page, 'summary[aria-label="Export report"]'); await page.keyboard.press('Enter');
    await tabTo(page, '.export-menu button', 'Markdown · Read and share');
    const download = page.waitForEvent('download'); await page.keyboard.press('Enter'); await download;
    await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
  });

  test(`report navigation, import and error recovery retain meaningful focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    const json = await exportJson(page);
    await footer(page, 'Open report');
    await expect.soft(page.getByRole('heading', { name: 'Keep the evidence in view.' })).toBeFocused();
    await chooseFile(page, 'Open a ClearView report', json);
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect.soft(page.locator('.workspace-toolbar h1')).toBeFocused();
    const title = await page.locator('.workspace-toolbar h1').textContent();
    const due = await page.getByTestId('receipt-due').textContent();
    await chooseFile(page, 'Open another', '{broken');
    await expect(page.getByRole('alert')).toContainText('not valid JSON');
    await expect(page.locator('.workspace-toolbar h1')).toHaveText(title!);
    await expect(page.getByTestId('receipt-due')).toHaveText(due!);
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    await expect.soft(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
    await tabTo(page, 'button[aria-label="Dismiss error"]'); await page.keyboard.press('Enter');
    await expect.soft(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
    const replacement = JSON.parse(json); replacement.source.label = 'Keyboard report fixture B';
    await chooseFile(page, 'Open another', JSON.stringify(replacement));
    await expect(page.locator('.workspace-toolbar h1')).toHaveText(replacement.source.label);
    await expect.soft(page.locator('.workspace-toolbar h1')).toBeFocused();
    await footer(page, 'Live workspace');
    await expect(page.getByTestId('portal-root')).toBeVisible();
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
  });
}

test('a delayed import does not steal deliberate focus or override later navigation', async ({ page }) => {
  await page.goto('/'); const json = await exportJson(page); await footer(page, 'Open report');
  await delayNextRead(page); await chooseFile(page, 'Open a ClearView report', json);
  await expect(page.locator('html')).toHaveAttribute('data-focus-read-pending', 'true');
  await tabTo(page, '.header-get-extension');
  await releaseRead(page, json); await expect(page.locator('.review-state')).toHaveText('Saved report');
  await expect(page.locator('.header-get-extension')).toBeFocused();
  await delayNextRead(page); await chooseFile(page, 'Open another', json);
  await tabTo(page, '.header-get-extension'); await page.keyboard.press('Enter');
  await expect(page.locator('#install-title')).toBeFocused();
  await releaseRead(page, json);
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page.locator('.install-page')).toBeVisible();
  await expect(page.locator('.review-state')).toHaveCount(0);
});

test('invalid import and dismissal preserve an applied sample and its Restore action', async ({ page }) => {
  await page.goto('/'); await tabTo(page, '[data-testid="safe-toggle"]'); await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
  await tabTo(page, '.repair-dialog .primary-button'); await page.keyboard.press('Enter');
  await expect(page.getByTestId('safe-toggle')).toHaveText('Restore Original Page');
  const result = await page.locator('.protection-card').textContent();
  await page.getByLabel('Open ClearView report file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{broken') });
  await expect(page.getByRole('alert')).toContainText('not valid JSON');
  await expect(page.locator('.protection-card')).toHaveText(result!);
  await tabTo(page, 'button[aria-label="Dismiss error"]'); await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Rescan portal' })).toBeFocused();
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  await expect(page.getByTestId('safe-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
});
