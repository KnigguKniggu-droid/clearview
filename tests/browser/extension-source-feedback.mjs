// Uses the existing stamped extension build. Never builds or uses an owner profile.
import { chromium, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { inspectReceiptText, observeText, tabTo } from './receipt-text-visibility.mjs';
import { extensionIdentity, readExtensionFiles } from '../../scripts/extension-identity.mjs';

const root = resolve(import.meta.dirname, '../..');
const extensionDist = resolve(root, 'apps/extension/dist');
let output;
if (process.env.EXTENSION_SOURCE_FEEDBACK_OUTPUT_DIR) {
  output = resolve(process.env.EXTENSION_SOURCE_FEEDBACK_OUTPUT_DIR);
  await mkdir(dirname(output), { recursive: true });
  await mkdir(output); // Refuse to reuse a prior attempt or browser profile.
} else {
  const parent = resolve(root, 'work/browser-extension-source-feedback');
  await mkdir(parent, { recursive: true });
  output = await mkdtemp(resolve(parent, new Date().toISOString().replaceAll(':', '-') + '-'));
}
const receipt = { status: 'RUNNING', startedAt: new Date().toISOString(), sourceRevision: process.env.GITHUB_SHA ?? null, cases: [], checks: [], pageErrors: [],
  method: { viewport: null, nativeContentsDIP: { width: 1280, height: 960 }, requiredCssViewport: { width: 320, height: 240 }, zoom: 'chrome.tabs.setZoom/getZoom, automatic/per-tab, 400%', initialCapture: 'Pure character observer and unframed viewport screenshot before helper scrolling' },
  scope: 'Two isolated fallback-inspector cases; actual browser zoom; real SOURCE_CLIPPED reply with controlled delivery; no docked-panel, physical-input, AT or comprehension claim.' };
const lines = [];
const check = (name, passed, details = {}) => {
  receipt.checks.push({ name, passed: !!passed, ...details });
  const line = `${passed ? 'PASS' : 'FAIL'} ${name}`;
  lines.push(line); console.log(line);
  expect(passed, name).toBe(true);
};
const expectedQuote = 'One-time administrative facility fee for reviewing the account record and coordinating the requested billing details with the service desk: Due today: $149.00';
const clippedMessage = 'The page is hiding this source. Open its section on the page, then try Find on Page again.';
const fixture = await readFile(new URL('./fixtures/extension-source-feedback.html', import.meta.url));
const server = createServer((request, response) => { response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(fixture); });
let context;
try {
  const files = await readExtensionFiles(extensionDist);
  const manifest = JSON.parse(files['manifest.json'].toString('utf8'));
  receipt.artifacts = { ...extensionIdentity(files, { requireStamp: true }), manifestSha256: createHash('sha256').update(files['manifest.json']).digest('hex') };
  check('Extension permissions remain unchanged', JSON.stringify([...manifest.permissions].sort()) === JSON.stringify(['activeTab', 'scripting', 'sidePanel']) && !manifest.host_permissions);
  await new Promise((done, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', done); });
  const origin = 'http://127.0.0.1:' + server.address().port;
  context = await chromium.launchPersistentContext(resolve(output, 'profile'), {
    channel: 'chromium', headless: true, viewport: null,
    args: ['--window-size=1280,1000', '--enable-unsafe-extension-debugging', '--remote-debugging-port=0',
      '--disable-extensions-except=' + extensionDist, '--load-extension=' + extensionDist],
  });
  context.setDefaultTimeout(10_000);
  const session = await context.browser().newBrowserCDPSession();
  const extension = (await session.send('Extensions.getExtensions')).extensions.find(item => resolve(item.path).toLowerCase() === extensionDist.toLowerCase());
  if (!extension) throw Error('Expected extension build did not load.');
  receipt.browser = await session.send('Browser.getVersion');
  const worker = context.serviceWorkers().find(item => item.url().startsWith('chrome-extension://' + extension.id + '/')) ?? await context.waitForEvent('serviceworker');
  // Existing capability-failure fixture selects the shipped fallback inspector.
  await worker.evaluate(() => { chrome.sidePanel.open = async () => { throw Error('ISOLATED TEST CAPABILITY FAILURE: use existing fallback'); }; });
  const source = context.pages()[0] ?? await context.newPage();
  source.on('pageerror', error => receipt.pageErrors.push({ page: 'fixture', error: error.message }));
  for (const newerFocus of [false, true]) {
    const record = { name: newerFocus ? '400-spacing-long-local-newer-focus' : '400-spacing-long-local', newerFocus, status: 'RUNNING', screenshots: [] };
    receipt.cases.push(record);
    let inspector;
    const shot = async name => {
      const cdp = await context.newCDPSession(inspector);
      try {
        const bytes = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, fromSurface: true });
        const filename = record.name + '-' + name + '.png';
        await writeFile(resolve(output, filename), Buffer.from(bytes.data, 'base64'));
        record.screenshots.push(filename);
        return filename;
      } finally { await cdp.detach(); }
    };
    const state = () => source.evaluate(() => ({
      targetSame: document.querySelector('#long-price') === window.extSourceProbe.target,
      id: document.querySelector('#long-price').getAttribute('data-clearview-id'), text: document.querySelector('#long-price').textContent,
      style: document.querySelector('#long-price').getAttribute('style'),
      quote: document.querySelector('[data-charge]').textContent,
      checkbox: { checked: document.querySelector('#membership').checked, value: document.querySelector('#membership').value,
        attributes: [...document.querySelector('#membership').attributes].map(a => [a.name, a.value]).sort() },
      events: [...window.fixtureEvents], submissions: window.fixtureSubmissions, badges: document.querySelectorAll('[data-clearview-badge]').length,
    }));
    try {
      await source.goto(origin + '/?case=' + record.name);
      await source.bringToFront();
      const targets = (await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] })).targetInfos;
      const target = targets.find(item => item.url === source.url());
      if (!target) throw Error('Owned source tab unavailable.');
      await session.send('Extensions.triggerAction', { id: extension.id, targetId: target.targetId });
      const prefix = 'chrome-extension://' + extension.id + '/index.html?targetTabId=';
      await expect.poll(() => context.pages().some(page => page.url().startsWith(prefix))).toBe(true);
      inspector = context.pages().find(page => page.url().startsWith(prefix));
      inspector.on('pageerror', error => receipt.pageErrors.push({ page: record.name, error: error.message }));
      await inspector.bringToFront();
      const scanButton = inspector.locator('main .scan-button:not(.recovery-scan)');
      await expect(scanButton).toBeEnabled();
      const inspectorTab = await inspector.evaluate(() => chrome.tabs.getCurrent());
      const sourceTabId = Number(new URL(inspector.url()).searchParams.get('targetTabId'));
      const windowSession = await context.newCDPSession(inspector);
      try {
        const targetInfo = await windowSession.send('Target.getTargetInfo');
        const windowInfo = await windowSession.send('Browser.getWindowForTarget', { targetId: targetInfo.targetInfo.targetId });
        record.nativeWindow = { before: windowInfo, requestedContentsDIP: { width: 1280, height: 960 } };
        // Resize the native window contents; viewport emulation remains disabled.
        await windowSession.send('Browser.setContentsSize', { windowId: windowInfo.windowId, ...record.nativeWindow.requestedContentsDIP });
        record.nativeWindow.after = await windowSession.send('Browser.getWindowBounds', { windowId: windowInfo.windowId });
      } finally { await windowSession.detach(); }
      record.zoom = await worker.evaluate(async ({ id, sourceId }) => {
        await chrome.tabs.setZoomSettings(id, { mode: 'automatic', scope: 'per-tab' });
        await chrome.tabs.setZoom(id, 4);
        return { inspector: await chrome.tabs.getZoom(id), source: await chrome.tabs.getZoom(sourceId), settings: await chrome.tabs.getZoomSettings(id) };
      }, { id: inspectorTab.id, sourceId: sourceTabId });
      await expect.poll(() => inspector.evaluate(() => devicePixelRatio)).toBe(4);
      await inspector.addStyleTag({ content: '.panel,.panel *{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}.panel p{margin-block-end:2em!important}' });
      await inspector.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      record.viewport = await inspector.evaluate(() => ({ width: innerWidth, height: innerHeight, outerWidth, outerHeight, dpr: devicePixelRatio, scale: visualViewport.scale }));
      check(record.name + ': actual per-tab 400% zoom', Math.abs(record.zoom.inspector - 4) < .000001 && record.zoom.source === 1
        && record.zoom.settings.mode === 'automatic' && record.zoom.settings.scope === 'per-tab' && record.viewport.width === 320 && record.viewport.height === 240 && record.viewport.dpr === 4 && record.viewport.scale === 1);
      await inspector.evaluate(() => {
        window.extProbeIPC?.restore();
        const original = chrome.tabs.sendMessage;
        const messages = [];
        let armed = false, held;
        chrome.tabs.sendMessage = async function (...args) {
          const response = await original.apply(this, args);
          const item = { request: args[1], response };
          messages.push(item);
          if (armed && args[1]?.action === 'locate') {
            armed = false;
            return new Promise(resolve => { held = { response, resolve }; });
          }
          return response;
        };
        window.extProbeIPC = {
          messages, arm: () => { if (held || armed) throw Error('Already holding a reply'); armed = true; },
          ready: () => !!held, response: () => held?.response,
          release: () => { if (!held) throw Error('No real reply held'); const value = held; held = null; value.resolve(value.response); },
          restore: () => { chrome.tabs.sendMessage = original; if (held) { held.resolve(held.response); held = null; } delete window.extProbeIPC; },
        };
      });
      const operation = async (selector, action) => {
        const start = await inspector.evaluate(() => window.extProbeIPC.messages.length);
        await inspector.locator(selector).press('Enter');
        await expect.poll(() => inspector.evaluate(({ start, action }) => window.extProbeIPC.messages.slice(start).some(item => item.request.action === action), { start, action })).toBe(true);
        await expect(scanButton).toBeEnabled();
        return inspector.evaluate(({ start, action }) => window.extProbeIPC.messages.slice(start).find(item => item.request.action === action), { start, action });
      };
      record.scan = await operation('main .scan-button:not(.recovery-scan)', 'scan');
      const scanned = record.scan.response;
      check(record.name + ': genuine unchanged two-price report', scanned.ok && scanned.report.summary.totalImmediateDue === 149
        && scanned.report.summary.totalRecurringMonthly === 29.99 && scanned.report.financialCommitments.length === 2 && !scanned.report.safeModeActive);
      const item = scanned.report.financialCommitments.find(price => price.amountText === '$149.00');
      check(record.name + ': complete 158-character quote remains in the report', item.label === expectedQuote && item.label.length === 158);
      record.source = { clearviewId: item.clearviewId, quote: item.label, reportId: scanned.reportId, documentToken: scanned.documentToken };
      const actionSelector = '.source-link[aria-label=' + JSON.stringify('Find on Page: ' + item.label) + ']';
      const quoteSelector = '.receipt-line:has(' + actionSelector + ') .receipt-source-quote';
      await expect(inspector.locator(actionSelector)).toHaveAccessibleName('Find on Page: ' + item.label);
      await expect(inspector.locator(actionSelector)).toHaveText('Find on Page');
      await expect(inspector.locator(quoteSelector)).toHaveText(expectedQuote);
      check(record.name + ': quote is static and action is a native button', await inspector.locator(quoteSelector).evaluate(node => node.tagName === 'P' && node.tabIndex === -1)
        && await inspector.locator(actionSelector).evaluate(node => node.tagName === 'BUTTON'));
      await source.evaluate(() => {
        const target = document.querySelector('#long-price'), owner = document.querySelector('#clip-owner'), styles = [];
        const observer = new MutationObserver(records => { for (const record of records) styles.push({ previous: record.oldValue, current: target.getAttribute('style') }); });
        observer.observe(target, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
        window.extSourceProbe = { target, owner, ownerStyle: owner.getAttribute('style'), styles, observer };
      });
      record.before = await state();
      check(record.name + ': exact price element is bound', record.before.id === item.clearviewId && record.before.targetSame);
      await inspector.locator('.safe-button:not(.active)').click();
      const optional = inspector.locator('.repair-option[data-rule="DP-001"] input');
      check(record.name + ': optional financial removal starts unchecked', await optional.count() > 0 && (await optional.evaluateAll(nodes => nodes.every(node => !node.checked))));
      await inspector.locator('.cancel-review').click();
      record.clipping = await source.evaluate(() => {
        const { owner, target } = window.extSourceProbe;
        owner.style.height = '0px'; owner.style.overflow = 'clip';
        const ancestry = [];
        for (let node = target; node; node = node.parentElement) {
          const css = getComputedStyle(node);
          ancestry.push({ tag: node.tagName, id: node.id, display: css.display, position: css.position, writingMode: css.writingMode,
            zoom: css.getPropertyValue('zoom'), clientRects: [...node.getClientRects()].map(rect => rect.toJSON()),
            geometryEffects: Object.fromEntries(['transform', 'perspective', 'translate', 'rotate', 'scale', 'offset-path', 'filter', 'backdrop-filter', 'clip-path', 'mask-image']
              .map(property => [property, css.getPropertyValue(property)])) });
        }
        const css = getComputedStyle(owner);
        return { rect: owner.getBoundingClientRect().toJSON(), clientHeight: owner.clientHeight, overflow: css.overflow,
          clipMargin: css.getPropertyValue('overflow-clip-margin'), sourceRect: target.getBoundingClientRect().toJSON(), ancestry };
      });
      const clipping = record.clipping;
      check(record.name + ': fixture has an exact zero-height clip and admissible block ancestry', clipping.rect.height === 0 && clipping.clientHeight === 0
        && clipping.overflow === 'clip' && clipping.clipMargin === '0px' && clipping.sourceRect.width > 0 && clipping.sourceRect.height > 0
        && clipping.ancestry.map(node => node.tag).join(',') === 'SPAN,P,DIV,BODY,HTML'
        && clipping.ancestry.every(node => node.display === 'block' && node.position === 'static' && node.writingMode === 'horizontal-tb'
          && ['1', 'normal'].includes(node.zoom) && node.clientRects.length === 1
          && Object.values(node.geometryEffects).every(value => value === '' || value === 'none')));
      await inspector.bringToFront();
      record.keyboard = await tabTo(inspector, actionSelector);
      check(record.name + ': keyboard reaches exact source action', record.keyboard.reached && !record.keyboard.focus.disabled && record.keyboard.focus.focusVisible);
      await inspector.evaluate(() => window.extProbeIPC.arm());
      await inspector.keyboard.press('Enter');
      await expect.poll(() => inspector.evaluate(() => window.extProbeIPC.ready())).toBe(true);
      record.reply = await inspector.evaluate(() => window.extProbeIPC.response());
      if (record.reply.code !== 'SOURCE_CLIPPED') {
        record.status = 'PRECONDITION_NOT_MET'; record.reason = 'Genuine reply was not SOURCE_CLIPPED; no response was replaced.';
        await inspector.evaluate(() => window.extProbeIPC.release());
        await expect(scanButton).toBeEnabled();
        await shot('unexpected-path');
        break;
      }
      check(record.name + ': genuine refusal retains exact source authority', !record.reply.ok && record.reply.error === clippedMessage
        && await inspector.evaluate(({ id, reportId }) => {
          const call = window.extProbeIPC.messages.findLast(item => item.request.action === 'locate');
          return call.request.clearviewId === id && call.request.reportId === reportId;
        }, { id: item.clearviewId, reportId: scanned.reportId }));
      if (newerFocus) {
        record.newerKeyboard = await tabTo(inspector, '.how-to-help summary');
        check(record.name + ': newer keyboard focus reaches Help', record.newerKeyboard.reached);
        record.beforeReply = await inspector.locator('.how-to-help summary').evaluate(node => ({ x: scrollX, y: scrollY, top: node.getBoundingClientRect().top, left: node.getBoundingClientRect().left }));
      }
      await inspector.evaluate(() => window.extProbeIPC.release());
      await expect(scanButton).toBeEnabled();
      const error = inspector.locator('.source-location-error');
      await expect(error).toHaveText(record.reply.error);
      await expect(error).toHaveAttribute('role', 'alert');
      expect(await inspector.locator(actionSelector).getAttribute('aria-describedby')).toBe(await error.getAttribute('id'));
      await inspector.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      record.initial = await inspector.evaluate(selector => {
        const action = document.querySelector(selector), message = document.querySelector('.source-location-error'), help = document.querySelector('.how-to-help summary');
        const box = node => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, height: r.height }; };
        const b = box(action), m = box(message), css = getComputedStyle(action), outset = Math.max(0, parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset));
        const ring = { left: b.left - outset, top: b.top - outset, right: b.right + outset, bottom: b.bottom + outset };
        const visible = r => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        return { viewport: { width: innerWidth, height: innerHeight }, x: scrollX, y: scrollY, button: b, message: m, ring,
          fullAction: visible(b), fullRing: visible(ring), unionFits: Math.max(b.bottom, m.bottom) - Math.min(b.top, m.top) <= innerHeight,
          actionFocused: document.activeElement === action, helpFocused: document.activeElement === help, help: box(help),
          outline: { width: css.outlineWidth, offset: css.outlineOffset, style: css.outlineStyle }, focusVisible: action.matches(':focus-visible'),
          spacing: [action, message].map(node => { const style = getComputedStyle(node); return { font: style.fontSize, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing, wordSpacing: style.wordSpacing }; }) };
      }, actionSelector);
      record.initial.messageText = await inspector.evaluate(observeText, { selector: '.source-location-error' });
      record.initial.actionText = await inspector.evaluate(observeText, { selector: actionSelector });
      record.initial.quoteText = await inspector.evaluate(observeText, { selector: quoteSelector });
      await shot('original-viewport'); // No text helper or screenshot framing has run after reply.
      const initial = record.initial;
      initial.completeMessage = initial.messageText.fragments.length > 0 && initial.messageText.fragments.every(fragment => fragment.visible);
      initial.completeAction = initial.actionText.fragments.length > 0 && initial.actionText.fragments.every(fragment => fragment.visible);
      check(record.name + ': all 73 error fragments are recorded before helper scrolling', initial.messageText.fragments.length === 73);
      check(record.name + ': static quote remains complete before helper scrolling', initial.quoteText.textContent === expectedQuote && initial.quoteText.renderedText === expectedQuote);
      check(record.name + ': spacing actually reaches action and error', initial.spacing.every(s => Math.abs(parseFloat(s.letterSpacing) / parseFloat(s.font) - .12) < .001
        && Math.abs(parseFloat(s.wordSpacing) / parseFloat(s.font) - .16) < .001 && parseFloat(s.lineHeight) / parseFloat(s.font) >= 1.499));
      if (newerFocus) {
        check(record.name + ': newer focus and viewport remain', initial.helpFocused && initial.x === record.beforeReply.x && initial.y === record.beforeReply.y && Math.abs(initial.help.top - record.beforeReply.top) < .5 && Math.abs(initial.help.left - record.beforeReply.left) < .5);
      } else {
        check(record.name + ': original action focus remains', initial.actionFocused && initial.focusVisible);
        // Retain downstream source/retry evidence even when this snapshot fails.
        record.initialVisibilityPassed = initial.unionFits && initial.fullAction && initial.button.height >= 52 && initial.fullRing
          && initial.completeAction && initial.completeMessage && parseFloat(initial.outline.width) >= 3 && initial.outline.style === 'solid';
      }
      record.afterFailure = await state();
      check(record.name + ': refusal preserves exact source and finances', JSON.stringify(record.afterFailure) === JSON.stringify(record.before));
      record.failureStyles = await source.evaluate(() => { const p = window.extSourceProbe; for (const r of p.observer.takeRecords()) p.styles.push({ previous: r.oldValue, current: p.target.getAttribute('style') }); return [...p.styles]; });
      check(record.name + ': rejected source receives no outline', !record.failureStyles.some(s => /outline\s*:/i.test((s.previous ?? '') + (s.current ?? ''))));
      record.reachability = await inspectReceiptText(inspector, { targets: [
        { name: 'local-error', selector: '.source-location-error', text: record.reply.error, capture: true },
        { name: 'source-quote', selector: quoteSelector, text: expectedQuote, capture: true },
        { name: 'source-action', selector: actionSelector, text: 'Find on Page', capture: true },
      ] }, shot);
      check(record.name + ': all text remains reachable', record.reachability.passed);
      await source.evaluate(() => { const p = window.extSourceProbe; if (p.ownerStyle === null) p.owner.removeAttribute('style'); else p.owner.setAttribute('style', p.ownerStyle); });
      await inspector.bringToFront();
      const retryFocus = await tabTo(inspector, actionSelector);
      check(record.name + ': keyboard returns to exact retry action', retryFocus.reached);
      record.retry = await operation(actionSelector, 'locate');
      check(record.name + ': reopen keeps report and document authority', record.retry.response.ok && record.retry.request.clearviewId === item.clearviewId
        && record.retry.request.reportId === scanned.reportId && record.retry.response.reportId === scanned.reportId && record.retry.response.documentToken === scanned.documentToken);
      await expect.poll(() => source.evaluate(() => window.extSourceProbe.styles.some(s => /outline\s*:/i.test((s.previous ?? '') + (s.current ?? ''))))).toBe(true);
      await expect.poll(() => source.locator('#long-price').getAttribute('style')).toBe(record.before.style);
      record.afterRetry = await state();
      check(record.name + ': retry preserves source and finances', JSON.stringify(record.afterRetry) === JSON.stringify(record.before));
      if (!newerFocus) check(record.name + ': compact action and message fit with full action, full 3px ring and all 73 error fragments initially visible', record.initialVisibilityPassed);
      record.status = 'PASS';
    } catch (error) {
      record.status = 'FAIL'; record.error = error.stack ?? String(error);
      if (inspector) await shot('failure').catch(e => { record.screenshotError = String(e); });
    } finally {
      if (inspector) await inspector.evaluate(() => window.extProbeIPC?.restore()).catch(error => { record.cleanupError = String(error); record.status = 'FAIL'; });
      await source.evaluate(() => window.extSourceProbe?.observer.disconnect()).catch(() => {});
    }
  }
  check('No page errors', receipt.pageErrors.length === 0, { errors: receipt.pageErrors });
  const finalIdentity = extensionIdentity(await readExtensionFiles(extensionDist), { requireStamp: true });
  check('Extension payload remains unchanged', finalIdentity.payloadSha256 === receipt.artifacts.payloadSha256);
  receipt.status = receipt.cases.some(item => item.status === 'PRECONDITION_NOT_MET') ? 'INCONCLUSIVE_PATH_NOT_EXERCISED'
    : receipt.cases.length === 2 && receipt.cases.every(item => item.status === 'PASS') && receipt.checks.every(item => item.passed) ? 'PASS' : 'FAIL';
} catch (error) { receipt.status = 'FAIL'; receipt.error = error.stack ?? String(error); }
finally {
  await context?.close().catch(error => { receipt.closeError = String(error); receipt.status = 'FAIL'; });
  if (server.listening) await new Promise(done => server.close(done));
  await writeFile(resolve(output, 'results.json'), JSON.stringify(receipt, null, 2) + '\n');
  await writeFile(resolve(output, 'run.log'), lines.join('\n') + '\n');
  console.log(JSON.stringify({ status: receipt.status, cases: receipt.cases.map(item => ({ name: item.name, status: item.status })), output }));
  if (receipt.status !== 'PASS') process.exitCode = receipt.status.startsWith('INCONCLUSIVE') ? 2 : 1;
}
