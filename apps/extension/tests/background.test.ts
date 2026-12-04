import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let openPanel: ReturnType<typeof vi.fn>;
let createTab: ReturnType<typeof vi.fn>;
let clicked: (tab: { id?: number; windowId?: number; url?: string }) => void;
let activated: (info: { tabId: number; windowId: number }) => void;
let windowFocused: (windowId: number) => void;
let removed: (tabId: number) => void;
let updated: (tabId: number, change: { status?: string; url?: string }) => void;

beforeEach(async () => {
  vi.resetModules();
  openPanel = vi.fn().mockResolvedValue(undefined);
  createTab = vi.fn().mockResolvedValue({ id: 90 });
  removed = () => {};
  updated = () => {};
  const event = () => ({ addListener: vi.fn() });
  vi.stubGlobal('chrome', {
    runtime: { onInstalled: event(), onStartup: event(), getURL: (path: string) => `chrome-extension://test/${path}` },
    windows: { update: vi.fn().mockResolvedValue({ id: 5, focused: true }), onFocusChanged: { addListener: (listener: typeof windowFocused) => { windowFocused = listener; } } },
    sidePanel: { setPanelBehavior: vi.fn().mockResolvedValue(undefined), open: openPanel },
    action: { onClicked: { addListener: (listener: typeof clicked) => { clicked = listener; } }, setBadgeText: vi.fn().mockResolvedValue(undefined), setTitle: vi.fn().mockResolvedValue(undefined), setPopup: vi.fn().mockResolvedValue(undefined) },
    tabs: { query: vi.fn().mockResolvedValue([]), onActivated: { addListener: (listener: typeof activated) => { activated = listener; } }, create: createTab, get: vi.fn().mockResolvedValue({ id: 90, windowId: 5, url: 'chrome-extension://test/index.html?targetTabId=17' }), update: vi.fn().mockResolvedValue({ id: 90, windowId: 5, url: 'chrome-extension://test/index.html?targetTabId=17' }), onRemoved: { addListener: (listener: typeof removed) => { removed = listener; } }, onUpdated: { addListener: (listener: typeof updated) => { updated = listener; } } }
  });
  await import('../src/background');
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('keeps the normal Chrome side panel on a successful toolbar click', async () => {
  clicked({ id: 17 });
  // Opening must start synchronously while the toolbar user gesture is available.
  expect(openPanel).toHaveBeenCalledWith({ tabId: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  expect(createTab).not.toHaveBeenCalled();
});

it('opens a source-bound inspector when the browser rejects side panels', async () => {
  openPanel.mockRejectedValue(new Error('Side panel is not available in this window.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(createTab).toHaveBeenCalledWith(expect.objectContaining({
    url: 'chrome-extension://test/index.html?targetTabId=17', active: true
  })));
});

it('handles browsers with no sidePanel API', async () => {
  Object.defineProperty(chrome, 'sidePanel', { value: undefined, configurable: true });
  clicked({ id: 18 });
  await vi.waitFor(() => expect(createTab).toHaveBeenCalledWith(expect.objectContaining({ url: 'chrome-extension://test/index.html?targetTabId=18' })));
});

it('does not open an inspector without a valid source tab', () => {
  clicked({});
  expect(openPanel).not.toHaveBeenCalled();
  expect(createTab).not.toHaveBeenCalled();
});

describe('own inspector toolbar', () => {
  it.each([
    'chrome-extension://test/index.html?targetTabId=17',
    'chrome-extension://test/index.html',
    'chrome-extension://test/index.html?targetTabId=not-a-tab',
    'chrome-extension://test/index.html?targetTabId=-1',
    'chrome-extension://test/index.html?targetTabId=17&presentation=popup#help'
  ])('leaves its own inspector unchanged for %s', url => {
    clicked({ id: 90, windowId: 5, url });
    expect(openPanel).not.toHaveBeenCalled();
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.query).not.toHaveBeenCalled();
    expect(chrome.tabs.get).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).not.toHaveBeenCalled();
    expect(chrome.action.setBadgeText).not.toHaveBeenCalled();
  });

  it.each([
    'https://test/index.html?targetTabId=17',
    'chrome-extension://another/index.html?targetTabId=17',
    'chrome-extension://test.example/index.html?targetTabId=17',
    'chrome-extension://test/settings.html?targetTabId=17',
    'chrome-extension://test/index.html/child?targetTabId=17'
  ])('keeps the normal source-opening path for %s', async url => {
    clicked({ id: 17, url });
    expect(openPanel).toHaveBeenCalledWith({ tabId: 17 });
    await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
    expect(createTab).not.toHaveBeenCalled();
  });

  it('does not follow targetTabId or discard the existing source binding', async () => {
    openPanel.mockRejectedValue(new Error('Side panel unavailable'));
    clicked({ id: 17, url: 'https://billing.test/' });
    await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
    vi.clearAllMocks();

    clicked({ id: 90, windowId: 5, url: 'chrome-extension://test/index.html?targetTabId=17' });
    expect(openPanel).not.toHaveBeenCalled();
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.query).not.toHaveBeenCalled();
    expect(chrome.tabs.get).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).not.toHaveBeenCalled();
    expect(chrome.action.setBadgeText).not.toHaveBeenCalled();

    clicked({ id: 17, url: 'https://billing.test/' });
    await vi.waitFor(() => expect(chrome.windows.update).toHaveBeenCalledWith(5, { focused: true }));
    expect(openPanel.mock.calls).toEqual([[{ tabId: 17 }]]);
    expect(chrome.tabs.update).toHaveBeenCalledWith(90, { active: true });
    expect(createTab).not.toHaveBeenCalled();
  });
});

