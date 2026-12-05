import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative } from 'node:path';

// This harness uses only an owned local origin. It does not test the Codex app shell.
// Capability failures are simulated in the isolated worker. UI and page repairs are real.
const root = resolve(import.meta.dirname, '../..');
const origin = 'http://127.0.0.1:4173';
const stamp = new Date().toISOString().replaceAll(':', '-');
const work = resolve(root, 'work/extension-fallback', stamp);
const extensionPath = resolve(root, 'apps/extension/dist');
const fixturePath = resolve(import.meta.dirname, 'fixtures/clearview-fallback-stress.html');
const stressUrl = `${origin}/__clearview_fallback_stress.html`;
// The opening contract uses a 5s deadline. The runtime observation below allows
// scheduling slack, without changing timers or bypassing the real toolbar path.
const EXPECTED_OPEN_TIMEOUT_MS = 5000;
await mkdir(work, { recursive: true });
const receipt = {
  startedAt: new Date().toISOString(), status: 'RUNNING',
  method: 'Real unpacked extension in isolated Chromium. CDP Extensions.triggerAction grants normal toolbar activeTab access. No host-permission changes. chrome.sidePanel.open is deliberately rejected for the tab fallback; chrome.tabs.create is also deliberately rejected for the popup fallback. A separate sidePanel.open promise is held pending beyond the real opening deadline, then fulfilled late. All source pages are owned local fixtures.',
  limitations: ['The side-panel and extension-created-tab capability rejections, stalled side-panel call, and late reply are simulated.', 'This does not establish compatibility with the Codex app shell or Google Chrome.', 'Public websites, user profiles, and external accounts are not used.'],
  checks: [], screenshots: [], pageErrors: [], requests: [],
  requestCapture: { status: 'not-collected', scope: 'Completed sendMessage responses from the bound inspector only.' },
  artifacts: { directory: relative(root, work).replaceAll('\\', '/') }
};
const logLines = [];
let context;
let inspector;
let source;
let worker;
let popup;
const sleep = milliseconds => new Promise(done => setTimeout(done, milliseconds));
function log(message) { logLines.push(`${new Date().toISOString()} ${message}`); console.log(message); }
function check(name, passed, details = {}) {
  receipt.checks.push({ name, passed: Boolean(passed), ...details });
  log(`${passed ? 'PASS' : 'FAIL'} ${name}`);
  if (!passed) throw new Error(`${name}: ${JSON.stringify(details)}`);
}
async function until(callback, label) {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    if (await callback()) return;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${label}`);
}
async function screenshot(page, label) {
  const path = resolve(work, `${label}.png`);
  await page.screenshot({ path, fullPage: false });
  receipt.screenshots.push(relative(root, path).replaceAll('\\', '/'));
}
async function artifactHashes() {
  const assets = (await readdir(resolve(extensionPath, 'assets'))).filter(file => /\.(?:js|css)$/.test(file)).map(file => `assets/${file}`);
  const files = ['manifest.json', 'background.js', 'contentScript.js', 'index.html', ...assets].sort();
  return Object.fromEntries(await Promise.all(files.map(async file => [file, createHash('sha256').update(await readFile(resolve(extensionPath, file))).digest('hex')])));
}
async function sourceState() {
  return source.locator('[data-clearview-id]').evaluateAll(elements => elements.map(element => ({
    id: element.getAttribute('data-clearview-id'), style: element.getAttribute('style'),
    ariaLabel: element.getAttribute('aria-label'), role: element.getAttribute('role'),
    tabIndex: element.getAttribute('tabindex'),
    checked: element instanceof HTMLInputElement ? element.checked : null
  })));
}
async function toolbarObservation() {
  return worker.evaluate(async () => {
    const state = globalThis.clearviewHarnessToolbar;
    if (!state) return { available: false, reason: 'Worker instrumentation unavailable.' };
    const [tabs, windows] = await Promise.all([chrome.tabs.query({}), chrome.windows.getAll()]);
    return { available: true, ...state, sidePanelAttempts: globalThis.clearviewHarnessSidePanelAttempts,
      tabs: tabs.map(({ id, windowId, active, url }) => ({ id, windowId, active, url })),
      windows: windows.map(({ id, focused }) => ({ id, focused })) };
  });
}
async function captureRuntimeDiagnostics(phase) {
  receipt.runtimeDiagnostics ??= [];
  receipt.runtimeDiagnostics.push({ phase, worker: worker
    ? await toolbarObservation().catch(error => ({ available: false, reason: error.message }))
    : { available: false, reason: 'Worker not acquired.' } });
  if (!inspector || inspector.isClosed()) {
    receipt.requestCapture = { status: 'unavailable', phase, scope: 'Bound inspector unavailable; requests may be uncollected or from an earlier capture.' };
    return;
  }
  try {
    const requests = await inspector.evaluate(() => globalThis.clearviewHarnessRequests ?? null);
    if (!requests) throw new Error('Inspector request instrumentation unavailable.');
    receipt.requests = requests;
    receipt.requestCapture = { status: 'captured', phase, scope: 'Completed sendMessage responses from the bound inspector only.' };
  } catch (error) {
    receipt.requestCapture = { status: 'unavailable', phase, reason: error.message, scope: 'Requests may be uncollected or from an earlier capture.' };
  }
}
async function paginationGeometry(page, index) {
  return page.locator('.finding').nth(index).evaluate(article => {
    const heading = article.querySelector('h4');
    const action = article.querySelector('.finding-bottom button');
    const active = document.activeElement;
    const measure = (bounds, owner) => {
      if (!bounds || !owner) return null;
      const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      for (let ancestor = owner.parentElement; ancestor; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor), rect = ancestor.getBoundingClientRect();
        if (/^(auto|scroll|hidden|clip)$/.test(style.overflowX)) {
          clip.left = Math.max(clip.left, rect.left + ancestor.clientLeft);
          clip.right = Math.min(clip.right, rect.left + ancestor.clientLeft + ancestor.clientWidth);
        }
        if (/^(auto|scroll|hidden|clip)$/.test(style.overflowY)) {
          clip.top = Math.max(clip.top, rect.top + ancestor.clientTop);
          clip.bottom = Math.min(clip.bottom, rect.top + ancestor.clientTop + ancestor.clientHeight);
        }
      }
      const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
      return { rect: bounds.toJSON(), clip, fullyVisible: bounds.width > 0 && bounds.height > 0
        && bounds.left >= clip.left && bounds.right <= clip.right && bounds.top >= clip.top && bounds.bottom <= clip.bottom,
      centerHit: owner.contains(hit) };
    };
    let firstGlyph = null;
    if (heading) {
      const text = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      for (let node = text.nextNode(); node; node = text.nextNode()) {
        const match = /\S/u.exec(node.textContent ?? '');
        if (!match) continue;
        const range = document.createRange();
        range.setStart(node, match.index); range.setEnd(node, match.index + match[0].length);
        firstGlyph = { text: match[0], ...measure(range.getBoundingClientRect(), heading) };
        break;
      }
    }
    return { viewport: { width: innerWidth, height: innerHeight }, scrollY,
      shown: document.querySelectorAll('.finding').length, countText: document.querySelector('.finding-count')?.textContent,
      sourceText: article.querySelector('blockquote')?.textContent, headingText: heading?.textContent,
      article: article.getBoundingClientRect().toJSON(), heading: heading?.getBoundingClientRect().toJSON(), firstGlyph,
      focus: { tag: active?.tagName, className: active?.className, text: active?.textContent,
        rect: active?.getBoundingClientRect().toJSON(), inFirstNewFinding: article.contains(active) },
      nextAction: action ? { ...measure(action.getBoundingClientRect(), action), focused: active === action,
        disabled: action.disabled, name: action.getAttribute('aria-label') } : null };
  });
}
async function instrumentInspector(page) {
  await page.evaluate(() => {
    if (globalThis.clearviewHarnessRequests) return;
    globalThis.clearviewHarnessRequests = [];
    const send = chrome.tabs.sendMessage.bind(chrome.tabs);
    chrome.tabs.sendMessage = async (...args) => {
      const response = await send(...args);
      globalThis.clearviewHarnessRequests.push({ tabId: args[0], action: args[1]?.action, ok: response?.ok, operation: response?.operation });
      if (response?.ok) globalThis.clearviewHarnessLastReport = response.report;
      return response;
    };
  });
}
async function scan(page = inspector) {
  await page.locator('.scan-button').click();
  await expect(page.locator('.safe-button')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.scan-button')).toBeEnabled();
  await expect(page.locator('.error')).toHaveCount(0);
}
async function review(page = inspector) {
  await page.locator('.safe-button').click();
  await expect(page.locator('#change-review')).toBeVisible();
  await expect(page.locator('#change-review')).toBeFocused();
}
async function apply(page = inspector) {
  await page.locator('.apply-button').click();
  await expect(page.locator('.safe-button')).toHaveText('Restore Original Page', { timeout: 15000 });
  await expect(page.locator('.safe-button')).toBeFocused();
}
async function restore(page = inspector) {
  await page.locator('.safe-button').click();
  await expect(page.locator('.safe-button')).toHaveText('Review Suggested Changes', { timeout: 15000 });
}

// Chrome action popups are CDP targets rather than ordinary Playwright pages.
async function attachPopup(session, targetId) {
  const { sessionId } = await session.send('Target.attachToTarget', { targetId, flatten: false });
  const pending = new Map();
  let sequence = 0;
  session.on('Target.receivedMessageFromTarget', event => {
    if (event.sessionId !== sessionId) return;
    const message = JSON.parse(event.message);
    const request = pending.get(message.id);
    if (request) {
      clearTimeout(request.timer);
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') receipt.pageErrors.push({ surface: 'popup', message: message.params.exceptionDetails.text });
  });
  const send = (method, params = {}) => new Promise((done, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Popup CDP timeout: ${method}`)); }, 20000);
    pending.set(id, { resolve: done, reject, timer });
    session.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(error => {
      clearTimeout(timer); pending.delete(id); reject(error);
    });
  });
  await send('Runtime.enable');
  await send('Page.enable');
  return {
    send,
    async evaluate(expression) {
      const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      return response.result.value;
    },
    async screenshot(label) {
      const path = resolve(work, `${label}.png`);
      const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      await writeFile(path, Buffer.from(result.data, 'base64'));
      receipt.screenshots.push(relative(root, path).replaceAll('\\', '/'));
    }
  };
}
async function popupClick(selector) {
  const point = await popup.evaluate(`(()=>{const element=document.querySelector(${JSON.stringify(selector)});if(!element)throw Error('Missing popup control');element.scrollIntoView({block:'center'});const bounds=element.getBoundingClientRect();return {x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}})()`);
  await popup.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await popup.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
}
async function popupUntil(expression, label) { await until(() => popup.evaluate(expression), label); }
async function popupControlBounds(selector) {
  return popup.evaluate(`(()=>{
    const element=document.querySelector(${JSON.stringify(selector)});
    const bounds=element.getBoundingClientRect();
    return {focused:document.activeElement===element,text:element.textContent,top:bounds.top,bottom:bounds.bottom,left:bounds.left,right:bounds.right,height:bounds.height,viewportWidth:innerWidth,viewportHeight:innerHeight,popupCssHeight:getComputedStyle(document.documentElement).height,scrollY,fullyVisible:bounds.top>=0&&bounds.left>=0&&bounds.bottom<=Math.min(innerHeight,560)&&bounds.right<=innerWidth};
  })()`);
}

