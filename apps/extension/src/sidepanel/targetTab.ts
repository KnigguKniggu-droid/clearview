export type TabInfo = { id: number; windowId?: number; title: string; url?: string };

export async function inspectionTab(search = window.location.search): Promise<TabInfo> {
  const target = new URLSearchParams(search).get('targetTabId');
  let tab: chrome.tabs.Tab | undefined;
  if (target !== null) {
    if (!/^\d+$/.test(target) || !Number.isSafeInteger(Number(target))) {
      throw new Error('This inspector has an invalid page reference. Close it and click ClearView on the page again.');
    }
    try { tab = await chrome.tabs.get(Number(target)); }
    catch { throw new Error('The original page is no longer available. Close this inspector and click ClearView on the page you want to check.'); }
  } else {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  }
  if (typeof tab?.id !== 'number') throw new Error('No active tab was found. Open a webpage and try again.');
  return { id: tab.id, windowId: tab.windowId, title: tab.title || 'Selected page', url: tab.url };
}