it('focuses the existing fallback inspector for repeated clicks on the same page', async () => {
  openPanel.mockRejectedValue(new Error('Side panel is not available in this window.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(createTab).toHaveBeenCalledTimes(1));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.tabs.update).toHaveBeenCalledWith(90, { active: true }));
  expect(createTab).toHaveBeenCalledTimes(1);
});

it('reveals the existing inspector in the window returned by activation', async () => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  vi.mocked(chrome.tabs.update).mockResolvedValue({ id: 90, windowId: 8, url: 'chrome-extension://test/index.html?targetTabId=17' } as chrome.tabs.Tab);
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.windows.update).toHaveBeenCalledWith(8, { focused: true }));
  expect(createTab).toHaveBeenCalledTimes(1);
});

it('keeps a verified inspector when window reveal fails and supports a later retry', async () => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  vi.mocked(chrome.windows.update).mockRejectedValueOnce(new Error('Window unavailable'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' }));
  expect(createTab).toHaveBeenCalledTimes(1);
  expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('presentation=popup') }));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.windows.update).toHaveBeenCalledTimes(2));
  expect(createTab).toHaveBeenCalledTimes(1);
});

it('does not reveal a cached inspector that navigated during activation', async () => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  vi.mocked(chrome.tabs.update).mockResolvedValue({ id: 90, windowId: 5, url: 'https://different.test/' } as chrome.tabs.Tab);
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' }));
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(createTab).toHaveBeenCalledTimes(1);
});

it.each(['tab', 'window', 'navigation'])('does not send a late window reveal after %s changes during activation', async change => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  const activation = deferred<chrome.tabs.Tab>();
  vi.mocked(chrome.tabs.update).mockReturnValueOnce(activation.promise);
  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.tabs.update).toHaveBeenCalled());
  if (change === 'tab') activated({ tabId: 99, windowId: 1 });
  if (change === 'window') windowFocused(12);
  if (change === 'navigation') updated(17, { status: 'loading' });
  activation.resolve({ id: 90, windowId: 5, url: 'chrome-extension://test/index.html?targetTabId=17' } as chrome.tabs.Tab);
  await new Promise(resolve => setTimeout(resolve, 10));
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(createTab).toHaveBeenCalledTimes(1);
});

it('does not cancel its own inspector activation event before window reveal', async () => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  vi.mocked(chrome.tabs.update).mockImplementation(async () => {
    activated({ tabId: 90, windowId: 5 });
    return { id: 90, windowId: 5, url: 'chrome-extension://test/index.html?targetTabId=17' } as chrome.tabs.Tab;
  });
  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.windows.update).toHaveBeenCalledWith(5, { focused: true }));
});

