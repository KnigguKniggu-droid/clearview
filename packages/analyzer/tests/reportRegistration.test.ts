import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditAria } from '../src/ariaAudit';
import { isFindingCurrent, isReportForRoot, registerReport, reviewedFindingIds } from '../src/dom';
import type { AuditFinding, AuditReport } from '../src/types';

beforeEach(() => { document.body.innerHTML = ''; });
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

function report(findings: AuditFinding[]): AuditReport {
  return {
    timestamp: '2026-12-04T00:00:00.000Z', findings, financialCommitments: [], limitations: [],
    safeModeActive: false, repairState: 'inactive', repairSummary: { applied: 0, skipped: 0, conflicted: 0, nodes: 0 },
    summary: { totalFindings: findings.length, critical: 0, warning: findings.length, info: 0,
      accessibilityScore: 100, trustScore: 100, overallScore: 100, totalImmediateDue: 0, totalRecurringMonthly: 0 },
  };
}
function fixture(count: number): HTMLElement {
  const root = document.createElement('section');
  root.innerHTML = Array.from({ length: count }, (_, index) => `<img id="source-${index}">`).join('');
  document.body.append(root);
  return root;
}

describe('report registration traversal and private source identity', () => {
  it.each([100, 250])('enumerates %i descendants once without losing any reviewed finding', count => {
    const root = fixture(count);
    const findings = auditAria(root);
    expect(findings).toHaveLength(count);
    const reviewed = report(findings);
    const before = structuredClone(reviewed);
    const query = vi.spyOn(root, 'querySelectorAll');
    expect(registerReport(root, reviewed)).toBe(reviewed);
    // Bound work, not timing. Detector and later validation walks are outside this assertion.
    expect(query.mock.calls.filter(([selector]) => selector === '*')).toHaveLength(1);
    query.mockRestore();
    expect(reviewed).toEqual(before);
    expect(reviewedFindingIds(reviewed)).toEqual(findings.map(item => item.id));
    expect(findings.every(item => isFindingCurrent(root, reviewed, item))).toBe(true);
  });

  it('does not enumerate the root when the report has no findings', () => {
    const root = fixture(100);
    const query = vi.spyOn(root, 'querySelectorAll');
    const reviewed = report([]);
    expect(registerReport(root, reviewed)).toBe(reviewed);
    expect(query).not.toHaveBeenCalled();
    expect(isReportForRoot(root, reviewed)).toBe(true);
    expect(reviewedFindingIds(reviewed)).toEqual([]);
  });

  it('includes the root itself and retains multiple findings for its original node', () => {
    const root = document.createElement('img');
    root.tabIndex = 1;
    document.body.append(root);
    const findings = auditAria(root);
    expect(findings.map(item => item.ruleId)).toEqual(['WCAG-2.4.3', 'WCAG-1.1.1']);
    const reviewed = registerReport(root, report(findings));
    expect(reviewedFindingIds(reviewed)).toEqual(findings.map(item => item.id));
    expect(findings.every(item => isFindingCurrent(root, reviewed, item))).toBe(true);
  });

  it('ignores a prepended copied public ID and a rewritten original public ID', () => {
    const root = fixture(2);
    const original = root.querySelector('img')!;
    const findings = auditAria(root);
    const impostor = original.cloneNode(true) as HTMLElement;
    root.prepend(impostor);
    original.setAttribute('data-clearview-id', 'host-rewritten-id');
    const reviewed = registerReport(root, report(findings));
    expect(findings.every(item => isFindingCurrent(root, reviewed, item))).toBe(true);
    original.remove();
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(false);
    expect(impostor.isConnected).toBe(true);
  });

  it('does not transfer registration to a replacement bearing copied public metadata', () => {
    const root = fixture(1);
    const original = root.querySelector('img')!;
    const findings = auditAria(root);
    const reviewed = registerReport(root, report(findings));
    const replacement = original.cloneNode(true);
    original.replaceWith(replacement);
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(false);
    const freshFindings = auditAria(root);
    const fresh = registerReport(root, report(freshFindings));
    expect(isFindingCurrent(root, fresh, freshFindings[0])).toBe(true);
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(false);
  });

  it('retains scope containment when an original node moves outside its registered root', () => {
    const root = fixture(1);
    const other = document.createElement('aside');
    document.body.append(other);
    const findings = auditAria(root);
    const reviewed = registerReport(root, report(findings));
    other.append(root.querySelector('img')!);
    expect(isReportForRoot(other, reviewed)).toBe(false);
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(false);
  });

  it('binds a detached root without treating its source as connected', () => {
    const root = fixture(1);
    const findings = auditAria(root);
    root.remove();
    const reviewed = registerReport(root, report(findings));
    expect(isReportForRoot(root, reviewed)).toBe(true);
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(false);
    document.body.append(root);
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(true);
    root.remove();
    expect(isFindingCurrent(root, reviewed, findings[0])).toBe(false);
  });
});
