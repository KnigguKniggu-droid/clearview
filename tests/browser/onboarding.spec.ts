import { test, expect } from '@playwright/test';

const releaseFixture = {
  schemaVersion: 1, version: '1.0.0', buildId: `cv-${'a'.repeat(16)}`,
  payloadSha256: 'a'.repeat(64), sha256: 'b'.repeat(64), bytes: 455501,
  file: `clearview-extension-${'a'.repeat(64)}.zip`,
};

test('download build matches the addressed archive and gives update comparison instructions', async ({ page }) => {
  await page.route('**/downloads/clearview-extension-release.json', route => route.fulfill({ json: releaseFixture }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Get extension', exact: true }).click();
  await expect(page.getByTestId('download-build')).toHaveText(releaseFixture.buildId);
  await expect(page.getByRole('link', { name: 'Download extension ZIP' })).toHaveAttribute('href', `/downloads/${releaseFixture.file}`);
  await expect(page.getByRole('link', { name: 'Download extension ZIP' })).toHaveAttribute('download', 'clearview-extension.zip');
  await page.getByText('Already installed? Update ClearView', { exact: true }).click();
  await expect(page.locator('.install-update-help')).toContainText('Installed build');
  await expect(page.locator('.install-update-help')).toContainText('Refresh these instructions');
  await expect(page.locator('.install-steps')).toContainText('On real sites, changing a choice can trigger');
  await expect(page.locator('.install-steps')).not.toContainText('They do not make payments or cancel subscriptions.');
});

for (const failure of ['missing', 'malformed', 'mismatch'] as const) {
  test(`unavailable build details stay honest and retain the download: ${failure}`, async ({ page }) => {
    await page.route('**/downloads/clearview-extension-release.json', route => failure === 'missing'
      ? route.fulfill({ status: 404, body: 'Not found' })
      : route.fulfill({ json: failure === 'malformed' ? { buildId: 'old' } : { ...releaseFixture, file: 'https://untrusted.example/wrong.zip' } }));
    await page.goto('/');
    await page.getByRole('button', { name: 'Get extension', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Build details are unavailable' })).toBeVisible();
    await expect(page.getByTestId('download-build')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Download extension ZIP' })).toHaveAttribute('href', '/downloads/clearview-extension.zip');
    await expect(page.locator('.install-note')).toContainText('cannot confirm whether it is installed');
    await page.getByText('Already installed? Update ClearView', { exact: true }).click();
    await expect(page.locator('#update-clearview')).toContainText('The update is not confirmed');
    await expect(page.locator('#update-clearview')).toContainText('If either identifier is still unavailable');
  });
}

test('an existing inspector link opens keyboard-operable update guidance before first installation', async ({ page }) => {
  await page.route('**/downloads/clearview-extension-release.json', route => route.fulfill({ json: releaseFixture }));
  await page.goto('/?view=install&setup=update');
  const update = page.locator('#update-clearview');
  const summary = update.locator('summary');
  await expect(update).toHaveAttribute('open');
  await expect(summary).toBeFocused();
  await expect(summary).toBeInViewport();
  await expect(summary).toHaveCSS('outline-width', '3px');
  const target = await summary.boundingBox();
  expect(target!.height).toBeGreaterThanOrEqual(52);
  expect(await update.evaluate(element => Boolean(element.compareDocumentPosition(document.getElementById('first-install-title')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await expect(update).toContainText('Loaded from');
  await expect(update).toContainText('Use Reload for this update; do not choose Load unpacked again');
  await expect(update).toContainText('If you still cannot identify the copy, stop');
  await expect(update).toContainText('The update is not confirmed');
  await page.keyboard.press('Enter');
  await expect(update).not.toHaveAttribute('open');
  await expect(summary).toBeFocused();
  await page.keyboard.press('Space');
  await expect(update).toHaveAttribute('open');
  await expect(summary).toBeFocused();
});

test('first visit exposes setup and guides a real sample-tab handoff', async ({ page, context }) => {
  await page.goto('/');
  const setup = page.locator('.topbar').getByRole('button', { name: 'Get extension', exact: true });
  await expect(setup).toBeInViewport();
  await setup.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /Bring the inspector/ })).toBeFocused();
  const steps = page.locator('.install-steps');
  for (const text of ['manifest.json', 'Developer mode', 'Load unpacked', 'Pin', 'Scan', 'Review Suggested Changes', 'Apply Selected Changes', 'Restore Original Page']) {
    await expect(steps).toContainText(text);
  }
  const sampleLink = page.getByRole('link', { name: /Open medical sample/ });
  await expect(sampleLink).toHaveAttribute('target', '_blank');
  const opened = context.waitForEvent('page');
  await sampleLink.click();
  const sample = await opened;
  await sample.waitForLoadState();
  await expect(sample).toHaveURL(/\?standalone=medical/);
  await expect(sample.locator('input[type=checkbox]')).toBeChecked();
  await expect(sample.getByTestId('portal-monthly')).toHaveText('$29.99/mo');
  await expect(sample.locator('.topbar')).toHaveCount(0);
  await sample.close();
  await expect(page.locator('.install-page')).toBeVisible();
});

test('setup has honest clipboard failure recovery and keyboard-operable help', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async () => { throw new DOMException('Clipboard blocked', 'NotAllowedError'); } },
  }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Get extension', exact: true }).click();
  await page.getByRole('button', { name: 'Copy Chrome address' }).click();
  await expect(page.locator('.install-page')).toContainText(/copy.*chrome:\/\/extensions|chrome:\/\/extensions.*copy/i);
  await expect(page.locator('.install-page')).not.toContainText('Address copied');
  for (const name of ['Already installed? Update ClearView', 'Help with installation and scanning']) {
    const summary = page.getByText(name, { exact: true });
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(summary.locator('..')).toHaveAttribute('open');
    await expect(summary).toHaveCSS('outline-width', '3px');
  }
  await expect(page.locator('.install-page')).toContainText(/reload/i);
  await expect(page.locator('.install-page')).toContainText(/protected|internal/);
  await page.getByRole('button', { name: 'Live workspace', exact: true }).click();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await expect(page.getByTestId('safe-toggle')).toHaveText('Review Suggested Changes');
});

test('copy address writes only the Chrome setup URL and reports success', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async (value: string) => { document.documentElement.dataset.copiedAddress = value; } },
  }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Get extension', exact: true }).click();
  await page.getByRole('button', { name: 'Copy Chrome address' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-copied-address', 'chrome://extensions');
  await expect(page.locator('.install-page')).toContainText(/copied/i);
});

test('setup navigation and expanded instructions fit narrow and header-breakpoint widths', async ({ page }) => {
  await page.goto('/');
  for (const width of [320, 661, 1281, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const header = await page.locator('.topbar').evaluate(element => {
      const boxes = [...element.querySelectorAll('button')].map(button => button.getBoundingClientRect());
      return { overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth, collisions: boxes.flatMap((a, i) => boxes.slice(i + 1).filter(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)).length };
    });
    expect(header, `header at ${width}`).toEqual({ overflow: false, collisions: 0 });
    await page.getByRole('button', { name: 'Get extension', exact: true }).click();
    await page.locator('.install-help details').evaluateAll(items => items.forEach(item => item.setAttribute('open', '')));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: `test-results/onboarding-expanded-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Live workspace', exact: true }).click();
  }
});

test('expanded setup fits 305px of available width with a readable build identity and download target', async ({ page }) => {
    // Match the content width of a 320px window with a 15px classic scrollbar.
    // Headless Chromium can retain overlay-scrollbar metrics even with scrollbar-gutter.
    await page.setViewportSize({ width: 305, height: 1000 });
    await page.route('**/downloads/clearview-extension-release.json', route => route.fulfill({ json: releaseFixture }));
    await page.goto('/');
    await page.getByRole('button', { name: 'Get extension', exact: true }).click();
    await page.locator('.install-help details').evaluateAll(items => items.forEach(item => item.setAttribute('open', '')));
    const build = page.getByTestId('download-build');
    await expect(build).toHaveText(releaseFixture.buildId);
    const layout = await build.evaluate(element => {
      const range = document.createRange(); range.selectNodeContents(element);
      const availableWidth = document.documentElement.clientWidth;
      return {
        availableWidth, scrollWidth: document.documentElement.scrollWidth,
        fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        textFits: [...range.getClientRects()].every(rect => rect.width > 0 && rect.left >= 0 && rect.right <= availableWidth),
      };
    });
    expect(layout.availableWidth).toBe(305);
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.availableWidth);
    expect(layout.fontSize).toBeGreaterThanOrEqual(14);
    expect(layout.textFits).toBe(true);
    const download = page.getByRole('link', { name: 'Download extension ZIP' });
    await expect(download).toHaveAttribute('href', `/downloads/${releaseFixture.file}`);
    const target = await download.boundingBox();
    expect(target).not.toBeNull();
    expect(target!.height).toBeGreaterThanOrEqual(44);
    expect(target!.x).toBeGreaterThanOrEqual(0);
    expect(target!.x + target!.width).toBeLessThanOrEqual(layout.availableWidth);
});
