import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ExportMenu } from '../src/components/ExportMenu';

let root: Root;
let container: HTMLDivElement;
let onExport: ReturnType<typeof vi.fn>;

function render(disabled = false) {
  return act(async () => root.render(createElement(StrictMode, null,
    createElement('button', { id: 'before-export' }, 'Rescan'),
    createElement(ExportMenu, { disabled, onExport }),
    createElement('button', { id: 'after-export' }, 'Review suggested changes'),
  )));
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  onExport = vi.fn();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await render();
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function menu() { return container.querySelector<HTMLDetailsElement>('details.export-menu')!; }
function summary() { return menu().querySelector('summary')!; }
function choices() { return Array.from(menu().querySelectorAll('button')); }
function outside(id = 'after-export') { return container.querySelector<HTMLButtonElement>('#' + id)!; }
async function open() {
  await act(async () => { summary().focus(); summary().click(); });
  expect(menu().open).toBe(true);
}
function key(target: EventTarget, value: string) {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}
function pointer(target: EventTarget) {
  const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

it('keeps native details semantics and the existing export labels', async () => {
  expect(menu().open).toBe(false);
  expect(summary().getAttribute('aria-label')).toBe('Export report');
  expect(choices().map(button => button.textContent)).toEqual(['JSON · Reopen in ClearView', 'Markdown · Read and share']);
  expect(container.querySelector('[role="menu"], [role="menuitem"]')).toBeNull();
  await open();
  await act(async () => summary().click());
  expect(menu().open).toBe(false);
  expect(onExport).not.toHaveBeenCalled();
});

it.each(['summary', 'json'] as const)('Escape from the open %s closes the popup and returns focus to its summary', async target => {
  await open();
  const control = target === 'summary' ? summary() : choices()[0];
  control.focus();
  const event = key(control, 'Escape');
  expect(menu().open).toBe(false);
  expect(document.activeElement).toBe(summary());
  expect(event.defaultPrevented).toBe(true);
  expect(onExport).not.toHaveBeenCalled();
});

it('does not handle closed Escape, other keys or Escape outside the component', async () => {
  summary().focus();
  expect(key(summary(), 'Escape').defaultPrevented).toBe(false);
  await open();
  expect(key(summary(), 'ArrowDown').defaultPrevented).toBe(false);
  expect(key(document, 'Escape').defaultPrevented).toBe(false);
  expect(menu().open).toBe(true);
  expect(document.activeElement).toBe(summary());
});

it('keeps internal Tab focus open and closes on forward focus departure without taking focus back', async () => {
  await open();
  expect(key(summary(), 'Tab').defaultPrevented).toBe(false);
  choices()[0].focus();
  expect(menu().open).toBe(true);
  choices()[1].focus();
  expect(menu().open).toBe(true);
  outside().focus();
  expect(menu().open).toBe(false);
  expect(document.activeElement).toBe(outside());
});

it('closes when focus leaves backward from the summary without stealing the previous control', async () => {
  await open();
  outside('before-export').focus();
  expect(menu().open).toBe(false);
  expect(document.activeElement).toBe(outside('before-export'));
});

it('closes on outside pointerdown without preventing the pointer or stealing its subsequent target focus', async () => {
  await open();
  choices()[0].focus();
  const focus = vi.spyOn(summary(), 'focus');
  const event = pointer(outside());
  expect(menu().open).toBe(false);
  expect(event.defaultPrevented).toBe(false);
  expect(focus).not.toHaveBeenCalled();
  outside().focus();
  expect(document.activeElement).toBe(outside());
  expect(onExport).not.toHaveBeenCalled();
});

it('does not close on a pointerdown inside the disclosure', async () => {
  await open();
  expect(pointer(choices()[0]).defaultPrevented).toBe(false);
  expect(menu().open).toBe(true);
  expect(onExport).not.toHaveBeenCalled();
});

it.each(['json', 'markdown'] as const)('selects %s exactly once, closes and restores summary focus', async format => {
  await open();
  const button = choices()[format === 'json' ? 0 : 1];
  button.focus();
  await act(async () => button.click());
  expect(onExport).toHaveBeenCalledTimes(1);
  expect(onExport).toHaveBeenCalledWith(format);
  expect(menu().open).toBe(false);
  expect(document.activeElement).toBe(summary());
});

it('disables both exports when no report is available, including after a report disappears', async () => {
  await open();
  await render(true);
  for (const button of choices()) {
    expect(button.disabled).toBe(true);
    await act(async () => button.click());
  }
  expect(onExport).not.toHaveBeenCalled();
  expect(menu().open).toBe(true);
  const event = key(summary(), 'Escape');
  expect(event.defaultPrevented).toBe(true);
  expect(menu().open).toBe(false);
});

it('removes the document pointer listener on unmount under StrictMode', async () => {
  await act(async () => root.render(null));
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  await render();
  await open();
  const detachedMenu = menu();
  const added = add.mock.calls.filter(call => call[0] === 'pointerdown');
  expect(added.length).toBeGreaterThan(0);
  await act(async () => root.render(null));
  for (const [, listener, options] of added) expect(remove).toHaveBeenCalledWith('pointerdown', listener, options);
  pointer(document.body);
  expect(detachedMenu.open).toBe(true);
  expect(onExport).not.toHaveBeenCalled();
});
