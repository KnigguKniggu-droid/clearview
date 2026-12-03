import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { InstallExtension } from '../src/components/InstallExtension';

let root: Root;
let container: HTMLDivElement;
let writeText: ReturnType<typeof vi.fn>;
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(InstallExtension)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
  else Reflect.deleteProperty(navigator, 'clipboard');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function button() { return container.querySelector<HTMLButtonElement>('.copy-chrome-address')!; }
function status() { return container.querySelector('.copy-address-status')!; }
async function copy() {
  button().focus();
  await act(async () => button().click());
}

it('acknowledges a pending copy, preserves focus and prevents overlapping clipboard writes', async () => {
  writeText.mockImplementation(() => new Promise(() => {}));
  await copy();
  expect(status().textContent).toContain('Copying Chrome address');
  expect(button().getAttribute('aria-disabled')).toBe('true');
  expect(document.activeElement).toBe(button());
  await copy();
  expect(writeText).toHaveBeenCalledTimes(1);
  expect(writeText).toHaveBeenCalledWith('chrome://extensions');
});

it('offers manual instructions and retry when the clipboard does not respond', async () => {
  writeText.mockImplementation(() => new Promise(() => {}));
  await copy();
  await act(async () => vi.advanceTimersByTimeAsync(5001));
  expect(status().textContent).toMatch(/copy.*not.*confirmed/i);
  expect(status().textContent).toContain('Type chrome://extensions');
  expect(button().getAttribute('aria-disabled')).not.toBe('true');
  expect(document.activeElement).toBe(button());
  writeText.mockResolvedValueOnce(undefined);
  await copy();
  expect(status().textContent).toContain('Address copied');
});

it.each(['resolve', 'reject'] as const)('ignores a timed-out copy that later %ss after a newer attempt', async completion => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  writeText.mockImplementationOnce(() => new Promise<void>((yes, no) => { resolve = yes; reject = no; }));
  await copy();
  await act(async () => vi.advanceTimersByTimeAsync(5001));
  if (completion === 'resolve') writeText.mockRejectedValueOnce(new Error('Clipboard blocked'));
  await copy();
  const latest = status().textContent;
  expect(latest).toContain(completion === 'resolve' ? 'Copy is unavailable' : 'Address copied');
  await act(async () => { if (completion === 'resolve') resolve(); else reject(new Error('Old failure')); });
  expect(status().textContent).toBe(latest);
});

it('reports confirmed success without claiming that the extension is installed', async () => {
  await copy();
  expect(writeText).toHaveBeenCalledTimes(1);
  expect(writeText).toHaveBeenCalledWith('chrome://extensions');
  expect(status().textContent).toContain('Address copied');
  expect(status().textContent).toContain('Paste it into Chrome');
  expect(status().getAttribute('role')).toBe('status');
  expect(button().getAttribute('aria-disabled')).not.toBe('true');
});

it('keeps the manual path when clipboard access is absent', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  await copy();
  expect(status().textContent).toContain('Copy is unavailable. Type chrome://extensions');
  expect(button().getAttribute('aria-disabled')).not.toBe('true');
});

it('clears its pending timer when the installation page closes', async () => {
  const schedule = vi.spyOn(window, 'setTimeout');
  const clear = vi.spyOn(window, 'clearTimeout');
  writeText.mockImplementation(() => new Promise(() => {}));
  await copy();
  const index = schedule.mock.calls.findIndex(call => call[1] === 5000);
  expect(index).toBeGreaterThanOrEqual(0);
  const timer = schedule.mock.results[index].value;
  await act(async () => root.render(createElement('p', null, 'Back in the workspace')));
  expect(clear).toHaveBeenCalledWith(timer);
});
