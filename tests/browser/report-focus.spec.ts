import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { AUDIT_EXPORT_LIMITS, parseAuditExport } from '../../packages/reporting/src/index';

async function tabTo(page: Page, selector: string, text?: string) {
  for (let count = 0; count < 220; count++) {
    if (await page.evaluate(({ selector, text }) => document.activeElement?.matches(selector) && (!text || document.activeElement.textContent?.trim() === text), { selector, text })) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Keyboard could not reach ${selector}: ${text ?? ''}`);
}
async function exportJson(page: Page) {
  await tabTo(page, 'summary[aria-label="Export report"]'); await page.keyboard.press('Enter');
  await tabTo(page, '.export-menu button', 'JSON · Reopen in ClearView');
  const pending = page.waitForEvent('download'); await page.keyboard.press('Enter');
  const file = await pending;
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}
async function chooseFile(page: Page, label: string, text: string) {
  await tabTo(page, 'button', label);
  const pending = page.waitForEvent('filechooser'); await page.keyboard.press('Space');
  await (await pending).setFiles({ name: 'focus-report.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}
async function footer(page: Page, label: string) {
  await tabTo(page, '.page-footer button', label); await page.keyboard.press('Enter');
}
async function delayNextRead(page: Page) {
  await page.evaluate(() => {
    const original = File.prototype.text;
    File.prototype.text = function () {
      File.prototype.text = original;
      document.documentElement.dataset.focusReadPending = 'true';
      return new Promise<string>(resolve => document.addEventListener('release-focus-read', event => resolve((event as CustomEvent<string>).detail), { once: true }));
    };
  });
}
async function releaseRead(page: Page, value: string) {
  await page.evaluate(async value => {
    document.dispatchEvent(new CustomEvent('release-focus-read', { detail: value }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, value);
}

test('a near-limit compact saved report re-exports a reopenable unchanged snapshot', async ({ page }) => {
  await page.goto('/');
  const fixture = JSON.parse(await exportJson(page));
  fixture.report.findings = Array.from({ length: 500 }, (_, index) => ({
    ...fixture.report.findings[0], id: `boundary-${index}`, severity: 'critical', evidenceText: ''
  }));
  Object.assign(fixture.report.summary, { totalFindings: 500, critical: 500, warning: 0, info: 0 });
  let remaining = AUDIT_EXPORT_LIMITS.maxBytes - 128 - Buffer.byteLength(JSON.stringify(fixture));
  expect(remaining).toBeGreaterThan(0);
  for (const finding of fixture.report.findings) {
    const count = Math.min(remaining, AUDIT_EXPORT_LIMITS.maxTextLength);
    finding.evidenceText = 'x'.repeat(count);
    remaining -= count;
  }
  expect(remaining).toBe(0);
  const compact = JSON.stringify(fixture);
  expect(Buffer.byteLength(compact)).toBeLessThanOrEqual(AUDIT_EXPORT_LIMITS.maxBytes);
  expect(Buffer.byteLength(JSON.stringify(fixture, null, 2))).toBeGreaterThan(AUDIT_EXPORT_LIMITS.maxBytes);
  const accepted = parseAuditExport(compact);
  await page.getByRole('button', { name: 'Open report', exact: true }).click();
  await chooseFile(page, 'Open a ClearView report', compact);
  await expect(page.locator('.review-state')).toHaveText('Saved report');
  const downloaded = await exportJson(page);
  expect(Buffer.byteLength(downloaded)).toBeLessThanOrEqual(AUDIT_EXPORT_LIMITS.maxBytes);
  expect(parseAuditExport(downloaded)).toEqual(accepted);
  // The opener precedes Export. Avoid walking forward through 500 valid findings.
  for (let count = 0; count < 20 && !await page.getByRole('button', { name: 'Open another', exact: true }).evaluate(element => element === document.activeElement); count++) {
    await page.keyboard.press('Shift+Tab');
  }
  await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
  await chooseFile(page, 'Open another', downloaded);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.workspace-toolbar h1')).toHaveText(accepted.source.label);
  await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
});

for (const width of [320, 1440]) {
  test(`report export failure and retry replace stale feedback at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    await page.getByTestId('safe-toggle').click();
    const removal = page.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
    await expect(removal).not.toBeChecked(); await removal.check();
    await page.getByRole('button', { name: 'Apply Selected Changes' }).click();
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$0.00');
    const source = await page.getByTestId('portal-root').innerHTML();
    const downloadEvents: string[] = [];
    page.on('download', download => downloadEvents.push(download.suggestedFilename()));
    const original = JSON.parse(await exportJson(page));
    await expect(page.locator('.session-notice[role="status"]')).toContainText('JSON report prepared.');

    await page.evaluate(() => {
      const create = URL.createObjectURL;
      URL.createObjectURL = function () {
        URL.createObjectURL = create;
        throw new Error('Could not save this local report.');
      };
    });
    await page.getByLabel('Export report', { exact: true }).press('Enter');
    await tabTo(page, '.export-menu button', 'JSON · Reopen in ClearView');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toContainText('Could not save this local report.');
    await expect.soft(page.locator('.session-notice[role="status"]')).not.toContainText('report prepared.');
    await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
    expect(downloadEvents).toEqual(['clearview-audit.json']);
    expect(await page.getByTestId('portal-root').innerHTML()).toBe(source);
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).not.toBeChecked();
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$0.00');
    await page.screenshot({ path: testInfo.outputPath('export-failure.png'), fullPage: false, caret: 'initial' });

    const retried = JSON.parse(await exportJson(page));
    await expect.soft(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.session-notice[role="status"]')).toContainText('JSON report prepared.');
    await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
    // Each live export has a fresh envelope timestamp; its evidence must stay identical.
    const { createdAt: originalCreatedAt, ...originalEvidence } = original;
    const { createdAt: retryCreatedAt, ...retryEvidence } = retried;
    expect(Number.isFinite(Date.parse(originalCreatedAt))).toBe(true);
    expect(Date.parse(retryCreatedAt)).toBeGreaterThanOrEqual(Date.parse(originalCreatedAt));
    expect(retryEvidence).toEqual(originalEvidence);
    expect(downloadEvents).toEqual(['clearview-audit.json', 'clearview-audit.json']);
    expect(await page.getByTestId('portal-root').innerHTML()).toBe(source);
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).not.toBeChecked();
    await expect.soft(page.getByTestId('safe-toggle')).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath('export-retry.png'), fullPage: false, caret: 'initial' });
    await tabTo(page, '[data-testid="safe-toggle"]'); await page.keyboard.press('Enter');
    await expect(page.getByTestId('safe-toggle')).toHaveText('Review Suggested Changes');
    await expect(page.getByTestId('safe-toggle')).not.toHaveAttribute('aria-pressed');
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(page.getByTestId('portal-root').locator('[data-clearview-badge]')).toHaveCount(0);
  });

  test(`keyboard report export returns to its summary at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    await expect(page.getByTestId('safe-toggle')).toBeEnabled();
    await exportJson(page);
    await expect.soft(page.getByLabel('Export report', { exact: true })).toBeFocused();
    await tabTo(page, 'summary[aria-label="Export report"]'); await page.keyboard.press('Enter');
    await tabTo(page, '.export-menu button', 'Markdown · Read and share');
    const download = page.waitForEvent('download'); await page.keyboard.press('Enter'); await download;
    await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
  });

  test(`report navigation, import and error recovery retain meaningful focus at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    const json = await exportJson(page);
    await footer(page, 'Open report');
    await expect.soft(page.getByRole('heading', { name: 'Keep the evidence in view.' })).toBeFocused();
    await chooseFile(page, 'Open a ClearView report', json);
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect.soft(page.locator('.workspace-toolbar h1')).toBeFocused();
    const title = await page.locator('.workspace-toolbar h1').textContent();
    const due = await page.getByTestId('receipt-due').textContent();
    await chooseFile(page, 'Open another', '{broken');
    await expect(page.getByRole('alert')).toContainText('not valid JSON');
    await expect(page.locator('.workspace-toolbar h1')).toHaveText(title!);
    await expect(page.getByTestId('receipt-due')).toHaveText(due!);
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    await expect.soft(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
    await tabTo(page, 'button[aria-label="Dismiss error"]'); await page.keyboard.press('Enter');
    await expect.soft(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
    const replacement = JSON.parse(json); replacement.source.label = 'Keyboard report fixture B';
    await chooseFile(page, 'Open another', JSON.stringify(replacement));
    await expect(page.locator('.workspace-toolbar h1')).toHaveText(replacement.source.label);
    await expect.soft(page.locator('.workspace-toolbar h1')).toBeFocused();
    await footer(page, 'Live workspace');
    await expect(page.getByTestId('portal-root')).toBeVisible();
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
  });

  test(`saved report context labels capture and export without changing the snapshot at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 }); await page.goto('/');
    const fixture = JSON.parse(await exportJson(page));
    fixture.report.timestamp = '2026-11-30T18:10:00.000Z';
    fixture.createdAt = '2026-12-01T06:48:49.203Z';
    fixture.source.label = 'Recorded billing report';
    fixture.source.kind = 'extension';
    const longOrigin = `https://${'a'.repeat(63)}.${'b'.repeat(63)}.example`;
    await footer(page, 'Open report');

    for (const [index, origin] of [longOrigin, undefined].entries()) {
      if (origin) fixture.source.origin = origin;
      else delete fixture.source.origin;
      await chooseFile(page, index === 0 ? 'Open a ClearView report' : 'Open another', JSON.stringify(fixture));
      await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
      const context = page.locator('.saved-report-metadata');
      await expect(context).toBeVisible();
      await expect(context.locator('dt')).toHaveText(['Scanned', 'Exported', 'Recorded source']);
      await expect(context.locator('time').nth(0)).toHaveAttribute('datetime', fixture.report.timestamp);
      await expect(context.locator('time').nth(1)).toHaveAttribute('datetime', fixture.createdAt);
      const dates = await page.evaluate(({ scanned, exported }) => [new Date(scanned).toLocaleString(), new Date(exported).toLocaleString()], { scanned: fixture.report.timestamp, exported: fixture.createdAt });
      await expect(context.locator('time')).toHaveText(dates);
      await expect(context.locator('.saved-report-origin dd')).toHaveText(origin ?? 'Website address not recorded');
      await expect(context.locator('a,button,input')).toHaveCount(0);
      await expect(context).toHaveCSS('font-size', '16px');
      await expect(page.locator('.saved-report-label')).toHaveCSS('font-size', '16px');
      const layout = await context.evaluate(element => ({
        bottom: element.getBoundingClientRect().bottom,
        assistantTop: document.querySelector('#clearview-review')!.getBoundingClientRect().top,
        overflow: element.scrollWidth > element.clientWidth,
        pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        cellOverflow: [...element.querySelectorAll('dd')].some(cell => cell.scrollWidth > cell.clientWidth)
      }));
      expect(layout.bottom).toBeLessThanOrEqual(layout.assistantTop);
      expect(layout.overflow || layout.pageOverflow || layout.cellOverflow).toBe(false);
      await expect(page.locator('.snapshot-context')).toContainText('Prices, selections, and page content may have changed since then.');
      await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^(Apply Selected Changes|Find on Page)/ })).toHaveCount(0);
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
      expect(JSON.parse(await exportJson(page))).toEqual(fixture);
    }
  });
}

