import { test, expect, type Page, type Locator } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { parseAuditExport } from '../../packages/reporting/src/index';

async function downloadReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  return parseAuditExport(await readFile((await download.path())!, 'utf8'));
}

async function reportFixture(page: Page, count: number) {
  await page.goto('/');
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  const data = await downloadReport(page);
  data.report.findings = Array.from({ length: count }, (_, index) => ({
    ...data.report.findings[0],
    id: `batch-finding-${index + 1}`,
    clearviewId: `cv-${index + 1}`,
    ruleId: 'RECORDED-REVIEW',
    category: index < Math.ceil(count / 2) ? 'hidden-fee' as const : 'accessibility' as const,
    severity: 'warning' as const,
    title: `Recorded issue ${index + 1}`,
    plainLanguageExplanation: `Review the recorded terms for item ${index + 1}.`,
    evidenceText: `Recorded page evidence ${index + 1}.`,
    isAutoRepairable: false
  }));
  Object.assign(data.report.summary, { totalFindings: count, critical: 0, warning: count, info: 0 });
  return parseAuditExport(JSON.stringify(data));
}

async function chooseFile(page: Page, text: string, replacement = false) {
  if (!replacement) await page.getByRole('button', { name: 'Open report', exact: true }).click();
  const pending = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: replacement ? 'Open another' : 'Open a ClearView report', exact: true }).click();
  await (await pending).setFiles({ name: 'findings-batches.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}

async function tabTo(page: Page, target: Locator, limit = 80) {
  for (let steps = 0; steps <= limit; steps++) {
    if (await target.evaluate(element => element === document.activeElement)) return steps;
    if (steps < limit) await page.keyboard.press('Tab');
  }
  throw new Error(`Keyboard did not reach the requested control within ${limit} Tab presses.`);
}

async function delayNextReportRead(page: Page) {
  await page.evaluate(() => {
    const originalRead = File.prototype.text;
    File.prototype.text = function () {
      File.prototype.text = originalRead;
      document.documentElement.dataset.batchReadPending = 'true';
      return new Promise<string>(resolve => document.addEventListener('release-batch-read', event => resolve((event as CustomEvent<string>).detail), { once: true }));
    };
  });
}

async function expectHeadingFocus(page: Page, number: number) {
  const heading = page.getByRole('heading', { name: `Recorded issue ${number}`, exact: true });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveAttribute('tabindex', '-1');
  await expect(heading).toBeInViewport();
  const ring = await heading.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const css = getComputedStyle(element);
    return { width: parseFloat(css.outlineWidth), top: rect.top, bottom: rect.bottom, viewport: innerHeight };
  });
  expect(ring.width).toBeGreaterThanOrEqual(3);
  expect(ring.top).toBeGreaterThanOrEqual(6);
  expect(ring.bottom).toBeLessThanOrEqual(ring.viewport - 6);
}

