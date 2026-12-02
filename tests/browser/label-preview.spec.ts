import { test, expect, type Locator, type Page } from '@playwright/test';

async function tabTo(page: Page, target: Locator) {
  for (let step = 0; step < 100; step++) {
    if (await target.evaluate(node => node === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Keyboard did not reach the intended review control.');
}

async function addField(page: Page, longName?: string) {
  await page.evaluate(name => {
    const portal = document.querySelector('[data-testid="portal-root"]')!;
    const row = document.createElement('div'), label = document.createElement('span'), input = document.createElement('input');
    row.dataset.labelPreviewFixture = 'true'; label.textContent = 'Phone <not markup> number';
    input.dataset.labelPreviewField = 'true'; input.value = 'FICTIONAL-PRIVATE-VALUE';
    if (name) input.placeholder = name;
    row.append(label, input); portal.append(row);
    portal.setAttribute('data-fixture-events', '0');
    for (const event of ['input', 'change', 'submit']) portal.addEventListener(event, () => {
      portal.setAttribute('data-fixture-events', String(Number(portal.getAttribute('data-fixture-events')) + 1));
    });
  }, longName);
  await page.getByRole('button', { name: 'Rescan portal' }).click();
  await page.getByTestId('safe-toggle').press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function selectOnly(page: Page, dialog: Locator, name: string) {
  for (const checkbox of await dialog.getByRole('checkbox').all()) if (await checkbox.isChecked()) await checkbox.uncheck();
  const choice = dialog.locator('.repair-choice').filter({ has: page.locator('.repair-proposed-name q', { hasText: name }) }).getByRole('checkbox');
  await expect(choice).toHaveCount(1);
  await tabTo(page, choice); await page.keyboard.press('Space');
  await expect(choice).toBeChecked();
  for (const financial of await dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ }).all()) await expect(financial).not.toBeChecked();
}

for (const width of [320, 1440]) {
  test(`reviewed inferred name stays source-bound through stale Apply and fresh Restore at ${width}px`, async ({ page }, testInfo) => {
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize({ width, height: 900 }); await page.goto('/');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    let dialog = await addField(page);
    const preview = dialog.locator('.repair-proposed-name').filter({ hasText: 'Phone <not markup> number' });
    await expect(preview).toHaveText('Proposed screen-reader name: Phone <not markup> number');
    await expect(preview.locator('not, img')).toHaveCount(0);
    await selectOnly(page, dialog, 'Phone <not markup> number');
    await page.evaluate(() => { document.querySelector('[data-label-preview-fixture] span')!.textContent = 'New host context'; });
    await tabTo(page, dialog.getByRole('button', { name: 'Apply Selected Changes' })); await page.keyboard.press('Enter');
    const field = page.locator('[data-label-preview-field]');
    await expect(dialog).not.toBeVisible(); await expect(field).not.toHaveAttribute('aria-label');
    await expect(page.locator('.session-notice')).toContainText('1 actions skipped');
    await expect(page.getByTestId('portal-root').locator('input[type=checkbox]')).toBeChecked();

    await page.getByTestId('safe-toggle').press('Enter'); dialog = page.getByRole('dialog');
    await expect(dialog.locator('.repair-proposed-name q').filter({ hasText: 'New host context' })).toHaveText('New host context');
    await selectOnly(page, dialog, 'New host context');
    await testInfo.attach(`review-${width}.png`, { body: await page.screenshot(), contentType: 'image/png' });
    await tabTo(page, dialog.getByRole('button', { name: 'Apply Selected Changes' })); await page.keyboard.press('Enter');
    await expect(field).toHaveAttribute('aria-label', 'New host context');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await page.getByTestId('safe-toggle').press('Enter');
    await expect(field).not.toHaveAttribute('aria-label'); await expect(field).toHaveValue('FICTIONAL-PRIVATE-VALUE');
    await expect(page.getByTestId('portal-root')).toHaveAttribute('data-fixture-events', '0');
    await expect(page.getByTestId('portal-root').locator('input[type=checkbox]')).toBeChecked();
    expect(errors).toEqual([]);
  });
}

test('a complete 200-character proposed name wraps in the 320px review', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 900 }); await page.goto('/');
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  const name = 'N'.repeat(200), dialog = await addField(page, name);
  const preview = dialog.locator('.repair-proposed-name').filter({ hasText: name });
  await expect(preview.locator('q')).toHaveText(name);
  await preview.scrollIntoViewIfNeeded();
  const geometry = await preview.evaluate(node => {
    const dialog = node.closest('dialog')!, range = document.createRange(); range.selectNodeContents(node.querySelector('q')!);
    const bounds = dialog.getBoundingClientRect();
    return { fontSize: parseFloat(getComputedStyle(node).fontSize), dialogWidth: dialog.clientWidth, scrollWidth: dialog.scrollWidth,
      lines: [...range.getClientRects()].map(rect => ({ left: rect.left, right: rect.right, top: rect.top })), left: bounds.left, right: bounds.right, viewport: innerWidth };
  });
  expect(geometry.fontSize).toBeGreaterThanOrEqual(16); expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.dialogWidth + 1);
  expect(geometry.lines.length).toBeGreaterThan(1);
  for (const line of geometry.lines) { expect(line.left).toBeGreaterThanOrEqual(geometry.left); expect(line.right).toBeLessThanOrEqual(geometry.right); }
  expect(geometry.left).toBeGreaterThanOrEqual(0); expect(geometry.right).toBeLessThanOrEqual(geometry.viewport);
  await testInfo.attach('long-name-geometry.json', { body: JSON.stringify(geometry), contentType: 'application/json' });
  await testInfo.attach('long-name-320.png', { body: await page.screenshot(), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Close repair review' }).press('Enter');
  await expect(page.locator('[data-label-preview-field]')).not.toHaveAttribute('aria-label');
  await expect(page.getByTestId('portal-root').locator('input[type=checkbox]')).toBeChecked();
});