for (const width of [320, 768, 1440]) {
  test(`a delayed import recovers a removed help control at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 }); await page.goto('/');
    const json = await exportJson(page); await footer(page, 'Open report');
    await delayNextRead(page); await chooseFile(page, 'Open a ClearView report', json);
    await expect(page.locator('html')).toHaveAttribute('data-focus-read-pending', 'true');
    await tabTo(page, '.report-empty .text-link');
    await expect(page.getByRole('button', { name: 'Need the extension?' })).toBeFocused();
    await releaseRead(page, json);
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect(page.locator('.workspace-toolbar h1')).toHaveText(JSON.parse(json).source.label);
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
    await expect(page.locator('.workspace-toolbar h1')).toHaveCSS('outline-width', '3px');
    await expect(page.locator('.workspace-toolbar h1')).toHaveCSS('outline-style', 'solid');
    expect(await page.locator('.workspace-toolbar h1').evaluate(element => element.matches(':focus-visible'))).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('import-focus-recovered.png'), fullPage: false });
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
  });
}

test('a delayed import does not steal deliberate focus or override later navigation', async ({ page }) => {
  await page.goto('/'); const json = await exportJson(page); await footer(page, 'Open report');
  await delayNextRead(page); await chooseFile(page, 'Open a ClearView report', json);
  await expect(page.locator('html')).toHaveAttribute('data-focus-read-pending', 'true');
  await tabTo(page, '.header-get-extension');
  await releaseRead(page, json); await expect(page.locator('.review-state')).toHaveText('Saved report');
  await expect(page.locator('.header-get-extension')).toBeFocused();
  await delayNextRead(page); await chooseFile(page, 'Open another', json);
  await tabTo(page, '.header-get-extension'); await page.keyboard.press('Enter');
  await expect(page.locator('#install-title')).toBeFocused();
  await releaseRead(page, json);
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page.locator('.install-page')).toBeVisible();
  await expect(page.locator('.review-state')).toHaveCount(0);
});

for (const width of [320, 1440]) {
  test(`a rejected replacement explains recovery and preserves saved evidence through retry at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const fixture = parseAuditExport(await exportJson(page));
    fixture.source.label = 'Original saved report';
    fixture.report.findings = Array.from({ length: 30 }, (_, index) => ({
      ...fixture.report.findings[0], id: `recovery-${index}`, clearviewId: `cv-${index + 1}`,
      category: index < 15 ? 'hidden-fee' as const : 'accessibility' as const,
      severity: 'warning' as const, title: `Recorded issue ${index + 1}`, isAutoRepairable: false,
    }));
    Object.assign(fixture.report.summary, { totalFindings: 30, critical: 0, warning: 30, info: 0 });
    const original = parseAuditExport(JSON.stringify(fixture));
    await footer(page, 'Open report');
    await chooseFile(page, 'Open a ClearView report', JSON.stringify(original));
    await page.getByRole('button', { name: 'Charges & choices', exact: true }).click();
    await page.getByRole('button', { name: 'Show 5 more issues', exact: true }).click();
    const findings = page.locator('.findings-feed article');
    await expect(findings).toHaveCount(15);
    const before = {
      findings: await findings.allTextContents(),
      monthly: await page.getByTestId('receipt-monthly').textContent(),
      due: await page.getByTestId('receipt-due').textContent(),
    };

    // Native file chooser and File.text exercise the actual strict parser.
    await chooseFile(page, 'Open another', '{}');
    const alert = page.getByRole('alert');
    const message = 'This file could not be opened as a ClearView report. Choose a ClearView JSON export, or save a fresh report and try again.';
    await expect(alert).toContainText(message);
    await expect(alert).not.toContainText('schemaVersion');
    await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
    await expect(page.locator('.workspace-toolbar h1')).toHaveText('Original saved report');
    await expect(page.getByRole('button', { name: 'Charges & choices', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(findings).toHaveCount(15);
    expect(await findings.allTextContents()).toEqual(before.findings);
    await expect(page.getByTestId('receipt-monthly')).toHaveText(before.monthly!);
    await expect(page.getByTestId('receipt-due')).toHaveText(before.due!);
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Apply Selected Changes|Find on Page)/ })).toHaveCount(0);
    const visibility = await page.evaluate(() => {
      const alert = document.querySelector<HTMLElement>('[role=alert]')!.getBoundingClientRect();
      const opener = document.querySelector<HTMLElement>('.toolbar-actions > button')!.getBoundingClientRect();
      return {
        messageFits: alert.top >= 0 && alert.bottom <= innerHeight && alert.left >= 0 && alert.right <= innerWidth,
        openerFits: opener.top >= 0 && opener.bottom <= innerHeight,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });
    expect(visibility).toEqual({ messageFits: true, openerFits: true, overflow: false });
    await testInfo.attach('rejected-replacement', { body: JSON.stringify({ width, message, before, visibility }), contentType: 'application/json' });
    await page.screenshot({ path: testInfo.outputPath('rejected-replacement.png'), fullPage: false });
    expect(parseAuditExport(await exportJson(page))).toEqual(original);

    const recovered = { ...original, source: { ...original.source, label: 'Recovered saved report' } };
    await chooseFile(page, 'Open another', JSON.stringify(recovered));
    await expect(page.locator('.workspace-toolbar h1')).toHaveText('Recovered saved report');
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'All issues', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(findings).toHaveCount(10);
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    expect(parseAuditExport(await exportJson(page))).toEqual(recovered);
  });
}