for (const width of [320, 768, 1440]) {
  test(`saved findings append in keyboard-sized batches and preserve full exports at ${width}px`, async ({ page }, testInfo) => {
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.setViewportSize({ width, height: 1000 });
    const original = await reportFixture(page, 25);
    await chooseFile(page, JSON.stringify(original));
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    const articles = page.locator('.findings-feed article');
    await expect(articles).toHaveCount(10);
    await expect(page.getByText('Showing 10 of 25 issues', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Find on Page:/ })).toHaveCount(0);
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    const first = await articles.first().elementHandle();
    expect(first).not.toBeNull();
    const more = page.getByRole('button', { name: 'Show 10 more issues', exact: true });
    await tabTo(page, more);
    const size = await more.boundingBox();
    expect(size!.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Enter');
    await expect(articles).toHaveCount(20);
    expect(await first!.evaluate(element => element === document.querySelector('.findings-feed article'))).toBe(true);
    await expectHeadingFocus(page, 11);
    await expect(page.getByText('Showing 20 of 25 issues', { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('first-added-batch.png'), fullPage: false });
    const last = page.getByRole('button', { name: 'Show 5 more issues', exact: true });
    await tabTo(page, last);
    await page.keyboard.press('Space');
    await expect(articles).toHaveCount(25);
    await expect(page.getByRole('button', { name: /^Show \d+ more issues$/ })).toHaveCount(0);
    await expectHeadingFocus(page, 21);
    await expect(page.getByText('Showing 25 of 25 issues', { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('final-added-batch.png'), fullPage: false });
    await page.keyboard.press('Tab');
    await expect(articles.nth(20).locator('summary')).toBeFocused();
    expect(await downloadReport(page)).toEqual(original);
    expect(pageErrors).toEqual([]);
    await first!.dispose();
  });
}

test('filters reset batches, rejected and pending imports preserve them, and accepted replacement resets them', async ({ page }) => {
  const original = await reportFixture(page, 30);
  const serialized = JSON.stringify(original);
  await chooseFile(page, serialized);
  const articles = page.locator('.findings-feed article');
  await expect(articles).toHaveCount(10);
  await page.getByRole('button', { name: 'Show 10 more issues', exact: true }).click();
  await expect(articles).toHaveCount(20);
  const money = page.getByRole('button', { name: 'Charges & choices', exact: true });
  await money.click();
  await expect(money).toBeFocused();
  await expect(money).toHaveAttribute('aria-pressed', 'true');
  await expect(articles).toHaveCount(10);
  await expect(page.getByText('Showing 10 of 15 issues', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Show 5 more issues', exact: true }).click();
  await expect(articles).toHaveCount(15);

  await chooseFile(page, '{broken', true);
  await expect(page.getByRole('alert')).toContainText(/JSON/i);
  await expect(money).toHaveAttribute('aria-pressed', 'true');
  await expect(articles).toHaveCount(15);
  await page.getByRole('button', { name: 'Dismiss error', exact: true }).click();

  await delayNextReportRead(page);
  await chooseFile(page, serialized, true);
  await expect(page.locator('html')).toHaveAttribute('data-batch-read-pending', 'true');
  await expect(money).toHaveAttribute('aria-pressed', 'true');
  await expect(articles).toHaveCount(15);
  await page.evaluate(text => document.dispatchEvent(new CustomEvent('release-batch-read', { detail: text })), serialized);
  await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'All issues', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(articles).toHaveCount(10);
  await expect(page.getByText('Showing 10 of 30 issues', { exact: true })).toBeVisible();
  await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
  expect(await downloadReport(page)).toEqual(original);
});

for (const attention of ['removed finding disclosure', 'surviving header control'] as const) {
  test(`same-view replacement respects newer focus on a ${attention}`, async ({ page }) => {
    const original = await reportFixture(page, 25);
    const serialized = JSON.stringify(original);
    await chooseFile(page, serialized);
    await expect(page.locator('.findings-feed article')).toHaveCount(10);
    await page.getByRole('button', { name: 'Show 10 more issues', exact: true }).click();
    await expect(page.locator('.findings-feed article')).toHaveCount(20);
    await delayNextReportRead(page);
    await chooseFile(page, serialized, true);
    await expect(page.locator('html')).toHaveAttribute('data-batch-read-pending', 'true');
    const newer = attention === 'removed finding disclosure'
      ? page.locator('.findings-feed article').nth(15).locator('summary')
      : page.getByTestId('reset-portal');
    if (attention === 'removed finding disclosure') await newer.click();
    else await tabTo(page, newer);
    await expect(newer).toBeFocused();
    const newerNode = await newer.elementHandle();
    expect(newerNode).not.toBeNull();
    await page.evaluate(text => document.dispatchEvent(new CustomEvent('release-batch-read', { detail: text })), serialized);
    await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeEnabled();
    await expect(page.locator('.findings-feed article')).toHaveCount(10);
    await expect(page.getByText('Showing 10 of 25 issues', { exact: true })).toBeVisible();
    if (attention === 'removed finding disclosure') {
      expect(await newerNode!.evaluate(element => element.isConnected)).toBe(false);
      await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
    } else {
      expect(await newerNode!.evaluate(element => element.isConnected)).toBe(true);
      await expect(newer).toBeFocused();
    }
    await newerNode!.dispose();
  });
}

test('a 500-finding saved report leaves a bounded keyboard path back to report tools', async ({ page }) => {
  const original = await reportFixture(page, 500);
  await chooseFile(page, JSON.stringify(original));
  await expect(page.locator('.findings-feed article')).toHaveCount(10);
  await expect(page.getByText('Showing 10 of 500 issues', { exact: true })).toBeVisible();
  expect(await downloadReport(page)).toEqual(original);
  // Export returns focus to its summary. Forward navigation must not require
  // visiting hundreds of collapsed technical disclosures to reach Open another.
  await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
  const steps = await tabTo(page, page.getByRole('button', { name: 'Open another', exact: true }), 60);
  expect(steps).toBeLessThanOrEqual(60);
  await expect(page.locator('.findings-feed article')).toHaveCount(10);
});

test('expanded workspace findings and their exact Locate opener survive a real passive scan', async ({ page }) => {
  await page.goto('/');
  const portal = page.getByTestId('portal-root');
  await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
  const controlsBefore = await portal.locator('input').evaluateAll(elements => elements.map(element => ({
    value: (element as HTMLInputElement).value, checked: (element as HTMLInputElement).checked
  })));
  const initialCount = Number(await page.locator('.audit-heading h3 span').innerText());
  await portal.evaluate(root => {
    for (let index = 1; index <= 15; index++) {
      const control = document.createElement('button');
      control.type = 'button';
      control.tabIndex = 2;
      control.textContent = `Fixture keyboard control ${index}`;
      control.style.cssText = 'display:block;min-height:44px;font-size:18px;color:#111827;background:#ffffff;margin:12px;padding:12px;';
      root.append(control);
    }
  });
  await expect(page.locator('.audit-heading h3 span')).toHaveText(String(initialCount + 15));
  await expect(page.locator('.findings-feed article')).toHaveCount(10);
  const fixtureFinding = page.locator('.findings-feed article').filter({
    has: page.locator('.finding-evidence').filter({ hasText: /Fixture keyboard control 15$/ })
  });
  for (let batches = 0; batches < 3 && await fixtureFinding.count() === 0; batches++) {
    await page.getByRole('button', { name: /^Show \d+ more issues$/ }).click();
  }
  await expect(fixtureFinding).toHaveCount(1);
  const opener = fixtureFinding.getByRole('button', { name: /^Find on Page:/ });
  const originalOpener = await opener.elementHandle();
  expect(originalOpener).not.toBeNull();
  const expandedCount = await page.locator('.findings-feed article').count();
  const source = portal.getByRole('button', { name: 'Fixture keyboard control 15', exact: true });
  await opener.click();
  await expect(source).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('.source-selection')).toContainText('Fixture keyboard control 15');
  await portal.evaluate(root => {
    const marker = document.createElement('button');
    marker.type = 'button'; marker.tabIndex = 2;
    marker.textContent = 'Additional passive scan evidence';
    marker.style.cssText = 'display:block;min-height:44px;font-size:18px;color:#111827;background:#ffffff;margin:12px;padding:12px;';
    root.append(marker);
  });
  await expect(page.locator('.audit-heading h3 span')).toHaveText(String(initialCount + 16));
  // New evidence can correctly fall just beyond the displayed batch. The total
  // proves a scan happened; the later actual export verifies its full evidence.
  await expect(page.locator('.findings-feed article')).toHaveCount(expandedCount);
  await expect(fixtureFinding).toHaveCount(1);
  expect(await originalOpener!.evaluate(element => element.isConnected)).toBe(true);
  expect(await opener.evaluate((element, original) => element === original, originalOpener)).toBe(true);
  await page.getByRole('button', { name: 'Back to the finding I opened', exact: true }).click();
  expect(await originalOpener!.evaluate(element => element === document.activeElement)).toBe(true);
  await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  expect(await portal.locator('input').evaluateAll(elements => elements.map(element => ({
    value: (element as HTMLInputElement).value, checked: (element as HTMLInputElement).checked
  })))).toEqual(controlsBefore);
  const updated = await downloadReport(page);
  expect(updated.report.findings).toEqual(expect.arrayContaining([
    expect.objectContaining({ ruleId: 'WCAG-2.4.3', evidenceText: 'Additional passive scan evidence' })
  ]));
  await originalOpener!.dispose();
});
