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

function expectManualImage(image: HTMLImageElement, findings = imageFindings()) {
  expect(findings).toHaveLength(1);
  expect(findings[0]).toMatchObject({ ruleId: 'WCAG-1.1.1', isAutoRepairable: false });
  expect(findings[0].clearviewId).toBe(image.getAttribute('data-clearview-id'));
  expect(findElement(document, findings[0].clearviewId)).toBe(image);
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

  // C193 Chromium AX exposed these focus conflicts as unnamed images. Empty
  // alt alone must not suppress their manual review finding.
  it.each(['0', '-1'])('keeps a manual finding for explicit empty alt with tabindex=%s', tabindex => {
    expectManualImage(addImage(role, tabindex, { alt: '' }));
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

it.each(['0', '-1'])('keeps a manual finding for implicit empty alt with tabindex=%s', tabindex => {
  expectManualImage(addImage(null, tabindex, { alt: '' }));
});

describe('measured image presentation-policy conflicts', () => {
  const globalCases: [string, string, Record<string, string>][] = [
    ['valid description', 'presentation', { 'aria-describedby': 'image-description' }],
    ['empty description', 'none', { 'aria-describedby': '' }],
    ['dangling description', 'presentation', { 'aria-describedby': 'missing-description' }],
    ['empty aria-label', 'presentation', { 'aria-label': '' }],
    ['aria-current false', 'presentation', { 'aria-current': 'false' }],
    ['aria-current page', 'presentation', { 'aria-current': 'page' }],
  ];
  it.each(globalCases)('keeps a manual finding for %s; a description or state is not a name', (_name, role, attributes) => {
    document.body.innerHTML = '<span hidden id="image-description">Illustration for account support.</span>';
    expectManualImage(addImage(role, null, attributes));
  });

  it('keeps the measured named global-ARIA control outside the missing-alternative findings', () => {
    addImage('presentation', null, { 'aria-label': 'Account illustration' });
    expect(imageFindings()).toEqual([]);
  });

  it('does not treat the measured non-global aria-level as a presentation conflict', () => {
    addImage('none', null, { 'aria-level': '2' });
    expect(imageFindings()).toEqual([]);
  });

  it.each(['  presentation  ', 'presentation img', 'not-a-role presentation'])('preserves the measured decorative role sequence %j', role => {
    addImage(role, null);
    expect(imageFindings()).toEqual([]);
  });

  it('keeps the measured img-first role sequence in source-bound manual review', () => {
    expectManualImage(addImage('img presentation', null));
  });

  it.each([null, 'none', 'presentation'])('accepts an authored ARIA name for a focusable empty-alt image with role=%j', role => {
    addImage(role, '0', { alt: '', 'aria-label': 'Account illustration' });
    expect(imageFindings()).toEqual([]);
  });

  it('accepts an explicit authored reference for a focusable empty-alt image', () => {
    document.body.innerHTML = '<span hidden id="image-name">Contact support</span>';
    addImage('presentation', '-1', { alt: '', 'aria-labelledby': 'image-name' });
    expect(imageFindings()).toEqual([]);
  });

  it.each([
    ['input', '<input id="policy-reference" value="private-image-policy-input-$999">'],
    ['textarea', '<textarea id="policy-reference">private-image-policy-notes-$888</textarea>'],
    ['editable', '<span id="policy-reference" contenteditable="true">private-image-policy-edit-$777</span>'],
  ])('does not turn referenced %s values into image names, report evidence or money', (_name, html) => {
    document.body.innerHTML = html;
    const image = addImage('presentation', null, { 'aria-labelledby': 'policy-reference' });
    const report = scanDocument(document);
    expectManualImage(image, report.findings.filter(finding => finding.ruleId === 'WCAG-1.1.1'));
    expect(JSON.stringify(report)).not.toContain('private-image-policy-');
    expect(report.financialCommitments).toEqual([]);
    expect(report.summary.totalImmediateDue).toBe(0);
    expect(report.summary.totalRecurringMonthly).toBe(0);
  });
});

describe('versioned image-only role policy', () => {
  it.each(['button presentation', 'doc-abstract presentation', 'doc-cover presentation',
    'graphics-symbol presentation', 'image presentation', 'unknown heading none'])
  ('does not skip a recognized concrete prefix in %j', role => {
    expectManualImage(addImage(role, null));
  });

  it.each(['widget presentation', 'unknown structure none', 'PRESENTATION',
    '\tNoNe\nimg', 'presentation button', 'presentation presentation'])
  ('resolves the first concrete decorative role in %j', role => {
    addImage(role, null);
    expect(imageFindings()).toEqual([]);
  });

  it('does not split role tokens at non-ASCII whitespace', () => {
    expectManualImage(addImage('presentation\u00a0img', null));
  });

  it.each(['aria-not-a-property', 'aria-level', 'data-current'])('does not invent a global conflict from %s', attribute => {
    addImage('presentation', null, { [attribute]: 'test' });
    expect(imageFindings()).toEqual([]);
  });

  it.each([null, 'none', 'presentation'])('does not treat title as a replacement for explicit empty alt with role=%j', role => {
    // HTML-AAM alt/title precedence; these combinations also receive separate
    // raw browser observations before the integrated candidate is accepted.
    expectManualImage(addImage(role, '0', { alt: '', title: 'Account illustration' }));
  });

  it('rescans the same image after authored evidence changes without moving focus', () => {
    const anchor = document.createElement('button');
    anchor.textContent = 'Keep focus here';
    document.body.append(anchor);
    anchor.focus();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    const image = addImage('presentation', null, { 'aria-describedby': 'missing' });
    const before = imageFindings();
    expectManualImage(image, before);
    image.setAttribute('aria-label', 'Account illustration');
    expect(imageFindings()).toEqual([]);
    image.removeAttribute('aria-label');
    expectManualImage(image);
    image.removeAttribute('aria-describedby');
    expect(imageFindings()).toEqual([]);
    expect(findElement(document, before[0].clearviewId)).toBe(image);
    expect(document.activeElement).toBe(anchor);
    expect(focus).not.toHaveBeenCalled();
  });
});