test('invalid import and dismissal preserve an applied sample and its Restore action', async ({ page }) => {
  await page.goto('/'); await tabTo(page, '[data-testid="safe-toggle"]'); await page.keyboard.press('Enter');
  await expect(page.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
  await tabTo(page, '.repair-dialog .primary-button'); await page.keyboard.press('Enter');
  await expect(page.getByTestId('safe-toggle')).toHaveText('Restore Original Page');
  const result = await page.locator('.protection-card').textContent();
  await page.getByLabel('Open ClearView report file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{broken') });
  await expect(page.getByRole('alert')).toContainText('not valid JSON');
  await expect(page.locator('.protection-card')).toHaveText(result!);
  await tabTo(page, 'button[aria-label="Dismiss error"]'); await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Rescan portal' })).toBeFocused();
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  await expect(page.getByTestId('safe-toggle')).toHaveText('Restore Original Page');
  await expect(page.getByTestId('safe-toggle')).not.toHaveAttribute('aria-pressed');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
});


interface ReportImportAttentionProbe {
  outcome: 'pending' | 'fulfilled' | 'rejected';
  actualText?: string;
  initialFocus: Element | null;
  events: Array<{ type: string; trusted: boolean; deltaY?: number }>;
  samples: Array<{ y: number; innerY: number; openerBottom: number; sameFocus: boolean }>;
  release: () => void;
  arm: () => void;
  sample: () => { y: number; innerY: number; openerBottom: number; sameFocus: boolean };
  cleanup: () => void;
}

