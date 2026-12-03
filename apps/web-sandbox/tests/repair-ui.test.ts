import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { applySafeMode, revertSafeMode, scanDocument, type AuditReport, type RepairSnapshot } from '@clearview/analyzer';
import { GuardPanel } from '../src/components/GuardPanel';
import { RepairDialog } from '../src/components/RepairDialog';

let root: Root;
let container: HTMLDivElement;
const snapshots: Array<{ source: HTMLElement; snapshot: RepairSnapshot }> = [];
const dialogMethods = new Map(['showModal', 'close'].map(name => [name, Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name)]));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // These stubs allow component mounting. They do not test native modality,
  // browser focus trapping, or the dialog's visual presentation.
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = true; },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = false; },
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  for (const { source, snapshot } of snapshots.splice(0)) revertSafeMode(source, snapshot);
  document.body.replaceChildren();
  for (const [name, descriptor] of dialogMethods) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function fixture(html = '<label><input type="checkbox" checked> Monthly membership $29/mo</label><input placeholder="Account number"><input placeholder="Postal code"><button tabindex="3">Continue</button>') {
  const source = document.createElement('section');
  source.style.cssText = 'color:#111827;background:#fff;font-size:16px';
  source.innerHTML = html;
  document.body.append(source);
  return { source, report: scanDocument(source) };
}

async function render(element: ReactElement) {
  await act(async () => { root.render(element); });
}

function button(name: string): HTMLButtonElement {
  const result = Array.from(container.querySelectorAll('button')).find(item => item.textContent?.trim() === name);
  expect(result, `Expected button: ${name}`).toBeDefined();
  return result!;
}

function labelText(input: HTMLInputElement): string {
  expect(input.labels).toHaveLength(1);
  return input.labels![0].textContent!.trim();
}

function descriptions(input: HTMLInputElement): HTMLElement[] {
  const ids = input.getAttribute('aria-describedby')?.trim().split(/\s+/) ?? [];
  expect(ids.length).toBeGreaterThan(0);
  return ids.map(id => {
    const description = document.getElementById(id);
    expect(description, `Description ${id} must resolve`).not.toBeNull();
    expect(description!.textContent?.trim()).not.toBe('');
    return description!;
  });
}

function review(report: AuditReport, onApply = vi.fn(), key = 'review') {
  return createElement(RepairDialog, { key, report, onApply, onClose: vi.fn() });
}

it.each(['active', 'partial'] as const)('keeps current remaining issue counts beside the %s Apply result', async state => {
  const { source, report: before } = fixture();
  const label = before.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
  const financial = before.findings.find(item => item.ruleId === 'DP-001')!;
  expect(label).toBeDefined();
  expect(financial).toBeDefined();
  if (state === 'partial') {
    const choice = source.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    choice.addEventListener('change', () => { choice.checked = true; });
  }
  const snapshot = applySafeMode(source, before, { findingIds: state === 'partial' ? [label.id, financial.id] : [label.id] });
  snapshots.push({ source, snapshot });
  const current = scanDocument(source);
  expect(current.repairState).toBe(state);
  expect(current.safeModeActive).toBe(true);

  await render(createElement(GuardPanel, {
    report: current, baseline: before, verifiedRemovals: [], selectedOptions: [],
    onReview: vi.fn(), onRevert: vi.fn(), error: '',
  }));
  const counts = Array.from(container.querySelectorAll('dl')).find(list =>
    Array.from(list.querySelectorAll('dt')).some(term => term.textContent === 'Charges & choices'));
  expect(counts).toBeDefined();
  const values = Array.from(counts!.querySelectorAll('dd'), item => Number(item.textContent));
  expect(values).toEqual([
    current.findings.filter(item => item.category !== 'accessibility').length,
    current.findings.filter(item => item.category === 'accessibility').length,
  ]);
  expect(values.reduce((sum, count) => sum + count, 0)).toBe(current.findings.length);
  const summary = counts!.closest('section')!;
  expect(summary.textContent).toMatch(/remaining/i);
  expect(summary.textContent).toContain(`${current.repairSummary.nodes} page element`);
  expect(summary.textContent).toContain('Later site edits may be kept.');
  if (state === 'partial') {
    expect(summary.textContent).toContain('Some selected changes are applied.');
    expect(summary.textContent).toContain(`${current.repairSummary.conflicted} conflicts need review.`);
  }
  expect(button('Restore Original Page').disabled).toBe(false);
});

