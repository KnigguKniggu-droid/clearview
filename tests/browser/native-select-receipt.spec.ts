import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

async function rescan(page: Page) {
  await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
}

async function exportedReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  const text = await readFile((await file.path())!, 'utf8');
  expect(text).not.toMatch(/PrivateAlpha|PrivateBeta|PrivateGamma/);
  return parseAuditExport(text);
}

for (const width of [375, 1440]) {
  test(`native dropdown counts only the current option and locates the visible control at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await page.getByTestId('portal-root').evaluate(root => {
      const label = document.createElement('label');
      label.textContent = 'Synthetic plan choice';
      const select = document.createElement('select');
      select.id = 'native-plan';
      select.add(new Option('PlanAlpha $12/mo', 'PrivateAlpha', true, true));
      select.add(new Option('PlanBeta $317/mo', 'PrivateBeta'));
      select.value = 'PrivateBeta'; // Deliberately differs from the authored selected attribute.
      label.append(select);
      root.append(label);
    });
    const select = page.locator('#native-plan');
    const membership = page.getByTestId('portal-root').locator('input[type="checkbox"]');
    await rescan(page);
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$346.99');
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    const included = page.locator('.receipt-lines');
    await expect(included).toContainText('PlanBeta');
    await expect(included).not.toContainText('PlanAlpha');
    const first = await exportedReport(page);
    const options = first.report.financialCommitments.filter((item: { label: string }) => /^Plan(?:Alpha|Beta)\b/.test(item.label));
    expect(options).toHaveLength(2);
    expect(new Set(options.map((item: { id: string }) => item.id)).size).toBe(2);
    expect(options.map((item: { label: string }) => item.label).sort()).toEqual(['PlanAlpha $12/mo', 'PlanBeta $317/mo']);
    const sourceId = await select.getAttribute('data-clearview-id');
    expect(options.every((item: { clearviewId: string }) => item.clearviewId === sourceId)).toBe(true);
    await page.getByRole('button', { name: 'Find on Page: PlanBeta $317/mo', exact: true }).click();
    await expect.poll(() => select.evaluate(element => element.style.outline)).toContain('solid');
    await expect(select).toBeInViewport();
    await expect(page.locator('.source-selection')).toContainText('PlanBeta $317/mo');
    await expect(page.locator('.source-selection')).not.toContainText('PlanAlpha');
    await expect(select).toHaveValue('PrivateBeta');
    await expect(membership).toBeChecked();

    await select.focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('Tab');
    await expect(select).toHaveValue('PrivateAlpha');
    await rescan(page);
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$41.99');
    await expect(included).toContainText('PlanAlpha');
    await expect(included).not.toContainText('PlanBeta');
    const second = await exportedReport(page);
    const nextOptions = second.report.financialCommitments.filter((item: { label: string }) => /^Plan(?:Alpha|Beta)\b/.test(item.label));
    expect(nextOptions.map((item: { id: string }) => item.id)).toEqual(options.map((item: { id: string }) => item.id));
    await expect(membership).toBeChecked();
    await expect(select).toHaveValue('PrivateAlpha');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('native multi-select counts selected options and excludes all prices when selection is empty', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await page.getByTestId('portal-root').evaluate(root => {
    const label = document.createElement('label');
    label.textContent = 'Synthetic extra choices';
    const select = document.createElement('select');
    select.id = 'native-multiple'; select.multiple = true;
    select.add(new Option('PlanAlpha $12/mo', 'PrivateAlpha', false, true));
    select.add(new Option('PlanBeta $317/mo', 'PrivateBeta'));
    select.add(new Option('PlanGamma $5/mo', 'PrivateGamma', false, true));
    label.append(select); root.append(label);
  });
  await rescan(page);
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$46.99');
  await expect(page.locator('.receipt-lines')).not.toContainText('PlanBeta');
  const select = page.locator('#native-multiple');
  await expect(select).toHaveValues(['PrivateAlpha', 'PrivateGamma']);
  await select.selectOption([]);
  await rescan(page);
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await expect(page.locator('.receipt-lines')).not.toContainText(/PlanAlpha|PlanBeta|PlanGamma/);
  await expect(select).toHaveValues([]);
  await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
});
