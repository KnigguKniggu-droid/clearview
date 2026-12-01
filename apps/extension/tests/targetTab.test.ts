import { afterEach, expect, it, vi } from 'vitest';
import { inspectionTab } from '../src/sidepanel/targetTab';

afterEach(() => vi.unstubAllGlobals());

it('queries the active browser tab for the normal side panel', async () => {
  const query = vi.fn().mockResolvedValue([{ id: 3, windowId: 7, title: 'Checkout', url: 'https://example.test/' }]);
  vi.stubGlobal('chrome', { tabs: { query } });
  expect(await inspectionTab('')).toEqual({ id: 3, windowId: 7, title: 'Checkout', url: 'https://example.test/' });
  expect(query).toHaveBeenCalledWith({ active: true, currentWindow: true });
});

it('does not invent a window identity when Chrome does not provide one', async () => {
  vi.stubGlobal('chrome', { tabs: { query: vi.fn().mockResolvedValue([{ id: 3, title: 'Checkout', url: 'https://example.test/' }]) } });
  expect((await inspectionTab('')).windowId).toBeUndefined();
});

it('reads the bound page even when the inspector window is focused', async () => {
  const get = vi.fn().mockResolvedValue({ id: 17, windowId: 7, title: 'Original page', url: 'https://example.test/checkout' });
  const query = vi.fn();
  vi.stubGlobal('chrome', { tabs: { get, query } });
  expect(await inspectionTab('?targetTabId=17')).toMatchObject({ id: 17, windowId: 7 });
  expect(get).toHaveBeenCalledWith(17);
  expect(query).not.toHaveBeenCalled();
});

it.each(['', '-1', '12oops', '1.5', '9007199254740992'])('rejects invalid bound tab id %s without falling back to another page', async value => {
  const query = vi.fn();
  const get = vi.fn();
  vi.stubGlobal('chrome', { tabs: { query, get } });
  await expect(inspectionTab(`?targetTabId=${value}`)).rejects.toThrow('page reference');
  expect(query).not.toHaveBeenCalled();
  expect(get).not.toHaveBeenCalled();
});

it('does not select another tab after the bound page closes', async () => {
  const query = vi.fn();
  vi.stubGlobal('chrome', { tabs: { query, get: vi.fn().mockRejectedValue(new Error('No tab with id: 17')) } });
  await expect(inspectionTab('?targetTabId=17')).rejects.toThrow('original page');
  expect(query).not.toHaveBeenCalled();
});
