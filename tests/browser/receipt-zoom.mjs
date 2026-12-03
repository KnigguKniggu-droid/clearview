// Serve the existing dist build on an owned ephemeral port, or use E2E_BASE_URL.
// This runner never builds or changes app code.
// E2E_BASE_URL=http://127.0.0.1:4173 RECEIPT_ZOOM_OUTPUT_DIR=<new-directory> node tests/browser/receipt-zoom.mjs
import { chromium, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { inspectReceiptText, tabTo } from './receipt-text-visibility.mjs';
import { observePendingLocateResize, installPendingLocateProbe } from './locate-passive-probe.mjs';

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
      const chooserDiagnostic = { factor, status: 'RUNNING', console: [], diagnosticErrors: [], protocolChooserEvents: [],
        method: 'Acknowledged Chromium chooser interception plus passive DOM/protocol diagnostics around the unchanged Enter/filechooser path; no fallback action, retry or timeout change' };
      (receipt.chooserDiagnostics ??= []).push(chooserDiagnostic);
      const onChooserConsole = message => {
        if (['warning', 'error'].includes(message.type())) chooserDiagnostic.console.push({ type: message.type(), text: message.text(), location: message.location(), at: Date.now() });
      };
      const onProtocolChooser = event => chooserDiagnostic.protocolChooserEvents.push({ ...event, at: Date.now() });
      let interceptionAttempted = false;
      page.on('console', onChooserConsole);
      cdp.on('Page.fileChooserOpened', onProtocolChooser);
      try {
        chooserDiagnostic.before = await page.evaluate(() => {
          if (window.c117ChooserDiagnostics) throw new Error('Chooser diagnostic was not disposed');
          const button = document.querySelector('.workspace-toolbar .toolbar-actions > button');
          const input = document.querySelector('input[type="file"][aria-label="Open ClearView report file"]');
          const events = [];
          const describe = element => {
            if (!(element instanceof Element)) return null;
            const rect = element.getBoundingClientRect(), css = getComputedStyle(element);
            return { tag: element.tagName, id: element.id, type: element.getAttribute('type'), label: element.getAttribute('aria-label'),
              text: element instanceof HTMLInputElement ? null : element.textContent?.trim().slice(0, 160),
              connected: element.isConnected, disabled: 'disabled' in element ? element.disabled : null,
              rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height },
              display: css.display, visibility: css.visibility, opacity: css.opacity, pointerEvents: css.pointerEvents,
              focusVisible: element.matches(':focus-visible'), outline: { width: css.outlineWidth, style: css.outlineStyle, offset: css.outlineOffset } };
          };
          const activation = () => ({ active: navigator.userActivation?.isActive, hasBeenActive: navigator.userActivation?.hasBeenActive });
          const snapshot = () => {
            const currentButton = document.querySelector('.workspace-toolbar .toolbar-actions > button');
            const currentInput = document.querySelector('input[type="file"][aria-label="Open ClearView report file"]');
            return { at: performance.now(), readyState: document.readyState, hidden: document.hidden, visibilityState: document.visibilityState,
              documentFocused: document.hasFocus(), activation: activation(), viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio, scrollX, scrollY },
              active: describe(document.activeElement), button: describe(currentButton), input: describe(currentInput),
              sameButton: currentButton === button, sameInput: currentInput === input, buttonFocused: document.activeElement === button,
              fileInputCount: document.querySelectorAll('input[type="file"]').length,
              fileInputState: currentInput instanceof HTMLInputElement ? { accept: currentInput.accept, multiple: currentInput.multiple,
                valueEmpty: currentInput.value === '', fileCount: currentInput.files?.length,
                files: [...(currentInput.files ?? [])].map(file => ({ name: file.name, type: file.type, size: file.size })) } : null,
              heading: document.querySelector('.workspace-toolbar h1')?.textContent, reviewState: document.querySelector('.review-state')?.textContent,
              notice: document.querySelector('.session-notice')?.textContent, alerts: [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent) };
          };
          const record = (event, phase) => {
            if (events.length >= 120) return;
            events.push({ type: event.type, phase, at: performance.now(), trusted: event.isTrusted, defaultPrevented: event.defaultPrevented,
              key: event instanceof KeyboardEvent ? event.key : null, code: event instanceof KeyboardEvent ? event.code : null,
              target: describe(event.target), targetIsButton: event.target === button, targetIsFileInput: event.target === input,
              active: describe(document.activeElement), activation: activation(), documentFocused: document.hasFocus(), hidden: document.hidden });
          };
          const capture = event => record(event, 'capture'), bubble = event => record(event, 'bubble');
          const lifecycle = event => record(event, 'window');
          const types = ['keydown', 'keypress', 'keyup', 'click', 'input', 'change', 'cancel', 'focusin', 'focusout'];
          for (const type of types) { document.addEventListener(type, capture, true); document.addEventListener(type, bubble); }
          window.addEventListener('blur', lifecycle); window.addEventListener('focus', lifecycle);
          window.c117ChooserDiagnostics = { dispose: () => {
            for (const type of types) { document.removeEventListener(type, capture, true); document.removeEventListener(type, bubble); }
            window.removeEventListener('blur', lifecycle); window.removeEventListener('focus', lifecycle);
            const result = { after: snapshot(), events };
            delete window.c117ChooserDiagnostics;
            return result;
          } };
          return snapshot();
        });
        const chooser = page.waitForEvent('filechooser');
        // A first Playwright listener starts interception asynchronously. Arm
        // Chromium explicitly and await its acknowledgement before keyboard input.
        void chooser.catch(() => {}); // Avoid an unhandled later rejection if setup fails; still await this same promise below.
        interceptionAttempted = true;
        chooserDiagnostic.interceptionRequestedAt = Date.now();
        await cdp.send('Page.setInterceptFileChooserDialog', { enabled: true });
        chooserDiagnostic.interceptionReadyAt = Date.now();
        await page.keyboard.press('Enter');
        const openedChooser = await chooser;
        chooserDiagnostic.chooserReceived = true;
        chooserDiagnostic.chooserMultiple = openedChooser.isMultiple();
        await openedChooser.setFiles({ name: ordinaryFilename, mimeType: 'application/json', buffer: exactBytes });
        await expect(page.locator('.workspace-toolbar h1')).toBeFocused();
        await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
        check(`ordinary-saved-${factor * 100}: keyboard Open another loads the unchanged report and returns heading focus`, true);
        chooserDiagnostic.status = 'PASS';
      } catch (error) {
        chooserDiagnostic.status = 'FAIL'; chooserDiagnostic.error = error.stack ?? String(error);
        try {
          const filename = `ordinary-saved-${factor * 100}-chooser-failure.png`;
          const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
          await writeFile(resolve(output, filename), Buffer.from(image.data, 'base64'));
          chooserDiagnostic.failureScreenshot = filename;
        } catch (diagnosticError) { chooserDiagnostic.diagnosticErrors.push(String(diagnosticError)); }
        throw error;
      } finally {
        let interceptionCleanupError;
        if (interceptionAttempted) {
          try {
            await cdp.send('Page.setInterceptFileChooserDialog', { enabled: false });
            chooserDiagnostic.interceptionRestoredAt = Date.now();
          } catch (diagnosticError) {
            interceptionCleanupError = diagnosticError;
            chooserDiagnostic.diagnosticErrors.push('Interception cleanup: ' + String(diagnosticError));
          }
        }
        try { Object.assign(chooserDiagnostic, await page.evaluate(() => window.c117ChooserDiagnostics?.dispose() ?? { probeMissing: true })); }
        catch (diagnosticError) { chooserDiagnostic.diagnosticErrors.push(String(diagnosticError)); }
        page.off('console', onChooserConsole);
        cdp.off('Page.fileChooserOpened', onProtocolChooser);
        if (interceptionCleanupError && chooserDiagnostic.status === 'PASS') {
          chooserDiagnostic.status = 'FAIL';
          throw interceptionCleanupError;
        }
      }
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
  // C116: actual browser zoom for the pending-Locate recovery itself. The
  // existing receipt-only spacing rule does not reach the toolbar or status.
  const recoverySpacingCSS = '.workspace-toolbar,.workspace-toolbar *,.session-notice,.guard-column,.guard-column *{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}.workspace-toolbar p,.guard-column p{margin-bottom:2em!important}';
  const recoveryText = 'This source changed or is no longer on the page. Rescan to review the current content.';
  const recoveryCases = [
    [2, 'natural', 'replacement'], [2, 'natural', 'replacement-newer-focus'],
    [4, 'natural', 'replacement'], [4, 'natural', 'replacement-newer-focus'],
    [4, 'text-spacing', 'replacement'], [4, 'text-spacing', 'replacement-newer-focus'],
    [4, 'text-spacing', 'replacement-newer-scroll'], [4, 'text-spacing', 'changed-price'],
  ];
  receipt.locateRecovery = [];
  receipt.limitations.push('C116 initial Locate clicks and callback ordering are controlled. The wheel case uses an untrusted event plus scrollBy; no physical-wheel, native-window-switch, AT-speech or comprehension claim.', 'Recovery text fragment coverage after the original-viewport capture uses bounded test-side scrolling; it is not automatic-reveal evidence.');
  await page.addInitScript(observePendingLocateResize);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [factor, spacing, mutation] of recoveryCases) {
    const name = `locate-${factor * 100}-${spacing}-${mutation}`;
    const state = { name, factor, spacing, mutation, status: 'RUNNING', screenshots: [],
      model: 'Actual per-tab browser zoom; shared controlled pending-Locate probe; no viewport override or React-state replacement' };
    receipt.locateRecovery.push(state);
    const capture = async suffix => {
      const filename = `${name}-${suffix}.png`;
      const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
      await writeFile(resolve(output, filename), Buffer.from(image.data, 'base64'));
      state.screenshots.push(filename);
      return filename;
    };
    const requireCheck = (label, passed, details = {}) => {
      check(`${name}: ${label}`, passed, details);
      expect(passed, `${name}: ${label}`).toBe(true);
    };
    let probeInstalled = false;
    try {
      await page.goto(baseURL);
      await zoom(1);
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      await expect(page.locator('.source-selection')).toHaveCount(0);
      if (spacing === 'text-spacing') await page.addStyleTag({ content: recoverySpacingCSS });
      await settle();
      const opener = page.locator('.receipt-lines button[title*="Administrative Facility Fee"]');
      const source = page.getByTestId('facility-fee');
      const originalStyle = await source.getAttribute('style');
      const originalId = await source.getAttribute('data-clearview-id');
      const rescan = page.getByRole('button', { name: 'Rescan portal', exact: true });
      const status = page.locator('#clearview-session-notice');
      const localError = page.locator('.source-location-error');
      await page.evaluate(installPendingLocateProbe);
      probeInstalled = true;
      // This real Chrome zoom supplies the trusted resize whose actual passive
      // callback is held. Never substitute setViewportSize or a synthetic resize.
      await zoom(factor);
      await expect.poll(() => page.evaluate(() => window.c112LocateProbe.ready())).toEqual({ captured: 1, due: true, cancelled: false });
      state.zoom = await worker.evaluate(async id => ({ factor: await chrome.tabs.getZoom(id), settings: await chrome.tabs.getZoomSettings(id) }), tabId);
      state.geometry = await page.evaluate(() => ({ innerWidth, innerHeight, outerWidth, outerHeight, devicePixelRatio,
        visualViewport: { width: visualViewport.width, height: visualViewport.height, scale: visualViewport.scale },
        scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
      const g = state.geometry;
      requireCheck('actual automatic/per-tab zoom', Math.abs(state.zoom.factor - factor) < .001 && state.zoom.settings.mode === 'automatic' && state.zoom.settings.scope === 'per-tab', { zoom: state.zoom });
      requireCheck('native window reflows at measured zoom', Math.abs(g.innerWidth - geometryAt100.innerWidth / factor) <= 2 && Math.abs(g.innerHeight - geometryAt100.innerHeight / factor) <= 2
        && Math.abs(g.devicePixelRatio / geometryAt100.devicePixelRatio - factor) < .001 && g.outerWidth === geometryAt100.outerWidth && g.outerHeight === geometryAt100.outerHeight
        && g.visualViewport.scale === geometryAt100.visualViewport.scale, { geometry: g, baseline: geometryAt100 });
      requireCheck('no document horizontal overflow', g.scrollWidth <= g.clientWidth + 1, { geometry: g });
      state.spacingMetrics = await page.evaluate(() => ['.workspace-toolbar button[aria-label="Rescan portal"] span', '#clearview-session-notice'].map(selector => {
        const css = getComputedStyle(document.querySelector(selector));
        return { selector, fontSize: css.fontSize, lineHeight: css.lineHeight, letterSpacing: css.letterSpacing, wordSpacing: css.wordSpacing };
      }));
      if (spacing === 'text-spacing') requireCheck('spacing reaches recovery control and status', state.spacingMetrics.every(s => Math.abs(parseFloat(s.letterSpacing) / parseFloat(s.fontSize) - .12) < .001
        && Math.abs(parseFloat(s.wordSpacing) / parseFloat(s.fontSize) - .16) < .001 && parseFloat(s.lineHeight) / parseFloat(s.fontSize) >= 1.499), { spacing: state.spacingMetrics });
      await opener.scrollIntoViewIfNeeded();
      await page.keyboard.press('Tab'); // Establish keyboard focus styling before the controlled request.
      await opener.focus();
      state.before = await opener.evaluate(element => { const r = element.getBoundingClientRect(); return { x: scrollX, y: scrollY, left: r.left, top: r.top }; });
      await page.evaluate(mutation => window.c112LocateProbe.run('click-before-scan', mutation), mutation);
      const connected = mutation === 'changed-price';
      await expect(connected ? localError : status).toHaveText(recoveryText);
      await expect(page.locator('.source-selection')).toHaveCount(0);
      state.probe = await page.evaluate(() => window.c112LocateProbe.dispose());
      const p = state.probe;
      state.originalViewport = await page.evaluate(connected => {
        const button = document.querySelector(connected ? '.receipt-lines button[title*="Administrative Facility Fee"]' : 'button[aria-label="Rescan portal"]');
        const message = document.querySelector(connected ? '.source-location-error' : '#clearview-session-notice');
        const rect = node => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, height: r.height }; };
        const b = rect(button), m = rect(message), css = getComputedStyle(button);
        const visible = r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        const outline = { width: css.outlineWidth, style: css.outlineStyle, offset: css.outlineOffset };
        const ringOutset = Math.max(0, parseFloat(outline.width) + parseFloat(outline.offset));
        const focusRing = { left: b.left - ringOutset, top: b.top - ringOutset, right: b.right + ringOutset, bottom: b.bottom + ringOutset };
        const hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
        return { viewport: { width: innerWidth, height: innerHeight }, x: scrollX, y: scrollY,
          button: b, message: m, buttonFullyVisible: visible(b), messageFullyVisible: visible(m), buttonCenterHit: !!hit && button.contains(hit),
          combinedFits: Math.max(b.bottom, m.bottom) - Math.min(b.top, m.top) <= innerHeight,
          activeTag: document.activeElement?.tagName, activeText: document.activeElement?.textContent?.slice(0, 160),
          recoveryAction: connected ? 'Find on Page' : 'Rescan', actionFocused: document.activeElement === button,
          rescanFocused: document.activeElement === document.querySelector('button[aria-label="Rescan portal"]'), focusVisible: button.matches(':focus-visible'),
          outline, focusRing, focusRingFullyVisible: visible(focusRing) };
      }, connected);
      state.afterPosition = await opener.evaluate(element => { const r = element.getBoundingClientRect(); return { left: r.left, top: r.top }; });
      await capture('original-viewport'); // No test-side recovery framing has occurred.
      requireCheck('real scan and restored timers', p.scanWalks > 0 && p.timerHooksRestored && p.captured === 1 && p.due && p.executed && !p.cancelled, { scanWalks: p.scanWalks });
      expect(p.events).toEqual(expect.arrayContaining([{ name: 'resize-event', trusted: true, at: expect.any(Number) }, { name: 'locate-click-event', trusted: false, at: expect.any(Number) }]));
      expect(p.actionSequence).toEqual(['locate-click-start', 'locate-click-event', 'locate-click-return', 'scan-callback-start', 'scan-callback-end']);
      expect(p.outlineObserved).toBe(false); expect(p.originalOutlined).toBe(false); expect(p.replacementOutlined).toBe(false);
      expect(p.sourceSelection).toBe(''); expect(p.sourceEvents).toEqual([]); expect(p.controlsUnchanged).toBe(true);
      expect(p.finalStyle).toBe(p.originalStyle); expect(p.current.monthly).toBe('$29.99/mo'); expect(p.current.badges).toBe(0);
      if (connected) {
        expect(p.sameSource).toBe(true); expect(p.onlyExpectedFeeTextChanged).toBe(true);
        expect(p.currentTargetText).toBe('Administrative Facility Fee: $159.00');
        await expect(opener).toBeFocused();
        await expect(localError).toHaveAttribute('role', 'alert');
        expect(await opener.getAttribute('aria-describedby')).toBe(await localError.getAttribute('id'));
        await expect(opener).toHaveAccessibleName('Find on Page: Administrative Facility Fee: $159.00');
        const v = state.originalViewport;
        requireCheck('compact source action and feedback fit together', v.combinedFits && v.button.height >= 52, { originalViewport: v });
        requireCheck('connected action is fully visible with keyboard focus', v.actionFocused && v.buttonFullyVisible && v.buttonCenterHit && v.focusVisible
          && parseFloat(v.outline.width) >= 3 && !['none', 'hidden'].includes(v.outline.style) && v.focusRingFullyVisible, { originalViewport: v });
      } else {
        expect(p.sameSource).toBe(false); expect(p.current).toEqual(p.original);
        expect(p.replacementHadOriginalId).toBe(true); expect(p.replacementIsCurrent).toBe(true);
        expect(p.replacementCurrentId).not.toBe(originalId); expect(p.replacementStyle).toBe(originalStyle);
        await expect(localError).toHaveCount(0);
        await expect(status).toHaveAttribute('role', 'status'); await expect(status).toHaveAttribute('aria-live', 'polite'); await expect(status).toHaveAttribute('aria-atomic', 'true');
        await expect(rescan).toHaveAttribute('aria-describedby', 'clearview-session-notice');
        if (mutation === 'replacement') {
          await expect(rescan).toBeFocused();
          const v = state.originalViewport;
          requireCheck('recovered control is fully visible with keyboard focus', v.rescanFocused && v.buttonFullyVisible && v.buttonCenterHit && v.focusVisible
            && parseFloat(v.outline.width) >= 3 && !['none', 'hidden'].includes(v.outline.style) && v.focusRingFullyVisible, { originalViewport: v });
          // The line box includes blank space and can round beyond the viewport
          // at browser zoom. Check every initial text fragment below instead.
        } else {
          if (mutation === 'replacement-newer-focus') await expect(page.getByTestId('reset-portal')).toBeFocused();
          else expect(state.originalViewport.activeTag).toBe('BODY');
          const shift = mutation === 'replacement-newer-scroll' ? 100 : 0;
          requireCheck('newer attention retains receipt viewport position', state.originalViewport.x === state.before.x
            && Math.abs(state.afterPosition.left - state.before.left) < .5 && Math.abs(state.afterPosition.top - (state.before.top - shift)) < .5,
          { before: state.before, after: state.afterPosition, originalViewport: state.originalViewport, explicitScroll: shift });
          if (shift) expect(p.events).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'controlled-wheel-event', trusted: false })]));
        }
      }
      await expect(page.getByTestId('receipt-due')).toHaveText(connected ? '$344.00' : '$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
      // Reachability is a separate phase. This helper may scroll to unseen text;
      // the untouched viewport/focus/negative predicates above are already saved.
      state.textCoverage = await inspectReceiptText(page, { targets: [
        { name: 'recovery-message', selector: connected ? '.source-location-error' : '#clearview-session-notice', text: recoveryText, capture: true },
        ...(connected ? [{ name: 'source-action-label', selector: '.receipt-lines button[title*="Administrative Facility Fee"] span', text: 'Find on Page', capture: true }] : []),
        { name: 'rescan-label', selector: 'button[aria-label="Rescan portal"] span', text: 'Rescan', capture: true },
      ] }, capture);
      requireCheck('complete recovery message and control text remain reachable', state.textCoverage.passed, { targets: state.textCoverage.targets.map(t => ({ name: t.name, exact: t.exact, total: t.fragmentCount, covered: t.coveredCount, unseen: t.unseen })) });
      if ((connected || mutation === 'replacement') && state.originalViewport.combinedFits) {
        requireCheck('initial status ink is complete', state.textCoverage.targets[0].observations[0].fragments.every(f => f.visible));
      }
      if (connected) {
        requireCheck('initial source action label is complete', state.textCoverage.targets[1].observations[0].fragments.every(f => f.visible));
        requireCheck('initial connected text uses the untouched viewport', state.textCoverage.targets.slice(0, 2).every(target => {
          const v = target.observations[0].viewport;
          return v.scrollX === state.originalViewport.x && v.scrollY === state.originalViewport.y;
        }));
      }
      const feedback = connected ? localError : status;
      const messageHandle = await feedback.elementHandle();
      if (mutation === 'replacement') await expect(rescan).toBeFocused();
      else await rescan.focus(); // A new deliberate action after original evidence, not automatic recovery.
      const beforePassive = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
      await page.getByTestId('portal-root').evaluate(root => {
        const marker = document.createElement('span'); marker.tabIndex = 2;
        marker.textContent = 'C116 recovery passive scan fixture'; root.append(marker);
      });
      const passiveFinding = page.locator('.finding').filter({ has: page.locator('code').filter({ hasText: /^WCAG-2\.4\.3$/ }) })
        .filter({ has: page.locator('.finding-evidence').filter({ hasText: 'C116 recovery passive scan fixture' }) });
      await expect(passiveFinding).toHaveCount(1);
      state.persistence = { sameMessageNode: await messageHandle.evaluate(node => node.isConnected), text: await feedback.innerText(), beforePassive,
        afterPassive: await page.evaluate(() => ({ x: scrollX, y: scrollY })) };
      expect(state.persistence.sameMessageNode).toBe(true); expect(state.persistence.text).toBe(recoveryText);
      expect(state.persistence.afterPassive).toEqual(beforePassive); await expect(rescan).toBeFocused();
      await expect(source).toHaveAttribute('style', originalStyle);
      await capture('after-passive-scan');
      await page.keyboard.press('Enter');
      await expect(status).toContainText('Scan updated.'); await expect(status).not.toContainText(recoveryText);
      await expect(localError).toHaveCount(0); await expect(rescan).toBeFocused();
      expect(await rescan.getAttribute('aria-describedby')).toBeNull();
      state.keyboardRescan = { notice: await status.innerText(), recoveryDescriptionCleared: true, focused: true };
      if (connected) await opener.press('Enter');
      else await opener.click();
      await expect.poll(() => source.evaluate(element => element.style.outline)).toContain('solid');
      await expect(page.locator('.source-selection')).toContainText(`Administrative Facility Fee: ${connected ? '$159.00' : '$149.00'}`);
      await expect(status).toContainText('Matching source found.');
      await expect(source).toHaveAttribute('data-clearview-id', connected ? originalId : p.replacementCurrentId);
      await expect(source).toHaveAttribute('style', originalStyle);
      await expect(page.getByTestId('receipt-due')).toHaveText(connected ? '$344.00' : '$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
      state.finalControls = await page.getByTestId('portal-root').evaluate(root => ({ inputs: [...root.querySelectorAll('input')].map(input => ({ name: input.name, type: input.type, value: input.value, checked: input.checked,
        attributes: [...input.attributes].map(a => [a.name, a.value]).sort() })), monthly: root.querySelector('[data-testid="portal-monthly"]')?.textContent, badges: root.querySelectorAll('[data-clearview-badge]').length }));
      expect(state.finalControls.inputs).toEqual(p.original.inputs); expect(state.finalControls.monthly).toBe(p.original.monthly); expect(state.finalControls.badges).toBe(0);
      state.freshLocate = { sourceId: await source.getAttribute('data-clearview-id'), currentText: await source.innerText(), styleRestored: true,
        activation: connected ? 'keyboard Enter' : 'click' };
      await capture('fresh-locate');
      state.status = 'PASS'; check(`${name}: complete recovery journey`, true);
    } catch (error) {
      state.status = 'FAIL'; state.error = error.stack ?? String(error);
      check(`${name}: complete recovery journey`, false, { error: state.error });
    } finally {
      if (probeInstalled && !state.probe) {
        try { state.probe = await page.evaluate(() => window.c112LocateProbe?.dispose()); }
        catch (error) { state.cleanupError = String(error); check(`${name}: probe cleanup`, false, { error: state.cleanupError }); }
      }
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
