import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';

let root: Root;
let container: HTMLDivElement;
let originalTitle: string;

beforeEach(() => {
  originalTitle = document.title;
  document.title = 'Initial document';
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  document.title = originalTitle;
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function renderRoute(url: string) {
  history.replaceState(null, '', url);
  const before = { url: location.href, length: history.length };
  await act(async () => root.render(createElement(App)));
  expect(location.href).toBe(before.url);
  expect(history.length).toBe(before.length);
}

it.each([
  ['medical', 'Medical billing sample — ClearView', 'St. Jude Regional'],
  ['subscription', 'Internet checkout sample — ClearView', 'SwiftNet fiber'],
  ['senior', 'Senior tax service sample — ClearView', 'Senior Relief Services'],
  ['utility', 'Energy plan sample — ClearView', 'LoneStar Grid'],
])('names the rendered %s standalone sample even when a view is requested', async (scenario, title, brand) => {
  await renderRoute(`/?standalone=${scenario}&view=install&context=kept#sample`);
  expect(document.title).toBe(title);
  expect(container.querySelector('.standalone .portal-brand strong')?.textContent).toBe(brand);
  expect(container.querySelector('.install-page')).toBeNull();
  expect(container.querySelector('.topbar')).toBeNull();
});

it('opens telecom as the Internet sample alias without rewriting its address', async () => {
  await renderRoute('/?standalone=telecom&view=report&context=alias');
  expect(container.querySelector('.standalone .portal.telecom')).not.toBeNull();
  expect(document.title).toBe('Internet checkout sample — ClearView');
  expect(container.querySelector('.portal-brand strong')?.textContent).toBe('SwiftNet fiber');
  expect(container.querySelector('.report-empty')).toBeNull();
  expect(container.querySelector('.topbar')).toBeNull();
});

it.each([
  ['/', 'Medical Bill demo — ClearView'],
  ['/?view=install', 'Install the extension — ClearView'],
  ['/?view=report', 'Open a saved report — ClearView'],
  ['/?view=unknown&standalone=unknown', 'Medical Bill demo — ClearView'],
  ['/?standalone=unknown&view=install', 'Install the extension — ClearView'],
])('names the actual view at %s', async (url, title) => {
  await renderRoute(url);
  expect(document.title).toBe(title);
});

it('follows scenario and view state without adding scenario history entries', async () => {
  await renderRoute('/?context=retained');
  const initialLength = history.length;
  for (const [scenario, title] of [['subscription', 'Internet Checkout'], ['senior', 'Senior Tax Form']]) {
    await act(async () => container.querySelector<HTMLButtonElement>(`[data-testid=scenario-${scenario}]`)!.click());
    expect(document.title).toBe(`${title} demo — ClearView`);
    expect(history.length).toBe(initialLength);
    expect(location.search).toBe('?context=retained');
  }
  await act(async () => container.querySelector<HTMLButtonElement>('.header-get-extension')!.click());
  expect(document.title).toBe('Install the extension — ClearView');
  expect(history.length).toBe(initialLength + 1);
  history.replaceState(null, '', '/?context=retained');
  await act(async () => window.dispatchEvent(new PopStateEvent('popstate')));
  expect(document.title).toBe('Senior Tax Form demo — ClearView');
  expect(container.querySelector('main h1')?.textContent).toBe('Senior Tax Form');
  expect(history.length).toBe(initialLength + 1);
});
