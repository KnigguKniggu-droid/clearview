import { test, expect, chromium, type Page, type Locator, type TestInfo, type CDPSession } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { AUDIT_EXPORT_LIMITS, parseAuditExport } from '../../packages/reporting/src/index';

async function downloadReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  return parseAuditExport(await readFile((await download.path())!, 'utf8'));
}

function boundaryText(prefix: string, length: number) {
  return prefix + 'W'.repeat(length - prefix.length);
}

async function importBoundaryReport(page: Page) {
  await expect(page.getByTestId('safe-toggle')).toBeEnabled();
  const original = await downloadReport(page);
  original.report.findings = Array.from({ length: 12 }, (_, index) => {
    const boundary = index === 0 || index === 10;
    return {
      ...original.report.findings[0], id: `long-finding-${index + 1}`, clearviewId: `cv-${index + 1}`,
      ruleId: boundary ? boundaryText('CUSTOM-BOUNDARY-', 160) : 'CUSTOM-REVIEW',
      wcagCriterion: boundary ? boundaryText('Recorded-reference-', 160) : 'Recorded reference',
      category: 'accessibility' as const, severity: 'warning' as const, isAutoRepairable: false,
      title: boundary ? boundaryText(`Title_${index + 1}_`, 512) : `Recorded issue ${index + 1}`,
      plainLanguageExplanation: boundary ? boundaryText(`Explanation_${index + 1}_`, AUDIT_EXPORT_LIMITS.maxTextLength) : 'Review the recorded terms.',
      recommendedAction: boundary ? boundaryText(`Action_${index + 1}_`, AUDIT_EXPORT_LIMITS.maxTextLength) : 'Review this issue manually.',
      evidenceText: boundary ? boundaryText(`Evidence_${index + 1}_`, AUDIT_EXPORT_LIMITS.maxTextLength) : `Recorded evidence ${index + 1}`
    };
  });
  Object.assign(original.report.summary, { totalFindings: 12, critical: 0, warning: 12, info: 0 });
  const accepted = parseAuditExport(JSON.stringify(original));
  expect(accepted.report.findings[0].title.length).toBe(512);
  expect(accepted.report.findings[0].plainLanguageExplanation.length).toBe(4096);
  expect(accepted.report.findings[0].evidenceText.length).toBe(4096);
  // The title has a narrower field-specific boundary than general report text.
  expect(() => parseAuditExport(JSON.stringify({ ...accepted, report: { ...accepted.report, findings: [
    { ...accepted.report.findings[0], title: 'W'.repeat(513) }, ...accepted.report.findings.slice(1)
  ] } }))).toThrow('report.findings[0].title must contain 1 to 512 characters');
  await page.getByRole('button', { name: 'Open report', exact: true }).click();
  const picker = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a ClearView report', exact: true }).click();
  await (await picker).setFiles({ name: 'long-findings.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(accepted)) });
  await expect(page.locator('.review-state')).toHaveText('Saved report');
  return accepted;
}

async function tabTo(page: Page, target: Locator, limit = 60) {
  for (let steps = 0; steps <= limit; steps++) {
    if (await target.evaluate(element => element === document.activeElement)) return steps;
    if (steps < limit) await page.keyboard.press('Tab');
  }
  throw new Error(`Keyboard did not reach the requested control within ${limit} Tab presses.`);
}

async function layoutOf(article: Locator) {
  return article.evaluate(element => {
    const measure = (target: Element) => {
      const rect = target.getBoundingClientRect();
      const style = getComputedStyle(target);
      const range = document.createRange(); range.selectNodeContents(target);
      const fragments = Array.from(range.getClientRects());
      return {
        tag: target.tagName, width: rect.width, left: rect.left, right: rect.right,
        top: rect.top, bottom: rect.bottom, height: rect.height,
        clientWidth: target.clientWidth, scrollWidth: target.scrollWidth,
        overflowWrap: style.overflowWrap, overflowX: style.overflowX, whiteSpace: style.whiteSpace,
        fontSize: style.fontSize, outlineWidth: parseFloat(style.outlineWidth),
        lineFragments: fragments.length, widestFragment: Math.max(0, ...fragments.map(fragment => fragment.width))
      };
    };
    const heading = element.querySelector('h4')!;
    const firstText = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT).nextNode();
    const firstCharacter = document.createRange(); firstCharacter.setStart(firstText!, 0); firstCharacter.setEnd(firstText!, 1);
    const glyph = firstCharacter.getBoundingClientRect();
    return {
      viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
      document: { clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth, scrollX, scrollY },
      containers: ['.hud-scroll', '.guard-column', '.findings-feed'].map(selector => {
        const container = element.closest(selector)!;
        const rect = container.getBoundingClientRect();
        return { selector, width: rect.width, clientWidth: container.clientWidth, scrollWidth: container.scrollWidth, scrollLeft: container.scrollLeft, overflowX: getComputedStyle(container).overflowX };
      }),
      article: measure(element), heading: measure(heading),
      explanation: measure(element.querySelector('.finding-body > p')!),
      evidence: measure(element.querySelector('.finding-evidence')!),
      firstGlyph: { top: glyph.top, bottom: glyph.bottom, left: glyph.left, right: glyph.right }
    };
  });
}

async function capture(cdp: CDPSession, testInfo: TestInfo, name: string) {
  // The compositor preserves the full physical viewport at native browser zoom.
  const result = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  await writeFile(testInfo.outputPath(`${name}.png`), Buffer.from(result.data, 'base64'));
}

async function auditLongContent(page: Page, cdp: CDPSession, testInfo: TestInfo, metadata: Record<string, unknown>) {
  const observations: Record<string, unknown>[] = [];
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  let thrown: string | undefined;
  try {
    const original = await importBoundaryReport(page);
    const articles = page.locator('.findings-feed article');
    await expect(articles).toHaveCount(10);
    await expect(page.getByRole('button', { name: /^Find on Page:/ })).toHaveCount(0);
    await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
    const initial = await layoutOf(articles.first());
    observations.push({ phase: 'initial', ...initial });
    expect.soft(initial.document.scrollWidth, 'Initial report must not overflow horizontally.').toBeLessThanOrEqual(initial.viewport.width + 1);
    expect.soft(initial.article.width, 'A clipped outer panel must not conceal an excessively wide finding.').toBeLessThanOrEqual(initial.viewport.width + 1);
    expect.soft(initial.explanation.widestFragment, 'The full explanation must wrap inside its available content width.').toBeLessThanOrEqual(initial.explanation.clientWidth + 1);
    await expect(articles.first().locator('h4')).toHaveText(original.report.findings[0].title);
    await expect(articles.first().locator('.finding-body > p')).toHaveText(original.report.findings[0].plainLanguageExplanation);
    await expect(articles.first().locator('.finding-evidence')).toContainText(original.report.findings[0].evidenceText);

    const more = page.getByRole('button', { name: 'Show 2 more issues', exact: true });
    const stepsToMore = await tabTo(page, more);
    await page.keyboard.press('Enter');
    await expect(articles).toHaveCount(12);
    const added = articles.nth(10);
    const heading = added.locator('h4');
    await expect(heading).toBeFocused();
    await expect(heading).toHaveText(original.report.findings[10].title);
    await expect(heading).toHaveAttribute('tabindex', '-1');
    const expanded = await layoutOf(added);
    observations.push({ phase: 'first-new-heading', stepsToMore, ...expanded });
    await capture(cdp, testInfo, 'first-new-heading');
    expect.soft(expanded.document.scrollWidth, 'Expanded report must not overflow horizontally.').toBeLessThanOrEqual(expanded.viewport.width + 1);
    expect.soft(expanded.article.width, 'Expanded findings must fit the visible column.').toBeLessThanOrEqual(expanded.viewport.width + 1);
    expect.soft(expanded.heading.outlineWidth).toBeGreaterThanOrEqual(3);
    // A boundary-length heading can exceed the viewport height. Its beginning
    // must be visible; its entire outline need not fit on a single screen.
    expect.soft(expanded.heading.top).toBeGreaterThanOrEqual(6);
    expect.soft(expanded.firstGlyph.top).toBeGreaterThanOrEqual(0);
    expect.soft(expanded.firstGlyph.bottom).toBeLessThanOrEqual(expanded.viewport.height);
    expect.soft(expanded.firstGlyph.left).toBeGreaterThanOrEqual(0);
    expect.soft(expanded.firstGlyph.right).toBeLessThanOrEqual(expanded.viewport.width);

    await page.keyboard.press('Tab');
    const disclosure = added.locator('summary');
    await expect(disclosure).toBeFocused();
    await expect(disclosure).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(added.locator('details')).toHaveAttribute('open', '');
    await expect(added.locator('code')).toHaveText(original.report.findings[10].ruleId);
    await expect(added.locator('.rule-details p').first()).toContainText(original.report.findings[10].wcagCriterion!);
    await capture(cdp, testInfo, 'technical-disclosure');
    const disclosureGeometry = await disclosure.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: innerHeight, width: innerWidth };
    });
    observations.push({ phase: 'technical-disclosure', ...disclosureGeometry });
    expect.soft(disclosureGeometry.top).toBeGreaterThanOrEqual(0);
    expect.soft(disclosureGeometry.bottom).toBeLessThanOrEqual(disclosureGeometry.height);
    expect.soft(disclosureGeometry.left).toBeGreaterThanOrEqual(0);
    expect.soft(disclosureGeometry.right).toBeLessThanOrEqual(disclosureGeometry.width);
    const stepsToTools = await tabTo(page, page.getByRole('button', { name: 'Open another', exact: true }));
    observations.push({ phase: 'report-tools', stepsToTools });
    expect(await downloadReport(page)).toEqual(original);
    expect(pageErrors).toEqual([]);
  } catch (error) {
    thrown = String(error); throw error;
  } finally {
    await writeFile(testInfo.outputPath('long-content-audit.json'), JSON.stringify({
      metadata, observations, pageErrors, thrown, assertionErrors: testInfo.errors.map(error => error.message),
      limits: ['Controlled headless Chromium, not owner Chrome.', 'No spoken assistive-technology or full WCAG claim.', 'Vertical scrolling is expected for boundary-length evidence.']
    }, null, 2));
  }
}

