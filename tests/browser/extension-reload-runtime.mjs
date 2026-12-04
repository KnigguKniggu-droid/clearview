// CI-only, SAME-BUILD reload evidence. This does not test a user's Chrome profile
// or establish compatibility between two different content-script builds.
import { chromium, expect } from '@playwright/test';
import { cp, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const originalExtension = resolve(root, 'apps/extension/dist');
const runId = `${new Date().toISOString().replaceAll(':', '-')}-${randomUUID().slice(0, 8)}`;
const work = resolve(root, 'work/browser-extension-reload', runId);
const TOTAL_MS = 360_000;
const OP_MS = 22_000;
const started = Date.now();
const deadline = started + TOTAL_MS;
const receipt = {
  schemaVersion: 1, probe: 'same-build-unpacked-extension-reload', status: 'RUNNING',
  startedAt: new Date(started).toISOString(), operationDeadlineMs: OP_MS, totalDeadlineMs: TOTAL_MS,
  githubSha: process.env.GITHUB_SHA ?? null, githubRunId: process.env.GITHUB_RUN_ID ?? null,
  controls: [
    'GitHub CI only; owned loopback medical fixture; separate new profile for each case.',
    'The exact built extension is copied once to a stable temporary path; dist is never modified.',
    'C180 comparator jointly omits the --disable-extensions default and command-line extension loading; one initial Extensions.loadUnpacked loads the copy per case.',
    'Extensions.triggerAction supplies each real toolbar gesture and activeTab grant.',
    'On the main path, sidePanel.open deliberately rejects in each observed worker to exercise the actual fallback inspector.',
    'Inspector sendMessage instrumentation calls the real function once and returns its original response.',
    'Exactly one runtime.reload per case; no stale mutation attempts or automatic reload retries.',
    'Missing worker-handle evidence permits one guarded raw toolbar wake, without installing a new fallback control; this diagnostic path remains INCONCLUSIVE.',
    'Recovery explicitly closes the inspector, refreshes the source, reopens through the toolbar, and scans.',
  ],
  limits: [
    'SAME BUILD ONLY. Manifest version_name identifies the installed package, not listener provenance.',
    'Pre-refresh behavior is observed. Only the documented fresh-session recovery is a product assertion.',
    'Loss of an earlier repair session is a documented limitation, not by itself a defect.',
    'Headless CI fallback evidence is not owner-installed Chrome or native side-panel acceptance.',
    'Temporary extension copies and generated browser profiles are outside the evidence directory.',
    'This loading-configuration comparator cannot isolate which earlier configuration detail caused disablement; extension ID continuity applies within this run, not across new temporary paths.',
  ],
  cases: [], screenshots: [],
};
const logLines = [];
let context;
let expired = false;
let cleanupUnconfirmed = false;
let hardStop;
let scratch;
let extensionPath;
let fixtureUrl;
class Inconclusive extends Error {}
class ProductFailure extends Error {}
function errorText(error) { return String(error?.message ?? error).slice(0, 1800); }
function hash(value) { return createHash('sha256').update(value).digest('hex'); }
function log(message) {
  const line = `${new Date().toISOString()} ${message}`;
  logLines.push(line);
  console.log(line);
}
async function bounded(label, operation, milliseconds = OP_MS) {
  if (expired || Date.now() >= deadline) throw new Inconclusive(`Total deadline reached before ${label}`);
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Inconclusive(`Deadline exceeded: ${label}`)), Math.min(milliseconds, deadline - Date.now()));
      }),
    ]);
  } finally { clearTimeout(timer); }
}
async function persist() {
  receipt.finishedAt = new Date().toISOString();
  await writeFile(resolve(work, 'receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`);
  await writeFile(resolve(work, 'runtime.log'), `${logLines.join('\n')}\n`);
}
function stopAtDeadline(reason) {
  if (expired) return;
  expired = true;
  receipt.status = 'INCONCLUSIVE';
  receipt.fatalError = reason;
  log(reason);
  // Closing this owned context interrupts pending browser operations. The final
  // process deadline also bounds a hung browser close; no unrelated process is killed.
  if (!cleanupUnconfirmed) void context?.close().catch(() => {});
  hardStop = setTimeout(() => {
    receipt.finishedAt = new Date().toISOString();
    try {
      writeFileSync(resolve(work, 'receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`);
      writeFileSync(resolve(work, 'runtime.log'), `${logLines.join('\n')}\n`);
    } catch (error) { console.error(errorText(error)); }
    process.exit(2);
  }, 15_000);
}
const watchdog = setTimeout(() => stopAtDeadline('Total probe deadline reached; remaining work is INCONCLUSIVE.'), TOTAL_MS);
const onTerminate = () => stopAtDeadline('Received SIGTERM; remaining work is INCONCLUSIVE.');
const onInterrupt = () => stopAtDeadline('Received SIGINT; remaining work is INCONCLUSIVE.');
process.on('SIGTERM', onTerminate);
process.on('SIGINT', onInterrupt);

async function artifactHashes(directory, prefix = '') {
  const result = {};
  for (const item of (await readdir(resolve(directory, prefix), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.isSymbolicLink()) throw new Inconclusive(`Extension artifact contains a symlink: ${file}`);
    if (item.isDirectory()) Object.assign(result, await artifactHashes(directory, file));
    else if (item.isFile()) result[file] = hash(await readFile(resolve(directory, file)));
    else throw new Inconclusive(`Unsupported extension artifact: ${file}`);
  }
  return result;
}
function same(left, right) { return JSON.stringify(left) === JSON.stringify(right); }
function check(run, name, passed, details = {}) {
  run.checks.push({ name, passed, ...details });
  log(`${run.name}: ${passed ? 'PASS' : 'FAIL'} ${name}`);
  if (!passed) throw new ProductFailure(name);
}
async function productStep(label, operation) {
  try { return await bounded(label, operation); }
  catch (error) {
    if (error instanceof Inconclusive || error instanceof ProductFailure) throw error;
    if (context?.browser()?.isConnected() === false || /Protocol error|Connection closed|browser has been closed/i.test(errorText(error))) {
      throw new Inconclusive(`${label}: browser transport unavailable: ${errorText(error)}`);
    }
    throw new ProductFailure(`${label}: ${errorText(error)}`);
  }
}
function addEvent(run, type, details = {}) {
  if (run.events.length >= 250) { run.observationOverflow = true; return; }
  run.events.push({ at: new Date().toISOString(), phase: run.phase, type, ...details });
}
async function until(read, label, timeout = 10_000) {
  return bounded(label, async () => {
    const end = Date.now() + timeout;
    while (Date.now() < end && !expired) {
      const result = await read();
      if (result) return result;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Inconclusive(`Observation unavailable: ${label}`);
  }, timeout + 500);
}
async function sourceState(page) {
  return bounded('source state', () => page.evaluate(() => ({
    url: location.href, timeOrigin: performance.timeOrigin,
    properties: [...document.querySelectorAll('[data-clearview-id]')].map(element => ({
      id: element.getAttribute('data-clearview-id'), style: element.getAttribute('style'),
      ariaLabel: element.getAttribute('aria-label'), role: element.getAttribute('role'),
      tabIndex: element.getAttribute('tabindex'), alt: element.getAttribute('alt'),
      checked: element instanceof HTMLInputElement ? element.checked : null,
    })),
    checkboxes: [...document.querySelectorAll('input[type=checkbox]')].map(element => ({ checked: element.checked, defaultChecked: element.defaultChecked, disabled: element.disabled })),
    totals: [...document.querySelectorAll('[data-receipt-total] strong')].map(element => element.textContent),
    repairBadges: document.querySelectorAll('[data-clearview-badge]').length,
  })));
}
function sameSourceProperties(left, right) {
  return same(left.properties, right.properties) && same(left.checkboxes, right.checkboxes)
    && same(left.totals, right.totals) && left.repairBadges === right.repairBadges;
}
async function panelState(page) {
  if (!page || page.isClosed()) return { closed: true };
  try {
    return await bounded('inspector observation', () => page.evaluate(() => {
      const describe = selector => {
        const element = document.querySelector(selector);
        return element ? { text: element.textContent, disabled: Boolean(element.disabled), visible: element.getClientRects().length > 0 } : null;
      };
      let installedPackage;
      try {
        const manifest = chrome.runtime.getManifest();
        installedPackage = { version: manifest.version, versionName: manifest.version_name ?? null, extensionId: chrome.runtime.id };
      } catch (error) { installedPackage = { error: String(error.message) }; }
      return {
        closed: false, url: location.href, timeOrigin: performance.timeOrigin, title: document.title,
        installedPackage, scan: describe('.scan-button'), mutation: describe('.safe-button'),
        apply: describe('.apply-button'), errors: [...document.querySelectorAll('.error')].map(element => element.textContent),
        notices: [...document.querySelectorAll('[role=status]')].map(element => element.textContent?.slice(0, 1200)),
        totals: [...document.querySelectorAll('.totals strong')].map(element => element.textContent),
      };
    }), 5_000);
  } catch (error) { return { closed: page.isClosed(), unavailable: errorText(error), url: page.url() }; }
}
async function screenshot(run, page, label) {
  if (!page || page.isClosed() || run.screenshotCount >= 4 || expired) return;
  run.screenshotCount += 1;
  const path = resolve(work, `${run.name}-${label}.png`);
  try {
    await bounded('bounded evidence screenshot', () => page.screenshot({ path, fullPage: false, timeout: 5_000 }), 6_000);
    receipt.screenshots.push(relative(root, path).replaceAll('\\', '/'));
  } catch (error) { addEvent(run, 'screenshot-unavailable', { label, error: errorText(error) }); }
}
function watchPage(run, page) {
  page.on('pageerror', error => addEvent(run, 'pageerror', { url: page.url(), error: errorText(error) }));
  page.on('console', message => {
    if (message.type() === 'error') addEvent(run, 'console-error', { url: page.url(), error: message.text().slice(0, 1800) });
  });
  page.on('close', () => addEvent(run, 'page-closed', { url: page.url() }));
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame()) addEvent(run, 'page-navigated', { url: frame.url() });
  });
}
const boundPages = new WeakSet();
async function instrumentInspector(run, page) {
  if (!boundPages.has(page)) {
    await bounded('install transport observer binding', () => page.exposeBinding('__clearviewReloadObserve', (_source, entry) => {
      if (run.transport.length >= 100) { run.observationOverflow = true; return; }
      for (const item of [entry.request, entry.response]) {
        if (!item) continue;
        for (const key of ['documentToken', 'reportId']) {
          item[`${key}Hash`] = typeof item[key] === 'string' ? hash(item[key]) : null;
          delete item[key];
        }
      }
      run.transport.push({ at: new Date().toISOString(), phase: run.phase, ...entry });
    }));
    boundPages.add(page);
  }
  return bounded('install pass-through transport observer', () => page.evaluate(() => {
    if (globalThis.__clearviewReloadProbe) return globalThis.__clearviewReloadProbe.realmId;
    const state = { realmId: crypto.randomUUID(), calls: [] };
    const original = chrome.tabs.sendMessage.bind(chrome.tabs);
    const emit = entry => { void globalThis.__clearviewReloadObserve({ realmId: state.realmId, ...entry }).catch(() => {}); };
    chrome.tabs.sendMessage = async (...args) => {
      const request = args[1];
      const call = { sequence: state.calls.length + 1, tabId: args[0], action: request?.action, completed: false };
      state.calls.push(call);
      emit({ kind: 'request', ...call, request: { source: request?.source, documentToken: request?.documentToken, reportId: request?.reportId, findingIds: request?.findingIds } });
      try {
        // Observe only: one original dispatch, no retry and no substituted response.
        const response = await original(...args);
        call.completed = true;
        emit({ kind: 'response', ...call, response: {
          ok: response?.ok, documentToken: response?.documentToken, reportId: response?.reportId,
          url: response?.url, code: response?.code, error: response?.error, operation: response?.operation,
          safeModeActive: response?.report?.safeModeActive, repairState: response?.report?.repairState,
          findingCount: response?.report?.findings?.length, commitmentCount: response?.report?.financialCommitments?.length,
          selectedMonthlyOptionIds: response?.selectedMonthlyOptionIds, removedMonthlyOptionIds: response?.removedMonthlyOptionIds,
        } });
        return response;
      } catch (error) {
        call.completed = true;
        emit({ kind: 'transport-error', ...call, error: String(error.message) });
        throw error;
      }
    };
    globalThis.__clearviewReloadProbe = state;
    return state.realmId;
  }));
}
async function installFallbackControl(run, worker, generation) {
  const result = await bounded('install disclosed sidePanel failure', () => worker.evaluate(() => {
    if (typeof chrome.sidePanel?.open !== 'function') throw new Error('sidePanel.open API is unavailable for the disclosed fixture control');
    if (globalThis.__clearviewReloadSidePanel) throw new Error('Fixture control was already installed on this worker');
    globalThis.__clearviewReloadSidePanel = { original: chrome.sidePanel.open, attempts: 0 };
    chrome.sidePanel.open = async () => {
      globalThis.__clearviewReloadSidePanel.attempts += 1;
      throw new Error('SIMULATED TEST CAPABILITY FAILURE: side panel unavailable for reload probe');
    };
    return { extensionId: chrome.runtime.id, version: chrome.runtime.getManifest().version, versionName: chrome.runtime.getManifest().version_name ?? null };
  }));
  addEvent(run, 'sidePanel-fixture-installed', { generation, installedPackage: result });
  return result;
}
async function toolbar(run, session, source, extensionId, worker) {
  await bounded('bring owned source forward', () => source.bringToFront());
  const targets = (await bounded('get real toolbar target', () => session.send('Target.getTargets', { filter: [{ type: 'tab', exclude: false }, { exclude: true }] }))).targetInfos;
  const matches = targets.filter(target => target.url === fixtureUrl);
  if (matches.length !== 1) throw new Inconclusive(`Expected one owned source tab target, got ${matches.length}`);
  const before = await bounded('read fixture attempt count', () => worker.evaluate(() => globalThis.__clearviewReloadSidePanel?.attempts));
  await bounded('real Extensions.triggerAction', () => session.send('Extensions.triggerAction', { id: extensionId, targetId: matches[0].targetId }));
  addEvent(run, 'real-toolbar-action', { extensionId, sourceTargetId: matches[0].targetId });
  await until(async () => (await worker.evaluate(() => globalThis.__clearviewReloadSidePanel?.attempts)) === before + 1, 'observed side-panel rejection');
  const pages = await until(() => {
    const matching = context.pages().filter(page => !page.isClosed() && page.url().startsWith(`chrome-extension://${extensionId}/index.html?targetTabId=`));
    return matching.length ? matching : null;
  }, 'real fallback inspector tab');
  if (pages.length !== 1) throw new Inconclusive(`Expected one owned fallback inspector, got ${pages.length}`);
  const page = pages[0];
  const tabId = Number(new URL(page.url()).searchParams.get('targetTabId'));
  const tab = await bounded('real inspector source binding', () => worker.evaluate(id => chrome.tabs.get(id), tabId));
  if (!Number.isSafeInteger(tabId) || tab.url !== fixtureUrl) throw new Inconclusive('Fallback inspector is not bound to the owned source tab');
  if (run.sourceTabId !== undefined && run.sourceTabId !== tabId) throw new Inconclusive('The preserved source tab identity changed');
  run.sourceTabId = tabId;
  await bounded('bring actual inspector forward', () => page.bringToFront());
  return page;
}
async function diagnoseMissingWorker(run, session, source, inspector, extensionId, oldWorker) {
  run.phase = 'reload-handle-observation-diagnostic';
  const prefix = `chrome-extension://${extensionId}/`;
  const sourceTargetId = run.events.find(event => event.type === 'real-toolbar-action')?.sourceTargetId;
  const diagnostic = {
    status: 'INCONCLUSIVE', wakeCalls: 0, observationWindowMs: 8_000, workerHandleEvents: [],
    sourceTargetId, fallbackControl: 'No new sidePanel fixture is installed for or after this diagnostic gesture.',
    limitation: 'A Playwright Worker close event proves handle closure, not worker-target destruction.',
  };
  run.reloadDiagnostic = diagnostic;
  const handleIds = new Map([[oldWorker, 'original-handle']]);
  const describeHandle = worker => {
    if (!handleIds.has(worker)) handleIds.set(worker, `observed-handle-${handleIds.size}`);
    return { handleId: handleIds.get(worker), url: worker.url(), isOriginalHandle: worker === oldWorker };
  };
  async function snapshot() {
    const reads = await Promise.allSettled([
      bounded('diagnostic unpacked-extension inventory', () => session.send('Extensions.getExtensions'), 5_000),
      bounded('diagnostic actual target inventory', () => session.send('Target.getTargets', { filter: [{ exclude: false }] }), 5_000),
      bounded('diagnostic preserved source state', () => sourceState(source), 6_000),
      panelState(inspector),
    ]);
    const value = index => reads[index].status === 'fulfilled' ? reads[index].value : { unavailable: errorText(reads[index].reason) };
    const extensionInventory = value(0);
    const targetInventory = value(1);
    const extensions = extensionInventory.extensions?.filter(item => item.id === extensionId || (typeof item.path === 'string' && resolve(item.path) === extensionPath));
    const targets = targetInventory.targetInfos?.filter(target => target.url.startsWith(prefix) || target.url === fixtureUrl || target.targetId === sourceTargetId);
    return {
      at: new Date().toISOString(), extensions: extensions ?? extensionInventory,
      targets: targets ?? targetInventory, source: value(2), oldInspector: value(3),
      workerHandles: context.serviceWorkers().filter(worker => worker.url().startsWith(prefix)).map(describeHandle),
      pages: context.pages().filter(page => page === source || page.url().startsWith(prefix)).map(page => ({ url: page.url(), closed: page.isClosed(), isOriginalSource: page === source, isOriginalInspector: page === inspector })),
      oldTargetDestructionObserved: run.events.some(event => event.type === 'cdp-target-destroyed' && event.targetId === run.reload.oldTargetId),
    };
  }
  diagnostic.beforeWake = await snapshot();
  const identified = Array.isArray(diagnostic.beforeWake.extensions) && diagnostic.beforeWake.extensions
    .filter(item => item.id === extensionId && typeof item.path === 'string' && resolve(item.path) === extensionPath && item.enabled === true);
  const sourceTargets = Array.isArray(diagnostic.beforeWake.targets) && diagnostic.beforeWake.targets
    .filter(target => target.targetId === sourceTargetId && target.type === 'tab' && target.url === fixtureUrl);
  diagnostic.wakeEligibility = {
    copiedExtensionIdentifiedAndEnabled: Boolean(identified && identified.length === 1),
    originalSourceTargetPresent: Boolean(sourceTargets && sourceTargets.length === 1),
    sourceDocumentPreserved: !source.isClosed() && diagnostic.beforeWake.source.url === fixtureUrl
      && diagnostic.beforeWake.source.timeOrigin === run.beforeReloadSource.timeOrigin,
  };
  if (!Object.values(diagnostic.wakeEligibility).every(Boolean)) {
    diagnostic.wakeSkipped = 'Extension enabled/path/ID or preserved source identity could not be established.';
    return;
  }
  const onWorker = worker => {
    if (!worker.url().startsWith(prefix)) return;
    if (diagnostic.workerHandleEvents.length >= 25) { diagnostic.workerHandleEventsTruncated = true; return; }
    const observation = { at: new Date().toISOString(), ...describeHandle(worker) };
    diagnostic.workerHandleEvents.push(observation);
    addEvent(run, 'diagnostic-worker-handle-observed', observation);
  };
  context.on('serviceworker', onWorker);
  try {
    await bounded('bring preserved source forward for diagnostic gesture', () => source.bringToFront(), 5_000);
    diagnostic.wakeCalls += 1;
    // Raw gesture: no worker evaluation, fallback fixture, Scan, or mutation.
    // A worker appearing now does not turn this diagnostic branch into a pass.
    try {
      await bounded('one raw diagnostic Extensions.triggerAction', () => session.send('Extensions.triggerAction', { id: extensionId, targetId: sourceTargetId }), 5_000);
      diagnostic.wakeResult = 'command-returned';
    } catch (error) { diagnostic.wakeResult = 'command-rejected-or-deadline'; diagnostic.wakeError = errorText(error); }
    addEvent(run, 'diagnostic-raw-toolbar-action', { extensionId, sourceTargetId, outcome: diagnostic.wakeResult });
    await bounded('bounded diagnostic evidence window', () => new Promise(resolve => setTimeout(resolve, diagnostic.observationWindowMs)), 8_500);
  } catch (error) { diagnostic.observationError = errorText(error); }
  finally { context.off('serviceworker', onWorker); }
  diagnostic.afterWake = await snapshot();
  diagnostic.afterWakeInspectors = await Promise.all(context.pages().filter(page => page.url().startsWith(`${prefix}index.html`)).slice(0, 3).map(panelState));
  await screenshot(run, source, 'reload-diagnostic-source');
}
async function scanOnce(run, page, phase) {
  run.phase = phase;
  const before = await panelState(page);
  const result = { before, clickAttempted: false, beforeTransportCount: run.transport.length };
  if (!before.scan?.visible || before.scan.disabled) {
    result.outcome = 'scan-unavailable';
    result.after = before;
    return result;
  }
  const count = await bounded('read pass-through call count', () => page.evaluate(() => globalThis.__clearviewReloadProbe?.calls.length ?? 0));
  try {
    result.clickAttempted = true;
    await bounded('one explicit Scan click', () => page.locator('.scan-button').first().click());
    await bounded('one Scan completion observation', () => page.waitForFunction(previous => {
      const button = document.querySelector('.scan-button');
      const error = document.querySelector('.error');
      const calls = globalThis.__clearviewReloadProbe?.calls ?? [];
      return button && !button.disabled && (Boolean(error?.textContent) || calls.slice(previous).some(call => call.completed));
    }, count, { timeout: 20_000 }));
    // Flush the observer binding before reading its real response summary.
    await bounded('transport observation barrier', () => page.evaluate(() => globalThis.__clearviewReloadObserve({ kind: 'barrier' })));
    result.outcome = 'completed';
  } catch (error) { result.outcome = 'unavailable-or-deadline'; result.error = errorText(error); }
  result.after = await panelState(page);
  result.requests = run.transport.slice(result.beforeTransportCount).filter(entry => entry.action === 'scan');
  result.response = result.requests.findLast(entry => entry.kind === 'response')?.response ?? null;
  result.success = result.response?.ok === true && result.after.errors?.length === 0 && result.after.scan?.disabled === false;
  return result;
}
function requireBoundReport(run, scan, phase) {
  const requests = scan.requests?.filter(entry => entry.kind === 'request') ?? [];
  check(run, `${phase}: one real Scan returns a bound report`, scan.clickAttempted && scan.success
    && requests.length === 1 && requests[0].tabId === run.sourceTabId
    && requests[0].request?.source === 'clearview-panel' && scan.response.url === fixtureUrl
    && Boolean(scan.response.documentTokenHash) && Boolean(scan.response.reportIdHash)
    && scan.response.findingCount > 0 && scan.response.commitmentCount > 0,
  { requestCount: requests.length, response: scan.response, scanOutcome: scan.outcome, error: scan.error ?? null });
  run.currentAuthority = { documentTokenHash: scan.response.documentTokenHash, reportIdHash: scan.response.reportIdHash };
}
async function reviewDefault(run, page) {
  await productStep('open review', () => page.locator('.safe-button').click());
  await productStep('review appears', () => expect(page.locator('#change-review')).toBeVisible({ timeout: 10_000 }));
  const choices = await bounded('read actual financial review choice', () => page.locator('[data-rule="DP-001"] input').evaluateAll(elements => elements.map(element => ({ checked: element.checked, disabled: element.disabled }))));
  check(run, 'Financial removal starts unchecked', choices.length > 0 && choices.every(choice => !choice.checked), { choices });
}
async function applyDefault(run, page, source) {
  const cursor = run.transport.length;
  await productStep('apply the default nonfinancial selection', () => page.locator('.apply-button').click());
  await productStep('confirmed Apply state', () => expect(page.locator('.safe-button')).toHaveText('Restore Original Page', { timeout: 18_000 }));
  await bounded('Apply observation barrier', () => page.evaluate(() => globalThis.__clearviewReloadObserve({ kind: 'barrier' })));
  const events = run.transport.slice(cursor).filter(entry => entry.action === 'apply');
  const request = events.find(entry => entry.kind === 'request');
  const response = events.findLast(entry => entry.kind === 'response')?.response;
  const state = await sourceState(source);
  const panel = await panelState(page);
  check(run, 'Apply uses the just-reviewed document and report identities', request?.tabId === run.sourceTabId
    && request.request.documentTokenHash === run.currentAuthority.documentTokenHash
    && request.request.reportIdHash === run.currentAuthority.reportIdHash
    && response?.documentTokenHash === run.currentAuthority.documentTokenHash && response.url === fixtureUrl);
  check(run, 'Default Apply confirms actual nonfinancial repairs and preserves the monthly choice',
    events.filter(entry => entry.kind === 'request').length === 1 && response?.ok === true
    && response.operation?.action === 'apply' && response.operation.applied > 0
    && response.removedMonthlyOptionIds?.length === 0 && state.checkboxes.length === 1 && state.checkboxes[0].checked
    && same(state.totals, ['$334.00', '$29.99/mo']) && panel.errors?.length === 0,
  { operation: response?.operation, totals: state.totals, panelErrors: panel.errors });
  run.currentAuthority = { documentTokenHash: response.documentTokenHash, reportIdHash: response.reportIdHash };
  return state;
}

async function runCase(name, repairFirst) {
  const run = { name, repairFirst, status: 'RUNNING', phase: 'setup', checks: [], events: [], transport: [], screenshotCount: 0, reloadCalls: 0 };
  receipt.cases.push(run);
  let inspector;
  let source;
  let worker;
  let session;
  try {
    run.configuredLaunch = {
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--enable-unsafe-extension-debugging', '--remote-debugging-port=0'],
    };
    context = await bounded('launch isolated CI Chromium', () => chromium.launchPersistentContext(join(scratch, `profile-${name}`), {
      channel: 'chromium', headless: true, timeout: 30_000, viewport: { width: 1280, height: 900 },
      ...run.configuredLaunch,
    }), 32_000);
    context.setDefaultTimeout(OP_MS);
    context.setDefaultNavigationTimeout(OP_MS);
    context.on('page', page => watchPage(run, page));
    for (const page of context.pages()) watchPage(run, page);
    session = await bounded('browser CDP session', () => context.browser().newBrowserCDPSession());
    run.browser = await bounded('browser version', () => session.send('Browser.getVersion'));
    try {
      run.observedBrowserCommandLine = await bounded('optional actual browser command line', () => session.send('Browser.getBrowserCommandLine'), 5_000);
    } catch (error) { run.observedBrowserCommandLine = { unavailable: errorText(error) }; }
    run.initialUnpackedLoad = { command: 'Extensions.loadUnpacked', calls: 0, parameters: { path: extensionPath } };
    try {
      // Initial installation only. Never load or enable again after runtime.reload.
      run.initialUnpackedLoad.returnValue = await bounded('one initial unpacked installation', () => {
        run.initialUnpackedLoad.calls += 1;
        addEvent(run, 'initial-unpacked-load-call', { path: extensionPath });
        return session.send('Extensions.loadUnpacked', { path: extensionPath });
      });
      addEvent(run, 'initial-unpacked-load-return', { returnValue: run.initialUnpackedLoad.returnValue });
    } catch (error) {
      run.initialUnpackedLoad.error = errorText(error);
      throw new Inconclusive(`Initial Extensions.loadUnpacked failed: ${errorText(error)}`);
    }
    const loadedId = run.initialUnpackedLoad.returnValue?.id;
    if (typeof loadedId !== 'string' || !loadedId) throw new Inconclusive('Initial Extensions.loadUnpacked did not return an extension ID');
    const extensions = (await bounded('Extensions capability', () => session.send('Extensions.getExtensions'))).extensions;
    run.initialUnpackedLoad.verifiedInventory = extensions.filter(item => item.id === loadedId || (typeof item.path === 'string' && resolve(item.path) === extensionPath));
    const [extension] = run.initialUnpackedLoad.verifiedInventory;
    if (run.initialUnpackedLoad.verifiedInventory.length !== 1 || extension?.id !== loadedId || typeof extension.path !== 'string'
      || resolve(extension.path) !== extensionPath || extension.enabled !== true) {
      throw new Inconclusive('Extensions.getExtensions did not confirm the returned ID, exact copied path, and enabled:true');
    }
    run.extensionId = extension.id;
    const prefix = `chrome-extension://${extension.id}/`;
    const isOurWorker = candidate => candidate.url().startsWith(prefix);
    worker = context.serviceWorkers().find(isOurWorker)
      ?? await bounded('initial extension worker', () => context.waitForEvent('serviceworker', { predicate: isOurWorker, timeout: 15_000 }));
    session.on('Target.targetCreated', event => {
      if (event.targetInfo.url.startsWith(prefix)) addEvent(run, 'cdp-target-created', { targetId: event.targetInfo.targetId, targetType: event.targetInfo.type, url: event.targetInfo.url });
    });
    session.on('Target.targetDestroyed', event => addEvent(run, 'cdp-target-destroyed', { targetId: event.targetId }));
    await bounded('target lifecycle observation', () => session.send('Target.setDiscoverTargets', { discover: true }));
    run.initialPackage = await installFallbackControl(run, worker, 'initial');
    source = context.pages()[0] ?? await bounded('owned source page', () => context.newPage());
    const response = await bounded('load owned medical fixture', () => source.goto(fixtureUrl));
    if (response?.status() !== 200) throw new Inconclusive(`Owned medical fixture did not return HTTP 200: ${response?.status()}`);
    await bounded('fixture readiness', () => source.locator('input[type=checkbox]').waitFor());
    const fixture = await sourceState(source);
    if (fixture.url !== fixtureUrl || fixture.checkboxes.length !== 1 || !fixture.checkboxes[0].checked || !same(fixture.totals, ['$334.00', '$29.99/mo'])) {
      throw new Inconclusive('The served page is not the expected untouched medical fixture');
    }
    inspector = await toolbar(run, session, source, extension.id, worker);
    await bounded('initial Scan ready', () => expect(inspector.locator('.scan-button').first()).toBeEnabled({ timeout: 10_000 }));
    await instrumentInspector(run, inspector);
    run.initialScan = await scanOnce(run, inspector, 'initial-scan');
    requireBoundReport(run, run.initialScan, 'Initial session');
    run.originalSource = await sourceState(source);
    await reviewDefault(run, inspector);
    check(run, 'Review alone leaves source properties unchanged', sameSourceProperties(run.originalSource, await sourceState(source)));
    if (repairFirst) {
      run.phase = 'initial-default-apply';
      run.initialApplied = await applyDefault(run, inspector, source);
      check(run, 'Applied source properties differ from their original values', !sameSourceProperties(run.originalSource, run.initialApplied));
    }
    run.beforeReloadSource = await sourceState(source);
    run.beforeReloadInspector = await panelState(inspector);
    await screenshot(run, inspector, 'before-reload');
    const oldInspector = inspector;
    const oldWorker = worker;
    const oldTargets = (await bounded('old worker target identity', () => session.send('Target.getTargets'))).targetInfos
      .filter(target => target.type === 'service_worker' && target.url.startsWith(prefix));
    if (oldTargets.length !== 1) throw new Inconclusive(`Expected one old extension worker target, got ${oldTargets.length}`);
    run.phase = 'single-runtime-reload';
    run.reload = { oldTargetId: oldTargets[0].targetId, oldWorkerUrl: oldWorker.url() };
    // Both observers exist before the one reload call. Their rejection handlers
    // are attached immediately because worker evaluation can disconnect first.
    const closed = oldWorker.waitForEvent('close', { timeout: 15_000 }).then(() => {
      addEvent(run, 'old-worker-handle-closed'); return { observed: true };
    }, error => ({ observed: false, error: errorText(error) }));
    const replacement = context.waitForEvent('serviceworker', { predicate: candidate => candidate !== oldWorker && isOurWorker(candidate), timeout: 15_000 })
      .then(value => { addEvent(run, 'replacement-worker-handle-observed', { url: value.url() }); return { worker: value }; }, error => ({ error: errorText(error) }));
    run.reloadCalls += 1;
    try {
      await bounded('single runtime.reload trigger', () => oldWorker.evaluate(() => chrome.runtime.reload()), 5_000);
      run.reload.trigger = 'evaluation-returned';
    } catch (error) { run.reload.trigger = 'evaluation-disconnected-or-rejected'; run.reload.triggerError = errorText(error); }
    const [closeResult, newResult] = await bounded('old handle closure and replacement-handle observations', () => Promise.all([closed, replacement]), 17_000)
      .catch(error => [{ observed: false, error: errorText(error) }, { error: errorText(error) }]);
    run.reload.oldWorkerHandleClose = closeResult;
    if (!closeResult.observed || !newResult.worker) {
      run.reload.replacementHandleObservationError = newResult.error ?? null;
      await diagnoseMissingWorker(run, session, source, inspector, extension.id, oldWorker);
      throw new Inconclusive(`Playwright worker-handle lifecycle evidence is incomplete; diagnostic branch remains INCONCLUSIVE: ${closeResult.error ?? ''} ${newResult.error ?? ''}`);
    }
    worker = newResult.worker;
    const newTargets = (await bounded('replacement target identity', () => session.send('Target.getTargets'))).targetInfos
      .filter(target => target.type === 'service_worker' && target.url.startsWith(prefix));
    const newTarget = newTargets.find(target => target.targetId !== run.reload.oldTargetId);
    if (newTargets.length !== 1 || !newTarget || newTargets.some(target => target.targetId === run.reload.oldTargetId)) throw new Inconclusive('Distinct replacement extension target identity was not established');
    run.reload.newTargetId = newTarget.targetId;
    run.reload.newWorkerUrl = worker.url();
    await until(() => run.events.some(event => event.type === 'cdp-target-destroyed' && event.targetId === run.reload.oldTargetId)
      && run.events.some(event => event.type === 'cdp-target-created' && event.targetId === run.reload.newTargetId), 'CDP old-target destruction and replacement creation', 3_000);
    run.afterReloadSource = await sourceState(source);
    if (run.afterReloadSource.timeOrigin !== run.beforeReloadSource.timeOrigin) throw new Inconclusive('Source document did not survive reload; pre-refresh evidence is invalid');
    run.oldInspectorAfterReload = await panelState(oldInspector);
    run.oldInspectorLifecycle = run.oldInspectorAfterReload.closed ? 'closed'
      : run.oldInspectorAfterReload.timeOrigin === run.beforeReloadInspector.timeOrigin ? 'retained-document'
        : run.oldInspectorAfterReload.timeOrigin ? 'reloaded-document' : 'unavailable';
    run.replacementPackage = await installFallbackControl(run, worker, 'replacement');
    if (run.replacementPackage.extensionId !== extension.id) throw new Inconclusive('Replacement worker has an unexpected extension ID');
    run.phase = 'reopen-before-source-refresh';
    inspector = await toolbar(run, session, source, extension.id, worker);
    try {
      await bounded('observe pre-refresh Scan readiness', () => expect(inspector.locator('.scan-button').first()).toBeEnabled({ timeout: 8_000 }), 9_000);
    } catch (error) { run.preRefreshReadinessError = errorText(error); }
    run.reopenedInspector = { samePageObject: inspector === oldInspector, state: await panelState(inspector) };
    try { await instrumentInspector(run, inspector); }
    catch (error) { run.preRefreshObserverError = errorText(error); }
    run.preRefreshScan = await scanOnce(run, inspector, 'scan-before-source-refresh');
    run.beforeRefreshSource = await sourceState(source);
    if (run.beforeRefreshSource.timeOrigin !== run.beforeReloadSource.timeOrigin) throw new Inconclusive('The initial source document changed before the deliberate refresh');
    run.preRefreshObservation = {
      sourceDocumentPreserved: true,
      sourcePropertiesRetained: sameSourceProperties(run.beforeReloadSource, run.beforeRefreshSource),
      responderTokenMatchesInitial: run.preRefreshScan.response?.documentTokenHash ? run.preRefreshScan.response.documentTokenHash === run.initialScan.response.documentTokenHash : null,
      earlierRepairSession: !repairFirst ? 'not-applicable'
        : run.preRefreshScan.response?.ok && run.preRefreshScan.response.safeModeActive === false ? 'unavailable-documented-limitation'
          : run.preRefreshScan.response?.safeModeActive === true ? 'reported-active-not-restored-by-this-probe' : 'unconfirmed-no-successful-response',
      mutationAttempted: false,
    };
    await screenshot(run, inspector, 'before-source-refresh');

    run.phase = 'documented-recovery';
    // Closing and reopening is an explicit user recovery step, not an injected
    // guard reset or a second extension reload. The source tab stays the same.
    for (const page of context.pages().filter(page => page.url().startsWith(`${prefix}index.html`))) {
      await bounded('close owned old inspector for documented recovery', () => page.close());
    }
    await bounded('one deliberate source refresh', () => source.reload());
    await bounded('refreshed fixture readiness', () => source.locator('input[type=checkbox]').waitFor());
    run.refreshedSource = await sourceState(source);
    check(run, 'Documented refresh creates a new source document with the original financial choice',
      run.refreshedSource.timeOrigin !== run.beforeRefreshSource.timeOrigin && run.refreshedSource.url === fixtureUrl
      && run.refreshedSource.checkboxes.length === 1 && run.refreshedSource.checkboxes[0].checked
      && same(run.refreshedSource.totals, ['$334.00', '$29.99/mo']));
    inspector = await toolbar(run, session, source, extension.id, worker);
    await productStep('fresh inspector Scan ready', () => expect(inspector.locator('.scan-button').first()).toBeEnabled({ timeout: 10_000 }));
    await instrumentInspector(run, inspector);
    run.recoveryScan = await scanOnce(run, inspector, 'recovery-fresh-scan');
    requireBoundReport(run, run.recoveryScan, 'Recovered session');
    check(run, 'Fresh report has a new document token and report identity',
      run.recoveryScan.response.documentTokenHash !== run.initialScan.response.documentTokenHash
      && run.recoveryScan.response.reportIdHash !== run.initialScan.response.reportIdHash
      && (!run.preRefreshScan.response?.ok || run.recoveryScan.response.documentTokenHash !== run.preRefreshScan.response.documentTokenHash));
    run.recoveryOriginal = await sourceState(source);
    await reviewDefault(run, inspector);
    check(run, 'Recovered review leaves actual source properties unchanged', sameSourceProperties(run.recoveryOriginal, await sourceState(source)));
    run.phase = 'recovery-default-apply';
    run.recoveryApplied = await applyDefault(run, inspector, source);
    check(run, 'New session really changes source properties', !sameSourceProperties(run.recoveryOriginal, run.recoveryApplied));
    await screenshot(run, inspector, 'recovery-applied');
    run.phase = 'recovery-restore';
    const restoreCursor = run.transport.length;
    await productStep('Restore new-session changes', () => inspector.locator('.safe-button').click());
    await productStep('confirmed Restore state', () => expect(inspector.locator('.safe-button')).toHaveText('Review Suggested Changes', { timeout: 18_000 }));
    await bounded('Restore observation barrier', () => inspector.evaluate(() => globalThis.__clearviewReloadObserve({ kind: 'barrier' })));
    const restoreEvents = run.transport.slice(restoreCursor).filter(entry => entry.action === 'revert');
    const restoreRequest = restoreEvents.find(entry => entry.kind === 'request');
    const restored = restoreEvents.findLast(entry => entry.kind === 'response')?.response;
    run.recoveryRestored = await sourceState(source);
    run.recoveryFinalInspector = await panelState(inspector);
    check(run, 'Restore uses the new-session repair authority', restoreRequest?.tabId === run.sourceTabId
      && restoreRequest.request.documentTokenHash === run.currentAuthority.documentTokenHash
      && restoreRequest.request.reportIdHash === run.currentAuthority.reportIdHash
      && restored?.documentTokenHash === run.currentAuthority.documentTokenHash && restored.url === fixtureUrl);
    check(run, 'Restore confirms reversion in the new session', restoreEvents.filter(entry => entry.kind === 'request').length === 1
      && restored?.ok === true && restored.operation?.action === 'revert' && restored.operation.restored > 0
      && restored.operation.conflicted === 0 && restored.operation.detached === 0 && run.recoveryFinalInspector.errors?.length === 0,
    { operation: restored?.operation, panelErrors: run.recoveryFinalInspector.errors });
    check(run, 'New-session Restore returns original source properties and checkbox state',
      sameSourceProperties(run.recoveryOriginal, run.recoveryRestored)
      && run.recoveryOriginal.timeOrigin === run.recoveryRestored.timeOrigin, { comparedTargets: run.recoveryOriginal.properties.length });
    check(run, 'Exactly one deliberate extension reload was used', run.reloadCalls === 1);
    if (run.observationOverflow) throw new Inconclusive('Observation capacity exceeded; receipt is incomplete');
    run.status = 'PASS';
  } catch (error) {
    run.status = error instanceof ProductFailure ? 'FAIL' : 'INCONCLUSIVE';
    run.error = { phase: run.phase, name: error.name, message: errorText(error), stack: String(error.stack ?? '').slice(0, 5000) };
    log(`${name}: ${run.status} ${run.error.message}`);
    run.failureInspector = await panelState(inspector);
    await screenshot(run, inspector, 'failure');
  } finally {
    run.phase = 'cleanup';
    if (context) {
      // No deletion: this context owns only its generated CI profile. Browser
      // close also detaches CDP and destroys the sidePanel fixture wrapper.
      const closing = context.close();
      let closeTimer;
      try {
        await Promise.race([closing, new Promise((_, reject) => { closeTimer = setTimeout(() => reject(new Inconclusive('Owned browser close exceeded 10 seconds')), 10_000); })]);
      } catch (error) {
        run.cleanupError = errorText(error);
        run.status = 'INCONCLUSIVE';
        cleanupUnconfirmed = true;
        stopAtDeadline('Owned browser cleanup failed; no subsequent case will launch.');
      } finally { clearTimeout(closeTimer); }
      if (!cleanupUnconfirmed) context = undefined;
    }
    run.finishedAt = new Date().toISOString();
    await persist();
  }
}

try {
  await mkdir(work, { recursive: true });
  if (process.env.CI !== 'true' || process.env.GITHUB_ACTIONS !== 'true') throw new Inconclusive('Refusing browser launch: this probe requires CI=true and GITHUB_ACTIONS=true in remote GitHub CI.');
  const base = new URL(process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173');
  if (base.origin !== 'http://127.0.0.1:4173' || base.pathname !== '/' || base.search || base.hash || base.username || base.password) {
    throw new Inconclusive('E2E_BASE_URL must be the owned http://127.0.0.1:4173 fixture origin.');
  }
  fixtureUrl = new URL('/?standalone=medical', base).href;
  receipt.fixtureUrl = fixtureUrl;
  receipt.originalArtifactHashes = await bounded('hash original built extension', () => artifactHashes(originalExtension));
  if (!['manifest.json', 'background.js', 'contentScript.js', 'index.html'].every(file => receipt.originalArtifactHashes[file])) throw new Inconclusive('The original built extension is incomplete.');
  scratch = await mkdtemp(join(tmpdir(), 'clearview-extension-reload-'));
  extensionPath = join(scratch, 'stable-extension');
  await bounded('copy exact built extension', () => cp(originalExtension, extensionPath, { recursive: true, errorOnExist: true, force: false, dereference: false }));
  receipt.copyArtifactHashes = await bounded('hash extension copy', () => artifactHashes(extensionPath));
  if (!same(receipt.originalArtifactHashes, receipt.copyArtifactHashes)) throw new Inconclusive('The stable extension copy differs from original dist.');
  receipt.stableExtensionPath = extensionPath;
  for (const [name, repairFirst] of [['no-repair', false], ['default-repair', true]]) {
    if (expired) break;
    await runCase(name, repairFirst);
  }
  receipt.finalOriginalArtifactHashes = await bounded('verify original dist remains unchanged', () => artifactHashes(originalExtension));
  receipt.finalCopyArtifactHashes = await bounded('verify same-build copied assets remain unchanged', () => artifactHashes(extensionPath));
  receipt.artifactsUnchanged = same(receipt.originalArtifactHashes, receipt.finalOriginalArtifactHashes)
    && same(receipt.copyArtifactHashes, receipt.finalCopyArtifactHashes);
  if (!receipt.artifactsUnchanged) throw new Inconclusive('Built extension assets changed during the same-build probe.');
  receipt.status = receipt.cases.some(run => run.status === 'FAIL') ? 'FAIL'
    : receipt.cases.length !== 2 || receipt.cases.some(run => run.status !== 'PASS') ? 'INCONCLUSIVE' : 'PASS';
} catch (error) {
  receipt.status = 'INCONCLUSIVE';
  receipt.fatalError = errorText(error);
  log(`INCONCLUSIVE ${receipt.fatalError}`);
} finally {
  if (expired) receipt.status = 'INCONCLUSIVE';
  await persist().catch(error => { receipt.status = 'INCONCLUSIVE'; console.error(errorText(error)); });
  clearTimeout(watchdog);
  if (!cleanupUnconfirmed) clearTimeout(hardStop);
  process.off('SIGTERM', onTerminate);
  process.off('SIGINT', onInterrupt);
  process.exitCode = receipt.status === 'PASS' ? 0 : receipt.status === 'FAIL' ? 1 : 2;
  console.log(JSON.stringify({ status: receipt.status, cases: receipt.cases.map(run => ({ name: run.name, status: run.status })), receipt: resolve(work, 'receipt.json') }, null, 2));
}