it('does not create a duplicate when a verified cached inspector cannot be activated', async () => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  vi.mocked(chrome.tabs.update).mockRejectedValueOnce(new Error('Activation unavailable'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' }));
  expect(createTab).toHaveBeenCalledTimes(1);
});

it.each(['tab', 'window'])('remembers moved %s attention while sidePanel.open is pending before fallback', async change => {
  openPanel.mockRejectedValue(new Error('No side panel'));
  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  const panel = deferred<void>();
  openPanel.mockReturnValueOnce(panel.promise);
  clicked({ id: 17, windowId: 1 });
  if (change === 'tab') activated({ tabId: 99, windowId: 1 });
  else windowFocused(12);
  panel.reject(new Error('No side panel'));
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' }));
  expect(chrome.tabs.update).not.toHaveBeenCalled();
  expect(chrome.windows.update).not.toHaveBeenCalled();
  expect(createTab).toHaveBeenCalledTimes(1);
});

it('reopens the inspector if its previous tab navigated elsewhere', async () => {
  openPanel.mockRejectedValue(new Error('Side panel is not available in this window.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(createTab).toHaveBeenCalledTimes(1));
  vi.mocked(chrome.tabs.get).mockResolvedValue({ id: 90, url: 'https://different.test/' } as chrome.tabs.Tab);
  clicked({ id: 17 });
  await vi.waitFor(() => expect(createTab).toHaveBeenCalledTimes(2));
  expect(chrome.tabs.update).not.toHaveBeenCalled();
});

it.each(['side panel', 'fallback tab'])('clears a previous opening error after a successful %s open', async (destination) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  openPanel.mockRejectedValueOnce(new Error('Side panel is unavailable.'));
  createTab.mockRejectedValueOnce(new Error('The inspector tab could not open.'));
  vi.mocked(chrome.action.setPopup).mockRejectedValueOnce(new Error('The popup is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'ClearView could not open. Reload the extension and try again.'
  }));
  expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ tabId: 17, text: '!' });

  if (destination === 'fallback tab') openPanel.mockRejectedValueOnce(new Error('Side panel is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'Open ClearView for this page'
  }));
  expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ tabId: 17, text: '' });
  expect(createTab).toHaveBeenCalledTimes(destination === 'fallback tab' ? 2 : 1);
});

it.each(['side panel', 'fallback tab'])('keeps a successful %s open successful when clearing the badge fails', async (destination) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const openingError = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(chrome.action.setBadgeText).mockRejectedValue(new Error('Badge status is unavailable.'));
  if (destination === 'fallback tab') openPanel.mockRejectedValue(new Error('Side panel is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'Open ClearView for this page'
  }));
  expect(chrome.action.setBadgeText).toHaveBeenCalledTimes(1);
  expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ tabId: 17, text: '' });
  expect(createTab).toHaveBeenCalledTimes(destination === 'fallback tab' ? 1 : 0);
  expect(openingError).not.toHaveBeenCalled();
});

it('configures a source-bound popup for the next toolbar click when both opening methods fail', async () => {
  const openingError = vi.spyOn(console, 'error').mockImplementation(() => {});
  openPanel.mockRejectedValue(new Error('Side panel is unavailable.'));
  createTab.mockRejectedValue(new Error('Creating tabs is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'Click ClearView again to open the inspector'
  }));
  expect(chrome.action.setPopup).toHaveBeenCalledTimes(1);
  expect(chrome.action.setPopup).toHaveBeenCalledWith({
    tabId: 17, popup: 'index.html?targetTabId=17&presentation=popup'
  });
  expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ tabId: 17, text: '' });
  expect(openingError).not.toHaveBeenCalled();
});

it('reports an opening failure only after the source-bound popup cannot be configured', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  openPanel.mockRejectedValue(new Error('Side panel is unavailable.'));
  createTab.mockRejectedValue(new Error('Creating tabs is unavailable.'));
  vi.mocked(chrome.action.setPopup).mockRejectedValue(new Error('Popup configuration is unavailable.'));
  clicked({ id: 18 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 18, title: 'ClearView could not open. Reload the extension and try again.'
  }));
  expect(chrome.action.setPopup).toHaveBeenCalledWith({
    tabId: 18, popup: 'index.html?targetTabId=18&presentation=popup'
  });
  expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ tabId: 18, text: '!' });
});

