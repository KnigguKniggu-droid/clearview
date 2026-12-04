export type TabInfo = { id: number; windowId?: number; title: string; url?: string; status?: 'loading' | 'complete' };

export async function inspectionTab(search = window.location.search): Promise<TabInfo> {
  const target = new URLSearchParams(search).get('targetTabId');
  let tab: chrome.tabs.Tab | undefined;
  if (target !== null) {
    if (!/^\d+$/.test(target) || !Number.isSafeInteger(Number(target))) {
      throw new Error('This inspector has an invalid page reference. Close it and click ClearView on the page again.');
    }
    try { tab = await chrome.tabs.get(Number(target)); }
    catch { throw new Error('ClearView could not reach the original page. If it is still open, select Try finding page again. If you closed it, open a webpage and select the ClearView toolbar icon.'); }
  } else {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  }
  if (typeof tab?.id !== 'number') throw new Error('No active tab was found. Open a webpage and try again.');
  return { id: tab.id, windowId: tab.windowId, title: tab.title || 'Selected page', url: tab.url,
    ...(tab.status === 'loading' || tab.status === 'complete' ? { status: tab.status } : {}) };
}