async function delayActualReportRead(page: Page) {
  await page.evaluate(() => {
    const original = File.prototype.text;
    let release = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    let armed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const probe: ReportImportAttentionProbe = {
      outcome: 'pending', initialFocus: null, events: [], samples: [], release,
      arm: () => {
        probe.initialFocus = document.activeElement;
        probe.events = []; probe.samples = []; armed = true;
        timer = setInterval(() => { probe.samples.push(probe.sample()); }, 50);
      },
      sample: () => ({
        y: window.scrollY,
        innerY: document.querySelector('.hud-scroll')?.scrollTop ?? 0,
        openerBottom: [...document.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Open another')!.getBoundingClientRect().bottom,
        sameFocus: document.activeElement === probe.initialFocus
      }),
      cleanup: () => {
        armed = false; clearInterval(timer);
        for (const type of ['wheel', 'keydown', 'pointerdown', 'focusin']) document.removeEventListener(type, observe, true);
        if (File.prototype.text === delayed) File.prototype.text = original;
        release();
      }
    };
    const observe = (event: Event) => {
      if (armed) probe.events.push({ type: event.type, trusted: event.isTrusted, ...(event instanceof WheelEvent ? { deltaY: event.deltaY } : {}) });
    };
    for (const type of ['wheel', 'keydown', 'pointerdown', 'focusin']) document.addEventListener(type, observe, true);
    const delayed = function (this: File) {
      File.prototype.text = original;
      // Preserve the actual read's fulfilled value or rejected reason. Only delivery is delayed.
      return original.call(this).then(
        value => { probe.outcome = 'fulfilled'; probe.actualText = value; return gate.then(() => value); },
        reason => { probe.outcome = 'rejected'; return gate.then(() => { throw reason; }); }
      );
    };
    File.prototype.text = delayed;
    (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention = probe;
  });
}

for (const input of ['control', 'trusted wheel'] as const) {
  test('C82 delayed report ' + input + ' preserves the appropriate recovery focus', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 800 }); await page.goto('/');
    const json = await exportJson(page); await footer(page, 'Open report');
    await chooseFile(page, 'Open a ClearView report', json);
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    const original = {
      title: await page.locator('.workspace-toolbar h1').textContent(),
      due: await page.getByTestId('receipt-due').textContent(),
      monthly: await page.getByTestId('receipt-monthly').textContent(),
      findings: await page.locator('.finding').allTextContents()
    };
    expect(original.findings.length).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeGreaterThan(200);
    const opener = page.getByRole('button', { name: 'Open another', exact: true });
    await delayActualReportRead(page);
    try {
      await chooseFile(page, 'Open another', '{broken');
      await expect(opener).toBeDisabled();
      await page.waitForFunction(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.outcome === 'fulfilled');
      expect(await page.evaluate(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.actualText)).toBe('{broken');
      const before = await page.evaluate(() => {
        const probe = (window as Window & { reportImportAttention: ReportImportAttentionProbe }).reportImportAttention;
        probe.arm(); return probe.sample();
      });
      let wheelSetup: { distance: number; viewportHeight: number; availableScroll: number } | null = null;
      if (input === 'trusted wheel') {
        wheelSetup = await opener.evaluate(element => ({
          distance: Math.ceil(Math.max(0, element.getBoundingClientRect().bottom) + innerHeight),
          viewportHeight: innerHeight,
          availableScroll: document.documentElement.scrollHeight - innerHeight - scrollY
        }));
        expect(wheelSetup.availableScroll).toBeGreaterThanOrEqual(wheelSetup.distance);
        // Keep the opener one viewport above the visible area so inline-error layout growth
        // cannot be mistaken for a focus rollback. Derive the wheel input from geometry.
        // The outer margin is outside the nested inspector scroller. Do not click or focus.
        await page.mouse.move(2, 400); await page.mouse.wheel(0, wheelSetup.distance);
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before.y + 100);
        await expect.poll(() => opener.evaluate(element => element.getBoundingClientRect().bottom)).toBeLessThan(0);
        await expect.poll(() => opener.evaluate(element => element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(-wheelSetup.viewportHeight);
        await page.waitForTimeout(200);
      }
      const afterInput = await page.evaluate(() => {
        const probe = (window as Window & { reportImportAttention: ReportImportAttentionProbe }).reportImportAttention;
        return { ...probe.sample(), events: [...probe.events] };
      });
      expect(afterInput.sameFocus).toBe(true);
      expect(afterInput.events.filter(event => ['keydown', 'pointerdown', 'focusin'].includes(event.type))).toEqual([]);
      if (wheelSetup) expect(afterInput.openerBottom).toBeLessThanOrEqual(-wheelSetup.viewportHeight);
      if (input === 'trusted wheel') expect(afterInput.events.some(event => event.type === 'wheel' && event.trusted && event.deltaY !== 0)).toBe(true);
      else expect(afterInput.events).toEqual([]);
      await page.evaluate(() => (window as Window & { reportImportAttention: ReportImportAttentionProbe }).reportImportAttention.release());
      await expect(page.getByRole('alert')).toContainText('not valid JSON');
      await expect(opener).toBeEnabled();
      await page.waitForTimeout(600);
      const after = await page.evaluate(() => {
        const probe = (window as Window & { reportImportAttention: ReportImportAttentionProbe }).reportImportAttention;
        return { ...probe.sample(), events: [...probe.events], samples: [...probe.samples], outcome: probe.outcome };
      });
      await testInfo.attach('import-attention-observation', { body: JSON.stringify({ input, before, wheelSetup, afterInput, after }, null, 2), contentType: 'application/json' });
      await page.screenshot({ path: testInfo.outputPath('import-attention-after.png'), fullPage: false });
      if (input === 'control') {
        await expect(opener).toBeFocused();
      } else {
        // Error insertion may shift layout. A late focus jump to the old opener must not undo the wheel input.
        expect.soft(after.sameFocus).toBe(true);
        await expect.soft(opener).not.toBeFocused();
        expect.soft(after.y).toBeGreaterThanOrEqual(afterInput.y - 40);
        expect.soft(after.openerBottom).toBeLessThan(0);
      }
      expect(await page.locator('.workspace-toolbar h1').textContent()).toBe(original.title);
      expect(await page.getByTestId('receipt-due').textContent()).toBe(original.due);
      expect(await page.getByTestId('receipt-monthly').textContent()).toBe(original.monthly);
      expect(await page.locator('.finding').allTextContents()).toEqual(original.findings);
      await expect(page.getByRole('button', { name: /^(Apply Selected Changes|Restore Original Page)$/ })).toHaveCount(0);
    } finally {
      await page.evaluate(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.cleanup());
    }
  });
}

