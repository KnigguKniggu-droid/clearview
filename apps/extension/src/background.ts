const OPEN_TIMEOUT_MS = 5000;
const STATUS_TIMEOUT_MS = 1500;

class OpeningTimeoutError extends Error {
  constructor() { super('The browser did not answer the opening request before its deadline.'); }
}
class SupersededAttemptError extends Error {}
class InspectorRevealError extends Error {}

interface OpeningAttempt { tabId: number; pending: boolean; sourceWindowId?: number; revealTarget?: number; revealWindowId?: number; revealCancelled?: boolean }
const attempts = new Map<number, OpeningAttempt>();
const isCurrent = (attempt: OpeningAttempt): boolean => attempts.get(attempt.tabId) === attempt;
function assertCurrent(attempt: OpeningAttempt): void {
  if (!isCurrent(attempt)) throw new SupersededAttemptError();
}

// A deadline stops controller continuations, not the browser operation itself.
// Already-sent opening/status requests can still take effect after this rejects.
function withDeadline<T>(operation: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      reject(new OpeningTimeoutError());
    }, milliseconds);
    operation.then(value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    }, error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
  });
}

async function currentRequest<T>(attempt: OpeningAttempt, operation: Promise<T>, milliseconds = OPEN_TIMEOUT_MS): Promise<T> {
  try {
    const result = await withDeadline(operation, milliseconds);
    assertCurrent(attempt);
    return result;
  } catch (error) {
    assertCurrent(attempt);
    throw error;
  }
}

async function configurePanel(): Promise<void> {
  if (!chrome.sidePanel?.setPanelBehavior) return;
  try {
    // Route the toolbar gesture through onClicked so activeTab is granted before the panel scans.
    await withDeadline(chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }), STATUS_TIMEOUT_MS);
  } catch (error) {
    console.error('ClearView could not configure its side panel:', error);
  }
}

const inspectorTabs = new Map<number, Promise<number>>();

async function writeToolbarStatus(attempt: OpeningAttempt, operation: () => Promise<void>, description: string): Promise<void> {
  if (!isCurrent(attempt)) return;
  try {
    await withDeadline(operation(), STATUS_TIMEOUT_MS);
  } catch (error) {
    if (isCurrent(attempt)) console.warn(`ClearView could not ${description}:`, error);
  }
}

async function setToolbarStatus(attempt: OpeningAttempt, title: string, badge = ''): Promise<void> {
  const { tabId } = attempt;
  // Independent deadlines ensure a stalled badge cannot block the title or retry.
  await Promise.all([
    writeToolbarStatus(attempt, () => chrome.action.setBadgeText({ tabId, text: badge }), 'update its toolbar badge'),
    writeToolbarStatus(attempt, () => chrome.action.setTitle({ tabId, title }), 'update its toolbar title')
  ]);
}

async function clearOpeningError(attempt: OpeningAttempt): Promise<void> {
  await writeToolbarStatus(attempt, () => chrome.action.setPopup({ tabId: attempt.tabId, popup: '' }), 'clear its toolbar popup');
  await setToolbarStatus(attempt, 'Open ClearView for this page');
}

async function configureInspectorPopup(attempt: OpeningAttempt): Promise<void> {
  assertCurrent(attempt);
  const { tabId } = attempt;
  // A second real click opens the popup and grants activeTab. No newer openPopup API is required.
  await currentRequest(attempt, chrome.action.setPopup({ tabId, popup: `index.html?targetTabId=${tabId}&presentation=popup` }), STATUS_TIMEOUT_MS);
  await setToolbarStatus(attempt, 'Click ClearView again to open the inspector');
  if (isCurrent(attempt)) console.info('[ClearView] Compact inspector configured for the next toolbar click.');
}

