import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditContrast, getContrastRatio, isLowVisibility } from '../src/contrast';
import { accessibleName } from '../src/dom';
import { auditDarkPatterns } from '../src/darkPatterns';
import { extractReceipt } from '../src/receiptExtractor';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

// Explicit JSDOM geometry tests the declaration guard. The C59 installed-browser
// RED/GREEN fixture separately records actual clipped and focus-revealed paint.
const boxes = new Map<string, DOMRect>();
const scrollDescriptors = { scrollX: Object.getOwnPropertyDescriptor(window, 'scrollX')!, scrollY: Object.getOwnPropertyDescriptor(window, 'scrollY')! };
let scrollX = 0, scrollY = 0;
const box = (x = -1, y = 30, width = 1, height = 1) => new DOMRect(x, y, width, height);
const target = () => document.getElementById('text') as HTMLElement;
const owner = () => document.getElementById('clip') as HTMLElement;
const clipped = 'position:absolute;width:1px;height:1px;overflow:hidden';
function fixture(self = false) {
  document.body.innerHTML = self
    ? `<div id="outer"><div id="text" style="${clipped}">Main content</div></div>`
    : `<div id="outer"><a id="clip" href="#destination" style="${clipped}"><span id="text">Skip to content</span></a></div>`;
  boxes.set(self ? 'text' : 'clip', box());
}
const findings = () => auditContrast(document, [target()]);
const expectFailure = () => {
  const result = findings();
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({ ruleId: 'WCAG-1.4.3', isAutoRepairable: true });
  expect(result[0].plainLanguageExplanation).toBe('Measured contrast is 2.32:1; this text needs at least 4.5:1.');
};

beforeEach(() => {
  boxes.clear();
  document.body.style.cssText = 'background:white;color:#aaa;font-size:16px';
  scrollX = scrollY = 0;
  Object.defineProperties(window, { scrollX: { configurable: true, get: () => scrollX }, scrollY: { configurable: true, get: () => scrollY } });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return boxes.get(this.id) ?? box(20, 30, 200, 24);
  });
  vi.spyOn(document, 'createRange');
  fixture();
});
afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperties(window, scrollDescriptors);
  document.body.innerHTML = '';
  document.body.removeAttribute('style');
  document.documentElement.removeAttribute('style');
});

