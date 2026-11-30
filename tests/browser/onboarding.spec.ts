import { test, expect } from '@playwright/test';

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
      return { overflow: document.documentElement.scrollWidth > innerWidth, collisions: boxes.flatMap((a, i) => boxes.slice(i + 1).filter(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)).length };
    });
    expect(header, `header at ${width}`).toEqual({ overflow: false, collisions: 0 });
    await page.getByRole('button', { name: 'Get extension', exact: true }).click();
    await page.locator('.install-help details').evaluateAll(items => items.forEach(item => item.setAttribute('open', '')));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/onboarding-expanded-${width}.png`, fullPage: true });
    await page.getByRole('button', { name: 'Live workspace', exact: true }).click();
  }
});