async function syntheticDepartureAndReturn(page: Page) {
  // Regular Playwright focus emulation is retained. These untrusted events test
  // cancellation logic, not actual browser deactivation or OS picker ordering.
  const observation = await page.evaluate(() => {
    const initial = document.activeElement;
    const before = { hidden: document.hidden, hasFocus: document.hasFocus(), activeTag: initial?.tagName };
    const events: Array<{ type: string; trusted: boolean }> = [];
    const observe = (event: Event) => { events.push({ type: event.type, trusted: event.isTrusted }); };
    const contentTypes = ['keydown', 'pointerdown', 'focusin', 'wheel'];
    for (const type of contentTypes) document.addEventListener(type, observe, true);
    window.addEventListener('blur', observe);
    window.addEventListener('focus', observe);
    try {
      window.dispatchEvent(new FocusEvent('blur'));
      window.dispatchEvent(new FocusEvent('focus'));
      return { before, events, after: { hidden: document.hidden, hasFocus: document.hasFocus(), sameActive: document.activeElement === initial } };
    } finally {
      for (const type of contentTypes) document.removeEventListener(type, observe, true);
      window.removeEventListener('blur', observe);
      window.removeEventListener('focus', observe);
    }
  });
  expect(observation.before.hidden).toBe(false);
  expect(observation.before.hasFocus).toBe(true);
  expect(observation.after).toEqual({ hidden: false, hasFocus: true, sameActive: true });
  expect(observation.events).toEqual([{ type: 'blur', trusted: false }, { type: 'focus', trusted: false }]);
  return observation;
}