async function openInspectorTab(attempt: OpeningAttempt): Promise<void> {
  assertCurrent(attempt);
  const { tabId } = attempt;
  const url = chrome.runtime.getURL(`index.html?targetTabId=${tabId}`);
  let existing = inspectorTabs.get(tabId);
  let discovered = false;
  if (!existing) {
    try {
      const candidates = await currentRequest(attempt, chrome.tabs.query({ url }));
      if (attempt.revealCancelled || !Array.isArray(candidates)) throw new InspectorRevealError();
      const matching = candidates.filter(candidate => candidate.url === url);
      if (matching.some(candidate => !Number.isSafeInteger(candidate.id) || candidate.id! < 0)) throw new InspectorRevealError();
      matching.sort((left, right) => Number(!!right.active) - Number(!!left.active) || left.id! - right.id!);
      if (matching.length) {
        existing = Promise.resolve(matching[0].id!);
        discovered = true;
      }
    } catch (error) {
      if (error instanceof SupersededAttemptError) throw error;
      // Uncertain discovery must not open a second inspector or arm a popup.
      throw new InspectorRevealError();
    }
  }
  if (existing) {
    try {
      attempt.revealTarget = -1;
      const inspectorId = await currentRequest(attempt, existing);
      attempt.revealTarget = inspectorId;
      const inspector = await currentRequest(attempt, chrome.tabs.get(inspectorId));
      if (discovered) {
        if (inspector.id !== inspectorId || inspector.url !== url) throw new InspectorRevealError();
        inspectorTabs.set(tabId, existing);
      }
      if (inspector.url === url) {
        attempt.revealWindowId = inspector.windowId;
        if (attempt.revealCancelled) throw new InspectorRevealError();
        try {
          const activated = await currentRequest(attempt, chrome.tabs.update(inspector.id!, { active: true }));
          if (attempt.revealCancelled || activated?.id !== inspectorId || activated.url !== url
            || !Number.isSafeInteger(activated.windowId) || activated.windowId < 0 || !chrome.windows?.update) throw new InspectorRevealError();
          attempt.revealWindowId = activated.windowId;
          // Selecting a tab does not bring its window forward. Only this explicit
          // toolbar request reveals it, while the request and attention are current.
          await currentRequest(attempt, chrome.windows.update(activated.windowId, { focused: true }));
        } catch (error) {
          if (error instanceof SupersededAttemptError) throw error;
          // The inspector exists. A failed/uncertain reveal must not open duplicates.
          throw new InspectorRevealError();
        }
        return;
      }
    } catch (error) {
      // An uncertain response must not cause a duplicate inspector to open.
      if (error instanceof SupersededAttemptError) throw error;
      if (discovered) throw new InspectorRevealError();
      if (error instanceof OpeningTimeoutError || error instanceof InspectorRevealError) throw error;
      // A closed inspector can be opened again from the original toolbar gesture.
    }
    if (inspectorTabs.get(tabId) === existing) inspectorTabs.delete(tabId);
  }
  assertCurrent(attempt);
  // Keep the toolbar's source tab. The focused tab will become this inspector.
  const opening = chrome.tabs.create({
    url,
    active: true
  }).then(tab => {
    if (typeof tab?.id !== 'number') throw new Error('The inspector tab did not open.');
    return tab.id;
  });
  inspectorTabs.set(tabId, opening);
  try {
    await currentRequest(attempt, opening);
  } catch (error) {
    // Retain uncertain creations so a later explicit retry can reuse a late tab.
    if (!(error instanceof OpeningTimeoutError) && !(error instanceof SupersededAttemptError)
      && inspectorTabs.get(tabId) === opening) inspectorTabs.delete(tabId);
    throw error;
  }
}