it.each(['badge', 'title', 'both'])('contains rejected failure-status writes when the %s API rejects', async (failure) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const statusWarning = vi.spyOn(console, 'warn').mockImplementation(() => {});
  openPanel.mockRejectedValue(new Error('Side panel is unavailable.'));
  createTab.mockRejectedValue(new Error('Creating tabs is unavailable.'));
  vi.mocked(chrome.action.setPopup).mockRejectedValue(new Error('Popup configuration is unavailable.'));
  if (failure !== 'title') vi.mocked(chrome.action.setBadgeText).mockRejectedValue(new Error('Badge status is unavailable.'));
  if (failure !== 'badge') vi.mocked(chrome.action.setTitle).mockRejectedValue(new Error('Title status is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(statusWarning).toHaveBeenCalledTimes(failure === 'both' ? 2 : 1));
  expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ tabId: 17, text: '!' });
  expect(chrome.action.setTitle).toHaveBeenCalledWith({
    tabId: 17, title: 'ClearView could not open. Reload the extension and try again.'
  });
});

it.each(['side panel', 'fallback tab'])('clears only the source tab popup after a successful %s open', async (destination) => {
  openPanel.mockRejectedValueOnce(new Error('Side panel is unavailable.'));
  createTab.mockRejectedValueOnce(new Error('Creating tabs is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'Click ClearView again to open the inspector'
  }));
  if (destination === 'fallback tab') openPanel.mockRejectedValueOnce(new Error('Side panel is unavailable.'));
  // Model recovery of the opening APIs. Actual popup presentation belongs to the browser.
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'Open ClearView for this page'
  }));
  expect(chrome.action.setPopup).toHaveBeenLastCalledWith({ tabId: 17, popup: '' });
  expect(chrome.action.setPopup).toHaveBeenCalledTimes(2);
});

it.each(['side panel', 'fallback tab'])('preserves a successful %s open if clearing a stale popup fails', async (destination) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const openingError = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(chrome.action.setPopup).mockRejectedValue(new Error('Popup configuration is unavailable.'));
  if (destination === 'fallback tab') openPanel.mockRejectedValue(new Error('Side panel is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenLastCalledWith({
    tabId: 17, title: 'Open ClearView for this page'
  }));
  expect(chrome.action.setPopup).toHaveBeenCalledTimes(1);
  expect(chrome.action.setPopup).toHaveBeenCalledWith({ tabId: 17, popup: '' });
  expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ tabId: 17, text: '' });
  expect(createTab).toHaveBeenCalledTimes(destination === 'fallback tab' ? 1 : 0);
  expect(openingError).not.toHaveBeenCalled();
});

it.each(['side panel', 'fallback tab'])('does not report an opening failure when restoring the title fails after a successful %s open', async (destination) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const openingError = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(chrome.action.setTitle).mockRejectedValue(new Error('Title status is unavailable.'));
  if (destination === 'fallback tab') openPanel.mockRejectedValue(new Error('Side panel is unavailable.'));
  clicked({ id: 17 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({
    tabId: 17, title: 'Open ClearView for this page'
  }));
  expect(chrome.action.setBadgeText).toHaveBeenCalledTimes(1);
  expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ tabId: 17, text: '' });
  expect(chrome.action.setTitle).toHaveBeenCalledTimes(1);
  expect(createTab).toHaveBeenCalledTimes(destination === 'fallback tab' ? 1 : 0);
  expect(openingError).not.toHaveBeenCalled();
});

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((accept, decline) => { resolve = accept; reject = decline; });
  return { promise, resolve, reject };
}

