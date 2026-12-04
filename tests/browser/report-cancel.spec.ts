import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function sampleReport(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}

async function choose(page: Page, label: string, text: string) {
  const pending = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: label, exact: true }).click();
  await (await pending).setFiles({ name: 'cancel-review.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}

async function delayNext(page: Page, key: string) {
  await page.evaluate(key => {
    const original = File.prototype.text;
    File.prototype.text = function () {
      File.prototype.text = original;
      return new Promise<string>((resolve, reject) => {
        document.addEventListener(`release-${key}`, event => {
          const value = (event as CustomEvent<{ text?: string; error?: string }>).detail;
          if (value.error) reject(new Error(value.error));
          else resolve(value.text!);
        }, { once: true });
      });
    };
  }, key);
}

async function release(page: Page, key: string, value: { text?: string; error?: string }) {
  await page.evaluate(async ({ key, value }) => {
    document.dispatchEvent(new CustomEvent(`release-${key}`, { detail: value }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, { key, value });
}

for (const width of [320, 375, 1440]) {
  test(`cancel a pending report without leaving the empty report view at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    const report = await sampleReport(page);
    await page.getByRole('button', { name: 'Open report', exact: true }).click();
    const url = page.url();
    await delayNext(page, 'first');
    await choose(page, 'Open a ClearView report', report);
    const cancel = page.getByRole('button', { name: 'Cancel opening', exact: true });
    await expect(cancel).toBeEnabled();
    await page.keyboard.press('Tab');
    await expect(cancel).toBeFocused();
    const ring = await cancel.evaluate(control => {
      const rect = control.getBoundingClientRect();
      const style = getComputedStyle(control);
      const inset = Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset);
      return {
        top: rect.top - inset, bottom: rect.bottom + inset,
        focusVisible: control.matches(':focus-visible'),
        outlineWidth: Number.parseFloat(style.outlineWidth),
        outlineOffset: Number.parseFloat(style.outlineOffset),
      };
    });
    expect(ring.focusVisible).toBe(true);
    expect(ring.outlineWidth).toBeGreaterThanOrEqual(3);
    expect(ring.outlineOffset).toBeGreaterThanOrEqual(3);
    expect(ring.top).toBeGreaterThanOrEqual(0);
    expect(ring.bottom).toBeLessThanOrEqual(812);
    await cancel.press('Enter');
    await expect(cancel).toHaveCount(0);
    const opener = page.getByRole('button', { name: 'Open a ClearView report', exact: true });
    await expect(opener).toBeEnabled();
    await expect(opener).toBeFocused();
    await expect(page.locator('.report-empty [role="status"]')).toContainText(/cancel/i);
    expect(page.url()).toBe(url);
    await release(page, 'first', { text: report });
    await expect(page.locator('.report-empty')).toBeVisible();
    await expect(opener).toBeFocused();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await choose(page, 'Open a ClearView report', report);
    await expect(page.locator('.saved-report-label')).toHaveText('Saved report');
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
  });
}

test('a canceled replacement cannot finish a newer read or reset the current report filter', async ({ page }) => {
  const first = await sampleReport(page);
  const secondValue = JSON.parse(first);
  secondValue.source.label = 'Second simulated report';
  const second = JSON.stringify(secondValue);
  await page.getByRole('button', { name: 'Open report', exact: true }).click();
  await choose(page, 'Open a ClearView report', first);
  const title = await page.locator('.workspace-toolbar h1').textContent();
  const due = await page.getByTestId('receipt-due').textContent();
  const filter = page.getByRole('button', { name: 'Charges & choices', exact: true });
  await filter.click();
  await delayNext(page, 'old');
  await choose(page, 'Open another', second);
  await page.getByRole('button', { name: 'Cancel opening', exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await delayNext(page, 'new');
  await choose(page, 'Open another', second);
  await release(page, 'old', { text: second });
  await expect(page.getByRole('button', { name: 'Cancel opening', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeDisabled();
  await expect(page.locator('.workspace-toolbar h1')).toHaveText(title!);
  await expect(page.getByTestId('receipt-due')).toHaveText(due!);
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await release(page, 'new', { error: 'Controlled unreadable file' });
  await expect(page.getByRole('alert')).toHaveText('ClearView could not read this file. Choose the file again, or save a fresh ClearView JSON export and try again.');
  await expect(page.getByRole('alert')).not.toContainText('Controlled unreadable file');
  await expect(page.getByRole('button', { name: 'Cancel opening', exact: true })).toHaveCount(0);
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.workspace-toolbar h1')).toHaveText(title!);
  await choose(page, 'Open another', second);
  await expect(page.locator('.workspace-toolbar h1')).toHaveText('Second simulated report');
  await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
});

for (const width of [320, 768]) {
  test(`pending replacement controls leave room for the report heading at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const report = await sampleReport(page);
    await page.getByRole('button', { name: 'Open report', exact: true }).click();
    await choose(page, 'Open a ClearView report', report);
    await delayNext(page, 'layout');
    await choose(page, 'Open another', report);
    const cancel = page.getByRole('button', { name: 'Cancel opening', exact: true });
    await cancel.focus();
    const geometry = await cancel.evaluate(control => {
      const button = control.getBoundingClientRect();
      const heading = document.querySelector('.workspace-toolbar h1')!.getBoundingClientRect();
      return {
        headingWidth: heading.width,
        headingBottom: heading.bottom,
        buttonTop: button.top,
        buttonBottom: button.bottom,
        buttonHeight: button.height,
        fontSize: Number.parseFloat(getComputedStyle(control).fontSize),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(geometry.headingWidth).toBeGreaterThan(width * .75);
    expect(geometry.headingBottom).toBeLessThanOrEqual(geometry.buttonTop);
    expect(geometry.buttonTop).toBeGreaterThanOrEqual(0);
    expect(geometry.buttonBottom).toBeLessThanOrEqual(900);
    expect(geometry.buttonHeight).toBeGreaterThanOrEqual(44);
    expect(geometry.fontSize).toBeGreaterThanOrEqual(16);
    expect(geometry.overflow).toBe(false);
    await cancel.press('Enter');
    await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
  });
}
