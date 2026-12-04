import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditAria } from '../src/ariaAudit';
import { findElement } from '../src/dom';
import { applySafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });
const imageFindings = () => auditAria(document).filter(item => item.ruleId === 'WCAG-1.1.1');

function addImage(role: string | null, tabindex: string | null, attributes: Record<string, string> = {}) {
  const image = document.createElement('img');
  image.src = 'sample.png';
  if (role !== null) image.setAttribute('role', role);
  if (tabindex !== null) image.setAttribute('tabindex', tabindex);
  for (const [name, value] of Object.entries(attributes)) image.setAttribute(name, value);
  document.body.append(image);
  return image;
}

describe.each(['none', 'presentation'])('image focus conflict with exact role=%s', role => {
  it.each(['0', '-1', '+0', '-2', ' 0suffix', '\t-2tail'])('keeps a source-bound manual finding for tabindex=%j without an alternative', tabindex => {
    const image = addImage(role, tabindex);
    const findings = imageFindings();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: 'WCAG-1.1.1', isAutoRepairable: false });
    expect(findings[0].clearviewId).toBe(image.getAttribute('data-clearview-id'));
    expect(findElement(document, findings[0].clearviewId)).toBe(image);
  });

  it.each(['alt', 'aria-label', 'title'])('accepts a nonempty %s despite focusability', attribute => {
    addImage(role, '0', { [attribute]: 'Account illustration' });
    addImage(role, '-1', { [attribute]: 'Contact illustration' });
    expect(imageFindings()).toEqual([]);
  });

  it.each([null, '', ' \t ', 'not-a-number', '+', '--1'])('retains decoration for absent or invalid tabindex=%j', tabindex => {
    addImage(role, tabindex);
    expect(imageFindings()).toEqual([]);
  });

  it.each(['hidden', 'aria-hidden', 'inert'])('preserves the %s ancestor exclusion despite tabindex', attribute => {
    const wrapper = document.createElement('div');
    wrapper.setAttribute(attribute, attribute === 'aria-hidden' ? 'true' : '');
    document.body.append(wrapper);
    const image = addImage(role, '0');
    wrapper.append(image);
    expect(imageFindings()).toEqual([]);
  });

  // Empty-alt conflicts are a separate unresolved policy. These preserve the
  // existing exclusion; they do not claim that a focused image is accessible.
  it.each(['0', '-1'])('preserves explicit empty-alt policy with tabindex=%s for this bounded change', tabindex => {
    addImage(role, tabindex, { alt: '' });
    expect(imageFindings()).toEqual([]);
  });

  it('does not move focus or call focus while scanning the conflict', () => {
    const anchor = document.createElement('button');
    anchor.textContent = 'Keep focus here';
    document.body.append(anchor);
    anchor.focus();
    addImage(role, '0');
    addImage(role, '-1');
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const report = scanDocument(document);
    expect(document.activeElement).toBe(anchor);
    expect(focus).not.toHaveBeenCalled();
    expect(report.findings.filter(item => item.ruleId === 'WCAG-1.1.1')).toHaveLength(2);
  });

  it('cannot use the manual image finding to repair an image or change a selected financial option', () => {
    document.body.innerHTML = '<label><input id="membership" type="checkbox" checked>Membership $20/mo</label>';
    const checkbox = document.querySelector<HTMLInputElement>('#membership')!;
    const input = vi.fn(), change = vi.fn();
    checkbox.addEventListener('input', input);
    checkbox.addEventListener('change', change);
    const image = addImage(role, '-1');
    const report = scanDocument(document);
    const findings = report.findings.filter(item => item.ruleId === 'WCAG-1.1.1');
    expect(findings).toHaveLength(1);
    const finding = findings[0];
    expect(finding.isAutoRepairable).toBe(false);
    expect(findElement(document, finding.clearviewId)).toBe(image);
    expect(report.summary.totalRecurringMonthly).toBe(20);
    const before = image.outerHTML;
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.records).toEqual([]);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ findingId: finding.id, status: 'skipped' })]);
    expect(image.outerHTML).toBe(before);
    expect(checkbox.checked).toBe(true);
    expect(input).not.toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
    expect(scanDocument(document).financialCommitments).toEqual(report.financialCommitments);
  });
});

it.each(['0', '-1'])('preserves implicit empty-alt policy with tabindex=%s pending separate browser evidence', tabindex => {
  addImage(null, tabindex, { alt: '' });
  expect(imageFindings()).toEqual([]);
});
