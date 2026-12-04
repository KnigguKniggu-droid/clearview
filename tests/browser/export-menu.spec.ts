import { expect, test } from '@playwright/test';

for (const width of [375, 1440]) {
  test(`export choices dismiss without changing the sample at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    const menu = page.locator('.export-menu');
    const trigger = page.getByLabel('Export report', { exact: true });
    const json = page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true });
    const markdown = page.getByRole('button', { name: 'Markdown · Read and share', exact: true });
    const downloads: string[] = [];
    page.on('download', value => downloads.push(value.suggestedFilename()));
    const source = await page.getByTestId('portal-root').innerHTML();
    const notice = page.locator('.session-notice');

    await trigger.press('Enter');
    await page.keyboard.press('Tab');
    await expect(json).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveAttribute('open');
    await expect(trigger).toBeFocused();
    await expect(json).toBeHidden();

    await trigger.press('Space');
    await page.keyboard.press('Tab');
    await expect(json).toBeFocused();
    await expect(menu).toHaveAttribute('open');
    await page.keyboard.press('Tab');
    await expect(markdown).toBeFocused();
    await expect(menu).toHaveAttribute('open');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('safe-toggle')).toBeFocused();
    await expect(menu).not.toHaveAttribute('open');

    await trigger.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('button', { name: 'Rescan portal' })).toBeFocused();
    await expect(menu).not.toHaveAttribute('open');

    await trigger.click();
    await expect(menu).toHaveAttribute('open');
    await page.getByRole('heading', { name: 'Medical Bill', exact: true }).click();
    await expect(menu).not.toHaveAttribute('open');
    await expect(notice).toBeEmpty();
    expect(await page.getByTestId('portal-root').innerHTML()).toBe(source);
    expect(downloads).toEqual([]);
  });
}

test('an outside control keeps its action and focus when dismissing export choices', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  const trigger = page.getByLabel('Export report', { exact: true });
  const rescan = page.getByRole('button', { name: 'Rescan portal' });
  await trigger.press('Enter');
  await page.keyboard.press('Tab');
  await rescan.click();
  await expect(page.locator('.export-menu')).not.toHaveAttribute('open');
  await expect(rescan).toBeFocused();
  await expect(page.locator('.session-notice')).toContainText('Scan updated.');
  await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
});
