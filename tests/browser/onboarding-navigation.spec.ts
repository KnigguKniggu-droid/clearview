import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const release = {
  schemaVersion: 1, version: '1.0.0', buildId: `cv-${'a'.repeat(16)}`,
  payloadSha256: 'a'.repeat(64), sha256: 'b'.repeat(64), bytes: 455501,
  file: `clearview-extension-${'a'.repeat(64)}.zip`,
};
const setup = (page: Page) => page.getByRole('button', { name: 'Get extension', exact: true });
const footer = (page: Page, name: string) => page.locator('.page-footer').getByRole('button', { name, exact: true });
const view = (page: Page) => new URL(page.url()).searchParams.get('view');
async function exportedReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const file = await download;
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}
async function chooseReport(page: Page, json: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a ClearView report', exact: true }).click();
  await (await chooser).setFiles({ name: 'navigation-report.json', mimeType: 'application/json', buffer: Buffer.from(json) });
}

test('setup keeps its route and refreshes build details after browser Reload', async ({ page }) => {
  let requests = 0;
  await page.route('**/downloads/clearview-extension-release.json', route => { requests++; return route.fulfill({ json: release }); });
  await page.goto('/?audit-case=retained');
  await setup(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page).toHaveTitle('Install the extension — ClearView');
  await expect(page.getByTestId('download-build')).toHaveText(release.buildId);
  const beforeReload = requests;
  await page.reload();
  await expect(page.locator('#install-title')).toBeVisible();
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page.getByTestId('download-build')).toHaveText(release.buildId);
  expect(requests).toBeGreaterThan(beforeReload);
  expect(view(page)).toBe('install');
  expect(new URL(page.url()).searchParams.get('audit-case')).toBe('retained');
});

test('setup direct links work without a previous app visit', async ({ page }) => {
  await page.goto('/?view=install&context=first-visit');
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page.getByRole('link', { name: 'Download extension ZIP' })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('context')).toBe('first-visit');
});

