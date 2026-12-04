import { test, expect, type Page } from '@playwright/test';

async function reviewMembership(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await page.getByTestId('safe-toggle').click();
  const review = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
  await review.getByRole('checkbox', { name: /^Uncheck selected add-on/ }).check();
  return review;
}

for (const width of [320, 375]) {
  for (const optIn of [false, true]) {
    test(`workspace contains repaired source overflow at ${width}px with financial opt-in ${optIn}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('/');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      const fits = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        for (const selector of ['.guard-column', '.receipt-card', '.protection-card', '.portal-viewport']) {
          const box = await page.locator(selector).boundingBox();
          expect(box, selector).not.toBeNull();
          expect(box!.x, selector).toBeGreaterThanOrEqual(0);
          expect(box!.x + box!.width, selector).toBeLessThanOrEqual(width);
        }
      };
      await fits();
      const portal = page.getByTestId('portal-root');
      const sourceState = () => portal.locator('*:not([data-clearview-badge])').evaluateAll(nodes => nodes.map(node => ({
        attributes: Array.from(node.attributes).map(attribute => [attribute.name, attribute.value]),
        checked: node instanceof HTMLInputElement ? node.checked : undefined,
      })));
      const before = await sourceState();
      await page.getByTestId('safe-toggle').click();
      const review = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
      const choice = review.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
      await expect(choice).not.toBeChecked();
      if (optIn) await choice.check();
      await review.getByRole('button', { name: 'Apply Selected Changes' }).click();
      await expect(page.getByRole('button', { name: 'Restore Original Page', exact: true })).toBeVisible();
      await expect(page.getByTestId('receipt-monthly')).toHaveText(optIn ? '$0.00' : '$29.99');
      await expect(portal.locator('input[type=checkbox]')).toBeChecked({ checked: !optIn });
      await expect(portal.locator('.portal-progress [data-clearview-badge]')).toHaveCount(2);
      await fits();
      await page.locator('.receipt-card').scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath('applied-receipt.png'), caret: 'initial' });
      await page.getByRole('button', { name: 'Restore Original Page', exact: true }).click();
      await expect(portal.locator('[data-clearview-badge]')).toHaveCount(0);
      expect(await sourceState()).toEqual(before);
      await fits();
    });
  }
}

test('inherited progress repairs avoid duplicate markers while real field repairs remain marked', async ({ page }, testInfo) => {
  const review = await reviewMembership(page);
  const portal = page.getByTestId('portal-root');
  const sourceState = () => portal.locator('*:not([data-clearview-badge])').evaluateAll(nodes => nodes.map(node => ({
    attributes: Array.from(node.attributes).map(attribute => [attribute.name, attribute.value]),
    checked: node instanceof HTMLInputElement ? node.checked : undefined,
  })));
  const before = await sourceState();
  await review.getByRole('button', { name: 'Apply Selected Changes' }).click();
  await expect(portal.locator('.portal-progress [data-clearview-badge]')).toHaveCount(2);
  await expect(portal.locator('[data-clearview-badge]')).toHaveCount(7);
  await expect(page.locator('.protection-card>p').first()).toContainText('7 page elements changed');
  for (const name of ['MM / DD / YYYY', 'Member ID']) {
    const id = await portal.getByPlaceholder(name).getAttribute('data-clearview-id');
    await expect(portal.locator(`[data-clearview-badge="${id}"]`)).toBeVisible();
  }
  await portal.locator('.portal-progress').screenshot({ path: testInfo.outputPath('progress-markers.png'), caret: 'initial' });
  await page.getByRole('button', { name: 'Restore Original Page', exact: true }).click();
  await expect(portal.locator('[data-clearview-badge]')).toHaveCount(0);
  expect(await sourceState()).toEqual(before);
});

test('Apply leaves a financial option selected when its fieldset becomes disabled after review', async ({ page }) => {
  const review = await reviewMembership(page);
  const portal = page.getByTestId('portal-root');
  await portal.locator('.addon-row').evaluate(row => {
    const fieldset = document.createElement('fieldset');
    fieldset.disabled = true;
    row.before(fieldset);
    fieldset.append(row);
  });
  await expect(portal.locator('input[type=checkbox]')).toBeDisabled();
  await review.getByRole('button', { name: 'Apply Selected Changes' }).click();
  await expect(portal.locator('input[type=checkbox]')).toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await expect(page.locator('.session-notice')).toContainText('1 actions skipped');
});

test('Restore preserves an unchecked option when the host changes its price after Apply', async ({ page }) => {
  const review = await reviewMembership(page);
  const portal = page.getByTestId('portal-root');
  await review.getByRole('button', { name: 'Apply Selected Changes' }).click();
  await expect(portal.locator('input[type=checkbox]')).not.toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$0.00');
  await portal.locator('.addon-row b').evaluate(price => { price.textContent = '$229.99/mo'; });
  await expect(page.locator('.partial-notice')).toContainText('Some changes no longer match the page');
  await page.getByRole('button', { name: 'Restore Original Page', exact: true }).click();
  await expect(portal.locator('input[type=checkbox]')).not.toBeChecked();
  await expect(portal.locator('.addon-row b')).toHaveText('$229.99/mo');
  await expect(page.locator('.session-notice')).toContainText('1 later property change preserved.');
  await expect(portal.getByPlaceholder('Member ID')).not.toHaveAttribute('aria-label');
});