test('C93 synthetic departure-and-return cancels ordinary import error focus', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 }); await page.goto('/');
  const json = await exportJson(page); await footer(page, 'Open report');
  // Earlier departure, including any blur before import starts, must not poison a new import.
  const beforeImport = await syntheticDepartureAndReturn(page);
  await chooseFile(page, 'Open a ClearView report', json);
  await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
  const original = {
    title: await page.locator('.workspace-toolbar h1').textContent(),
    due: await page.getByTestId('receipt-due').textContent(),
    monthly: await page.getByTestId('receipt-monthly').textContent(),
    findings: await page.locator('.finding').allTextContents(),
  };
  const opener = page.getByRole('button', { name: 'Open another', exact: true });
  await delayActualReportRead(page);
  try {
    await chooseFile(page, 'Open another', '{broken');
    await expect(opener).toBeDisabled();
    await page.waitForFunction(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.outcome === 'fulfilled');
    expect(await page.evaluate(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.actualText)).toBe('{broken');
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    const departure = await syntheticDepartureAndReturn(page);
    await page.evaluate(() => (window as Window & { reportImportAttention: ReportImportAttentionProbe }).reportImportAttention.release());
    await expect(page.getByRole('alert')).toContainText('not valid JSON');
    await expect(opener).toBeEnabled();
    const after = await page.evaluate(() => ({ activeTag: document.activeElement?.tagName, activeText: document.activeElement === document.body ? null : document.activeElement?.textContent, hidden: document.hidden, hasFocus: document.hasFocus(), scrollY }));
    await testInfo.attach('synthetic-import-departure', { body: JSON.stringify({ model: 'Synthetic window events; real File.text result with delayed delivery; foreground focus emulation retained', beforeImport, departure, after }, null, 2), contentType: 'application/json' });
    expect(after.activeTag).toBe('BODY');
    await expect(opener).not.toBeFocused();
    expect(await page.locator('.workspace-toolbar h1').textContent()).toBe(original.title);
    expect(await page.getByTestId('receipt-due').textContent()).toBe(original.due);
    expect(await page.getByTestId('receipt-monthly').textContent()).toBe(original.monthly);
    expect(await page.locator('.finding').allTextContents()).toEqual(original.findings);
    await expect(page.getByRole('button', { name: /^(Apply Selected Changes|Restore Original Page|Find on Page)/ })).toHaveCount(0);
    // Cancellation is request-local. A fresh explicit import still owns normal recovery.
    await chooseFile(page, 'Open another', json);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
  } finally {
    await page.evaluate(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.cleanup());
  }
});

test('C93 synthetic departure-and-return cannot bypass cancellation through removed-target recovery', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 }); await page.goto('/');
  const json = await exportJson(page); await footer(page, 'Open report');
  const expected = JSON.parse(json);
  await delayActualReportRead(page);
  try {
    await chooseFile(page, 'Open a ClearView report', json);
    await page.waitForFunction(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.outcome === 'fulfilled');
    expect(await page.evaluate(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.actualText)).toBe(json);
    await tabTo(page, '.report-empty .text-link');
    const help = page.getByRole('button', { name: 'Need the extension?' });
    await expect(help).toBeFocused();
    const chosen = await help.elementHandle();
    expect(chosen).not.toBeNull();
    expect(await chosen!.evaluate(element => element.isConnected)).toBe(true);
    const departure = await syntheticDepartureAndReturn(page);
    await page.evaluate(() => (window as Window & { reportImportAttention: ReportImportAttentionProbe }).reportImportAttention.release());
    await expect(page.locator('.review-state')).toHaveText('Saved report');
    await expect(page.locator('.workspace-toolbar h1')).toHaveText(expected.source.label);
    const after = await page.evaluate(() => ({ activeTag: document.activeElement?.tagName, activeText: document.activeElement === document.body ? null : document.activeElement?.textContent, hidden: document.hidden, hasFocus: document.hasFocus(), scrollY }));
    const chosenConnected = await chosen!.evaluate(element => element.isConnected);
    await testInfo.attach('synthetic-import-removed-target', { body: JSON.stringify({ model: 'Synthetic window events; real File.text result with delayed delivery; foreground focus emulation retained', departure, chosenConnected, after }, null, 2), contentType: 'application/json' });
    expect(chosenConnected).toBe(false);
    expect(after.activeTag).toBe('BODY');
    await expect(page.locator('.workspace-toolbar h1')).not.toBeFocused();
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Apply Selected Changes|Restore Original Page|Find on Page)/ })).toHaveCount(0);
    // Reading the saved report has not silently rewritten its contents.
    expect(JSON.parse(await exportJson(page))).toEqual(expected);
  } finally {
    await page.evaluate(() => (window as Window & { reportImportAttention?: ReportImportAttentionProbe }).reportImportAttention?.cleanup());
  }
});

