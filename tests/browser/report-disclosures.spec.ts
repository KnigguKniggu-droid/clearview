import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { parseAuditExport, type AuditExport } from '@clearview/reporting';
import type { FinancialCommitment } from '@clearview/analyzer';

async function exportText(page: Page, format: 'json' | 'markdown' = 'json') {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: format === 'json' ? 'JSON · Reopen in ClearView' : 'Markdown · Read and share', exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}

async function openReport(page: Page, text: string, label = 'Open a ClearView report') {
  const pending = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: label, exact: true }).click();
  await (await pending).setFiles({ name: 'separate-prices.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}

const labels = [
  'Home equipment protection',
  'Priority phone assistance',
  'Metered electricity for the detached workshop and accessible lift equipment',
  '<img src=x onerror="document.documentElement.dataset.reportInjected=1"> & account support',
];

function addSeparatePrices(value: AuditExport) {
  const items: FinancialCommitment[] = labels.map((label, index) => ({
    id: `price-cv-${9001 + index}-0`, clearviewId: `cv-${9001 + index}`, label,
    amountText: index === 2 ? '$0.28/kWh' : '$120/year', numericValue: index === 2 ? 0.28 : 120,
    cadence: index === 2 ? 'unknown' : 'annual', currency: 'USD', amountKind: 'charge',
    includedInTotals: false, isPreselected: false, isHiddenOrLowContrast: false,
    exclusionReason: index === 2 ? 'Usage-based prices depend on actual consumption.' : 'Annual charges are listed separately.',
  }));
  value.report.financialCommitments.push(...items);
  return { value: parseAuditExport(JSON.stringify(value)), items };
}

for (const setting of [{ width: 1440, textScale: 1 }, { width: 320, textScale: 1 }, { width: 320, textScale: 2 }]) {
  test(`saved separate prices retain charge context at ${setting.width}px and ${setting.textScale * 100}% text`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: setting.width, height: 1000 });
    await page.goto('/');
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    const { value, items } = addSeparatePrices(parseAuditExport(await exportText(page)));
    await page.locator('.page-footer').getByRole('button', { name: 'Open report', exact: true }).click();
    await openReport(page, JSON.stringify(value));
    if (setting.textScale === 2) {
      // Text-only magnification of the changed component, not simulated browser zoom.
      await page.addStyleTag({ content: '.other-prices, .other-prices * { font-size: 32px !important; }' });
    }
    const separate = page.locator('.other-prices');
    for (const item of items) {
      await expect(separate.getByText(item.label, { exact: true })).toBeVisible();
      const row = separate.locator(':scope > div').filter({ has: page.getByText(item.label, { exact: true }) });
      await expect(row).toHaveCount(1);
      await expect(row).toContainText(item.amountText);
      await expect(row).toContainText(item.exclusionReason!);
      expect(await row.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    }
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(separate.locator('button, a, [tabindex], img, script')).toHaveCount(0);
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    expect(await page.locator('html').getAttribute('data-report-injected')).toBeNull();
    expect(await separate.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    expect(parseAuditExport(await exportText(page))).toEqual(value);
    const markdown = await exportText(page, 'markdown');
    expect(markdown).toContain(labels[0]);
    expect(markdown).toContain(labels[1]);
    await openReport(page, '{broken', 'Open another');
    await expect(page.getByRole('alert')).toContainText('This file is not valid JSON. Choose a ClearView JSON export, or save a fresh report and try again.');
    for (const label of labels) await expect(separate.getByText(label, { exact: true })).toBeVisible();
    await separate.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('separate-prices.png'), fullPage: false });
  });
}

test('live separate price keeps a visible description and distinct keyboard source action', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('scenario-subscription').click();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$84.98');
  const exported = parseAuditExport(await exportText(page));
  const price = exported.report.financialCommitments.find(item => !item.includedInTotals && item.amountText.includes('89.99'))!;
  expect(price).toBeDefined();
  const separate = page.locator('.other-prices');
  await expect(separate.getByText(price.label, { exact: true })).toBeVisible();
  const locate = separate.getByRole('button', { name: `Find on Page: ${price.label}`, exact: true });
  await expect(locate).toHaveText('Find on Page');
  await expect(locate).toHaveAttribute('data-cv-source', price.clearviewId);
  expect(await locate.evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  await locate.focus();
  await page.keyboard.press('Enter');
  const source = page.getByTestId('portal-root').locator(`[data-clearview-id="${price.clearviewId}"]`);
  await expect(source).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('.session-notice')).toContainText('Matching source found. ClearView tried to scroll to it');
  await page.getByRole('button', { name: 'Back to the finding I opened' }).click();
  await expect(locate).toBeFocused();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$84.98');
  for (const checkbox of await page.getByTestId('portal-root').locator('input[type=checkbox]').all()) await expect(checkbox).toBeChecked();
});