describe('contrast-only tiny off-canvas clipping eligibility', () => {
  it.each([false, true])('omits a proven hidden contrast target, self-clipped=%s', self => {
    fixture(self);
    if (self) boxes.set('text', box(-1, -1));
    expect(findings()).toEqual([]);
    expect(getContrastRatio(target())).toBeCloseTo(2.323, 3);
    expect(target().hasAttribute('data-clearview-id')).toBe(false);
  });

  it('does not require a Range when the complete proven clip is outside the document edge', () => {
    vi.mocked(document.createRange).mockImplementation(() => { throw new Error('Range not available'); });
    expect(findings()).toEqual([]);
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('keeps names and financial extraction outside this contrast-only policy', () => {
    target().textContent = 'Monthly service charge $12/mo';
    expect(findings()).toEqual([]);
    expect(accessibleName(owner())).toBe('Monthly service charge $12/mo');
    expect(isLowVisibility(target())).toBe(true);
    expect(auditDarkPatterns(document, [target()]).map(f => f.ruleId)).toEqual(['DP-002']);
    expect(extractReceipt(document)).toEqual([expect.objectContaining({ numericValue: 12, includedInTotals: true, isHiddenOrLowContrast: true })]);
  });

  it.each(['overflow:visible', 'width:2px', 'height:2px', 'position:static', 'width:auto', 'overflow:auto'])('retains ordinary analysis for an unproven declaration: %s', style => {
    owner().style.cssText = `${clipped};${style}`;
    expectFailure();
    expect(Element.prototype.getBoundingClientRect).not.toHaveBeenCalled();
  });

  it.each([box(-.5, 30), box(20, 30), box(-1, 30, 2, 1)])('retains partial or visible clipping: %j', rect => {
    boxes.set('clip', rect);
    expectFailure();
  });

  it('retains ordinary below-fold text without geometry reads', () => {
    owner().style.cssText = '';
    boxes.set('text', box(0, 2000, 200, 24));
    expectFailure();
    expect(Element.prototype.getBoundingClientRect).not.toHaveBeenCalled();
  });

  it.each(['scrollX', 'scrollY'] as const)('does not confuse a normal document position with window %s', property => {
    if (property === 'scrollX') scrollX = 100; else scrollY = 100;
    boxes.set('clip', property === 'scrollX' ? box(-10, 30) : box(20, -10));
    expectFailure();
  });

  it('accounts for window scroll while retaining the true document-start hidden pattern', () => {
    scrollX = 100;
    boxes.set('clip', box(-101, 30));
    expect(findings()).toEqual([]);
  });

  it('uses viewport coordinates for an ordinary fixed clipping owner', () => {
    owner().style.position = 'fixed';
    scrollX = 100;
    expect(findings()).toEqual([]);
  });

  it('does not suppress a clip whose positive clip margin can expose text', () => {
    owner().style.overflow = 'clip';
    owner().style.setProperty('overflow-clip-margin', '8px');
    expectFailure();
  });

  it('accepts the zero-margin rectangular clip declaration', () => {
    owner().style.overflow = 'clip';
    owner().style.setProperty('overflow-clip-margin', '0px');
    expect(findings()).toEqual([]);
  });

  it('retains current analysis when a root scroll offset is nonfinite', () => {
    scrollX = Number.NaN;
    expectFailure();
  });

  it.each(['scrollLeft', 'scrollTop'] as const)('refuses an intervening scroller with nonzero %s', property => {
    document.getElementById('outer')![property] = 100;
    boxes.set('clip', box(-40, 30));
    expectFailure();
  });

  it.each(['absolute', 'fixed', 'sticky'])('does not assume an escaping %s text descendant is clipped', position => {
    target().style.position = position;
    boxes.set('text', box(20, 300, 200, 24));
    expectFailure();
  });

  it.each(['transform:translateX(1px)', 'rotate:10deg', 'scale:2', 'translate:1px', 'perspective:100px', 'offset-path:path("M 0 0 L 10 0")', 'contain:paint', 'will-change:transform', 'content-visibility:auto', 'direction:rtl', 'writing-mode:vertical-rl'])('refuses ambiguous ancestor coordinate state: %s', style => {
    document.getElementById('outer')!.setAttribute('style', style);
    expectFailure();
    expect(Element.prototype.getBoundingClientRect).not.toHaveBeenCalled();
  });

  it.each(['dialog', 'popover'])('refuses a %s top-layer boundary', kind => {
    const outer = document.getElementById('outer')!;
    if (kind === 'popover') outer.setAttribute('popover', '');
    else {
      const dialog = document.createElement('dialog'); dialog.open = true;
      dialog.style.cssText = 'background:white;color:#aaa';
      outer.replaceWith(dialog); dialog.append(outer);
    }
    expectFailure();
  });

  it('does not use body/root overflow as a tiny clip owner', () => {
    owner().style.cssText = '';
    document.body.style.cssText = `background:white;color:#aaa;font-size:16px;${clipped}`;
    document.documentElement.style.cssText = clipped;
    expectFailure();
    expect(Element.prototype.getBoundingClientRect).not.toHaveBeenCalled();
  });

  it.each(['empty', 'nonfinite', 'throws'])('retains current analysis when clip geometry is %s', failure => {
    if (failure === 'empty') boxes.set('clip', box(-1, 30, 0, 0));
    if (failure === 'nonfinite') boxes.set('clip', box(Number.NaN));
    if (failure === 'throws') vi.spyOn(owner(), 'getBoundingClientRect').mockImplementation(() => { throw new Error('Unavailable geometry'); });
    expectFailure();
  });

  it('reads the revealed and hidden styles afresh for each contrast audit', () => {
    expect(findings()).toEqual([]);
    owner().style.cssText = 'position:relative;width:auto;height:auto;overflow:visible';
    boxes.set('clip', box(16, 12, 155, 24));
    expectFailure();
    owner().style.cssText = clipped;
    boxes.set('clip', box());
    expect(findings()).toEqual([]);
  });

  it('does not add geometry to high-contrast candidates', () => {
    target().style.color = 'black';
    expect(findings()).toEqual([]);
    expect(Element.prototype.getBoundingClientRect).not.toHaveBeenCalled();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('revalidates a visible selected target that becomes clipped through its ancestor', () => {
    owner().style.cssText = 'position:relative;overflow:visible';
    const report = scanDocument(document);
    const finding = report.findings.find(f => f.ruleId === 'WCAG-1.4.3' && f.clearviewId === target().getAttribute('data-clearview-id'))!;
    expect(finding).toBeTruthy();
    const original = target().getAttribute('style');
    owner().style.cssText = clipped;
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ findingId: finding.id, status: 'skipped', reason: 'This finding no longer meets the repair conditions. Rescan before choosing this repair.' })]);
    expect(target().getAttribute('style')).toBe(original);
    expect(document.querySelector('[data-clearview-badge]')).toBeNull();
    revertSafeMode(document, snapshot);
    expect(target().getAttribute('style')).toBe(original);
    expect(owner().style.overflow).toBe('hidden');
  });
});