describe('bounded toolbar opening attempts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it.each([NaN, Infinity, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('rejects invalid source tab ID %s', id => {
    clicked({ id });
    expect(openPanel).not.toHaveBeenCalled();
    expect(createTab).not.toHaveBeenCalled();
  });

  it('coalesces pending clicks per source without blocking a different page', async () => {
    openPanel.mockImplementation(() => new Promise(() => {}));
    clicked({ id: 17 });
    clicked({ id: 17 });
    clicked({ id: 18 });
    expect(openPanel.mock.calls).toEqual([[{ tabId: 17 }], [{ tabId: 18 }]]);
    await vi.advanceTimersByTimeAsync(8000);
  });

  it.each(['resolve', 'reject'])('arms a popup after a hanging panel without creating a tab or reacting to a late %s', async settlement => {
    const panel = deferred();
    openPanel.mockReturnValueOnce(panel.promise);
    clicked({ id: 17 });
    expect(openPanel).toHaveBeenCalledWith({ tabId: 17 });
    await vi.advanceTimersByTimeAsync(4999);
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).toHaveBeenLastCalledWith({ tabId: 17, popup: 'index.html?targetTabId=17&presentation=popup' });
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'Click ClearView again to open the inspector' });
    // A later explicit request may recover. The older promise must not overwrite it.
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(openPanel).toHaveBeenCalledTimes(2);
    expect(chrome.action.setPopup).toHaveBeenLastCalledWith({ tabId: 17, popup: '' });
    const statusCalls = vi.mocked(chrome.action.setTitle).mock.calls.length;
    const popupCalls = vi.mocked(chrome.action.setPopup).mock.calls.length;
    if (settlement === 'resolve') panel.resolve(undefined);
    else panel.reject(new Error('Late rejection'));
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).toHaveBeenCalledTimes(statusCalls);
    expect(chrome.action.setPopup).toHaveBeenCalledTimes(popupCalls);
  });

  it('does not duplicate a hanging inspector tab and ignores its late completion', async () => {
    const tab = deferred<{ id: number }>();
    openPanel.mockRejectedValue(new Error('Side panels unavailable'));
    createTab.mockReturnValueOnce(tab.promise);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    clicked({ id: 17 });
    expect(createTab).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(chrome.action.setPopup).toHaveBeenLastCalledWith({ tabId: 17, popup: 'index.html?targetTabId=17&presentation=popup' });
    const popupCalls = vi.mocked(chrome.action.setPopup).mock.calls.length;
    tab.resolve({ id: 90 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.action.setPopup).toHaveBeenCalledTimes(popupCalls);
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(createTab).toHaveBeenCalledTimes(1);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).toHaveBeenCalledTimes(1);
    expect(chrome.tabs.update).toHaveBeenCalledWith(90, { active: true });
  });

  it('does not duplicate the inspector or configure a popup after window reveal times out', async () => {
    openPanel.mockRejectedValue(new Error('No side panel'));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(10);
    const reveal = deferred<chrome.windows.Window>();
    vi.mocked(chrome.windows.update).mockReturnValueOnce(reveal.promise);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(6000);
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' });
    expect(createTab).toHaveBeenCalledTimes(1);
    expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('presentation=popup') }));
    const statusCalls = vi.mocked(chrome.action.setTitle).mock.calls.length;
    reveal.resolve({ id: 5, focused: true } as chrome.windows.Window);
    await vi.advanceTimersByTimeAsync(10);
    expect(chrome.action.setTitle).toHaveBeenCalledTimes(statusCalls);
  });

  it.each(['get', 'update'])('does not create another tab after an uncertain existing-inspector %s timeout', async method => {
    openPanel.mockRejectedValue(new Error('Side panels unavailable'));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    vi.mocked(chrome.tabs[method]).mockImplementation(() => new Promise(() => {}));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(createTab).toHaveBeenCalledTimes(1);
    if (method === 'get') expect(chrome.action.setPopup).toHaveBeenLastCalledWith({ tabId: 17, popup: 'index.html?targetTabId=17&presentation=popup' });
    else {
      expect(chrome.action.setPopup).toHaveBeenLastCalledWith({ tabId: 17, popup: '' });
      expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' });
    }
  });

  it.each(['setBadgeText', 'setTitle'])('bounds hanging %s independently and releases the source for a retry', async method => {
    vi.mocked(chrome.action[method]).mockImplementationOnce(() => new Promise(() => {}));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.action.setBadgeText).toHaveBeenCalled();
    expect(chrome.action.setTitle).toHaveBeenCalled();
    clicked({ id: 17 });
    expect(openPanel).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1500);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(openPanel).toHaveBeenCalledTimes(2);
    expect(createTab).not.toHaveBeenCalled();
  });

  it('bounds hanging popup and error-status writes without locking future clicks', async () => {
    openPanel.mockReturnValueOnce(new Promise(() => {}));
    vi.mocked(chrome.action.setPopup).mockImplementationOnce(() => new Promise(() => {}));
    vi.mocked(chrome.action.setBadgeText).mockImplementationOnce(() => new Promise(() => {}));
    vi.mocked(chrome.action.setTitle).mockImplementationOnce(() => new Promise(() => {}));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(7999);
    clicked({ id: 17 });
    expect(openPanel).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(openPanel).toHaveBeenCalledTimes(2);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'Open ClearView for this page' });
  });

  it('does not resume stale cleanup after a hanging popup reset settles late', async () => {
    const popup = deferred();
    vi.mocked(chrome.action.setPopup).mockReturnValueOnce(popup.promise);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(1500);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(openPanel).toHaveBeenCalledTimes(2);
    const titleCalls = vi.mocked(chrome.action.setTitle).mock.calls.length;
    popup.resolve(undefined);
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.action.setTitle).toHaveBeenCalledTimes(titleCalls);
  });

  it.each(['closed', 'navigated'])('invalidates a pending source when it is %s and ignores its later rejection', async event => {
    const panel = deferred();
    openPanel.mockReturnValueOnce(panel.promise);
    clicked({ id: 17 });
    if (event === 'closed') removed(17);
    else updated(17, { status: 'loading' });
    panel.reject(new Error('The old document is unavailable'));
    await vi.advanceTimersByTimeAsync(8000);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).not.toHaveBeenCalled();
    clicked({ id: event === 'closed' ? 18 : 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(openPanel).toHaveBeenCalledTimes(2);
  });

  it('does not resume a pending fallback tab after its source URL changes', async () => {
    const tab = deferred<{ id: number }>();
    openPanel.mockRejectedValue(new Error('Side panels unavailable'));
    createTab.mockReturnValueOnce(tab.promise);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    updated(17, { url: 'https://new-document.test/' });
    tab.resolve({ id: 90 });
    await vi.advanceTimersByTimeAsync(8000);
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).not.toHaveBeenCalled();
    expect(createTab).toHaveBeenCalledTimes(1);
  });

  it('reuses a completed inspector after source navigation without opening a duplicate tab', async () => {
    openPanel.mockRejectedValue(new Error('Side panels unavailable'));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    updated(17, { status: 'loading' });
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).toHaveBeenCalledTimes(1);
    expect(chrome.tabs.update).toHaveBeenCalledWith(90, { active: true });
  });

  it('lets a new explicit request reuse a pending inspector across source navigation', async () => {
    const tab = deferred<{ id: number }>();
    openPanel.mockRejectedValue(new Error('Side panels unavailable'));
    createTab.mockReturnValueOnce(tab.promise);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    updated(17, { url: 'https://new-document.test/' });
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).toHaveBeenCalledTimes(1);
    tab.resolve({ id: 90 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.update).toHaveBeenCalledTimes(1);
    expect(chrome.action.setPopup).toHaveBeenCalledTimes(1);
    expect(chrome.action.setPopup).toHaveBeenCalledWith({ tabId: 17, popup: '' });
    // The superseded request must not evict the cache adopted by the new request.
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).toHaveBeenCalledTimes(1);
    expect(chrome.tabs.update).toHaveBeenCalledTimes(2);
  });

  it('discards the inspector cache when its source tab is removed', async () => {
    openPanel.mockRejectedValue(new Error('Side panels unavailable'));
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    removed(17);
    clicked({ id: 17 });
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).toHaveBeenCalledTimes(2);
    expect(chrome.tabs.update).not.toHaveBeenCalled();
  });
});

