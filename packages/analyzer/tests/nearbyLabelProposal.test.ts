import { afterEach, describe, expect, it } from 'vitest';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

const fieldMarkup = '<div data-field><span>Patient date of birth</span><input type="text" name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>';

function fixture(markup = fieldMarkup) {
  document.body.innerHTML = `<section style="color:#111827;background:#fff;font-size:16px">${markup}<label data-charge><input type="checkbox" checked>Optional membership $29.99/mo</label></section>`;
  const root = document.querySelector<HTMLElement>('section')!;
  const field = root.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-field] input,[data-field] select,[data-field] textarea')!;
  const membership = root.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  return { root, field, membership };
}

function scanField(root: HTMLElement, field: HTMLElement) {
  const report = scanDocument(root);
  const finding = report.findings.find(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === field.dataset.clearviewId)!;
  expect(finding).toBeDefined();
  return { report, finding };
}

afterEach(() => { document.body.innerHTML = ''; });

describe('qualified nearby field-name proposals', () => {
  it.each(['-1', '-2', ' -1 '])('allows ordinary outer containers with valid negative tabindex %s', tabindex => {
    const { root, field, membership } = fixture(`<main tabindex="${tabindex}"><section tabindex="${tabindex}">${fieldMarkup}</section></main>`);
    const { report, finding } = scanField(root, field);
    expect(finding.proposedAccessibleName).toBe('Patient date of birth');
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(field.getAttribute('aria-label')).toBe('Patient date of birth');
    expect(membership.checked).toBe(true);
    revertSafeMode(root, snapshot);
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(root.querySelector('main')!.getAttribute('tabindex')).toBe(tabindex);
    expect(root.querySelector('main section')!.getAttribute('tabindex')).toBe(tabindex);
  });

  it.each(['0', '1', '-0', '', 'invalid', '-1x', '-1.0', '-2147483649'])('does not allow the outer tabindex value %s', tabindex => {
    const { root, field } = fixture(`<main tabindex="${tabindex}">${fieldMarkup}</main>`);
    expect(scanField(root, field).finding.proposedAccessibleName).toBe('MM / DD / YYYY');
  });

  it.each(['candidate', 'wrapper'])('still rejects a direct %s tabindex even when negative', target => {
    const { root, field } = fixture(`<main tabindex="-1">${fieldMarkup}</main>`);
    (target === 'candidate' ? field.previousElementSibling! : field.parentElement!).setAttribute('tabindex', '-1');
    expect(scanField(root, field).finding.proposedAccessibleName).toBe('MM / DD / YYYY');
  });

  it.each(['role="button"', 'role="region"', 'onclick="return false"', 'data-clickable', 'contenteditable="plaintext-only"'])('retains the outer negative-tabindex exclusion for %s', attributes => {
    const { root, field } = fixture(`<main tabindex="-1" ${attributes}>${fieldMarkup}</main>`);
    expect(scanField(root, field).finding.proposedAccessibleName).toBe('MM / DD / YYYY');
  });

  it.each(['hidden', 'style="display:none"', 'aria-hidden="true"', 'inert'])('does not offer a field-name repair inside a %s negative-tabindex ancestor', attributes => {
    const { root, field } = fixture(`<main tabindex="-1" ${attributes}>${fieldMarkup}</main>`);
    expect(scanDocument(root).findings.some(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === field.dataset.clearviewId)).toBe(false);
  });

  it('does not treat a native interactive ancestor as an ordinary focus container', () => {
    const { root, field } = fixture(`<details open><summary tabindex="-1">${fieldMarkup}</summary></details>`);
    expect(scanField(root, field).finding.proposedAccessibleName).toBe('MM / DD / YYYY');
  });

  it.each(['nonnegative', 'malformed', 'interactive', 'private', 'same-shape-movement'] as const)('expires a reviewed name after outer negative-tabindex context changes: %s', change => {
    const { root, field, membership } = fixture(`<main tabindex="-1"><section tabindex="-1">${fieldMarkup}</section></main>`);
    const { report, finding } = scanField(root, field);
    expect(finding.proposedAccessibleName).toBe('Patient date of birth');
    const ancestor = root.querySelector('main section')!;
    if (change === 'nonnegative') ancestor.setAttribute('tabindex', '0');
    if (change === 'malformed') ancestor.setAttribute('tabindex', '-1x');
    if (change === 'interactive') ancestor.setAttribute('role', 'button');
    if (change === 'private') ancestor.setAttribute('contenteditable', 'true');
    if (change === 'same-shape-movement') {
      const replacement = ancestor.cloneNode(false);
      ancestor.replaceWith(replacement);
      replacement.appendChild(field.parentElement!);
    }
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes[0].status).toBe('skipped');
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(membership.checked).toBe(true);
  });

  it.each([
    ['medical date', fieldMarkup, 'Patient date of birth'],
    ['insurance', '<div data-field><span>Insurance member ID</span><input name="insurance_member_id" placeholder="Member ID"></div>', 'Insurance member ID'],
    ['ID when name absent', '<div data-field><span>Patient date of birth</span><input id="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>', 'Patient date of birth'],
    ['text area', '<div data-field><span>Contact reason</span><textarea name="contact-reason" placeholder="Tell us more"></textarea></div>', 'Contact reason'],
    ['select', '<div data-field><span>Contact method</span><select name="contact_method"><option>Email</option></select></div>', 'Contact method'],
  ])('reviews, applies and restores the exact %s name without changing money or values', (_case, markup, name) => {
    const { root, field, membership } = fixture(markup);
    if (field.tagName !== 'SELECT') field.value = 'PRIVATE-ENTERED-VALUE';
    const { report, finding } = scanField(root, field);
    const before = root.innerHTML;
    expect(finding.proposedAccessibleName).toBe(name);
    expect(finding.recommendedAction).toContain('guessed name');
    expect(finding.isAutoRepairable).toBe(true);
    expect(JSON.stringify(report)).not.toContain('PRIVATE-ENTERED-VALUE');
    expect(field.hasAttribute('aria-label')).toBe(false);
    const snapshot = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes).toEqual([{ findingId: finding.id, clearviewId: finding.clearviewId, status: 'applied' }]);
    expect(field.getAttribute('aria-label')).toBe(name);
    expect(membership.checked).toBe(true);
    if (field.tagName !== 'SELECT') expect(field.value).toBe('PRIVATE-ENTERED-VALUE');
    const appliedReport = scanDocument(root);
    expect(appliedReport.summary.totalImmediateDue).toBe(report.summary.totalImmediateDue);
    expect(appliedReport.summary.totalRecurringMonthly).toBe(29.99);
    expect(appliedReport.financialCommitments).toEqual(report.financialCommitments);
    revertSafeMode(root, snapshot);
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(membership.checked).toBe(true);
    expect(root.innerHTML).toBe(before);
  });

  it.each([
    ['unrelated text', '<div data-field><span>Other information</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['contradictory name despite matching ID', '<div data-field><span>Patient date of birth</span><input name="account" id="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['no identifying attribute', '<div data-field><span>Patient date of birth</span><input placeholder="MM / DD / YYYY"></div>'],
    ['multiple controls', '<div data-field><span>Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"><input name="other"></div>'],
    ['extra wrapper text', '<div data-field>Other instructions<span>Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['broad section', '<section data-field><span>Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></section>'],
    ['hidden candidate', '<div data-field><span hidden>Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['CSS-hidden candidate', '<div data-field><span style="display:none">Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['ARIA-hidden candidate', '<div data-field><span aria-hidden="true">Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['inert candidate', '<div data-field><span inert>Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['editable candidate', '<div data-field><span contenteditable="plaintext-only">Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['interactive candidate', '<div data-field><span role="button">Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['focusable candidate', '<div data-field><span tabindex="0">Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['clickable candidate', '<div data-field><span data-clickable>Patient date of birth</span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['nested candidate content', '<div data-field><span><b>Patient date of birth</b></span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['empty candidate', '<div data-field><span> </span><input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>'],
    ['numeric candidate', '<div data-field><span>12345</span><input name="12345" placeholder="MM / DD / YYYY"></div>'],
    ['overlong candidate', `<div data-field><span>${'A'.repeat(81)}</span><input name="${'A'.repeat(81)}" placeholder="MM / DD / YYYY"></div>`],
  ])('does not promote the %s over the existing placeholder fallback', (_case, markup) => {
    const { root, field } = fixture(markup);
    const { finding } = scanField(root, field);
    expect(finding.proposedAccessibleName).toBe('MM / DD / YYYY');
  });

  it('does not promote a candidate with an assigned click handler or copy entered/editable text', () => {
    const { root, field } = fixture();
    field.previousElementSibling!.addEventListener('click', () => undefined);
    (field.previousElementSibling as HTMLElement).onclick = () => undefined;
    field.value = 'PRIVATE-ENTERED-VALUE';
    const { report, finding } = scanField(root, field);
    expect(finding.proposedAccessibleName).toBe('MM / DD / YYYY');
    expect(JSON.stringify(report)).not.toContain('PRIVATE-ENTERED-VALUE');
  });

  it.each(['placeholder', 'name', 'id'])('keeps the existing overlong primary %s manual', attribute => {
    const attrs = attribute === 'placeholder' ? `name="patient-date-of-birth" placeholder="${'A'.repeat(201)}"`
      : attribute === 'name' ? `name="${'A'.repeat(201)}" id="patient-date-of-birth"` : `id="${'A'.repeat(201)}"`;
    const { root, field } = fixture(`<div data-field><span>Patient date of birth</span><input ${attrs}></div>`);
    const { report, finding } = scanField(root, field);
    expect(finding.isAutoRepairable).toBe(false);
    expect(finding).not.toHaveProperty('proposedAccessibleName');
    expect(applySafeMode(root, report, { findingIds: [finding.id] }).outcomes[0].status).toBe('skipped');
    expect(field.hasAttribute('aria-label')).toBe(false);
  });

  it.each(['text', 'replacement', 'wrapper', 'ancestor', 'extra-control', 'hidden', 'editable'] as const)('rejects changed %s evidence before Apply and allows a fresh review', change => {
    const { root, field, membership } = fixture();
    const { report, finding } = scanField(root, field);
    const sibling = field.previousElementSibling!;
    const wrapper = field.parentElement!;
    if (change === 'text') sibling.textContent = 'Other field';
    if (change === 'replacement') sibling.replaceWith(sibling.cloneNode(true));
    if (change === 'wrapper') {
      const replacement = document.createElement('div');
      wrapper.replaceWith(replacement);
      replacement.append(sibling, field);
    }
    if (change === 'ancestor') {
      const ancestor = document.createElement('div');
      wrapper.replaceWith(ancestor);
      ancestor.append(wrapper);
    }
    if (change === 'extra-control') wrapper.append(document.createElement('input'));
    if (change === 'hidden') sibling.setAttribute('hidden', '');
    if (change === 'editable') sibling.setAttribute('contenteditable', 'true');
    const rejected = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(rejected.outcomes[0].status).toBe('skipped');
    expect(field.hasAttribute('aria-label')).toBe(false);
    expect(membership.checked).toBe(true);
    const fresh = scanField(root, field);
    const applied = applySafeMode(root, fresh.report, { findingIds: [fresh.finding.id] });
    expect(applied.outcomes[0].status).toBe('applied');
    expect(field.getAttribute('aria-label')).toBe(fresh.finding.proposedAccessibleName);
    revertSafeMode(root, applied);
  });

  it('rechecks the relationship after an earlier explicitly selected financial action', () => {
    const { root, field, membership } = fixture();
    const { report, finding } = scanField(root, field);
    const financial = report.findings.find(item => item.ruleId === 'DP-001')!;
    membership.addEventListener('change', () => { field.previousElementSibling!.textContent = 'Changed by the host'; });
    const snapshot = applySafeMode(root, report, { findingIds: [financial.id, finding.id] });
    expect(snapshot.outcomes.find(item => item.findingId === financial.id)?.status).toBe('applied');
    expect(snapshot.outcomes.find(item => item.findingId === finding.id)?.status).toBe('skipped');
    expect(field.hasAttribute('aria-label')).toBe(false);
    revertSafeMode(root, snapshot);
    expect(membership.checked).toBe(true);
  });

  it('rejects serialized proposal changes and retains later host names on Restore', () => {
    const { root, field, membership } = fixture();
    const { report, finding } = scanField(root, field);
    finding.proposedAccessibleName = 'Unreviewed name';
    expect(applySafeMode(root, report, { findingIds: [finding.id] }).outcomes[0].status).toBe('skipped');
    expect(field.hasAttribute('aria-label')).toBe(false);
    const fresh = scanField(root, field);
    const snapshot = applySafeMode(root, fresh.report, { findingIds: [fresh.finding.id] });
    field.setAttribute('aria-label', 'Host-verified purpose');
    revertSafeMode(root, snapshot);
    expect(field.getAttribute('aria-label')).toBe('Host-verified purpose');
    expect(snapshot.revertOutcomes).toContainEqual(expect.objectContaining({ property: 'aria-label', status: 'conflict' }));
    expect(membership.checked).toBe(true);
  });

  it.each([
    '<div data-field><span>Patient date of birth</span><input name="patient-date-of-birth" aria-label="Known purpose" placeholder="MM / DD / YYYY"></div>',
    '<div data-field><span id="purpose">Patient date of birth</span><input name="patient-date-of-birth" aria-labelledby="purpose" placeholder="MM / DD / YYYY"></div>',
    '<div data-field><label for="dob">Patient date of birth</label><input id="dob" name="patient-date-of-birth" placeholder="MM / DD / YYYY"></div>',
    '<div data-field><label>Patient date of birth<input name="patient-date-of-birth" placeholder="MM / DD / YYYY"></label></div>',
  ])('preserves a supported authored label', markup => {
    const { root, field } = fixture(markup);
    expect(scanDocument(root).findings.some(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === field.dataset.clearviewId)).toBe(false);
  });
});
