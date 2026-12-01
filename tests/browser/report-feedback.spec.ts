import { test, expect, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';

type FeedbackProbe = Window & { cvFeedbackMutations: number; cvFeedbackObserver: MutationObserver; cvStatusNode: Element | null };

async function exportWithKeyboard(page: Page, format: 'JSON' | 'Markdown', failure = false) {
  if (failure) await page.evaluate(() => {
    const original = URL.createObjectURL;
    URL.createObjectURL = function () { URL.createObjectURL = original; throw new Error('Could not prepare this local report.'); };
  });
  await page.getByLabel('Export report', { exact: true }).press('Enter');
  await page.keyboard.press('Tab');
  if (format === 'Markdown') await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: format === 'JSON' ? 'JSON · Reopen in ClearView' : 'Markdown · Read and share', exact: true })).toBeFocused();
  const pending = failure ? null : page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const download = pending ? await pending : null;
  if (download) expect(await download.failure()).toBeNull();
  await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
  return download ? readFile((await download.path())!, 'utf8') : null;
}

for (const width of [320, 1440]) for (const saved of [false, true]) for (const format of ['JSON', 'Markdown'] as const) {
  test(`repeated ${format} feedback in ${saved ? 'saved report' : 'live workspace'} at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    let offset = 0;
    if (saved) {
      const json = await exportWithKeyboard(page, 'JSON'); offset = 1;
      await page.getByRole('button', { name: 'Open report', exact: true }).click();
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: 'Open a ClearView report', exact: true }).click();
      await (await chooser).setFiles({ name: 'repeated-feedback.json', mimeType: 'application/json', buffer: Buffer.from(json!) });
      await expect(page.locator('.review-state')).toHaveText('Saved report');
      await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    }
    const due = await page.getByTestId('receipt-due').textContent();
    const monthly = await page.getByTestId('receipt-monthly').textContent();
    const title = await page.locator('.workspace-toolbar h1').textContent();
    const initialSource = saved ? null : await page.getByTestId('portal-root').innerHTML();
    const status = page.locator('.session-notice');
    await expect(status).toHaveAttribute('role', 'status');
    await expect.soft(status).toHaveAttribute('aria-atomic', 'true', { timeout: 250 });
    await page.evaluate(() => {
      const probe = window as FeedbackProbe;
      probe.cvStatusNode = document.querySelector('.session-notice');
      probe.cvFeedbackMutations = 0;
      const relevant = (node: Node) => {
        const element = node instanceof Element ? node : node.parentElement;
        return Boolean(element?.matches('.session-notice,[role="alert"]') || element?.closest('.session-notice,[role="alert"]'));
      };
      probe.cvFeedbackObserver = new MutationObserver(records => {
        probe.cvFeedbackMutations += records.filter(record => relevant(record.target) || [...record.addedNodes, ...record.removedNodes].some(relevant)).length;
      });
      probe.cvFeedbackObserver.observe(document.querySelector('main')!, { subtree: true, childList: true, characterData: true });
    });
    const downloads: string[] = [];
    page.on('download', file => downloads.push(file.suggestedFilename()));
    const observations: { attempt: number; failure: boolean; message: string; mutations: number }[] = [];
    for (const [index, failure] of [false, false, true, true, false].entries()) {
      await page.evaluate(() => { (window as FeedbackProbe).cvFeedbackMutations = 0; });
      await exportWithKeyboard(page, format, failure);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const attempt = offset + index + 1;
      const message = await (failure ? page.getByRole('alert') : status).innerText();
      const mutations = await page.evaluate(() => (window as FeedbackProbe).cvFeedbackMutations);
      observations.push({ attempt, failure, message, mutations });
      expect.soft(message).toContain(`Export attempt ${attempt}.`);
      expect.soft(mutations).toBeGreaterThan(0);
      expect.soft(message).not.toMatch(/downloaded|saved successfully/i);
      if (failure) {
        expect.soft(message).toContain(`${format} export failed.`);
        expect.soft(message).toContain('Try exporting the report again.');
        expect(message).toContain('Could not prepare this local report.');
        if (saved) await expect(status).toHaveText('Read-only report. Open the original page with the extension to run a fresh scan.');
        else await expect(status).toBeEmpty();
        await expect.soft(page.getByRole('alert')).toHaveAttribute('aria-atomic', 'true', { timeout: 250 });
      } else {
        expect.soft(message).toContain(`${format} report prepared.`);
        expect.soft(message).toContain('Check your browser’s downloads.');
        await expect(page.getByRole('alert')).toHaveCount(0);
        await expect.soft(status).toHaveCSS('font-size', '16px', { timeout: 250 });
      }
      expect(await page.evaluate(() => (window as FeedbackProbe).cvStatusNode === document.querySelector('.session-notice'))).toBe(true);
      await expect(page.getByTestId('receipt-due')).toHaveText(due!);
      await expect(page.getByTestId('receipt-monthly')).toHaveText(monthly!);
      await expect(page.locator('.workspace-toolbar h1')).toHaveText(title!);
      if (saved) await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
      else {
        expect(await page.getByTestId('portal-root').innerHTML()).toBe(initialSource);
        await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
      }
      if (index === 3 || index === 4) await page.screenshot({ path: testInfo.outputPath(failure ? 'repeated-failure.png' : 'retry-prepared.png'), caret: 'initial' });
    }
    expect(downloads).toEqual(Array(3).fill(format === 'JSON' ? 'clearview-audit.json' : 'clearview-audit.md'));
    await page.evaluate(() => (window as FeedbackProbe).cvFeedbackObserver.disconnect());
    await writeFile(testInfo.outputPath('feedback-observations.json'), JSON.stringify(observations, null, 2));
    if (!saved) {
      await page.getByTestId('reset-portal').click();
      await expect(page.getByTestId('safe-toggle')).toBeEnabled();
      await exportWithKeyboard(page, format);
      await expect.soft(status).toContainText('Export attempt 1.');
    }
  });
}