it.each(['survives', 'closed'] as const)('C83 worker restart recovers only its source inspector when the previous tab %s', async previous => {
  openPanel.mockRejectedValue(new Error('Side panel is not available in this window.'));
  const inspectorUrl = chrome.runtime.getURL('index.html?targetTabId=17');
  const otherInspectorUrl = chrome.runtime.getURL('index.html?targetTabId=33');
  const source = { id: 17, windowId: 1, url: 'https://source.test/checkout' } as chrome.tabs.Tab;
  const browserTabs = new Map<number, chrome.tabs.Tab>([
    [17, source],
    [33, { id: 33, windowId: 1, url: 'https://other.test/' } as chrome.tabs.Tab],
    [91, { id: 91, windowId: 5, url: otherInspectorUrl } as chrome.tabs.Tab]
  ]);
  let nextInspectorId = 90;
  createTab.mockImplementation(async ({ url }: { url: string }) => {
    const tab = { id: nextInspectorId, windowId: 5, url } as chrome.tabs.Tab;
    nextInspectorId = 92;
    browserTabs.set(tab.id!, tab);
    return tab;
  });
  vi.mocked(chrome.tabs.get).mockImplementation(async id => {
    const tab = browserTabs.get(id);
    if (!tab) throw new Error('No tab with id: ' + id);
    return tab;
  });
  // Browser-owned extension documents survive this simulated worker restart.
  // Discovery does not require a broad tabs permission or host URL visibility.
  const getContexts = vi.fn(async (filter: chrome.runtime.ContextFilter) => [...browserTabs.values()]
    .filter(tab => tab.url?.startsWith(chrome.runtime.getURL('index.html')))
    .map(tab => ({
      contextId: 'context-' + tab.id,
      contextType: 'TAB' as chrome.runtime.ContextType,
      documentId: 'document-' + tab.id,
      documentUrl: tab.url!,
      documentOrigin: 'chrome-extension://test',
      frameId: 0,
      incognito: false,
      tabId: tab.id!,
      windowId: tab.windowId
    }))
    .filter(context => (!filter.contextTypes || filter.contextTypes.includes(context.contextType))
      && (!filter.documentUrls || filter.documentUrls.includes(context.documentUrl))
      && (!filter.tabIds || filter.tabIds.includes(context.tabId))));
  Object.assign(chrome.runtime, { getContexts });
  const queryTabs = vi.fn(async (query: chrome.tabs.QueryInfo) => {
    if (query.url !== inspectorUrl) throw new Error('Expected the exact source-bound extension URL');
    return [...browserTabs.values()].filter(tab => tab.url === query.url);
  });
  Object.assign(chrome.tabs, { query: queryTabs });

  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));
  expect(createTab).toHaveBeenCalledTimes(1);
  expect(browserTabs.get(90)?.url).toBe(inspectorUrl);
  if (previous === 'closed') browserTabs.delete(90);

  const previousWorkerClick = clicked;
  vi.mocked(chrome.action.setTitle).mockClear();
  vi.resetModules();
  await import('../src/background');
  expect(clicked).not.toBe(previousWorkerClick);
  // The second import replaces worker listeners. It does not reset the browser inventory.
  clicked({ id: 17, windowId: 1 });
  await vi.waitFor(() => expect(chrome.action.setTitle).toHaveBeenCalledWith({ tabId: 17, title: 'Open ClearView for this page' }));

  if (previous === 'survives') {
    expect.soft(createTab).toHaveBeenCalledTimes(1);
    expect.soft(chrome.tabs.update).toHaveBeenCalledWith(90, { active: true });
    expect.soft(chrome.windows.update).toHaveBeenCalledWith(5, { focused: true });
    expect.soft([...browserTabs.values()].filter(tab => tab.url === inspectorUrl)).toHaveLength(1);
  } else {
    expect(createTab).toHaveBeenCalledTimes(2);
    expect(createTab).toHaveBeenLastCalledWith({ url: inspectorUrl, active: true });
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(browserTabs.get(92)?.url).toBe(inspectorUrl);
  }
  expect(chrome.tabs.update).not.toHaveBeenCalledWith(91, expect.anything());
  expect(browserTabs.get(17)).toEqual(source);
  expect(browserTabs.get(91)?.url).toBe(otherInspectorUrl);
});