test('C95 export failure keeps an intact applied sample restorable before dismissal', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 420, height: 900 });
  await page.goto('/');
  const portal = page.getByTestId('portal-root');
  const restore = page.getByTestId('safe-toggle');
  await expect(restore).toBeEnabled();
  const sourceState = () => portal.evaluate(root => Array.from(root.querySelectorAll('*')).map(node => ({
    tag: node.tagName,
    attributes: Array.from(node.attributes).map(attribute => [attribute.name, attribute.value]),
    checked: node instanceof HTMLInputElement ? node.checked : undefined,
    value: node instanceof HTMLInputElement ? node.value : undefined,
    text: node.children.length ? undefined : node.textContent,
  })));
  const original = await sourceState();
  await restore.click();
  const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
  await expect(dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
  const financialProposalSelected = await dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ }).isChecked();
  await dialog.getByRole('button', { name: 'Apply Selected Changes', exact: true }).click();
  await expect(restore).toHaveText('Restore Original Page');
  await expect(restore).not.toHaveAttribute('aria-pressed');
  const applied = await sourceState();
  expect(applied).not.toEqual(original);
  await expect(portal.locator('input[type="checkbox"]')).toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');

  await page.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = function () {
      URL.createObjectURL = create;
      throw new Error('C95 controlled report-file preparation failure.');
    };
  });
  await page.getByLabel('Export report', { exact: true }).click();
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('C95 controlled report-file preparation failure.');
  expect(await sourceState()).toEqual(applied);
  await expect(restore).toHaveText('Restore Original Page');
  await expect(restore).not.toHaveAttribute('aria-pressed');
  const disabledBeforeRecovery = await restore.isDisabled();
  const sourceUnchangedAfterExport = JSON.stringify(await sourceState()) === JSON.stringify(applied);
  const monthlyBeforeRestore = await page.getByTestId('receipt-monthly').innerText();
  const financialCheckedBeforeRestore = await portal.locator('input[type="checkbox"]').isChecked();
  await testInfo.attach('restore-before-export-recovery', {
    contentType: 'application/json',
    body: JSON.stringify({ disabledBeforeRecovery, exportAlert: await page.getByRole('alert').innerText(), financialProposalSelected, sourceUnchangedAfterExport, monthlyBeforeRestore, financialCheckedBeforeRestore }),
  });
  // This is the desired behavior assertion. The current source predicts RED.
  await expect.soft(restore, 'Unrelated export failure must not block an intact Restore action').toBeEnabled();
  if (disabledBeforeRecovery) {
    // Baseline cleanup only. The soft assertion above remains a test failure.
    // No retry, dismissal or rescan occurred before the measured assertion.
    await page.getByRole('button', { name: 'Dismiss error', exact: true }).click();
  }
  const exportErrorPresentBeforeRestore = await page.getByRole('alert').count() > 0;
  await tabTo(page, '[data-testid="safe-toggle"]');
  await expect(restore).toBeFocused();
  const restoreKeyboardFocused = await restore.evaluate(element => document.activeElement === element);
  await page.keyboard.press('Enter');
  await expect(restore).toHaveText('Review Suggested Changes');
  await expect(restore).not.toHaveAttribute('aria-pressed');
  expect(await sourceState()).toEqual(original);
  await expect(portal.locator('input[type="checkbox"]')).toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await testInfo.attach('restore-after-export-recovery', {
    contentType: 'application/json',
    body: JSON.stringify({
      baselineDismissalUsed: disabledBeforeRecovery,
      exportErrorPresentBeforeRestore,
      restoreKeyboardFocused,
      sourceExactlyRestored: JSON.stringify(await sourceState()) === JSON.stringify(original),
      financialCheckedAfterRestore: await portal.locator('input[type="checkbox"]').isChecked(),
      monthlyAfterRestore: await page.getByTestId('receipt-monthly').innerText(),
      restoreCommand: await restore.innerText(),
    }),
  });
});

