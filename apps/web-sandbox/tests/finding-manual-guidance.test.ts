import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { scanDocument, type AuditFinding } from '@clearview/analyzer';
import { FindingItem } from '../src/components/FindingItem';

let root: Root;
let container: HTMLDivElement;
let source: HTMLElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // This component test does not establish real browser visibility or scrolling.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(() => [new DOMRect(0, 0, 100, 44)] as unknown as DOMRectList);
  source = document.createElement('section');
  container = document.createElement('div');
  document.body.append(source, container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function actualFinding(markup: string, rule: string): AuditFinding {
  source.innerHTML = markup + '<label><input id="selected-membership" type="checkbox" checked>Membership $29.99/mo</label>';
  const report = scanDocument(source);
  const matches = report.findings.filter(finding => finding.ruleId === rule);
  expect(matches).toHaveLength(1);
  return matches[0];
}

it.each([
  {
    case: 'decorative image with a focus setting',
    markup: '<img id="review-image" role="presentation" alt="" tabindex="0">',
    action: 'The site author should check whether the image needs a meaningful text alternative or an unnecessary focus setting should be removed. No automatic change is offered.',
  },
  {
    case: 'decorative image with conflicting accessibility settings',
    markup: '<img id="review-image" role="presentation" alt="" aria-live="polite">',
    action: 'The site author should resolve the conflicting accessibility settings and provide a meaningful text alternative when needed. No automatic change is offered.',
  },
  {
    case: 'ordinary image without a supported alternative',
    markup: '<img id="review-image">',
    action: 'The site author should provide a meaningful text alternative or mark the image decorative.',
  },
])('preserves cautious guidance and Locate identity for a $case', async ({ markup, action }) => {
  const finding = actualFinding(markup, 'WCAG-1.1.1');
  expect(finding.isAutoRepairable).toBe(false);
  expect(finding.recommendedAction).toBe(action);
  const image = source.querySelector('img')!;
  expect(image.getAttribute('data-clearview-id')).toBe(finding.clearviewId);
  const original = source.innerHTML;
  const locate = vi.fn();
  await act(async () => root.render(createElement(FindingItem, { finding, onLocate: locate })));

  expect(finding.evidenceText).toBe('img');
  expect(container.querySelector('div.finding-context')?.textContent).toBe('Image on this page');
  expect(container.querySelector('blockquote')).toBeNull();
  expect(container.querySelector('.finding-evidence-label')).toBeNull();
  expect(container.querySelector('h4')?.textContent).toBe("Check this image's text alternative");
  expect([...container.querySelectorAll('p')].map(p => p.textContent)).toContain(action);
  expect(container.textContent).not.toContain('An image needs a description');
  expect(container.textContent).toContain('This issue needs manual review.');
  const trigger = container.querySelector<HTMLButtonElement>('button')!;
  expect(trigger.getAttribute('aria-label')).toBe("Find on Page: Check this image's text alternative");
  expect(trigger.getAttribute('data-cv-source')).toBe(finding.clearviewId);
  await act(async () => { trigger.focus(); trigger.click(); });
  expect(locate).toHaveBeenCalledTimes(1);
  expect(locate).toHaveBeenCalledWith(finding.clearviewId, trigger);
  expect(document.activeElement).toBe(trigger);
  expect(source.innerHTML).toBe(original);
  expect(source.querySelector<HTMLInputElement>('#selected-membership')?.checked).toBe(true);
});

it('keeps actual visible img text as a page quotation for a manual control', async () => {
  const finding = actualFinding('<span style="cursor:pointer">img</span>', 'WCAG-2.1.1');
  expect(finding.isAutoRepairable).toBe(false);
  expect(finding.evidenceText).toBe('img');
  await act(async () => root.render(createElement(FindingItem, { finding })));
  expect(container.querySelector('.finding-context')).toBeNull();
  expect(container.querySelectorAll('blockquote')).toHaveLength(1);
  expect(container.querySelector('blockquote')?.textContent).toContain('img');
  expect(container.querySelector('.finding-evidence-label')?.textContent).toBe('From the page');
});

it.each([
  { rule: 'WCAG-2.1.1', markup: '<span style="cursor:pointer">Review account</span>' },
  { rule: 'WCAG-4.1.2', markup: '<input type="button" role="button" value="Review account">' },
])('retains existing manual $rule guidance', async ({ rule, markup }) => {
  const finding = actualFinding(markup, rule);
  expect(finding.isAutoRepairable).toBe(false);
  await act(async () => root.render(createElement(FindingItem, { finding })));
  expect(container.querySelector('h4')?.textContent).toBe(finding.title);
  expect([...container.querySelectorAll('p')].map(p => p.textContent)).toContain(finding.recommendedAction);
});

it('retains the repairable field label and does not add a manual action paragraph', async () => {
  const finding = actualFinding('<input id="member-id" placeholder="Member ID">', 'WCAG-3.3.2');
  expect(finding.isAutoRepairable).toBe(true);
  await act(async () => root.render(createElement(FindingItem, { finding })));
  expect(container.querySelector('h4')?.textContent).toBe('A form field needs a clear label');
  expect([...container.querySelectorAll('p')].map(p => p.textContent)).not.toContain(finding.recommendedAction);
  expect(container.textContent).toContain('A local repair is available for review.');
});
