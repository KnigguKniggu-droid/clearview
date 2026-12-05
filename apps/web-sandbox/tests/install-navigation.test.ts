import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';

let root: Root;
let container: HTMLDivElement;
let originalTitle: string;

beforeEach(async () => {
  originalTitle = document.title;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  history.replaceState(null, '', '/?view=install&context=retained');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(createElement(App)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  document.title = originalTitle;
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ['header', '.header-get-extension'],
  ['footer', '.page-footer button'],
])('returns to the guide heading when setup is reopened from the %s', async (place, selector) => {
  const heading = container.querySelector<HTMLHeadingElement>('#install-title')!;
  const control = [...container.querySelectorAll<HTMLButtonElement>(selector)]
    .find(button => place === 'header' || button.textContent === 'Installation & help')!;
  const previousHistory = history.length;
  const previousUrl = location.href;
  const releaseRequests = vi.mocked(fetch).mock.calls.length;
  control.focus();
  expect(document.activeElement).toBe(control);

  await act(async () => control.click());

  expect(document.activeElement).toBe(heading);
  expect(document.title).toBe('Install the extension — ClearView');
  expect(container.querySelector('#install-title')).toBe(heading);
  expect(history.length).toBe(previousHistory);
  expect(location.href).toBe(previousUrl);
  expect(fetch).toHaveBeenCalledTimes(releaseRequests);
});