test('C95 export retry preserves an outstanding scan error until explicit recovery', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 420, height: 900 });
  await page.goto('/');
  const portal = page.getByTestId('portal-root');
  const restore = page.getByTestId('safe-toggle');
  const rescan = page.getByRole('button', { name: 'Rescan portal', exact: true });
  const alert = page.getByRole('alert');
  const scanFailure = 'C95 controlled analyzer query failure.';
  const exportFailure = 'C95 controlled coexistence export failure.';
  await expect(restore).toBeEnabled();
  const sourceState = () => portal.evaluate(root => Array.from(root.querySelectorAll('*')).map(node => ({
    tag: node.tagName,
    attributes: Array.from(node.attributes).map(attribute => [attribute.name, attribute.value]),
    checked: node instanceof HTMLInputElement ? node.checked : undefined,
    value: node instanceof HTMLInputElement ? node.value : undefined,
    text: node.children.length ? undefined : node.textContent,
  })));
  const original = await sourceState();
  await restore.click();
  const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
  const financial = dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
  await expect(financial).not.toBeChecked();
  const financialProposalSelected = await financial.isChecked();
  await dialog.getByRole('button', { name: 'Apply Selected Changes', exact: true }).click();
  await expect(restore).toHaveText('Restore Original Page');
  await expect(restore).not.toHaveAttribute('aria-pressed');
  const applied = await sourceState();
  expect(applied).not.toEqual(original);

  // Arm only inside the real Rescan click, so pending background work cannot
  // consume this one-use fault before the intended analyzer invocation.
  await portal.evaluate((root, message) => {
    const button = document.querySelector<HTMLButtonElement>('button[aria-label="Rescan portal"]');
    if (!button) throw new Error('C95 fixture cannot find the actual Rescan control');
    button.addEventListener('click', event => {
      const query = root.querySelectorAll;
      const probe = { activationTrusted: event.isTrusted, calls: 0, selector: '', methodRestored: false };
      (window as Window & { c95ScanFault?: typeof probe }).c95ScanFault = probe;
      root.querySelectorAll = ((selector: string) => {
        // elements(root) in analyzer/dom.ts uses this exact selector.
        if (selector !== '*') return query.call(root, selector);
        root.querySelectorAll = query;
        probe.calls++;
        probe.selector = selector;
        probe.methodRestored = root.querySelectorAll === query;
        throw new Error(message);
      }) as typeof query;
    }, { once: true, capture: true });
  }, scanFailure);
  await rescan.click();
  await expect(alert).toContainText(scanFailure);
  // A pending passive scan may already have restored the report. The named
  // app alert and consumed fault prove the failure without relying on that
  // transient render. The operational guard must remain in either state.
  const reportPresentImmediatelyAfterFault = await page.getByTestId('receipt-monthly').count() > 0;
  await expect(restore).toBeDisabled();
  const scanFault = await page.evaluate(() => (window as Window & { c95ScanFault?: { activationTrusted: boolean; calls: number; selector: string; methodRestored: boolean } }).c95ScanFault);
  expect(scanFault).toEqual({ activationTrusted: true, calls: 1, selector: '*', methodRestored: true });

  // A real resize runs the existing passive rescan, which restores the report
  // without acknowledging the operational error.
  await page.setViewportSize({ width: 421, height: 900 });
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await expect(restore).toHaveText('Restore Original Page');
  await expect(restore).not.toHaveAttribute('aria-pressed');
  await expect(restore).toBeDisabled();
  await expect(alert).toContainText(scanFailure);
  expect(await sourceState()).toEqual(applied);
  const beforeExport = { alert: await alert.innerText(), restoreDisabled: await restore.isDisabled() };

  await page.evaluate(message => {
    const create = URL.createObjectURL;
    URL.createObjectURL = function () {
      URL.createObjectURL = create;
      throw new Error(message);
    };
  }, exportFailure);
  await page.getByLabel('Export report', { exact: true }).click();
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  await expect(alert).toHaveCount(1);
  await expect(alert).toContainText(scanFailure);
  await expect(alert).toContainText(exportFailure);
  await expect(restore).toBeDisabled();
  expect(await sourceState()).toEqual(applied);
  const afterFailedExport = { alert: await alert.innerText(), restoreDisabled: await restore.isDisabled(), sourceUnchanged: JSON.stringify(await sourceState()) === JSON.stringify(applied) };

  const exported = JSON.parse(await exportJson(page));
  await expect(alert).toHaveCount(1);
  await expect(alert).toContainText(scanFailure);
  await expect(alert).not.toContainText(exportFailure);
  await expect(restore).toBeDisabled();
  await expect(page.getByLabel('Export report', { exact: true })).toBeFocused();
  expect(await sourceState()).toEqual(applied);
  expect(exported.report.safeModeActive).toBe(true);
  const afterSuccessfulExport = { alert: await alert.innerText(), restoreDisabled: await restore.isDisabled(), sourceUnchanged: JSON.stringify(await sourceState()) === JSON.stringify(applied) };
  await expect(portal.locator('input[type="checkbox"]')).toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');

  await rescan.click();
  await expect(alert).toHaveCount(0);
  await expect(restore).toBeEnabled();
  await tabTo(page, '[data-testid="safe-toggle"]');
  await expect(restore).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(restore).toHaveText('Review Suggested Changes');
  await expect(restore).not.toHaveAttribute('aria-pressed');
  expect(await sourceState()).toEqual(original);
  await expect(portal.locator('input[type="checkbox"]')).toBeChecked();
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await testInfo.attach('scan-export-coexistence', {
    contentType: 'application/json',
    body: JSON.stringify({
      model: 'Real Rescan/resize/export/Restore UI with one-use portal-query and report-file API faults; no React-state replacement',
      scanFault, reportPresentImmediatelyAfterFault, financialProposalSelected, beforeExport, afterFailedExport, afterSuccessfulExport,
      sourceExactlyRestored: JSON.stringify(await sourceState()) === JSON.stringify(original),
      financialCheckedAfterRestore: await portal.locator('input[type="checkbox"]').isChecked(),
      monthlyAfterRestore: await page.getByTestId('receipt-monthly').innerText(),
    }),
  });
});
