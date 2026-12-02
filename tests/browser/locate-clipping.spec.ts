import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function financialState(page: Page) {
  return page.getByTestId('portal-root').evaluate(root => ({
    inputs: [...root.querySelectorAll('input')].map(input => ({
      name: input.name, value: input.value, checked: input.checked, disabled: input.disabled
    })),
    monthly: root.querySelector('[data-testid="portal-monthly"]')?.textContent,
    badges: root.querySelectorAll('[data-clearview-badge]').length
  }));
}

test('a clipped-source instruction keeps Restore available and clears when Restore runs', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('safe-toggle').click();
  await page.getByRole('button', { name: 'Apply Selected Changes', exact: true }).click();
  await expect(page.getByTestId('safe-toggle')).toHaveText('Restore Original Page');
  const unchangedChoices = await financialState(page);
  const source = page.getByTestId('facility-fee');
  await source.evaluate(target => {
    const owner = target.parentElement!;
    owner.style.height = '0px';
    owner.style.overflow = 'clip';
    owner.style.padding = '0px';
    owner.style.border = '0px';
  });
  const opener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
  await opener.click();
  await expect(page.locator('.source-location-error')).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  expect(await financialState(page)).toEqual(unchangedChoices);
  await page.getByTestId('safe-toggle').click();
  await expect(page.getByTestId('safe-toggle')).toHaveText('Review Suggested Changes');
  await expect(page.locator('.source-location-error')).toHaveCount(0);
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 640 }]) {
  for (const origin of ['receipt', 'finding'] as const) {
  test(`Locate explains a fully clipped source beside its ${origin} and works after expansion at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    const receiptOpener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
    const source = page.getByTestId('facility-fee');
    const sourceId = await receiptOpener.getAttribute('data-cv-source');
    const opener = origin === 'receipt' ? receiptOpener : page.locator('.finding')
      .filter({ has: page.locator('code', { hasText: 'DP-002' }) })
      .locator(`button[data-cv-source="${sourceId}"]`);
    await expect(opener).toHaveCount(1);
    await expect(source).toHaveAttribute('data-clearview-id', sourceId!);
    const originalStyle = await source.getAttribute('style');
    const originalFinancialState = await financialState(page);

    // This deliberate fixture mutation models a host collapsing a section after Scan.
    const geometry = await source.evaluate(target => {
      const owner = target.parentElement!;
      const previousStyle = owner.getAttribute('style');
      Reflect.set(window, '__cvClippedSource', target);
      Reflect.set(window, '__cvClipOwner', { owner, previousStyle });
      const mutations: string[] = [];
      const observer = new MutationObserver(records => {
        for (const record of records) if (record.attributeName === 'style') mutations.push(target.getAttribute('style') ?? '');
      });
      observer.observe(target, { attributes: true, attributeFilter: ['style'] });
      Reflect.set(window, '__cvClipObservation', { observer, mutations });
      owner.style.height = '0px'; owner.style.overflow = 'clip';
      owner.style.padding = '0px'; owner.style.border = '0px';
      return { target: target.getBoundingClientRect().toJSON(), owner: owner.getBoundingClientRect().toJSON(), overflow: getComputedStyle(owner).overflow };
    });
    expect(geometry.target.width).toBeGreaterThan(0);
    expect(geometry.target.height).toBeGreaterThan(0);
    expect(geometry.owner.height).toBe(0);
    expect(geometry.overflow).toBe('clip');

    await opener.click();
    const message = page.locator('.source-location-error');
    await expect(message).toHaveCount(1);
    await expect(page.getByRole('alert')).toHaveCount(1);
    await expect(message).toContainText('The page is hiding this source.');
    await expect(message).toContainText('try Find on Page again');
    await expect(message).toBeInViewport({ ratio: 1 });
    await expect(opener).toBeFocused();
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    // Do not scroll the test viewport to make an offscreen instruction pass.
    const feedbackGeometry = await message.boundingBox();
    expect(feedbackGeometry).not.toBeNull();
    expect(feedbackGeometry!.x).toBeGreaterThanOrEqual(0);
    expect(feedbackGeometry!.x + feedbackGeometry!.width).toBeLessThanOrEqual(viewport.width);
    if (origin === 'finding') await expect(opener.locator('xpath=ancestor::article').locator('.source-location-error')).toHaveCount(1);
    expect(await message.evaluate(element => Number.parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(16);
    const contrast = await new AxeBuilder({ page }).include('.source-location-error').withRules(['color-contrast-enhanced']).analyze();
    expect(contrast.violations).toEqual([]);
    expect(contrast.incomplete).toEqual([]);
    await expect(page.locator('.source-selection')).toHaveCount(0);
    await expect(source).toHaveAttribute('style', originalStyle!);
    expect(await source.evaluate(target => target === Reflect.get(window, '__cvClippedSource'))).toBe(true);
    expect(await page.evaluate(() => Reflect.get(window, '__cvClipObservation').mutations)).toEqual([]);
    expect(await financialState(page)).toEqual(originalFinancialState);
    await expect(opener).toBeEnabled();
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await testInfo.attach('controlled-clip-geometry.json', { body: JSON.stringify(geometry), contentType: 'application/json' });
    await page.screenshot({ path: testInfo.outputPath('source-clipped-notice.png'), fullPage: false });

    // Only the fixture reopens its section. ClearView must not undo the host's layout.
    await page.evaluate(() => {
      Reflect.get(window, '__cvClipObservation').observer.disconnect();
      const { owner, previousStyle } = Reflect.get(window, '__cvClipOwner');
      if (previousStyle === null) owner.removeAttribute('style'); else owner.setAttribute('style', previousStyle);
    });
    await opener.click();
    await expect(page.locator('.source-selection')).toContainText('Administrative Facility Fee: $149.00');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(source).not.toHaveAttribute('style', originalStyle!);
    await expect(source).toHaveAttribute('style', originalStyle!);
    expect(await financialState(page)).toEqual(originalFinancialState);
    await page.getByRole('button', { name: 'Back to the finding I opened' }).click();
    await expect(opener).toBeFocused();
  });
  }
}

test('background scans retain a still-clipped instruction and clear it when the host reopens the item', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const source = page.getByTestId('facility-fee');
  const opener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
  await expect(opener).toBeEnabled();
  const originalFinancial = await financialState(page);
  await source.evaluate(target => {
    const owner = target.parentElement!;
    Reflect.set(window, '__cvBackgroundClip', { target, owner, previousStyle: owner.getAttribute('style') });
    owner.style.height = '0px'; owner.style.overflow = 'clip';
    owner.style.padding = '0px'; owner.style.border = '0px';
  });
  await opener.click();
  const message = page.locator('.source-location-error');
  await expect(message).toBeInViewport({ ratio: 1 });

  // An actual new finding proves the background rescan ran. No sleep or test-side
  // scroll can conceal the original 80ms feedback-dwell race.
  await page.getByTestId('portal-root').evaluate(root => {
    const marker = document.createElement('button');
    marker.type = 'button'; marker.tabIndex = 2;
    marker.textContent = 'Background scan marker';
    root.append(marker);
  });
  const markerFinding = page.locator('.finding')
    .filter({ has: page.locator('code', { hasText: 'WCAG-2.4.3' }) })
    .filter({ has: page.locator('.finding-evidence', { hasText: 'Background scan marker' }) });
  await expect(markerFinding).toHaveCount(1);
  await expect(message).toHaveCount(1);
  await expect(message).toBeInViewport({ ratio: 1 });
  await expect(opener).toBeFocused();
  expect(await source.evaluate(target => target === Reflect.get(window, '__cvBackgroundClip').target)).toBe(true);
  expect(await financialState(page)).toEqual(originalFinancial);

  await page.evaluate(() => {
    const { owner, previousStyle } = Reflect.get(window, '__cvBackgroundClip');
    if (previousStyle === null) owner.removeAttribute('style'); else owner.setAttribute('style', previousStyle);
  });
  await expect(message).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(await financialState(page)).toEqual(originalFinancial);
});
