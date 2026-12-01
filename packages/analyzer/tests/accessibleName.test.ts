import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditAria } from '../src/ariaAudit';
import { accessibleName, checkboxEvidence, hasControlLabel, isFindingCurrent, sameCheckboxEvidence, visibleText } from '../src/dom';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });
const target = () => document.querySelector<HTMLElement>('#target')!;
const unnamed = () => auditAria(document).filter(item => item.ruleId === 'WCAG-4.1.2');

describe('bounded names from authored descendant alternatives', () => {
  it.each([
    ['text', '<img alt="Account name">', 'Account name'],
    ['checkbox', '<img alt="Receive reminders">', 'Receive reminders'],
    ['text', 'Account name', 'Account name'],
    ['checkbox', 'Receive reminders', 'Receive reminders'],
    ['text', '<img alt="">', ''],
    ['checkbox', '<img alt="">', ''],
  ])('accepts the actual associated label for %s with %s', (type, label, name) => {
    document.body.innerHTML = `<label for="target">${label}</label><input id="target" type="${type}">`;
    expect(accessibleName(target())).toBe(name);
    expect(hasControlLabel(target())).toBe(Boolean(name));
    const missing = scanDocument(document).findings.filter(item => item.ruleId === 'WCAG-3.3.2');
    expect(missing).toHaveLength(name ? 0 : 1);
    if (!name) expect(missing[0].isAutoRepairable).toBe(true);
  });

  it('does not accept title, placeholder or entered value as a persistent label', () => {
    document.body.innerHTML = '<input id="target" title="Tooltip only" placeholder="Hint only" value="private-entered-value">';
    expect(accessibleName(target())).toBe('Tooltip only');
    expect(hasControlLabel(target())).toBe(false);
    const report = scanDocument(document);
    expect(report.findings.some(item => item.ruleId === 'WCAG-3.3.2')).toBe(true);
    expect(JSON.stringify(report)).not.toContain('private-entered-value');
  });

  it('recognizes an authored reference containing an image without falling back to missing references', () => {
    document.body.innerHTML = '<span id="name"><img alt="Account name"></span><input id="target" aria-labelledby="name">';
    expect(hasControlLabel(target())).toBe(true);
    expect(scanDocument(document).findings.some(item => item.ruleId === 'WCAG-3.3.2')).toBe(false);
    target().setAttribute('aria-labelledby', 'missing');
    expect(hasControlLabel(target())).toBe(false);
  });

  it('does not treat plaintext-only entered reference content as a persistent label', () => {
    document.body.innerHTML = '<span id="name" contenteditable="plaintext-only">private-reference</span><input id="target" aria-labelledby="name">';
    expect(accessibleName(target())).toBe('');
    expect(hasControlLabel(target())).toBe(false);
  });

  it.each(['a href="#destination"', 'button type="button"'])('names an image-only native %s without a false unnamed finding', tag => {
    const close = tag.split(' ')[0];
    document.body.innerHTML = `<${tag} id="target"><img alt="Read the guide"></${close}>`;
    expect(accessibleName(target())).toBe('Read the guide');
    expect(unnamed()).toEqual([]);
    expect(visibleText(target())).toBe('');
  });

  it('names a native link from its named role=img descendant', () => {
    document.body.innerHTML = '<a id="target" href="#destination"><span role="img" aria-label="Read the guide"></span></a>';
    expect(accessibleName(target())).toBe('Read the guide');
    expect(unnamed()).toEqual([]);
  });

  it('keeps text and image alternatives in document order', () => {
    document.body.innerHTML = '<a id="target" href="#destination">Read <span><img alt="the guide"></span> or <span role="img" aria-label="contact support">ignored image contents</span></a>';
    expect(accessibleName(target())).toBe('Read the guide or contact support');
    expect(visibleText(target())).toBe('Read or ignored image contents');
  });

  it('preserves own aria-labelledby and aria-label precedence over descendant content', () => {
    document.body.innerHTML = '<p id="name">Explicit reference</p><a id="target" href="#destination" aria-labelledby="name" aria-label="Own label"><img alt="Child alternative">Direct text</a>';
    expect(accessibleName(target())).toBe('Explicit reference');
    target().removeAttribute('aria-labelledby');
    expect(accessibleName(target())).toBe('Own label');
    target().removeAttribute('aria-label');
    expect(accessibleName(target())).toBe('Child alternative Direct text');
  });

  it.each(['', '   '])('retains the unnamed warning for an empty or whitespace alternative (%j)', alt => {
    document.body.innerHTML = `<a id="target" href="#destination"><img alt="${alt}"></a>`;
    expect(accessibleName(target())).toBe('');
    expect(unnamed()).toHaveLength(1);
  });

  it('preserves direct text, decorative-image behavior and anchors without href', () => {
    document.body.innerHTML = '<a id="target" href="#destination">Read the guide<img alt=""><img role="presentation" alt="Decorative"><img role="none" alt="Ornament"></a><a id="named-anchor"></a>';
    expect(accessibleName(target())).toBe('Read the guide');
    expect(unnamed()).toEqual([]);
  });

  it.each(['hidden', 'style="display:none"', 'style="visibility:hidden"', 'aria-hidden="true"', 'inert'])('does not borrow a hidden descendant alternative: %s', attribute => {
    document.body.innerHTML = `<button id="target"><span ${attribute}><img alt="Not exposed"><span role="img" aria-label="Also not exposed"></span></span></button>`;
    expect(accessibleName(target())).toBe('');
    expect(unnamed()).toHaveLength(1);
  });

  it('uses a referenced image name and falls back when references are missing', () => {
    document.body.innerHTML = '<span id="image-name"><img alt="Read the guide"></span><a id="target" href="#destination"><span role="img" aria-labelledby="image-name" aria-label="Fallback"></span></a>';
    expect(accessibleName(target())).toBe('Read the guide');
    document.querySelector('[role="img"]')!.setAttribute('aria-labelledby', 'missing');
    expect(accessibleName(target())).toBe('Fallback');
  });

  it.each(['a href="#destination"', 'div role="button"'])('keeps collapsed details content out of a %s descendant name', tag => {
    document.body.innerHTML = `<${tag} id="target"><details><summary>Read the guide</summary><img alt="Hidden details"></details></${tag.split(' ')[0]}>`;
    expect(accessibleName(target())).toBe('Read the guide');
    document.querySelector('details')!.open = true;
    expect(accessibleName(target())).toBe('Read the guide Hidden details');
  });

  it('terminates cyclic image references without inventing a name', () => {
    document.body.innerHTML = '<a id="target" href="#destination"><span role="img" id="one" aria-labelledby="two"></span></a><span role="img" id="two" aria-labelledby="one"></span>';
    expect(accessibleName(target())).toBe('');
    expect(unnamed()).toHaveLength(1);
  });

  it('preserves an existing direct hidden aria-labelledby text reference', () => {
    document.body.innerHTML = '<span id="name" hidden>Authored label</span><button id="target" aria-labelledby="name"></button>';
    expect(accessibleName(target())).toBe('Authored label');
  });

  it('includes opacity-zero image names as Chromium does without changing visibleText', () => {
    document.body.innerHTML = '<a id="target" href="#destination"><img style="opacity:0" alt="Transparent guide"></a>';
    expect(accessibleName(target())).toBe('Transparent guide');
    expect(visibleText(target())).toBe('');
  });

  it('uses an explicitly referenced hidden subtree image alternative', () => {
    document.body.innerHTML = '<span id="name" hidden><img alt="Hidden referenced guide"></span><a id="target" href="#destination" aria-labelledby="name"></a>';
    expect(accessibleName(target())).toBe('Hidden referenced guide');
  });

  it('uses reference contents without chasing a second labelledby chain', () => {
    document.body.innerHTML = '<span id="one" aria-labelledby="two">First reference</span><span id="two" aria-labelledby="one">Second reference</span><a id="target" href="#destination" aria-labelledby="one"></a>';
    expect(accessibleName(target())).toBe('First reference');
    target().setAttribute('aria-labelledby', 'target');
    target().innerHTML = 'Read <img alt="the guide">';
    expect(accessibleName(target())).toBe('Read the guide');
  });

  it('does not read input, textarea or editable values as descendant names', () => {
    document.body.innerHTML = '<button id="target"><input value="private-account"><textarea>private-notes</textarea><span contenteditable="true">private-editor<img alt="private-alt"></span><span contenteditable="plaintext-only">private-plaintext<img alt="private-plaintext-alt"></span></button>';
    expect(accessibleName(target())).toBe('');
    expect(accessibleName(document.querySelector('input')!)).toBe('');
    expect(accessibleName(document.querySelector('textarea')!)).toBe('');
  });

  it('changes target review evidence when an image alternative changes before Apply', () => {
    document.body.innerHTML = '<button id="target" tabindex="2"><img alt="Pay the copay"></button>';
    const report = scanDocument(document);
    const finding = report.findings.find(item => item.ruleId === 'WCAG-2.4.3')!;
    expect(isFindingCurrent(document, report, finding)).toBe(true);
    document.querySelector('img')!.alt = 'Enroll in a recurring membership';
    expect(isFindingCurrent(document, report, finding)).toBe(false);
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
    expect(target().getAttribute('tabindex')).toBe('2');
  });

  it('binds checkbox consent to a label image name without changing financial text', () => {
    document.body.innerHTML = '<label><input id="target" type="checkbox" checked><img alt="Device protection"> Membership $20/mo</label>';
    const checkbox = target() as HTMLInputElement;
    const input = vi.fn(), change = vi.fn();
    checkbox.addEventListener('input', input); checkbox.addEventListener('change', change);
    const report = scanDocument(document), before = checkboxEvidence(checkbox);
    const finding = report.findings.find(item => item.ruleId === 'DP-001')!;
    expect(accessibleName(checkbox)).toBe('Device protection Membership $20/mo');
    document.querySelector('img')!.alt = 'Travel protection';
    expect(visibleText(document.querySelector('label')!)).toBe('Membership $20/mo');
    expect(sameCheckboxEvidence(checkbox, before)).toBe(false);
    expect(isFindingCurrent(document, report, finding)).toBe(false);
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
    expect(checkbox.checked).toBe(true); expect(input).not.toHaveBeenCalled(); expect(change).not.toHaveBeenCalled();
  });

  it('preserves explicit Apply and Restore when an image-labelled choice is unchanged', () => {
    document.body.innerHTML = '<label><input id="target" type="checkbox" checked><img alt="Device protection"> Membership $20/mo</label>';
    const report = scanDocument(document), finding = report.findings.find(item => item.ruleId === 'DP-001')!;
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'applied' })]);
    expect((target() as HTMLInputElement).checked).toBe(false);
    revertSafeMode(document, snapshot);
    expect((target() as HTMLInputElement).checked).toBe(true);
  });
});