it('keeps review labels concise and connects each contrast choice to one shared effect and its own evidence', async () => {
  const { report } = fixture('<p style="color:#777;font-size:16px">First disclosure</p><p style="color:#777;font-size:16px">Second disclosure</p><input placeholder="Account number">');
  const contrast = report.findings.filter(item => item.ruleId === 'WCAG-1.4.3');
  expect(contrast).toHaveLength(2);
  expect(contrast[0].recommendedAction).toBe(contrast[1].recommendedAction);
  await render(review(report));
  const dialog = container.querySelector('dialog')!;
  const choices = Array.from(dialog.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  for (const choice of choices) {
    const text = labelText(choice);
    const descriptionText = descriptions(choice).map(item => item.textContent).join(' ');
    expect(text).not.toContain('Optional page change:');
    expect(text).not.toContain('Proposed screen-reader name:');
    expect(report.findings.some(item => descriptionText.includes(item.evidenceText))).toBe(true);
  }
  const contrastChoices = choices.filter(choice => /^Improve text contrast \d+$/.test(labelText(choice)));
  expect(contrastChoices).toHaveLength(2);
  const [first, second] = contrastChoices.map(descriptions);
  const shared = first.filter(description => second.includes(description));
  expect(shared.some(description => description.textContent === contrast[0].recommendedAction)).toBe(true);
  expect(dialog.textContent!.split(contrast[0].recommendedAction)).toHaveLength(2);
  for (const finding of contrast) {
    expect(contrastChoices.filter(choice => descriptions(choice).some(description => description.textContent?.includes(finding.evidenceText)))).toHaveLength(1);
  }
});

it('excludes financial changes by default and includes them only after explicit selection', async () => {
  const { report } = fixture();
  const financial = report.findings.find(item => item.ruleId === 'DP-001')!;
  expect(financial).toBeDefined();
  const onApply = vi.fn();
  await render(review(report, onApply));
  const choice = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
    .find(input => labelText(input) === 'Uncheck selected add-on')!;
  expect(choice).toBeDefined();
  expect(choice.checked).toBe(false);
  expect(descriptions(choice).map(item => item.textContent).join(' ')).toContain('It does not cancel a subscription with the provider.');
  expect(onApply).not.toHaveBeenCalled();
  await act(async () => { button('Apply Selected Changes').click(); });
  expect(onApply.mock.calls[0][0]).toEqual(report.findings.filter(item => item.isAutoRepairable && item.ruleId !== 'DP-001').map(item => item.id));
  await act(async () => { choice.click(); });
  expect(choice.checked).toBe(true);
  await act(async () => { button('Apply Selected Changes').click(); });
  expect(onApply.mock.calls[1][0]).toContain(financial.id);
});

it('shows applicable repair warnings and the exact proposed name without unrelated label or keyboard instructions', async () => {
  const financialOnly = fixture('<label><input type="checkbox" checked> Monthly membership $29/mo</label>').report;
  await render(review(financialOnly));
  let dialog = container.querySelector('dialog')!;
  expect(dialog.textContent).toContain('Nothing has been applied yet.');
  expect(dialog.textContent).not.toMatch(/screen reader|screen-reader|Keyboard changes|Tab access/);
  expect(dialog.textContent).toContain('Changes affect this page only.');

  const { report } = fixture('<input placeholder="Account number"><button tabindex="3">Continue</button><span data-clickable>Open details</span>');
  const label = report.findings.find(item => item.ruleId === 'WCAG-3.3.2')!;
  expect(label.proposedAccessibleName).toBe('Account number');
  expect(report.findings.some(item => item.ruleId === 'WCAG-2.1.1' && item.isAutoRepairable)).toBe(true);
  await render(review(report, vi.fn(), 'applicable-review'));
  dialog = container.querySelector('dialog')!;
  expect(dialog.textContent).toContain('Proposed screen-reader name:');
  expect(dialog.querySelector('q')?.textContent).toBe(label.proposedAccessibleName);
  expect(dialog.textContent).toContain('The visible label may stay the same.');
  expect(dialog.textContent).toContain('The control may look unchanged.');
  for (const finding of report.findings.filter(item => ['WCAG-3.3.2', 'WCAG-2.1.1', 'WCAG-2.4.3'].includes(item.ruleId))) {
    expect(dialog.textContent).toContain(finding.recommendedAction);
  }
});