async function openInspector(attempt: OpeningAttempt): Promise<void> {
  const { tabId } = attempt;
  try {
    if (chrome.sidePanel?.open) {
      try {
        // Call before awaiting anything: Chrome requires the toolbar user gesture.
        await currentRequest(attempt, chrome.sidePanel.open({ tabId }));
        console.info('[ClearView] Side panel opening request accepted.');
        await clearOpeningError(attempt);
        return;
      } catch (error) {
        // A timeout cannot cancel the panel request. Do not also create a tab.
        if (error instanceof OpeningTimeoutError || error instanceof SupersededAttemptError) throw error;
        assertCurrent(attempt);
        console.info('[ClearView] Side panel unavailable; trying an inspector tab.', error);
        // Embedded Chromium can expose the API without supporting a side panel window.
      }
    }
    await openInspectorTab(attempt);
    console.info('[ClearView] Inspector tab opening request accepted.');
    await clearOpeningError(attempt);
  } catch (error) {
    if (error instanceof SupersededAttemptError || !isCurrent(attempt)) return;
    if (error instanceof InspectorRevealError) {
      await writeToolbarStatus(attempt, () => chrome.action.setPopup({ tabId, popup: '' }), 'clear its toolbar popup');
      await setToolbarStatus(attempt, 'ClearView could not show its inspector. Click again to retry.');
      return;
    }
    console.info(error instanceof OpeningTimeoutError
      ? '[ClearView] Opening response timed out; preparing a compact inspector for the next click.'
      : '[ClearView] Inspector tab unavailable; preparing a compact inspector.', error);
    try {
      await configureInspectorPopup(attempt);
    } catch (popupError) {
      if (popupError instanceof SupersededAttemptError || !isCurrent(attempt)) return;
      console.error('ClearView could not open its inspector:', error);
      console.error('ClearView could not configure its toolbar popup:', popupError);
      await setToolbarStatus(attempt, 'ClearView could not open. Reload the extension and try again.', '!');
    }
  }
}

chrome.runtime.onInstalled.addListener(() => { void configurePanel(); });
chrome.runtime.onStartup.addListener(() => { void configurePanel(); });
function invalidateSource(tabId: number, removed: boolean): void {
  attempts.delete(tabId);
  // The inspector follows the same source tab across navigation. Keep its pending
  // creation available for a new explicit request, but never resume the old one.
  if (removed) inspectorTabs.delete(tabId);
}
chrome.tabs.onRemoved.addListener(tabId => { invalidateSource(tabId, true); });
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'loading' || change.url !== undefined) invalidateSource(tabId, false);
});
chrome.tabs.onActivated?.addListener(({ tabId }) => {
  for (const attempt of attempts.values()) {
    if (attempt.pending && tabId !== attempt.tabId && tabId !== attempt.revealTarget) attempt.revealCancelled = true;
  }
});
chrome.windows?.onFocusChanged?.addListener(windowId => {
  for (const attempt of attempts.values()) {
    if (attempt.pending && windowId !== attempt.sourceWindowId && windowId !== attempt.revealWindowId) attempt.revealCancelled = true;
  }
});
function isOwnInspector(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const candidate = new URL(url);
    const inspector = new URL(chrome.runtime.getURL('index.html'));
    return candidate.protocol === inspector.protocol && candidate.host === inspector.host && candidate.pathname === inspector.pathname;
  } catch { return false; }
}
chrome.action.onClicked.addListener(tab => {
  console.info('[ClearView] Toolbar action received.');
  if (typeof tab.id !== 'number' || !Number.isSafeInteger(tab.id) || tab.id < 0) return;
  // Keep the existing report. Its targetTabId is not a new source-page gesture.
  if (isOwnInspector(tab.url)) return;
  if (attempts.get(tab.id)?.pending) return;
  const attempt: OpeningAttempt = { tabId: tab.id, pending: true, sourceWindowId: tab.windowId };
  attempts.set(tab.id, attempt);
  // Start synchronously. Deferring this call would lose the toolbar user gesture.
  void openInspector(attempt).catch(error => {
    if (isCurrent(attempt)) console.error('ClearView opening controller failed:', error);
  }).finally(() => {
    if (isCurrent(attempt)) attempt.pending = false;
  });
});
void configurePanel();
console.info('[ClearView] Opening controller ready.');