test('Back and Forward follow setup navigation without duplicate same-view entries', async ({ page }) => {
  await page.goto('/?context=history');
  await expect(page).toHaveTitle('Medical Bill demo — ClearView');
  const initialHistory = await page.evaluate(() => history.length);
  await setup(page).click();
  await expect(page.locator('#install-title')).toBeVisible();
  await setup(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#install-title')).toBeFocused();
  await footer(page, 'Installation & help').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#install-title')).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(initialHistory + 1);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Medical Bill', exact: true })).toBeFocused();
  await expect(page).toHaveTitle('Medical Bill demo — ClearView');
  expect(view(page)).toBeNull();
  await page.goForward();
  await expect(page.locator('#install-title')).toBeFocused();
  await expect(page).toHaveTitle('Install the extension — ClearView');
  expect(view(page)).toBe('install');
  expect(new URL(page.url()).searchParams.get('context')).toBe('history');
});

test('native fragment Back does not reset an unchanged view or its feedback', async ({ page }) => {
  await page.goto('/?context=fragment');
  await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
  const notice = await page.locator('.session-notice').textContent();
  expect(notice).toContain('Scan updated.');
  await page.getByRole('link', { name: 'Skip to inspector', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#clearview-review$/);
  await page.goBack();
  expect(new URL(page.url()).hash).toBe('');
  await expect(page.locator('.session-notice')).toHaveText(notice!);
  await expect(page.getByRole('heading', { name: 'Medical Bill', exact: true })).not.toBeFocused();
});

for (const destination of ['Reset Demo', '2. Internet Checkout']) {
  test(`${destination} leaves setup with a workspace address`, async ({ page }) => {
    await page.goto('/?view=install&context=return');
    await expect(page.locator('#install-title')).toBeVisible();
    await page.getByRole('button', { name: destination, exact: true }).click();
    await expect(page).toHaveTitle(`${destination === 'Reset Demo' ? 'Medical Bill' : 'Internet Checkout'} demo — ClearView`);
    await expect(page.getByTestId('safe-toggle')).toHaveText('Review Suggested Changes');
    expect(view(page)).toBeNull();
    expect(new URL(page.url()).searchParams.get('context')).toBe('return');
    await page.goBack();
    await expect(page.locator('#install-title')).toBeVisible();
  });
}

test('local report navigation follows history without persisting report contents', async ({ page }) => {
  await page.goto('/?context=local-report');
  const json = await exportedReport(page);
  await footer(page, 'Open report').click();
  await expect(page).toHaveTitle('Open a saved report — ClearView');
  await chooseReport(page, json);
  await expect(page.locator('.review-state')).toHaveText('Saved report');
  await expect(page).toHaveTitle('Saved report — Read-only — ClearView');
  expect(view(page)).toBe('report');
  await setup(page).click();
  await expect(page.locator('#install-title')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.review-state')).toHaveText('Saved report');
  await expect(page).toHaveTitle('Saved report — Read-only — ClearView');
  expect(view(page)).toBe('report');
  expect([...new URL(page.url()).searchParams.keys()].sort()).toEqual(['context', 'view']);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Keep the evidence in view.', exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Open a saved report — ClearView');
  await expect(page.locator('.review-state')).toHaveCount(0);
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});

for (const backTarget of ['setup', 'fragment'] as const) {
test(`Back to ${backTarget} cancels a delayed report import without overriding navigation`, async ({ page }) => {
  await page.goto('/');
  const json = await exportedReport(page);
  await setup(page).click();
  await footer(page, 'Open report').click();
  await page.evaluate(() => {
    const original = File.prototype.text;
    File.prototype.text = function () {
      File.prototype.text = original;
      document.documentElement.dataset.navigationReadPending = 'true';
      return new Promise<string>(resolve => document.addEventListener('release-navigation-read', event => resolve((event as CustomEvent<string>).detail), { once: true }));
    };
  });
  await chooseReport(page, json);
  await expect(page.locator('html')).toHaveAttribute('data-navigation-read-pending', 'true');
  if (backTarget === 'fragment') {
    await page.getByRole('link', { name: 'Skip to inspector', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#live-audit$/);
  }
  await page.goBack();
  if (backTarget === 'setup') await expect(page.locator('#install-title')).toBeFocused();
  else await expect(page.getByRole('button', { name: 'Open a ClearView report', exact: true })).toBeEnabled();
  await page.evaluate(async value => {
    document.dispatchEvent(new CustomEvent('release-navigation-read', { detail: value }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, json);
  if (backTarget === 'setup') await expect(page.locator('#install-title')).toBeFocused();
  else await expect(page.getByRole('heading', { name: 'Keep the evidence in view.', exact: true })).toBeVisible();
  await expect(page.locator('.review-state')).toHaveCount(0);
  expect(view(page)).toBe(backTarget === 'setup' ? 'install' : 'report');
});
}

test('unknown views fall back to the workspace without consuming unrelated parameters', async ({ page }) => {
  await page.goto('/?view=unexpected&context=fallback');
  await expect(page.getByRole('heading', { name: 'Medical Bill', exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Medical Bill demo — ClearView');
  await setup(page).click();
  expect(view(page)).toBe('install');
  expect(new URL(page.url()).searchParams.get('context')).toBe('fallback');
});

test('standalone medical routing retains precedence over a view parameter', async ({ page }) => {
  await page.goto('/?standalone=medical&view=install&context=sample');
  await expect(page.locator('.standalone')).toBeVisible();
  await expect(page).toHaveTitle('Medical billing sample — ClearView');
  await expect(page.locator('.topbar')).toHaveCount(0);
  await expect(page.locator('.install-page')).toHaveCount(0);
  await expect(page.getByTestId('portal-monthly')).toHaveText('$29.99/mo');
});

for (const [scenario, title, brand] of [
  ['subscription', 'Internet checkout sample — ClearView', 'SwiftNet fiber'],
  ['senior', 'Senior tax service sample — ClearView', 'Senior Relief Services'],
  ['utility', 'Energy plan sample — ClearView', 'LoneStar Grid'],
]) {
  test(`standalone ${scenario} identifies the sample rather than the requested report view`, async ({ page }) => {
    await page.goto(`/?standalone=${scenario}&view=report&context=sample`);
    await expect(page.locator('.standalone .portal-brand strong')).toHaveText(brand);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('.topbar')).toHaveCount(0);
    await expect(page.locator('.report-empty')).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get('context')).toBe('sample');
  });
}

test('telecom alias opens the Internet sample and keeps standalone precedence without a redirect', async ({ page }) => {
  await page.goto('/?standalone=telecom&view=install&context=alias');
  await expect(page.locator('.standalone .portal.telecom')).toBeVisible();
  await expect(page.locator('.portal-brand strong')).toHaveText('SwiftNet fiber');
  await expect(page).toHaveTitle('Internet checkout sample — ClearView');
  await expect(page.locator('.install-page')).toHaveCount(0);
  await expect(page.locator('.topbar')).toHaveCount(0);
  expect(new URL(page.url()).search).toBe('?standalone=telecom&view=install&context=alias');
});
