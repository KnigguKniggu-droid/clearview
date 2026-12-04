import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

test.use({ viewport: { width: 390, height: 844 } });

test('medical review and its explanation are visible before scrolling, with keyboard cancellation preserving choices', async ({ page }, testInfo) => {
  await page.goto('/');
  const review = page.getByRole('button', { name: 'Review Suggested Changes', exact: true });
  const membership = page.getByTestId('portal-root').locator('input[type="checkbox"]');
  await expect(review).toBeEnabled();
  await expect(review).not.toHaveAttribute('aria-pressed');
  await expect(review).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await expect(membership).toBeChecked();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });

  // Observe the fresh page before focus, click, or helper scrolling can reveal it.
  const layout = await page.locator('.review-action-area').evaluate(area => {
    const button = area.querySelector('button')!;
    const explanation = area.querySelector('.safe-control-meta')!;
    const bounds = (element: Element) => {
      const { top, bottom, left, right } = element.getBoundingClientRect();
      return { top, bottom, left, right };
    };
    const buttonBox = button.getBoundingClientRect();
    return {
      viewport: { width: innerWidth, height: innerHeight }, scrollY,
      area: bounds(area), button: bounds(button), explanation: bounds(explanation),
      buttonCenterHit: button.contains(document.elementFromPoint(buttonBox.x + buttonBox.width / 2, buttonBox.y + buttonBox.height / 2)),
    };
  });
  // Keep numeric evidence in the test-results directory uploaded by CI.
  const layoutPath = testInfo.outputPath('initial-review-layout.json');
  await writeFile(layoutPath, JSON.stringify(layout, null, 2));
  await testInfo.attach('initial-review-layout', { path: layoutPath, contentType: 'application/json' });
  expect(layout.viewport).toEqual({ width: 390, height: 844 });
  expect(layout.scrollY).toBe(0);
  for (const bounds of [layout.area, layout.button, layout.explanation]) {
    expect(bounds.top).toBeGreaterThanOrEqual(0);
    expect(bounds.bottom).toBeLessThanOrEqual(layout.viewport.height);
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(layout.viewport.width);
  }
  expect(layout.buttonCenterHit).toBe(true);
  await expect(page.locator('.safe-control-meta')).toHaveText('Only Apply Selected Changes applies the choices in your review.');

  for (const key of ['Enter', 'Space']) {
    await review.focus();
    await page.keyboard.press(key);
    const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
    await expect(review).not.toHaveAttribute('aria-pressed');
    await expect(membership).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(review).toBeFocused();
    await expect(review).toHaveText('Review Suggested Changes');
    await expect(review).not.toHaveAttribute('aria-pressed');
    await expect(review).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(membership).toBeChecked();
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  }
});
