import { test, expect } from '@playwright/test';

test('finding a fee explains the action and returns to the same control', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
  await expect(page.locator('.protection-card')).toContainText('Only Apply Selected Changes applies the choices in your review.');
  const source = page.locator('[data-finding-category="hidden-fee"]').first().getByRole('button');
  await source.click();
  await expect(page.locator('.source-selection')).toContainText('Finding this item does not remove or dispute a charge.');
  await expect(page.locator('.source-selection')).toContainText('$149');
  await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
  await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
  await page.getByRole('button', { name: 'Back to the finding I opened' }).click();
  await expect(source).toBeFocused();
  await source.click();
  await page.getByRole('button', { name: 'Reading & controls', exact: true }).click();
  await page.getByRole('button', { name: 'Back to the finding I opened' }).click();
  await expect(page.getByTestId('guard-panel')).toBeFocused();
  await expect(page.locator('.session-notice')).toContainText('That finding is no longer visible.');
});

test('review selections are clearly pending until Apply and results explain nonvisual changes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 1000 });
  await page.goto('/');
  await page.getByTestId('safe-toggle').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Nothing has been applied yet.');
  await expect(dialog).toContainText('Checked boxes are proposed changes');
  await expect(dialog).toContainText('screen reader');
  await expect(dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await dialog.getByRole('button', { name: 'Apply Selected Changes' }).click();
  const restore = page.getByRole('button', { name: 'Restore Original Page', exact: true });
  await expect(restore).toBeFocused();
  const restoreBox = await restore.boundingBox();
  expect(restoreBox).not.toBeNull();
  expect(restoreBox!.y).toBeGreaterThanOrEqual(0);
  expect(restoreBox!.y + restoreBox!.height).toBeLessThanOrEqual(1000);
  await expect(page.locator('.protection-card .review-counts')).toHaveAccessibleName('Remaining possible issues');
  await expect(page.locator('.applied-guidance')).toContainText('Tab');
  await expect(page.locator('.receipt-checkout')).toContainText('checkout or payment summary');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
});
