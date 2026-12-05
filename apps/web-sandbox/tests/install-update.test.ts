import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { InstallExtension } from '../src/components/InstallExtension';

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mount(search: string) {
  window.history.replaceState(null, '', `/?view=install${search}`);
  await act(async () => root.render(createElement(InstallExtension)));
}

it('opens and focuses the update instructions for an existing inspector link', async () => {
  await mount('&setup=update');
  const details = container.querySelector<HTMLDetailsElement>('#update-clearview');
  expect(details?.open).toBe(true);
  expect(document.activeElement).toBe(details?.querySelector('summary'));
  const firstInstall = container.querySelector('#first-install-title');
  expect(firstInstall).not.toBeNull();
  expect(details!.compareDocumentPosition(firstInstall!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it.each(['', '&setup=unknown'])('keeps normal setup closed and focuses the page heading: %s', async search => {
  await mount(search);
  expect(document.activeElement).toBe(container.querySelector('#install-title'));
  expect(container.querySelector<HTMLDetailsElement>('#update-clearview')?.open).toBe(false);
});

it('does not reopen instructions or take focus when download details finish loading', async () => {
  let finish!: (response: unknown) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => { finish = resolve; })));
  await mount('&setup=update');
  const details = container.querySelector<HTMLDetailsElement>('#update-clearview')!;
  expect(details?.open).toBe(true);
  details.open = false;
  const copy = container.querySelector<HTMLButtonElement>('.copy-chrome-address')!;
  copy.focus();
  await act(async () => finish({ ok: false }));
  expect(details.open).toBe(false);
  expect(document.activeElement).toBe(copy);
  expect(container.querySelector('.extension-build')?.textContent).toContain('Build details are unavailable');
});