try {
  const response = await fetch(`${origin}/?standalone=medical`);
  if (!response.ok) throw new Error(`Local demo is not ready: HTTP ${response.status}`);
  receipt.artifactHashes = await artifactHashes();
  context = await chromium.launchPersistentContext(resolve(work, 'browser-profile'), {
    channel: 'chromium', headless: true, viewport: { width: 1280, height: 900 },
    args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=0', `--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });
  const trackErrors = page => page.on('pageerror', error => receipt.pageErrors.push({ url: page.url(), message: error.message }));
  context.pages().forEach(trackErrors);
  context.on('page', trackErrors);
  await context.route(stressUrl, route => route.fulfill({ path: fixturePath, contentType: 'text/html; charset=utf-8' }));
  const session = await context.browser().newBrowserCDPSession();
  receipt.browser = (await session.send('Browser.getVersion')).product;
  const extensions = (await session.send('Extensions.getExtensions')).extensions;
  const extension = extensions.find(item => item.path.toLowerCase() === extensionPath.toLowerCase());
  if (!extension) throw new Error('The unpacked extension was not loaded.');
  receipt.extensionId = extension.id;
  worker = context.serviceWorkers().find(item => item.url().startsWith(`chrome-extension://${extension.id}/`)) ?? await context.waitForEvent('serviceworker');
  await worker.evaluate(() => {
    // Observe real Chrome deliveries without replacing the product listener or
    // changing native API promises. Keep bounded diagnostic events in this worker.
    const state = globalThis.clearviewHarnessToolbar = { deliveredByTab: {}, sidePanelAttemptsByTab: {}, statusByTab: {}, productDeliveries: 0, acceptedInspectorReveals: 0, eventCount: 0, events: [] };
    const record = (type, details = {}) => {
      state.events.push({ sequence: ++state.eventCount, at: Date.now(), type, ...details });
      if (state.events.length > 80) state.events.shift();
    };
    const delivered = tab => {
      state.deliveredByTab[tab.id] = (state.deliveredByTab[tab.id] ?? 0) + 1;
      record('action.onClicked', { tabId: tab.id, windowId: tab.windowId });
    };
    const activated = info => record('tabs.onActivated', info);
    const focused = windowId => record('windows.onFocusChanged', { windowId });
    chrome.action.onClicked.addListener(delivered);
    chrome.tabs.onActivated.addListener(activated);
    chrome.windows.onFocusChanged.addListener(focused);
    const consoleMethods = {};
    for (const method of ['info', 'warn', 'error']) {
      consoleMethods[method] = console[method];
      console[method] = function (...args) {
        const message = typeof args[0] === 'string' ? args[0] : '';
        if (message === '[ClearView] Toolbar action received.') state.productDeliveries += 1;
        if (message === '[ClearView] Inspector tab opening request accepted.') state.acceptedInspectorReveals += 1;
        record(`console.${method}`, { message: message.slice(0, 200) });
        return Reflect.apply(consoleMethods[method], this, args);
      };
    }
    const statusMethods = {};
    for (const method of ['setPopup', 'setBadgeText', 'setTitle']) {
      statusMethods[method] = chrome.action[method];
      chrome.action[method] = function (...args) {
        const tabId = args[0]?.tabId;
        const byMethod = state.statusByTab[tabId] ??= {};
        const counts = byMethod[method] ??= { started: 0, fulfilled: 0, rejected: 0 };
        counts.started += 1;
        record(`action.${method}.called`, { tabId });
        let result;
        try { result = Reflect.apply(statusMethods[method], this, args); }
        catch (error) { counts.rejected += 1; record(`action.${method}.threw`, { tabId }); throw error; }
        result.then(() => { counts.fulfilled += 1; record(`action.${method}.fulfilled`, { tabId }); },
          () => { counts.rejected += 1; record(`action.${method}.rejected`, { tabId }); });
        return result; // Keep the original native promise, arguments and receiver.
      };
    }
    globalThis.clearviewHarnessRestoreTelemetry = () => {
      chrome.action.onClicked.removeListener(delivered);
      chrome.tabs.onActivated.removeListener(activated);
      chrome.windows.onFocusChanged.removeListener(focused);
      for (const [method, original] of Object.entries(consoleMethods)) console[method] = original;
      for (const [method, original] of Object.entries(statusMethods)) chrome.action[method] = original;
    };
    globalThis.clearviewHarnessOriginalSidePanelOpen = chrome.sidePanel.open;
    globalThis.clearviewHarnessSidePanelAttempts = 0;
    chrome.sidePanel.open = async options => {
      globalThis.clearviewHarnessSidePanelAttempts += 1;
      state.sidePanelAttemptsByTab[options.tabId] = (state.sidePanelAttemptsByTab[options.tabId] ?? 0) + 1;
      record('sidePanel.open', { tabId: options?.tabId, outcome: 'simulated-capability-rejection' });
      throw new Error('SIMULATED TEST CAPABILITY FAILURE: side panel unavailable');
    };
  });
  receipt.simulatedCapabilityFailure = 'chrome.sidePanel.open rejects with SIMULATED TEST CAPABILITY FAILURE: side panel unavailable';
  async function toolbar(page) {
    await page.bringToFront();
    const targets = (await session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] })).targetInfos;
    const target = targets.find(item => item.url === page.url());
    if (!target) throw new Error(`No browser tab target for ${page.url()}`);
    await session.send('Extensions.triggerAction', { id: extension.id, targetId: target.targetId });
  }
  source = context.pages()[0] ?? await context.newPage();
  await source.goto(`${origin}/?standalone=medical`);
  await source.locator('input[type=checkbox]').waitFor();
  const beforeAccess = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    try { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['contentScript.js'] }); return { denied: false }; }
    catch (error) { return { denied: true, error: error.message }; }
  });
  check('Source access is denied before its toolbar gesture', beforeAccess.denied, beforeAccess);
  await toolbar(source);
  await until(() => context.pages().some(page => page.url().startsWith(`chrome-extension://${extension.id}/index.html?targetTabId=`)), 'fallback inspector tab');
  inspector = context.pages().find(page => page.url().startsWith(`chrome-extension://${extension.id}/index.html?targetTabId=`));
  await expect(inspector.locator('.scan-button')).toBeEnabled();
  await instrumentInspector(inspector);
  const sourceTabId = Number(new URL(inspector.url()).searchParams.get('targetTabId'));
  const boundTab = await worker.evaluate(id => chrome.tabs.get(id), sourceTabId);
  const inspectorUrl = inspector.url();
  check('A real fallback inspector tab carries the original medical source id', Number.isInteger(sourceTabId) && boundTab.url === source.url(), { sourceTabId, sourceUrl: boundTab.url, inspectorUrl });
  check('Fallback was reached through the deliberately rejected side-panel call', await worker.evaluate(() => globalThis.clearviewHarnessSidePanelAttempts) === 1);
  await inspector.bringToFront();
  await scan();
  const totals = await inspector.locator('.totals strong').allTextContents();
  const active = await worker.evaluate(() => chrome.tabs.query({ active: true, currentWindow: true }));
  check('Scan works while the inspector itself is the active tab', totals.join('|') === '$334.00|$29.99' && active[0].id !== sourceTabId, { totals, activeTabId: active[0].id });
  const before = await sourceState();
  await review();
  check('Opening review leaves the source unchanged and optional removal unchecked', JSON.stringify(before) === JSON.stringify(await sourceState()) && !await inspector.locator('[data-rule="DP-001"] input').isChecked());
  await apply();
  check('Default access changes preserve the selected monthly option', await source.locator('input[type=checkbox]').isChecked() && Boolean(await source.locator('input[placeholder]').first().getAttribute('aria-label')));
  await restore();
  const afterDefaultRestore = await sourceState();
  check('Restore returns captured source properties after default changes', JSON.stringify(before) === JSON.stringify(afterDefaultRestore), { comparedTargets: before.length });
  await review();
  await inspector.locator('[data-rule="DP-001"] input').check();
  await apply();
  const afterTotals = await inspector.locator('.totals strong').allTextContents();
  check('Only explicit consent removes the monthly option and updates its real total', !await source.locator('input[type=checkbox]').isChecked() && afterTotals.join('|') === '$334.00|$0.00', { totals: afterTotals });
  await expect(inspector.locator('.removed-extras')).toContainText('$29.99');
  await screenshot(inspector, 'medical-fallback-applied');
  await restore();
  check('Restore returns captured source properties after the explicit financial change', JSON.stringify(before) === JSON.stringify(await sourceState()) && await source.locator('[data-clearview-badge]').count() === 0, { comparedTargets: before.length });

  await inspector.locator('.filters [data-filter="money"]').click();
  receipt.repeatedToolbar = { sourceTabId, scope: 'Two sequential source-page deliveries after each inspector reveal and native status settlement; private controller pending state is not observed.', openings: [] };
  const statusMethods = ['setPopup', 'setBadgeText', 'setTitle'];
  await until(async () => {
    const observation = receipt.repeatedToolbar.initialObservation = await toolbarObservation();
    return observation.available && statusMethods.every(method => {
      const counts = observation.statusByTab[sourceTabId]?.[method];
      return counts?.started >= 1 && counts.started === counts.fulfilled && counts.rejected === 0;
    });
  }, 'initial toolbar status settlement before the repeated-action baseline');
  const repeatedStart = receipt.repeatedToolbar.before = receipt.repeatedToolbar.initialObservation;
  const originalInspectorTabs = repeatedStart.tabs.filter(tab => tab.url === inspectorUrl);
  if (originalInspectorTabs.length !== 1) throw new Error('Repeated-action baseline must have exactly one bound inspector.');
  const repeatedReport = await inspector.evaluate(() => JSON.stringify(globalThis.clearviewHarnessLastReport));
  if (typeof repeatedReport !== 'string') throw new Error('Repeated-action baseline must retain a real scanned report.');
  const repeatedSource = await sourceState();
  receipt.repeatedToolbar.inspectorTabId = originalInspectorTabs[0].id;
  const statusDelta = end => Object.fromEntries(statusMethods.map(method => {
    const start = repeatedStart.statusByTab[sourceTabId][method];
    const finish = end.statusByTab[sourceTabId]?.[method] ?? start;
    return [method, { started: finish.started - start.started, fulfilled: finish.fulfilled - start.fulfilled, rejected: finish.rejected - start.rejected }];
  }));
  // A source click activates the inspector. Finish that reveal before bringing
  // the source forward again; otherwise a later gesture may reach the inspector.
  // Same-source in-flight coalescing remains covered by the background unit test.
  for (let opening = 1; opening <= 2; opening += 1) {
    await toolbar(source);
    await until(async () => {
      const end = receipt.repeatedToolbar.after = await toolbarObservation();
      if (!end.available) return false;
      const delivered = (end.deliveredByTab[sourceTabId] ?? 0) - (repeatedStart.deliveredByTab[sourceTabId] ?? 0);
      const attempts = (end.sidePanelAttemptsByTab[sourceTabId] ?? 0) - (repeatedStart.sidePanelAttemptsByTab[sourceTabId] ?? 0);
      const reveals = end.acceptedInspectorReveals - repeatedStart.acceptedInspectorReveals;
      const settled = Object.values(statusDelta(end)).every(counts => counts.started === opening && counts.fulfilled === opening && counts.rejected === 0);
      const active = end.tabs.find(tab => tab.id === originalInspectorTabs[0].id && tab.active);
      return delivered === opening && attempts === opening && reveals === opening && settled && active
        && end.windows.some(window => window.id === active.windowId && window.focused);
    }, `source toolbar delivery ${opening}, inspector reveal and native status settlement`);
    receipt.repeatedToolbar.openings.push(receipt.repeatedToolbar.after);
  }
  const repeatedEnd = receipt.repeatedToolbar.after;
  const inspectorTabs = repeatedEnd.tabs.filter(tab => tab.url === inspectorUrl);
  const delivered = (repeatedEnd.deliveredByTab[sourceTabId] ?? 0) - (repeatedStart.deliveredByTab[sourceTabId] ?? 0);
  const attempts = (repeatedEnd.sidePanelAttemptsByTab[sourceTabId] ?? 0) - (repeatedStart.sidePanelAttemptsByTab[sourceTabId] ?? 0);
  const reveals = repeatedEnd.acceptedInspectorReveals - repeatedStart.acceptedInspectorReveals;
  const reportUnchanged = repeatedReport === await inspector.evaluate(() => JSON.stringify(globalThis.clearviewHarnessLastReport));
  const sourceUnchanged = JSON.stringify(repeatedSource) === JSON.stringify(await sourceState());
  Object.assign(receipt.repeatedToolbar, { delivered, acceptedOpeningAttempts: attempts, acceptedInspectorReveals: reveals, statusDelta: statusDelta(repeatedEnd), reportUnchanged, sourceUnchanged });
  check('Repeated toolbar actions reuse the same bound report and preserve its filter', delivered === 2
    && repeatedEnd.productDeliveries - repeatedStart.productDeliveries === 2
    && attempts === 2 && reveals === attempts
    && Object.values(statusDelta(repeatedEnd)).every(counts => counts.started === attempts && counts.fulfilled === attempts && counts.rejected === 0)
    && inspectorTabs.length === 1 && inspectorTabs[0].id === originalInspectorTabs[0].id
    && inspectorTabs[0].active && repeatedEnd.windows.some(window => window.id === inspectorTabs[0].windowId && window.focused)
    && inspector.url() === inspectorUrl && Number(new URL(inspector.url()).searchParams.get('targetTabId')) === sourceTabId
    && reportUnchanged && sourceUnchanged
    && await inspector.locator('.filters [data-filter="money"]').getAttribute('aria-pressed') === 'true', receipt.repeatedToolbar);

  const ownInspectorId = inspectorTabs[0].id;
  const ownBefore = await toolbarObservation();
  const ownRequestsBefore = await inspector.evaluate(() => JSON.stringify(globalThis.clearviewHarnessRequests));
  receipt.ownInspectorToolbar = { before: ownBefore, inspectorTabId: ownInspectorId, sourceTabId };
  await toolbar(inspector);
  await until(async () => {
    const end = receipt.ownInspectorToolbar.after = await toolbarObservation();
    return end.available && (end.deliveredByTab[ownInspectorId] ?? 0) - (ownBefore.deliveredByTab[ownInspectorId] ?? 0) === 1;
  }, 'toolbar delivery to the already-open inspector');
  const ownEnd = receipt.ownInspectorToolbar.after;
  const allInspectorTabs = ownEnd.tabs.filter(tab => {
    if (!tab.url) return false;
    const url = new URL(tab.url);
    return url.protocol === 'chrome-extension:' && url.hostname === extension.id && url.pathname === '/index.html';
  });
  check('Clicking ClearView on its own inspector preserves the source-bound report without a nested inspector',
    ownEnd.productDeliveries - ownBefore.productDeliveries === 1
    && ownEnd.sidePanelAttempts === ownBefore.sidePanelAttempts
    && ownEnd.acceptedInspectorReveals === ownBefore.acceptedInspectorReveals
    && JSON.stringify(ownEnd.statusByTab) === JSON.stringify(ownBefore.statusByTab)
    && allInspectorTabs.length === 1 && allInspectorTabs[0].id === ownInspectorId
    && allInspectorTabs[0].active && ownEnd.windows.some(window => window.id === allInspectorTabs[0].windowId && window.focused)
    && inspector.url() === inspectorUrl
    && repeatedReport === await inspector.evaluate(() => JSON.stringify(globalThis.clearviewHarnessLastReport))
    && ownRequestsBefore === await inspector.evaluate(() => JSON.stringify(globalThis.clearviewHarnessRequests))
    && JSON.stringify(repeatedSource) === JSON.stringify(await sourceState())
    && await inspector.locator('.filters [data-filter="money"]').getAttribute('aria-pressed') === 'true', receipt.ownInspectorToolbar);
  const unrelated = await context.newPage();
  await unrelated.goto(`${origin}/?standalone=utility`);
  await inspector.bringToFront();
  await scan();
  check('Another active tab does not retarget the fallback report', (await inspector.locator('.totals strong').allTextContents()).join('|') === '$334.00|$29.99');
  await inspector.locator('.receipt .source-link').first().click();
  await expect(inspector.locator('.source-location-confirmation').first()).toContainText('No fees or choices changed');
  // Export feedback has its own status region; this assertion concerns the bound source page.
  await expect(inspector.locator('.notice:not(.export-notice)')).toContainText('Select the 127.0.0.1 tab');
  const located = await source.locator('[data-clearview-id]').evaluateAll(elements => elements.some(element => element.style.outline.includes('3px')));
  check('Find on Page locates the bound source and leaves persistent return guidance', located);
  await unrelated.close();

  await source.goto(stressUrl);
  await source.locator('#possible-100').waitFor({ state: 'attached' });
  await expect(inspector.locator('.safe-button')).toHaveCount(0);
  await expect(inspector.locator('.page-context')).toContainText('ClearView owned fallback stress fixture');
  check('Source navigation clears the old medical report', await inspector.locator('.totals').count() === 0);
  await toolbar(source);
  await until(() => worker.evaluate(async url => {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return activeTab?.url === url;
  }, inspectorUrl), 'existing inspector activation after source navigation');
  const inspectorsAfterNavigation = await worker.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.filter(tab => tab.url === url).map(tab => ({ id: tab.id, url: tab.url }))), inspectorUrl);
  check('Toolbar reopening after source navigation reuses the existing inspector without a duplicate tab', inspectorsAfterNavigation.length === 1 && inspectorsAfterNavigation[0].id === inspectorTabs[0].id, { expectedInspectorId: inspectorTabs[0].id, sourceTabId, inspectors: inspectorsAfterNavigation });
  await inspector.bringToFront();
  await scan();
  const report = await inspector.evaluate(() => globalThis.clearviewHarnessLastReport);
  const keyboard = report.findings.filter(item => item.ruleId === 'WCAG-2.1.1');
  check('100 pointer-only items remain manual and native control children create no duplicate findings', report.findings.length === 100 && keyboard.length === 100 && keyboard.every(item => !item.isAutoRepairable && item.evidenceText.startsWith('Possible action ')), { totalFindings: report.findings.length, keyboardFindings: keyboard.length, autoRepairable: keyboard.filter(item => item.isAutoRepairable).length });
  await expect(inspector.locator('.finding')).toHaveCount(12);
  await expect(inspector.locator('.finding-count')).toHaveText('Showing 12 of 100 issues');
  await expect(inspector.locator('.safe-button')).toBeDisabled();
  await expect(inspector.locator('.finding .recommendation').first()).toContainText('No automatic change is offered');
  check('Large report starts with 12 findings and makes no automatic-repair promise', await inspector.locator('.finding .recommendation').filter({ hasText: 'Proposed change:' }).count() === 0);
  await inspector.locator('.show-more-findings').focus();
  await inspector.keyboard.press('Enter');
  await expect(inspector.locator('.finding')).toHaveCount(24);
  await expect(inspector.locator('.finding').nth(12)).toBeFocused();
  const revealedFocus = await inspector.locator('.finding').nth(12).evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return { focused: document.activeElement === element, top: bounds.top, bottom: bounds.bottom, viewportHeight: innerHeight, fullyVisible: bounds.top >= 0 && bounds.bottom <= innerHeight };
  });
  check('Keyboard Enter reveals the next findings and scrolls focus to the first new item', revealedFocus.focused && revealedFocus.fullyVisible, revealedFocus);
  await inspector.locator('.filters [data-filter="money"]').click();
  await expect(inspector.locator('.finding')).toHaveCount(0);
  await inspector.locator('.filters [data-filter="readability"]').click();
  await expect(inspector.locator('.finding')).toHaveCount(12);
  const pageCounts = [12];
  while (await inspector.locator('.show-more-findings').count()) {
    const previous = await inspector.locator('.finding').count();
    await inspector.locator('.show-more-findings').click();
    await expect(inspector.locator('.finding')).toHaveCount(Math.min(previous + 12, 100));
    await expect(inspector.locator('.finding').nth(previous)).toBeFocused();
    pageCounts.push(await inspector.locator('.finding').count());
  }
  check('Show next reveals all 100 sources in bounded increments with keyboard focus', pageCounts.at(-1) === 100 && await inspector.locator('.finding-bottom button').count() === 100, { pageCounts });
  const lastFinding = inspector.locator('.finding').last();
  const lastEvidence = await lastFinding.locator('blockquote').textContent();
  await lastFinding.locator('.finding-bottom button').click();
  await expect(lastFinding.locator('.source-location-confirmation')).toBeVisible();
  const highlightEvidence = await source.locator('.possible-control').evaluateAll(elements => elements.filter(element => element.style.outline.includes('3px')).map(element => element.textContent));
  check('The last paginated item retains its correct source action', highlightEvidence.includes(lastEvidence), { lastEvidence, highlightEvidence });
  await inspector.bringToFront();
  await inspector.setViewportSize({ width: 320, height: 900 });
  await inspector.locator('.audit').evaluate(element => element.scrollIntoView({ block: 'start' }));
  const layout = await inspector.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth, bodyFont: getComputedStyle(document.querySelector('.finding p')).fontSize, buttonHeights: [...document.querySelectorAll('.filters button,.finding-bottom button')].map(button => button.getBoundingClientRect().height) }));
  check('The 100-item fallback report reflows at 320px with 16px body and 44px actions', layout.content <= layout.viewport && parseFloat(layout.bodyFont) >= 16 && layout.buttonHeights.every(height => height >= 44), layout);
  await screenshot(inspector, 'stress-fallback-320');
  await inspector.setViewportSize({ width: 1280, height: 900 });
  await scan();
  check('Same-page Rescan retains all deliberately revealed findings', await inspector.locator('.finding').count() === 100);

  // Start the next independent pagination case through the user's filter controls.
  await inspector.locator('.filters [data-filter="money"]').click();
  await expect(inspector.locator('.finding')).toHaveCount(0);
  await inspector.locator('.filters [data-filter="all"]').click();
  await expect(inspector.locator('.finding')).toHaveCount(12);

  // Preserve the desktop journey above. This separate short-window case uses
  // only keyboard actions after Show next; no helper scrolls its revealed item.
  await inspector.setViewportSize({ width: 320, height: 360 });
  await inspector.evaluate(() => document.fonts.ready);
  await expect.poll(() => source.locator('.possible-control').evaluateAll(elements => elements.some(element => element.style.outline.includes('3px')))).toBe(false);
  const paginationSourceBefore = await sourceState();
  const firstNewIndex = await inspector.locator('.finding').count();
  const pagination = { viewport: { width: 320, height: 360 }, firstNewIndex,
    method: 'Focus Show next, press Enter, capture settled layout before assertions or Tab; then press one natural Tab. No post-action scroll correction.' };
  receipt.shortWindowPagination = pagination;
  const paginationPath = resolve(work, 'pagination-320x360.json');
  try {
    await inspector.locator('.show-more-findings').focus();
    await inspector.keyboard.press('Enter');
    await inspector.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    pagination.afterShowNext = await paginationGeometry(inspector, firstNewIndex);
    // Persist the first observation before a later action or assertion can fail.
    await writeFile(paginationPath, JSON.stringify(pagination, null, 2));
    await screenshot(inspector, 'stress-pagination-320x360');
    await inspector.keyboard.press('Tab');
    await inspector.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    pagination.afterTab = await paginationGeometry(inspector, firstNewIndex);
    pagination.sourceUnchanged = JSON.stringify(paginationSourceBefore) === JSON.stringify(await sourceState());
    pagination.reportFindings = (await inspector.evaluate(() => globalThis.clearviewHarnessLastReport)).findings.length;
    await screenshot(inspector, 'stress-pagination-next-action-320x360');
  } finally {
    await writeFile(paginationPath, JSON.stringify(pagination, null, 2));
  }
  check('Short-window keyboard pagination keeps the full report and reveals the next 12 matching sources',
    pagination.afterShowNext.shown === 24 && pagination.afterTab.shown === 24
    && pagination.afterShowNext.countText === 'Showing 24 of 100 issues' && pagination.reportFindings === 100
    && pagination.afterShowNext.sourceText === report.findings[firstNewIndex].evidenceText && pagination.sourceUnchanged, pagination);
  check('Short-window Show next keeps focus in the first new finding and reveals its first heading glyph',
    pagination.afterShowNext.focus.inFirstNewFinding && pagination.afterShowNext.firstGlyph?.fullyVisible
    && pagination.afterShowNext.firstGlyph?.centerHit, pagination.afterShowNext);
  check('One Tab after short-window pagination reaches the first new source action in view',
    pagination.afterTab.nextAction?.focused && !pagination.afterTab.nextAction?.disabled
    && pagination.afterTab.nextAction?.fullyVisible && pagination.afterTab.nextAction?.centerHit, pagination.afterTab);
  await inspector.setViewportSize({ width: 1280, height: 900 });
  receipt.requests = await inspector.evaluate(() => globalThis.clearviewHarnessRequests);
  receipt.requestCapture = { status: 'captured', phase: 'source-binding-assertion', scope: 'Completed sendMessage responses from the bound inspector only.' };
  check('Every scan, locate, apply and restore request used the bound source tab', receipt.requests.length > 0 && receipt.requests.every(item => item.tabId === sourceTabId), { sourceTabId, requestCount: receipt.requests.length });
  await source.close();
  await expect(inspector.locator('.safe-button')).toHaveCount(0);
  await expect(inspector.locator('.scan-button')).toBeDisabled();
  await expect(inspector.locator('.error p')).toHaveText('ClearView could not reach the original page. If it is still open, select Try finding page again. If you closed it, open a webpage and select the ClearView toolbar icon.');
  const sourceRetry = inspector.getByRole('button', { name: 'Try finding page again', exact: true });
  await expect(sourceRetry).toBeVisible();
  await expect(sourceRetry).toBeEnabled();
  receipt.closedSourceRecovery = await inspector.evaluate(() => ({
    boundId: Number(new URLSearchParams(location.search).get('targetTabId')),
    reportTotals: document.querySelectorAll('.totals').length,
    message: document.querySelector('.error p')?.textContent
  }));
  check('Closing the source clears the report and disables scanning',
    receipt.closedSourceRecovery.boundId === sourceTabId && receipt.closedSourceRecovery.reportTotals === 0,
    { expectedSourceTabId: sourceTabId, ...receipt.closedSourceRecovery });
  await screenshot(inspector, 'source-closed-message');

  // Simulate a host that rejects both prior presentation capabilities. The next
  // genuine toolbar action must open Chrome's action popup, not a synthetic page.
  source = await context.newPage();
  await source.goto(`${origin}/?standalone=medical`);
  await source.locator('input[type=checkbox]').waitFor();
  await worker.evaluate(() => {
    globalThis.clearviewHarnessOriginalTabsCreate = chrome.tabs.create;
    globalThis.clearviewHarnessTabCreateAttempts = 0;
    chrome.tabs.create = async () => {
      globalThis.clearviewHarnessTabCreateAttempts += 1;
      throw new Error('SIMULATED TEST CAPABILITY FAILURE: extension-created tabs unavailable');
    };
    chrome.action.onClicked.addListener(tab => { globalThis.clearviewHarnessPopupSource = tab; });
  });
  await toolbar(source);
  let popupSetup;
  await until(async () => {
    popupSetup = await worker.evaluate(async () => {
      const sourceTab = globalThis.clearviewHarnessPopupSource;
      return sourceTab ? { sourceTabId: sourceTab.id, sourceUrl: sourceTab.url, popupUrl: await chrome.action.getPopup({ tabId: sourceTab.id }), title: await chrome.action.getTitle({ tabId: sourceTab.id }), attemptedTabs: globalThis.clearviewHarnessTabCreateAttempts } : null;
    });
    return popupSetup?.popupUrl.includes('presentation=popup');
  }, 'popup configured after both capability failures');
  check('A dual capability rejection configures a bound action popup for the next toolbar click', popupSetup.popupUrl === `chrome-extension://${extension.id}/index.html?targetTabId=${popupSetup.sourceTabId}&presentation=popup` && popupSetup.sourceUrl === source.url() && popupSetup.attemptedTabs === 1, popupSetup);
  receipt.simulatedPopupCapabilityFailure = 'chrome.tabs.create also rejects with SIMULATED TEST CAPABILITY FAILURE: extension-created tabs unavailable';
  await toolbar(source);
  let popupTarget;
  await until(async () => {
    popupTarget = (await session.send('Target.getTargets')).targetInfos.find(target => target.url === popupSetup.popupUrl);
    return Boolean(popupTarget);
  }, 'real action popup from second toolbar click');
  popup = await attachPopup(session, popupTarget.targetId);
  await popupUntil("Boolean(document.querySelector('.scan-button:not(:disabled)'))", 'popup ready');
  check('The next real toolbar action opens a Chrome popup target', popupTarget.url === popupSetup.popupUrl, { targetType: popupTarget.type, url: popupTarget.url });
  await popup.evaluate('document.fonts.ready');
  const initialScanBounds = await popupControlBounds('.scan-button');
  check('Initial popup Scan fits entirely within the available viewport capped at 560px before harness scrolling', initialScanBounds.fullyVisible && initialScanBounds.viewportHeight > 0, initialScanBounds);
  await popup.screenshot('medical-popup-initial');
  await popupClick('.scan-button');
  await popupUntil("Boolean(document.querySelector('.safe-button')) && !document.querySelector('.scan-button').disabled", 'popup medical report');
  const popupBefore = await popup.evaluate("({totals:[...document.querySelectorAll('.totals strong')].map(item=>item.textContent),error:document.querySelector('.error')?.textContent,boundId:Number(new URLSearchParams(location.search).get('targetTabId'))})");
  check('Popup scanning reaches the correct medical source with real totals', popupBefore.boundId === popupSetup.sourceTabId && !popupBefore.error && popupBefore.totals.join('|') === '$334.00|$29.99', popupBefore);
  const popupSourceBefore = await sourceState();
  await popupClick('.safe-button');
  await popupUntil("document.querySelector('#change-review')?.hidden === false && document.activeElement?.id === 'change-review'", 'popup review focus');
  const popupOptionalSelected = await popup.evaluate("document.querySelector('[data-rule=\"DP-001\"] input').checked");
  check('Popup review leaves source unchanged and preserves optional consent', !popupOptionalSelected && JSON.stringify(popupSourceBefore) === JSON.stringify(await sourceState()));
  await popupClick('[data-rule="DP-001"] input');
  await popupClick('.apply-button');
  await popupUntil("document.querySelector('.safe-button')?.textContent === 'Restore Original Page' && !document.querySelector('.scan-button').disabled", 'popup selected changes applied');
  const popupApplied = await popup.evaluate("({totals:[...document.querySelectorAll('.totals strong')].map(item=>item.textContent),focus:document.activeElement===document.querySelector('.safe-button'),error:document.querySelector('.error')?.textContent})");
  check('Popup applies explicitly selected changes to its bound source', !popupApplied.error && popupApplied.focus && popupApplied.totals.join('|') === '$334.00|$0.00' && !await source.locator('input[type=checkbox]').isChecked(), popupApplied);
  const restoreBounds = await popupControlBounds('.safe-button');
  check('After popup Apply, Restore holds focus and is fully inside the available viewport capped at 560px without harness scrolling', restoreBounds.focused && restoreBounds.fullyVisible && restoreBounds.viewportHeight > 0, restoreBounds);
  receipt.appliedPopupCapture = 'Captured the actual post-Apply scroll and focus position. The earlier harness window.scrollTo(0,0) reset was removed.';
  await popup.screenshot('medical-popup-applied');
  const closedPopupTarget = popupTarget.targetId;
  await session.send('Target.closeTarget', { targetId: closedPopupTarget });
  popup = undefined;
  await until(async () => !(await session.send('Target.getTargets')).targetInfos.some(target => target.targetId === closedPopupTarget), 'popup dismissal');
  check('Dismissing the popup leaves its applied changes on the source', !await source.locator('input[type=checkbox]').isChecked(), { dismissalMethod: 'CDP Target.closeTarget closes the actual popup target' });
  await toolbar(source);
  await until(async () => {
    popupTarget = (await session.send('Target.getTargets')).targetInfos.find(target => target.url === popupSetup.popupUrl && target.targetId !== closedPopupTarget);
    return Boolean(popupTarget);
  }, 'reopened real popup');
  popup = await attachPopup(session, popupTarget.targetId);
  await popupUntil("Boolean(document.querySelector('.scan-button:not(:disabled)'))", 'reopened popup ready');
  await popupClick('.scan-button');
  await popupUntil("document.querySelector('.safe-button')?.textContent === 'Restore Original Page' && !document.querySelector('.scan-button').disabled", 'reopened popup recovers source repair state');
  const reopenedPopupState = await popup.evaluate("({summary:document.querySelector('#summary-title')?.textContent,totals:[...document.querySelectorAll('.totals strong')].map(item=>item.textContent),removed:document.querySelector('.removed-extras')?.textContent})");
  check('Reopening and scanning the popup recovers restore and removed-option evidence', reopenedPopupState.summary === 'Your selected changes were applied' && reopenedPopupState.totals.join('|') === '$334.00|$0.00' && reopenedPopupState.removed?.includes('29.99'), reopenedPopupState);
  await popupClick('.safe-button');
  await popupUntil("document.querySelector('.safe-button')?.textContent === 'Review Suggested Changes' && !document.querySelector('.scan-button').disabled", 'popup restore complete');
  check('Popup restore returns every captured source property', JSON.stringify(popupSourceBefore) === JSON.stringify(await sourceState()) && await source.locator('[data-clearview-badge]').count() === 0, { comparedTargets: popupSourceBefore.length });

  // A hanging native open is uncertain: it may already have opened a surface.
  // Keep the real tabs API available so an accidental automatic fallback would
  // create an observable inspector tab and fail this regression test.
  await session.send('Target.closeTarget', { targetId: popupTarget.targetId });
  popup = undefined;
  const stalledSource = await context.newPage();
  await stalledSource.goto(`${origin}/?standalone=medical&harness=opening-timeout`);
  await stalledSource.locator('input[type=checkbox]').waitFor();
  await worker.evaluate(() => {
    globalThis.clearviewHarnessStalledOpening = { calls: 0, createCalls: 0, startedAt: null, sourceTabId: null, resolve: null, lateResolved: false };
    const create = globalThis.clearviewHarnessOriginalTabsCreate;
    chrome.tabs.create = (...args) => {
      globalThis.clearviewHarnessStalledOpening.createCalls += 1;
      return create.apply(chrome.tabs, args);
    };
    chrome.sidePanel.open = ({ tabId }) => {
      const state = globalThis.clearviewHarnessStalledOpening;
      state.calls += 1;
      state.startedAt ??= Date.now();
      state.sourceTabId = tabId;
      return new Promise(resolve => { state.resolve = resolve; });
    };
  });
  await toolbar(stalledSource);
  await until(() => worker.evaluate(() => globalThis.clearviewHarnessStalledOpening.calls > 0), 'stalled native side-panel attempt');
  await toolbar(stalledSource);
  await toolbar(stalledSource);
  // Allow the three genuine toolbar events to reach the worker before reading
  // the single-flight observation. This does not advance the opening timer.
  await sleep(100);
  const inFlightOpening = await worker.evaluate(async () => {
    const state = globalThis.clearviewHarnessStalledOpening;
    return { calls: state.calls, createCalls: state.createCalls, sourceTabId: state.sourceTabId, elapsedMs: Date.now() - state.startedAt, popupUrl: await chrome.action.getPopup({ tabId: state.sourceTabId }) };
  });
  check('Repeated real toolbar clicks share one still-pending side-panel attempt', inFlightOpening.calls === 1 && inFlightOpening.createCalls === 0 && !inFlightOpening.popupUrl && inFlightOpening.elapsedMs < EXPECTED_OPEN_TIMEOUT_MS, inFlightOpening);
  let timedOutOpening;
  await until(async () => {
    timedOutOpening = await worker.evaluate(async () => {
      const state = globalThis.clearviewHarnessStalledOpening;
      const tabId = state.sourceTabId;
      const popupUrl = await chrome.action.getPopup({ tabId });
      const title = await chrome.action.getTitle({ tabId });
      const badge = await chrome.action.getBadgeText({ tabId });
      const inspectorPrefix = chrome.runtime.getURL(`index.html?targetTabId=${tabId}`);
      const inspectorTabs = (await chrome.tabs.query({})).filter(tab => tab.url?.startsWith(inspectorPrefix));
      return { calls: state.calls, createCalls: state.createCalls, sourceTabId: tabId, elapsedMs: Date.now() - state.startedAt, popupUrl, title, badge, inspectorTabIds: inspectorTabs.map(tab => tab.id) };
    });
    return timedOutOpening.popupUrl.includes('presentation=popup') && timedOutOpening.title === 'Click ClearView again to open the inspector';
  }, 'bounded side-panel timeout configures next-click popup');
  const expectedTimeoutPopup = `chrome-extension://${extension.id}/index.html?targetTabId=${inFlightOpening.sourceTabId}&presentation=popup`;
  check('A timed-out side-panel call arms a source-bound popup without automatically creating a tab', timedOutOpening.popupUrl === expectedTimeoutPopup && timedOutOpening.calls === 1 && timedOutOpening.createCalls === 0 && timedOutOpening.inspectorTabIds.length === 0 && timedOutOpening.elapsedMs >= EXPECTED_OPEN_TIMEOUT_MS - 150 && timedOutOpening.elapsedMs < EXPECTED_OPEN_TIMEOUT_MS + 5000, timedOutOpening);
  receipt.simulatedStalledOpening = { expectedDeadlineMs: EXPECTED_OPEN_TIMEOUT_MS, observed: timedOutOpening, method: 'The isolated worker promise remains unresolved through the real timeout. No fake clock is used. chrome.tabs.create remains native but counted.' };
  await worker.evaluate(() => {
    const state = globalThis.clearviewHarnessStalledOpening;
    state.lateResolved = true;
    state.resolve();
  });
  // The awaited worker turn and timer allow any stale promise continuation to
  // attempt its UI writes before checking that fallback state stays unchanged.
  await sleep(250);
  const lateOpening = await worker.evaluate(async () => {
    const state = globalThis.clearviewHarnessStalledOpening;
    const tabId = state.sourceTabId;
    const inspectorPrefix = chrome.runtime.getURL(`index.html?targetTabId=${tabId}`);
    return { calls: state.calls, createCalls: state.createCalls, lateResolved: state.lateResolved, popupUrl: await chrome.action.getPopup({ tabId }), title: await chrome.action.getTitle({ tabId }), badge: await chrome.action.getBadgeText({ tabId }), inspectorTabIds: (await chrome.tabs.query({})).filter(tab => tab.url?.startsWith(inspectorPrefix)).map(tab => tab.id) };
  });
  check('A late side-panel reply leaves the bound popup, title and badge unchanged', lateOpening.lateResolved && lateOpening.calls === 1 && lateOpening.createCalls === 0 && lateOpening.inspectorTabIds.length === 0 && lateOpening.popupUrl === timedOutOpening.popupUrl && lateOpening.title === timedOutOpening.title && lateOpening.badge === timedOutOpening.badge, lateOpening);
  await worker.evaluate(() => {
    chrome.sidePanel.open = globalThis.clearviewHarnessOriginalSidePanelOpen;
    chrome.tabs.create = globalThis.clearviewHarnessOriginalTabsCreate;
  });
  await toolbar(stalledSource);
  await until(async () => {
    popupTarget = (await session.send('Target.getTargets')).targetInfos.find(target => target.url === expectedTimeoutPopup);
    return Boolean(popupTarget);
  }, 'real next-click popup after stalled opening');
  popup = await attachPopup(session, popupTarget.targetId);
  await popupUntil("Boolean(document.querySelector('.scan-button:not(:disabled)'))", 'timeout fallback popup ready');
  await popupClick('.scan-button');
  await popupUntil("Boolean(document.querySelector('.safe-button')) && !document.querySelector('.scan-button').disabled", 'timeout popup medical report');
  const timeoutPopupReport = await popup.evaluate("({url:location.href,boundId:Number(new URLSearchParams(location.search).get('targetTabId')),totals:[...document.querySelectorAll('.totals strong')].map(item=>item.textContent),error:document.querySelector('.error')?.textContent})");
  check('After timeout and a late reply, the next real toolbar click opens a working source-bound popup', timeoutPopupReport.url === expectedTimeoutPopup && timeoutPopupReport.boundId === inFlightOpening.sourceTabId && !timeoutPopupReport.error && timeoutPopupReport.totals.join('|') === '$334.00|$29.99', timeoutPopupReport);
  await popup.screenshot('medical-popup-after-stalled-opening');
  check('No page runtime exceptions occurred', receipt.pageErrors.length === 0, { pageErrors: receipt.pageErrors });
  receipt.finalArtifactHashes = await artifactHashes();
  const changedAssets = [...new Set([...Object.keys(receipt.artifactHashes), ...Object.keys(receipt.finalArtifactHashes)])].filter(file => receipt.artifactHashes[file] !== receipt.finalArtifactHashes[file]);
  check('The built extension assets stayed unchanged during this run', changedAssets.length === 0, { changedAssets });
  receipt.status = 'PASS';
} catch (error) {
  receipt.status = 'FAIL';
  receipt.error = { message: error.message, stack: error.stack };
  log(`FAIL ${error.message}`);
  if (inspector && !inspector.isClosed()) {
    receipt.failurePanel = await inspector.locator('body').innerText().catch(() => 'Unavailable');
    await screenshot(inspector, 'failure-inspector').catch(() => {});
  }
  if (popup) {
    receipt.failurePopup = await popup.evaluate('document.body.innerText').catch(() => 'Unavailable');
    await popup.screenshot('failure-popup').catch(() => {});
  }
  process.exitCode = 1;
} finally {
  await captureRuntimeDiagnostics(receipt.status === 'FAIL' ? 'failure-before-cleanup' : 'success-before-cleanup')
    .catch(error => { receipt.diagnosticCaptureError = error.message; });
  if (worker) await worker.evaluate(() => {
    if (globalThis.clearviewHarnessOriginalSidePanelOpen) chrome.sidePanel.open = globalThis.clearviewHarnessOriginalSidePanelOpen;
    if (globalThis.clearviewHarnessOriginalTabsCreate) chrome.tabs.create = globalThis.clearviewHarnessOriginalTabsCreate;
    globalThis.clearviewHarnessRestoreTelemetry?.();
  }).catch(() => {});
  if (context) await context.close();
  receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(work, 'receipt.json'), JSON.stringify(receipt, null, 2));
  await writeFile(resolve(work, 'runtime.log'), `${logLines.join('\n')}\n`);
  console.log(JSON.stringify({ status: receipt.status, passed: receipt.checks.filter(item => item.passed).length, failed: receipt.checks.filter(item => !item.passed).length, receipt: resolve(work, 'receipt.json') }, null, 2));
}
