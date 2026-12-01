import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

async function exportReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  return parseAuditExport(await readFile((await download.path())!, 'utf8'));
}

for (const hasAmounts of [true, false]) {
  test(`zero issues preserve ${hasAmounts ? 'identified amounts and their sources' : 'the genuinely empty receipt'} in live and saved views`, async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    // This controlled sample has no issue-triggering controls or styles. The
    // analyzer, rather than a fabricated report count, supplies the zero result.
    await page.getByTestId('portal-root').evaluate((portal, amounts) => {
      const content = document.createElement('div');
      content.style.cssText = 'color:#111827;background:#ffffff;font-size:18px';
      if (amounts) {
        for (const text of ['Service plan $55/mo', 'One-time setup fee $10']) {
          const row = document.createElement('div');
          row.setAttribute('data-charge', '');
          row.textContent = text;
          content.append(row);
        }
      } else content.textContent = 'Information about this sample service.';
      portal.replaceChildren(content);
    }, hasAmounts);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const exported = await exportReport(page);
    expect(exported.report.findings).toEqual([]);
    expect(exported.report.financialCommitments).toHaveLength(hasAmounts ? 2 : 0);
    expect(exported.report.summary.totalImmediateDue).toBe(hasAmounts ? 10 : 0);
    expect(exported.report.summary.totalRecurringMonthly).toBe(hasAmounts ? 55 : 0);

    const panel = page.getByTestId('guard-panel');
    await expect(panel.getByRole('heading', { name: 'No issues found in these checks', exact: true })).toBeVisible();
    await expect(panel).toContainText('Other issues may still be present.');
    await expect(page.getByTestId('safe-toggle')).toBeDisabled();
    await expect(panel.locator('.finding')).toHaveCount(0);
    if (hasAmounts) {
      await expect(page.getByTestId('receipt-due')).toHaveText('$10.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$55.00');
      const price = exported.report.financialCommitments.find(item => item.numericValue === 55)!;
      const locate = panel.getByTitle(price.label, { exact: true });
      await expect(locate).toHaveAttribute('data-cv-source', price.clearviewId);
      await locate.click();
      await expect(page.getByTestId('portal-root').locator(`[data-clearview-id="${price.clearviewId}"]`)).toHaveCSS('outline-style', 'solid');
      expect((await exportReport(page)).report.financialCommitments).toEqual(exported.report.financialCommitments);
    } else await expect(panel.locator('.receipt-empty')).toContainText('This does not mean the page is free.');

    await page.getByLabel('Open ClearView report file').setInputFiles({ name: 'zero-issues.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
    await expect(page.locator('.saved-report-label')).toHaveText('Saved report');
    await expect(panel.getByRole('heading', { name: 'Issues to review 0', exact: true })).toBeVisible();
    await expect(panel).toContainText('No matching issues in this view');
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    await expect(panel.getByRole('button', { name: /Find on Page/ })).toHaveCount(0);
    await panel.getByRole('button', { name: 'Charges & choices', exact: true }).click();
    await expect(panel).toContainText('No matching issues in this view');
    await panel.getByRole('button', { name: 'Show all issues', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'All issues', exact: true })).toHaveAttribute('aria-pressed', 'true');
    if (hasAmounts) {
      await expect(page.getByTestId('receipt-due')).toHaveText('$10.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$55.00');
    } else await expect(panel.locator('.receipt-empty')).toContainText('This does not mean the page is free.');
    expect(await exportReport(page)).toEqual(exported);
  });
}