test('boundary-length saved findings remain usable at 320px', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 1000 });
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await auditLongContent(page, cdp, testInfo, { method: 'Explicit320x1000 CSS viewport at100% browser zoom' });
});

test('boundary-length saved findings remain usable at actual 400% browser zoom', async ({}, testInfo) => {
  test.setTimeout(60_000);
  const extensionPath = resolve('apps/extension/dist');
  const manifestPath = resolve(extensionPath, 'manifest.json');
  const originalManifest = await readFile(manifestPath);
  const manifestSha256 = createHash('sha256').update(originalManifest).digest('hex');
  await mkdir(resolve('work/goal-cycle-129'), { recursive: true });
  const profilePath = resolve('work/goal-cycle-129', `p-${randomUUID().slice(0, 8)}`);
  await mkdir(profilePath);
  const context = await chromium.launchPersistentContext(profilePath, {
    channel: 'chromium', headless: true, viewport: null, deviceScaleFactor: undefined, acceptDownloads: true,
    args: ['--window-size=1280,1047', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });
  let contextClosed = false;
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const page = context.pages()[0] ?? await context.newPage();
    page.setDefaultTimeout(10_000);
    await page.goto(process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173');
    await page.bringToFront();
    const initial = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, outerWidth, outerHeight, scale: visualViewport?.scale }));
    const zoom = await worker.evaluate(async () => {
      const tab = (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
      await chrome.tabs.setZoomSettings(tab.id!, { mode: 'automatic', scope: 'per-tab' });
      await chrome.tabs.setZoom(tab.id!, 4);
      return { factor: await chrome.tabs.getZoom(tab.id!), settings: await chrome.tabs.getZoomSettings(tab.id!) };
    });
    await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(initial.dpr * 4);
    const current = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio, outerWidth, outerHeight, scale: visualViewport?.scale }));
    expect(zoom.factor).toBeCloseTo(4, 6);
    expect(zoom.settings).toMatchObject({ mode: 'automatic', scope: 'per-tab' });
    expect(Math.abs(current.width - initial.width / 4)).toBeLessThanOrEqual(2);
    expect(Math.abs(current.height - initial.height / 4)).toBeLessThanOrEqual(2);
    expect(current.outerWidth).toBe(initial.outerWidth); expect(current.outerHeight).toBe(initial.outerHeight);
    expect(current.scale).toBe(initial.scale);
    const cdp = await context.newCDPSession(page);
    await auditLongContent(page, cdp, testInfo, {
      method: 'Fresh isolated Chromium1280x1047 window, viewport:null, actual chrome.tabs.setZoom/getZoom at4, automatic/per-tab; no CSS zoom or viewport override.',
      extensionPurpose: 'Unmodified existing extension service worker supplies only the Chrome Tabs zoom API.',
      manifestSha256, profilePath, initial, current, zoom
    });
  } finally {
    await context.close(); contextClosed = true;
    const unchanged = originalManifest.equals(await readFile(manifestPath));
    await writeFile(testInfo.outputPath('owned-context-cleanup.json'), JSON.stringify({ contextClosed, extensionManifestUnchanged: unchanged, profilePath, profilePreserved: true }, null, 2));
    expect(unchanged).toBe(true);
  }
});
