import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auditAria } from '../src/ariaAudit';
import { findElement } from '../src/dom';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });

const buttonRoles = ['button', '  button  ', '\tBUTTON\nlink\r\f', 'BUTTON', 'button link', 'not-a-role button', 'widget button'];
const unnamed = () => auditAria(document).filter(item => item.ruleId === 'WCAG-4.1.2');

function target(role: string): HTMLElement {
  document.body.innerHTML = '<div id="target" tabindex="0"></div>';
  const element = document.getElementById('target')!;
  element.setAttribute('role', role);
  return element;
}

describe('missing control names follow the first recognized button role', () => {
  it.each(buttonRoles)('reports a source-bound manual warning for role=%j', role => {
    const element = target(role);
    const findings = unnamed();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'WCAG-4.1.2', title: "Check this button or link's name", isAutoRepairable: false,
      recommendedAction: 'The site owner should check the name with a screen reader and add or correct it if needed. No automatic change is offered.',
    });
    expect(findElement(document, findings[0].clearviewId)).toBe(element);
    expect(element.getAttribute('role')).toBe(role);
    expect(element.getAttribute('tabindex')).toBe('0');
  });

  it.each(['text', 'aria-label', 'aria-labelledby', 'title'])('accepts an authored %s name across the supported role forms', mechanism => {
    for (const role of buttonRoles) {
      const element = target(role);
      if (mechanism === 'text') element.textContent = 'Open account';
      else if (mechanism === 'aria-labelledby') {
        const label = document.createElement('span');
        label.id = 'name'; label.textContent = 'Open account';
        document.body.append(label);
        element.setAttribute('aria-labelledby', label.id);
      } else element.setAttribute(mechanism, 'Open account');
      expect(unnamed(), `${mechanism} on ${JSON.stringify(role)}`).toHaveLength(0);
    }
  });

  it.each(['group button', 'link button', 'not-a-role', 'button\u00a0link'])('does not reinterpret a non-button role as a button: %j', role => {
    const element = target(role);
    expect(unnamed()).toHaveLength(0);
    expect(element.getAttribute('role')).toBe(role);
  });

  it.each(['hidden', 'aria-hidden', 'inert'])('preserves the %s exclusion', attribute => {
    const element = target('BUTTON link');
    element.setAttribute(attribute, attribute === 'aria-hidden' ? 'true' : '');
    expect(unnamed()).toHaveLength(0);
  });

  it('preserves the existing native button and link check', () => {
    document.body.innerHTML = '<button id="button"></button><a id="link" href="#account"></a><button aria-label="Open account"></button>';
    expect(unnamed().map(item => findElement(document, item.clearviewId)?.id).sort()).toEqual(['button', 'link']);
  });

  it('updates the current source-bound finding when the role or name changes', () => {
    const element = target('group button');
    const current = () => scanDocument(document).findings.filter(item => item.ruleId === 'WCAG-4.1.2');
    expect(current()).toHaveLength(0);
    element.setAttribute('role', 'not-a-role BUTTON');
    const missing = current();
    expect(missing).toHaveLength(1);
    expect(findElement(document, missing[0].clearviewId)).toBe(element);
    element.setAttribute('aria-label', 'Open account');
    expect(current()).toHaveLength(0);
    element.removeAttribute('aria-label');
    expect(current()).toHaveLength(1);
    element.setAttribute('role', 'group button');
    expect(current()).toHaveLength(0);
    expect(element.getAttribute('tabindex')).toBe('0');
  });

  it('never applies a guessed name or changes financial choices from these manual warnings', () => {
    document.body.innerHTML = '<div id="target" role="BUTTON link" tabindex="0"></div><label><input id="choice" type="checkbox" checked>Membership $20/mo</label><input aria-label="Account" value="private-account-197">';
    const element = document.getElementById('target')!;
    const choice = document.querySelector<HTMLInputElement>('#choice')!;
    const financialEvent = vi.fn();
    choice.addEventListener('input', financialEvent);
    choice.addEventListener('change', financialEvent);
    const report = scanDocument(document);
    const manual = report.findings.filter(item => item.ruleId === 'WCAG-4.1.2');
    expect(manual).toHaveLength(1);
    expect(manual.every(item => !item.isAutoRepairable)).toBe(true);
    expect(findElement(document, manual[0].clearviewId)).toBe(element);
    const before = document.body.innerHTML;
    const snapshot = applySafeMode(document, report, { findingIds: manual.map(item => item.id) });
    expect(snapshot.records).toHaveLength(0);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ findingId: manual[0].id, status: 'skipped' })]);
    expect(document.body.innerHTML).toBe(before);
    expect(choice.checked).toBe(true);
    expect(financialEvent).not.toHaveBeenCalled();
    expect(JSON.stringify(report)).not.toContain('private-account-197');
    revertSafeMode(document, snapshot);
    expect(document.body.innerHTML).toBe(before);
    const after = scanDocument(document);
    expect(after.financialCommitments).toEqual(report.financialCommitments);
    expect(after.repairSummary.nodes).toBe(0);
    expect(JSON.stringify(after)).not.toContain('private-account-197');
  });
});
