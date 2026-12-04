import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accessibleName, findElement } from '../src/dom';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });

describe('control name review describes the bounded detector honestly', () => {
  it.each([
    ['native value caption', '<input id="target" type="button" role="button" value="Open account" tabindex="0">'],
    ['empty role button', '<div id="target" role="button" tabindex="0"></div>'],
  ])('keeps %s in cautious manual review without changing or collecting input values', (_case, markup) => {
    document.body.innerHTML = markup + '<label><input id="choice" type="checkbox" checked>Membership $20/mo</label><input aria-label="Account" value="private-account-198"><textarea aria-label="Notes">private-notes-198</textarea>';
    const target = document.getElementById('target')!;
    const choice = document.querySelector<HTMLInputElement>('#choice')!;
    const events = vi.fn();
    choice.addEventListener('input', events); choice.addEventListener('change', events);
    // This helper deliberately omits input values. An empty result is not a
    // measurement of the browser's accessible name or screen-reader speech.
    expect(accessibleName(target)).toBe('');
    const report = scanDocument(document);
    const manual = report.findings.filter(item => item.ruleId === 'WCAG-4.1.2');
    expect(manual).toHaveLength(1);
    expect(findElement(document, manual[0].clearviewId)).toBe(target);
    expect(manual[0]).toMatchObject({
      title: "Check this button or link's name",
      plainLanguageExplanation: 'ClearView could not confirm a name for this control. A screen reader may still receive one from the page.',
      recommendedAction: 'The site owner should check the name with a screen reader and add or correct it if needed. No automatic change is offered.',
      isAutoRepairable: false,
    });
    expect(manual[0].proposedAccessibleName).toBeUndefined();
    const before = document.body.innerHTML;
    const snapshot = applySafeMode(document, report, { findingIds: [manual[0].id] });
    expect(snapshot.records).toEqual([]);
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ findingId: manual[0].id, status: 'skipped' })]);
    expect(document.body.innerHTML).toBe(before);
    expect(choice.checked).toBe(true);
    expect(events).not.toHaveBeenCalled();
    revertSafeMode(document, snapshot);
    expect(document.body.innerHTML).toBe(before);
    const after = scanDocument(document);
    expect(after.financialCommitments).toEqual(report.financialCommitments);
    expect(after.repairSummary.nodes).toBe(0);
    for (const result of [report, after]) {
      expect(JSON.stringify(result)).not.toContain('Open account');
      expect(JSON.stringify(result)).not.toContain('private-account-198');
      expect(JSON.stringify(result)).not.toContain('private-notes-198');
    }
  });

  it('preserves the existing native input-button detection boundary', () => {
    document.body.innerHTML = '<input id="target" type="button" value="Open account">';
    const target = document.querySelector<HTMLInputElement>('#target')!;
    expect(scanDocument(document).findings.filter(item => item.ruleId === 'WCAG-4.1.2')).toEqual([]);
    expect(target.value).toBe('Open account');
    expect(target.hasAttribute('role')).toBe(false);
  });
});
