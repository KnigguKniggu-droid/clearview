// Serve the existing dist build on an owned ephemeral port, or use E2E_BASE_URL.
// This runner never builds or changes app code.
// E2E_BASE_URL=http://127.0.0.1:4173 RECEIPT_ZOOM_OUTPUT_DIR=<new-directory> node tests/browser/receipt-zoom.mjs
import { chromium, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { inspectReceiptText, tabTo } from './receipt-text-visibility.mjs';

const root = resolve(import.meta.dirname, '../..');
const extension = resolve(root, 'apps/extension/dist');
const defaultOutput = resolve(root, 'work/browser-receipt-zoom');
let output;
if (process.env.RECEIPT_ZOOM_OUTPUT_DIR) {
  output = resolve(process.env.RECEIPT_ZOOM_OUTPUT_DIR);
  await mkdir(dirname(output), { recursive: true });
  // Refuse to overwrite prior measurements or reuse their browser profile.
  await mkdir(output);
} else {
  await mkdir(defaultOutput, { recursive: true });
  output = await mkdtemp(resolve(defaultOutput, `${new Date().toISOString().replaceAll(':', '-')}-`));
}
let baseURL = process.env.E2E_BASE_URL;
let server;
const manifestBytes = await readFile(resolve(extension, 'manifest.json'));
if (!baseURL) {
  const app = resolve(root, 'apps/web-sandbox/dist');
  await readFile(resolve(app, 'index.html')); // Give an explicit prerequisite failure before launching Chrome.
  const contentTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
  server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      let file = resolve(app, '.' + pathname);
      if (file !== app && !file.startsWith(app + sep)) { response.writeHead(403).end(); return; }
      if (pathname === '/' || !extname(pathname)) file = resolve(app, 'index.html');
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
      response.end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); });
  baseURL = `http://127.0.0.1:${server.address().port}/`;
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const receipt = {
  status: 'RUNNING', startedAt: new Date().toISOString(), baseURL,
  method: { headless: true, viewport: null, launchWindowSize: '1280,1047', server: server ? 'Owned ephemeral loopback static server for apps/web-sandbox/dist' : 'Existing E2E_BASE_URL', zoom: 'chrome.tabs.setZoom/getZoom; automatic/per-tab after each navigation', capture: 'Page.captureScreenshot without clip; captureBeyondViewport:false', profile: 'Fresh profile under output directory; no owner profile', extensionPurpose: 'Unmodified extension service worker supplies the Chrome Tabs zoom API only' },
  extensionManifest: JSON.parse(manifestBytes), extensionManifestSha256: hash(manifestBytes),
  cases: [], checks: [], pageErrors: [], limitations: ['Web receipt amounts and ordinary current/saved receipt recovery; not a full app or extension interaction audit.', 'Headless Chromium, not owner-installed Chrome, OS magnification or assistive-technology certification.', 'Text-spacing overrides allow wrapping; exact text and visible characters must remain intact.', 'Vertical scrolling is expected and is not treated as a layout failure.'],
};
const log = [];
function check(name, passed, details = {}) {
  receipt.checks.push({ name, passed: Boolean(passed), ...details });
  const line = `${passed ? 'PASS' : 'FAIL'} ${name}`;
  log.push(line); console.log(line);
}
const dollars = value => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
let context;
try {
  context = await chromium.launchPersistentContext(resolve(output, 'profile'), {
    channel: 'chromium', headless: true, viewport: null, acceptDownloads: true,
    args: ['--window-size=1280,1047', `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const page = context.pages()[0] ?? await context.newPage();
  page.setDefaultTimeout(10_000);
  page.on('pageerror', error => receipt.pageErrors.push(error.message));
  const cdp = await context.newCDPSession(page);
  receipt.browser = await cdp.send('Browser.getVersion');
  let tabId;
  let geometryAt100;
  const naturalFonts = new Map();

  async function settle() {
    await page.evaluate(async () => { await document.fonts.ready; await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
  }
  async function zoom(factor) {
    // A navigation resets Chrome's per-tab setting. Reapply it to the owned active tab.
    await page.bringToFront();
    tabId = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
    await worker.evaluate(async ({ id, value }) => {
      await chrome.tabs.setZoomSettings(id, { mode: 'automatic', scope: 'per-tab' });
      await chrome.tabs.setZoom(id, value);
    }, { id: tabId, value: factor });
    await settle();
  }
  async function exportReport(filename = 'original-report.json') {
    await page.getByLabel('Export report', { exact: true }).click();
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: /^JSON ·/ }).click();
    const download = await pending;
    const path = resolve(output, filename);
    await download.saveAs(path);
    return JSON.parse(await readFile(path, 'utf8'));
  }
  const spacingCSS = '.guard-column,.guard-column *{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}.guard-column p{margin-bottom:2em!important}';
  async function completeReceipt(saved, factor, spacing) {
    const name = `ordinary-${saved ? 'saved' : 'current'}-${factor * 100}-${spacing}`;
    const measured = await inspectReceiptText(page, {
      sectionSelector: '.receipt-card', totalsSelector: '.receipt-totals', scopeSelector: '.receipt-scope', firstLabelSelector: '.receipt-total-card:first-child dt',
      targets: [
        { name: 'heading', selector: '#receipt-title', text: 'Charges We Could Identify' },
        { name: 'qualifier', selector: '.receipt-scope', capture: true, text: saved ? 'Saved scan, not a complete bill. Some prices may be missing. These amounts and choices may have changed. Only fixed US-dollar charges identified then enter the totals.' : 'Amounts found, not a complete bill. Some prices may be missing. Only current fixed US-dollar charges enter the totals.' },
        { name: 'one-time-label', selector: '.receipt-total-card:first-child dt', capture: true, text: `One-time · ${saved ? 'saved scan' : 'identified'}` },
        { name: 'one-time-amount', selector: '[data-testid="receipt-due"]', text: '$334.00' },
        { name: 'monthly-label', selector: '.receipt-total-card-monthly dt', text: `Monthly · ${saved ? 'saved scan' : 'identified'}` },
        { name: 'monthly-amount', selector: '[data-testid="receipt-monthly"]', text: '$29.99' },
        { name: 'monthly-suffix', selector: '.receipt-total-card-monthly small', text: '/mo' },
        ...(saved ? [{ name: 'recovery-control', selector: '.workspace-toolbar .toolbar-actions > button', text: 'Open another' }] : []),
      ],
    }, async suffix => {
      const filename = `${name}-${suffix}.png`;
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
      await writeFile(resolve(output, filename), Buffer.from(image.data, 'base64'));
      return filename;
    });
    (receipt.completeReceipts ??= []).push({ name, ...measured });
    check(`${name}: complete qualifier, labels and amounts are readable through every scrollport`, measured.passed, { targets: measured.targets.map(target => ({ name: target.name, exact: target.exact, covered: target.coveredCount, total: target.fragmentCount, unseen: target.unseen })), order: measured.order });
  }
  function adjustedReport(original, kind) {
    const report = structuredClone(original);
    report.source.label = `Receipt zoom fixture: ${kind}`;
    const included = report.report.financialCommitments.filter(item => item.includedInTotals);
    for (const cadence of ['one-time', 'monthly']) {
      const items = included.filter(item => item.cadence === cadence);
      if (!items.length) throw new Error(`Missing ${cadence} fixture charges`);
      const totalCents = kind === 'maximum' ? 100_000_000_000_000 : items.length * 999_999_999;
      let remaining = totalCents;
      for (const [index, item] of items.entries()) {
        const cents = index === items.length - 1 ? remaining : Math.floor(totalCents / items.length);
        remaining -= cents;
        const previous = item.amountText;
        item.numericValue = cents / 100;
        item.amountText = dollars(item.numericValue) + (cadence === 'monthly' ? '/mo' : '');
        item.label = item.label.replace(previous, item.amountText);
      }
      report.report.summary[cadence === 'monthly' ? 'totalRecurringMonthly' : 'totalImmediateDue'] = totalCents / 100;
    }
    return report;
  }
  async function inspect(kind, factor, spacing, expected) {
    const state = { kind, zoomPercent: factor * 100, spacing, amounts: [], screenshots: [] };
    receipt.cases.push(state);
    const label = `${kind}/${factor * 100}/${spacing}`;
    state.zoom = await worker.evaluate(async id => ({ factor: await chrome.tabs.getZoom(id), settings: await chrome.tabs.getZoomSettings(id) }), tabId);
    state.geometry = await page.evaluate(() => ({ innerWidth, innerHeight, outerWidth, outerHeight, devicePixelRatio, visualViewport: { width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale }, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    geometryAt100 ??= state.geometry;
    check(`${label}: actual per-tab Chrome zoom`, Math.abs(state.zoom.factor - factor) < .001 && state.zoom.settings.scope === 'per-tab' && state.zoom.settings.mode === 'automatic', state.zoom);
    check(`${label}: measured viewport reflows at actual zoom`, state.geometry.innerWidth > 0 && state.geometry.innerHeight > 0 && Math.abs(state.geometry.innerWidth - geometryAt100.innerWidth / factor) <= 2 && Math.abs(state.geometry.innerHeight - geometryAt100.innerHeight / factor) <= 2 && Math.abs(state.geometry.devicePixelRatio / geometryAt100.devicePixelRatio - factor) < .001 && state.geometry.outerWidth === geometryAt100.outerWidth && state.geometry.outerHeight === geometryAt100.outerHeight && state.geometry.visualViewport.scale === geometryAt100.visualViewport.scale, { initial: geometryAt100, current: state.geometry });
    check(`${label}: no document horizontal overflow`, state.geometry.scrollWidth <= state.geometry.clientWidth + 1, state.geometry);
    for (const [id, text] of Object.entries(expected)) {
      const element = page.getByTestId(id);
      await expect(element).toHaveText(text);
      await element.scrollIntoViewIfNeeded();
      await settle();
      const measured = await element.evaluate(node => {
        const rect = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
        function characters(element) {
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
          const result = [];
          while (walker.nextNode()) {
            const text = walker.currentNode;
            for (let i = 0; i < text.length; i++) {
              const range = document.createRange(); range.setStart(text, i); range.setEnd(text, i + 1);
              result.push({ character: text.data[i], ...rect(range.getBoundingClientRect()) });
            }
          }
          return result;
        }
        const card = node.closest('.receipt-total-card'), block = node.closest('dd');
        const chars = characters(node), suffix = card.querySelector('small');
        const style = getComputedStyle(node);
        const clips = [];
        for (let ancestor = node; ancestor && ancestor !== card.parentElement; ancestor = ancestor.parentElement) {
          const css = getComputedStyle(ancestor), bounds = ancestor.getBoundingClientRect();
          const horizontal = ['hidden', 'clip'].includes(css.overflowX), vertical = ['hidden', 'clip'].includes(css.overflowY);
          if (horizontal || vertical) clips.push({ tag: ancestor.tagName, class: ancestor.className, horizontal, vertical, ...rect(bounds) });
        }
        return { text: node.textContent, fontSize: style.fontSize, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing, wordSpacing: style.wordSpacing, color: style.color, visibility: style.visibility, opacity: style.opacity, block: rect(block.getBoundingClientRect()), card: rect(card.getBoundingClientRect()), cardClientWidth: card.clientWidth, cardScrollWidth: card.scrollWidth, chars, clips, suffix: suffix ? { text: suffix.textContent, chars: characters(suffix) } : null };
      });
      state.amounts.push({ id, ...measured });
      const lineCount = new Set(measured.chars.map(char => Math.round(char.top))).size;
      const inBlock = measured.chars.every(char => char.width > 0 && char.height > 0 && char.left >= measured.block.left - 1 && char.right <= measured.block.right + 1 && char.top >= measured.block.top - 1 && char.bottom <= measured.block.bottom + 1);
      const unclipped = measured.clips.every(clip => measured.chars.every(char => (!clip.horizontal || (char.left >= clip.left - 1 && char.right <= clip.right + 1)) && (!clip.vertical || (char.top >= clip.top - 1 && char.bottom <= clip.bottom + 1))));
      check(`${label}/${id}: exact amount and visible characters without clipping`, measured.text === text && measured.visibility === 'visible' && measured.opacity !== '0' && inBlock && unclipped && measured.cardScrollWidth <= measured.cardClientWidth + 1, { text: measured.text, lineCount, inBlock, unclipped });
      if (spacing === 'natural') {
        check(`${label}/${id}: amount including cents stays on one line`, lineCount === 1, { lineCount });
        const key = `${kind}/${id}`, originalFont = naturalFonts.get(key) ?? measured.fontSize;
        naturalFonts.set(key, originalFont);
        check(`${label}/${id}: CSS font size does not shrink with browser zoom`, measured.fontSize === originalFont, { initial: originalFont, actual: measured.fontSize });
      } else {
        check(`${label}/${id}: requested text spacing is applied`, Math.abs(parseFloat(measured.letterSpacing) / parseFloat(measured.fontSize) - .12) < .001 && Math.abs(parseFloat(measured.wordSpacing) / parseFloat(measured.fontSize) - .16) < .001 && parseFloat(measured.lineHeight) / parseFloat(measured.fontSize) >= 1.499, { fontSize: measured.fontSize, letterSpacing: measured.letterSpacing, wordSpacing: measured.wordSpacing, lineHeight: measured.lineHeight });
        const lastGroupStart = text.lastIndexOf(',') + 1;
        const finalGroup = measured.chars.slice(lastGroupStart);
        check(`${label}/${id}: final amount group keeps its cents together`, new Set(finalGroup.map(char => Math.round(char.top))).size === 1, { finalGroup: finalGroup.map(char => char.character).join('') });
      }
      if (id === 'receipt-monthly') {
        const suffix = measured.suffix;
        check(`${label}: whole monthly /mo suffix remains visible`, suffix?.text === '/mo' && new Set(suffix.chars.map(char => Math.round(char.top))).size === 1 && suffix.chars.every(char => char.width > 0 && char.left >= measured.block.left - 1 && char.right <= measured.block.right + 1 && char.top >= measured.block.top - 1 && char.bottom <= measured.block.bottom + 1));
      }
      const filename = `${kind}-${factor * 100}-${spacing}-${id}.png`;
      // page.screenshot() can crop a real-zoom viewport. Capture the compositor directly.
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
      await writeFile(resolve(output, filename), Buffer.from(image.data, 'base64'));
      state.screenshots.push(filename);
    }
  }
  let original;
  for (const factor of [1, 2, 4]) {
    await page.goto(baseURL);
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await zoom(factor);
    receipt.pageAssets ??= await page.evaluate(() => [...document.querySelectorAll('script[src],link[rel=stylesheet]')].map(node => node.src || node.href));
    await inspect('normal', factor, 'natural', { 'receipt-due': '$334.00', 'receipt-monthly': '$29.99' });
    if (factor >= 2) await completeReceipt(false, factor, 'natural');
    if (factor === 4) {
      const style = await page.addStyleTag({ content: spacingCSS });
      await settle();
      await inspect('normal', factor, 'text-spacing', { 'receipt-due': '$334.00', 'receipt-monthly': '$29.99' });
      await completeReceipt(false, factor, 'text-spacing');
      await style.evaluate(node => node.remove());
    }
    const ordinaryFilename = `ordinary-current-${factor * 100}.json`;
    const ordinary = await exportReport(ordinaryFilename);
    original ??= ordinary;
    if (factor >= 2) {
      const exactBytes = await readFile(resolve(output, ordinaryFilename));
      await page.getByLabel('Open ClearView report file').setInputFiles({ name: ordinaryFilename, mimeType: 'application/json', buffer: exactBytes });
      await expect(page.locator('.review-state')).toHaveText('Saved report');
      await expect(page.locator('[data-cv-source]')).toHaveCount(0);
      await expect(page.getByTestId('safe-toggle')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^(Apply Selected Changes|Find on Page)/ })).toHaveCount(0);
      await completeReceipt(true, factor, 'natural');
      if (factor === 4) {
        const style = await page.addStyleTag({ content: spacingCSS });
        await settle();
        await completeReceipt(true, factor, 'text-spacing');
        await style.evaluate(node => node.remove());
      }
      const roundtrip = await exportReport(`ordinary-saved-${factor * 100}.json`);
      check(`ordinary-saved-${factor * 100}: exact report data survives import and export`, JSON.stringify(roundtrip) === JSON.stringify(ordinary));
      const keyboard = await tabTo(page, '.workspace-toolbar .toolbar-actions > button');
      (receipt.keyboardRecovery ??= []).push({ factor, ...keyboard });
      check(`ordinary-saved-${factor * 100}: keyboard reaches enabled Open another with visible focus`, keyboard.reached && !keyboard.focus.disabled && keyboard.focus.focusVisible && keyboard.focus.text?.trim() === 'Open another' && keyboard.focus.rect.top >= -1 && keyboard.focus.rect.bottom <= keyboard.focus.viewport.height + 1, { keyboard });
      if (!keyboard.reached) throw new Error('Keyboard could not reach Open another; no artificial focus repair attempted.');
      await expect(page.getByRole('button', { name: 'Open another', exact: true })).toBeFocused();
      const chooser = page.waitForEvent('filechooser');
      await page.keyboard.press('Enter');
      await (await chooser).setFiles({ name: ordinaryFilename, mimeType: 'application/json', buffer: exactBytes });
      await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      check(`ordinary-saved-${factor * 100}: keyboard Open another loads the unchanged report and returns heading focus`, true);
    }
    for (const kind of ['large', 'maximum']) {
      const fixture = adjustedReport(original, kind);
      const expected = { 'receipt-due': dollars(fixture.report.summary.totalImmediateDue), 'receipt-monthly': dollars(fixture.report.summary.totalRecurringMonthly) };
      await writeFile(resolve(output, `${kind}-report.json`), JSON.stringify(fixture, null, 2));
      await page.getByLabel('Open ClearView report file').setInputFiles({ name: `${kind}-report.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)) });
      await expect(page.locator('.review-state')).toHaveText('Saved report');
      await expect(page.locator('[data-cv-source]')).toHaveCount(0);
      await settle();
      await inspect(kind, factor, 'natural', expected);
      const spacingStyle = await page.addStyleTag({ content: spacingCSS });
      await settle();
      await inspect(kind, factor, 'text-spacing', expected);
      await spacingStyle.evaluate(node => node.remove());
    }
  }
  check('No page runtime errors', receipt.pageErrors.length === 0, { pageErrors: receipt.pageErrors });
} catch (error) {
  receipt.error = error.stack ?? String(error);
  check('Runner completed', false, { error: receipt.error });
} finally {
  receipt.manifestUnchanged = hash(await readFile(resolve(extension, 'manifest.json'))) === receipt.extensionManifestSha256;
  check('Extension manifest remains unchanged', receipt.manifestUnchanged);
  await context?.close().catch(error => check('Browser closed cleanly', false, { error: String(error) }));
  if (server) await new Promise(done => server.close(done));
  receipt.status = receipt.checks.every(item => item.passed) ? 'PASS' : 'FAIL';
  receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(output, 'results.json'), JSON.stringify(receipt, null, 2));
  await writeFile(resolve(output, 'run.log'), log.join('\n') + '\n');
  console.log(`${receipt.status}: ${receipt.checks.filter(item => item.passed).length}/${receipt.checks.length} checks; ${output}`);
  process.exitCode = receipt.status === 'PASS' ? 0 : 1;
}