describe('C83 inspector discovery guards', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    openPanel.mockRejectedValue(new Error('No side panel'));
  });

  it.each([
    ['tab', false], ['tab', true], ['window', false], ['window', true]
  ] as const)('does not reveal or create after %s attention changes during discovery (match=%s)', async (attention, hasMatch) => {
    const discovery = deferred<chrome.tabs.Tab[]>();
    vi.mocked(chrome.tabs.query).mockReturnValueOnce(discovery.promise);
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledWith({ url: chrome.runtime.getURL('index.html?targetTabId=17') });
    if (attention === 'tab') activated({ tabId: 99, windowId: 1 });
    else windowFocused(12);
    discovery.resolve(hasMatch ? [{ id: 90, windowId: 5, url: chrome.runtime.getURL('index.html?targetTabId=17') } as chrome.tabs.Tab] : []);
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('index.html') }));
  });

  it.each(['removed', 'navigated'] as const)('does not act on discovery after its source is %s', async change => {
    const discovery = deferred<chrome.tabs.Tab[]>();
    vi.mocked(chrome.tabs.query).mockReturnValueOnce(discovery.promise);
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledTimes(1);
    if (change === 'removed') removed(17);
    else updated(17, { status: 'loading' });
    discovery.resolve([{ id: 90, windowId: 5, url: chrome.runtime.getURL('index.html?targetTabId=17') } as chrome.tabs.Tab]);
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalled();
  });

  it.each(['reject', 'timeout'] as const)('does not create or arm another inspector after discovery %s', async failure => {
    const discovery = deferred<chrome.tabs.Tab[]>();
    vi.mocked(chrome.tabs.query).mockReturnValueOnce(discovery.promise);
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledTimes(1);
    if (failure === 'reject') discovery.reject(new Error('Discovery unavailable'));
    else await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' });
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('index.html') }));
    if (failure === 'timeout') {
      discovery.resolve([]);
      await vi.advanceTimersByTimeAsync(0);
      expect(createTab).not.toHaveBeenCalled();
      expect(chrome.tabs.update).not.toHaveBeenCalled();
    }
  });

  it('reveals an active exact-source match without closing other matching inspectors', async () => {
    const url = chrome.runtime.getURL('index.html?targetTabId=17');
    vi.mocked(chrome.tabs.query).mockResolvedValue([
      { id: 91, windowId: 5, active: true, url: chrome.runtime.getURL('index.html?targetTabId=33') },
      { id: 90, windowId: 5, active: false, url },
      { id: 92, windowId: 6, active: true, url }
    ] as chrome.tabs.Tab[]);
    vi.mocked(chrome.tabs.get).mockResolvedValue({ id: 92, windowId: 6, active: true, url } as chrome.tabs.Tab);
    vi.mocked(chrome.tabs.update).mockResolvedValue({ id: 92, windowId: 6, active: true, url } as chrome.tabs.Tab);
    const removeTab = vi.fn();
    Object.assign(chrome.tabs, { remove: removeTab });
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledWith({ url });
    expect(chrome.tabs.get).toHaveBeenCalledWith(92);
    expect(chrome.tabs.update).toHaveBeenCalledWith(92, { active: true });
    expect(chrome.windows.update).toHaveBeenCalledWith(6, { focused: true });
    expect(createTab).not.toHaveBeenCalled();
    expect(removeTab).not.toHaveBeenCalled();
  });

  it.each(['lookup rejected', 'URL changed'] as const)('does not create after discovered inspector validation fails: %s', async failure => {
    const url = chrome.runtime.getURL('index.html?targetTabId=17');
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 90, windowId: 5, url } as chrome.tabs.Tab]);
    if (failure === 'lookup rejected') vi.mocked(chrome.tabs.get).mockRejectedValue(new Error('Tab lookup unavailable'));
    else vi.mocked(chrome.tabs.get).mockResolvedValue({ id: 90, windowId: 5, url: 'https://unrelated.test/' } as chrome.tabs.Tab);
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.get).toHaveBeenCalledWith(90);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' });
    // An unverified discovery must not become a cached lookup that later creates a duplicate.
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledTimes(2);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
  });

  it('does not open a popup or reveal late after discovered inspector lookup times out', async () => {
    const url = chrome.runtime.getURL('index.html?targetTabId=17');
    const inspector = { id: 90, windowId: 5, url } as chrome.tabs.Tab;
    const lookup = deferred<chrome.tabs.Tab>();
    vi.mocked(chrome.tabs.query).mockResolvedValue([inspector]);
    vi.mocked(chrome.tabs.get).mockReturnValueOnce(lookup.promise).mockResolvedValue(inspector);
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledWith({ url });
    expect(chrome.tabs.get).toHaveBeenCalledWith(90);
    await vi.advanceTimersByTimeAsync(5000);
    expect(chrome.action.setTitle).toHaveBeenLastCalledWith({ tabId: 17, title: 'ClearView could not show its inspector. Click again to retry.' });
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('index.html') }));

    lookup.resolve(inspector);
    await vi.advanceTimersByTimeAsync(0);
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.tabs.update).not.toHaveBeenCalled();
    expect(chrome.windows.update).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('index.html') }));

    // Only a new explicit request may discover, validate, and reveal the same inspector.
    clicked({ id: 17, windowId: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(chrome.tabs.query).toHaveBeenCalledTimes(2);
    expect(chrome.tabs.get).toHaveBeenCalledTimes(2);
    expect(chrome.tabs.update).toHaveBeenCalledTimes(1);
    expect(chrome.tabs.update).toHaveBeenCalledWith(90, { active: true });
    expect(chrome.windows.update).toHaveBeenCalledTimes(1);
    expect(chrome.windows.update).toHaveBeenCalledWith(5, { focused: true });
    expect(createTab).not.toHaveBeenCalled();
    expect(chrome.action.setPopup).not.toHaveBeenCalledWith(expect.objectContaining({ popup: expect.stringContaining('index.html') }));
  });
});
