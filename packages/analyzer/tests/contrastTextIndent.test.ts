import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditContrast, getContrastRatio } from '../src/contrast';
import { accessibleName, ownText } from '../src/dom';
import { extractReceipt } from '../src/receiptExtractor';

// JSDOM does not render text. These Range rectangles are explicit synthetic
// contracts, not measurements from GOV.UK or proof of actual browser paint.
// Rule scope: SC 1.4.3 excludes text invisible to anyone. An icon's contrast and
// the control's accessible name remain separate questions.
// https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
const box = (x: number, y: number, width: number, height: number) => new DOMRect(x, y, width, height);
const ranges = new Map<Node, DOMRect[]>();
let buttonBox: DOMRect;
const target = () => document.querySelector<HTMLButtonElement>('#target')!;
const label = () => target().firstChild as Text;
const findings = () => auditContrast(document, [target()]);
const hiddenText = () => box(-4180, 490, 90, 16);
const visibleText = () => box(825, 490, 35, 16);
const expectFinding = () => {
  const result = findings();
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({
    ruleId: 'WCAG-1.4.3',
    clearviewId: target().getAttribute('data-clearview-id'),
    isAutoRepairable: true,
  });
};

beforeEach(() => {
  ranges.clear();
  buttonBox = box(820, 475, 50, 50);
  document.body.style.background = 'white';
  document.body.innerHTML = `<main><button id="target" type="button" style="display:inline-block;position:relative;width:50px;height:50px;border:0;padding:0;overflow:hidden;text-indent:-5000px;white-space:nowrap;direction:ltr;writing-mode:horizontal-tb;font-size:13.3333px;font-weight:400;color:rgb(29,112,184);background-color:rgb(210,226,241)">Search GOV.UK<svg width="27" height="27" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8" stroke="currentColor" fill="none"></circle></svg></button><label><input id="choice" type="checkbox" checked>Optional membership $29.99/mo</label></main>`;
  ranges.set(label(), [hiddenText()]);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this === target() ? buttonBox : box(0, 0, 1000, 800);
  });
  const create = document.createRange.bind(document);
  vi.spyOn(document, 'createRange').mockImplementation(() => {
    const range = create();
    Object.defineProperty(range, 'getClientRects', {
      configurable: true,
      value: () => ranges.get(range.startContainer) ?? [],
    });
    return range;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.body.removeAttribute('style');
});

describe('contrast eligibility for direct text clipped by negative indentation', () => {
  it.each(['hidden', 'clip'])('omits far-offscreen direct text with overflow:%s', overflow => {
    target().style.overflow = overflow;
    const result = findings();
    expect(ownText(target())).toBe('Search GOV.UK');
    expect(accessibleName(target())).toBe('Search GOV.UK');
    expect(getContrastRatio(target())).toBeCloseTo(3.91, 2);
    expect(result).toEqual([]);
  });

  // Range rectangles measure text advance, not glyph ink. These synthetic
  // boundaries exercise a conservative separation, not a formal paint proof.
  it.each([0.5, 255.5, 256])('retains analysis at a %spx gap from the clip because ink may overhang', gap => {
    ranges.set(label(), [box(buttonBox.left - gap - 90, 490, 90, 16)]);
    expectFinding();
  });

  it('keeps the far-offscreen exception beyond the minimum uncertainty margin', () => {
    ranges.set(label(), [box(buttonBox.left - 300 - 90, 490, 90, 16)]);
    expect(findings()).toEqual([]);
  });

  it.each([400, 512])('retains a large-font candidate at a %spx gap using the scaled uncertainty margin', gap => {
    target().style.fontSize = '128px';
    target().style.color = '#aaa';
    target().style.backgroundColor = 'white';
    ranges.set(label(), [box(buttonBox.left - gap - 90, 490, 90, 128)]);
    expectFinding();
  });

  it('keeps a large-font candidate excluded only beyond its scaled uncertainty margin', () => {
    target().style.fontSize = '128px';
    target().style.color = '#aaa';
    target().style.backgroundColor = 'white';
    ranges.set(label(), [box(buttonBox.left - 600 - 90, 490, 90, 128)]);
    expect(findings()).toEqual([]);
  });

  it.each(['', '0px', '-1px', '1em', 'NaNpx', 'Infinitypx'])('retains analysis for untrusted computed font metrics: %j', fontSize => {
    target().style.color = '#aaa';
    target().style.backgroundColor = 'white';
    const computed = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(element => {
      const style = computed(element);
      if (element === target()) Object.defineProperty(style, 'fontSize', { value: fontSize });
      return style;
    });
    expectFinding();
  });

  it('retains a partially visible first line', () => {
    target().style.textIndent = '-10px';
    ranges.set(label(), [box(810, 490, 40, 16)]);
    expectFinding();
  });

  it('checks every line when only the first line is indented out of view', () => {
    target().style.whiteSpace = 'pre-line';
    label().data = 'Search GOV.UK\nMore help';
    ranges.set(label(), [hiddenText(), box(825, 507, 35, 16)]);
    expectFinding();
  });

  it('checks every nonempty direct text node, not just the first one', () => {
    const laterText = document.createTextNode(' More help');
    target().append(document.createElement('br'), laterText);
    ranges.set(laterText, [visibleText()]);
    expectFinding();
  });

  it('does not infer invisibility from negative indentation without overflow clipping', () => {
    target().style.overflow = 'visible';
    expectFinding();
  });

  it.each(['0px', '10px'])('does not use this exception without negative indentation: %s', indent => {
    target().style.textIndent = indent;
    ranges.set(label(), [visibleText()]);
    expectFinding();
  });

  it('retains text when an expanded overflow clip margin could expose it', () => {
    target().style.overflow = 'clip';
    target().style.setProperty('overflow-clip-margin', '6000px');
    expectFinding();
  });

  it.each(['empty', 'zero-area', 'nonfinite', 'unavailable', 'throws'] as const)('retains analysis with %s text geometry', state => {
    if (state === 'empty') ranges.set(label(), []);
    if (state === 'zero-area') ranges.set(label(), [box(-4180, 490, 0, 16)]);
    if (state === 'nonfinite') ranges.set(label(), [box(Number.NaN, 490, 90, 16)]);
    if (state === 'unavailable') {
      const create = vi.mocked(document.createRange).getMockImplementation()!;
      vi.mocked(document.createRange).mockImplementation(() => {
        const range = create();
        Object.defineProperty(range, 'getClientRects', { value: undefined });
        return range;
      });
    }
    if (state === 'throws') vi.mocked(document.createRange).mockImplementation(() => { throw new Error('Synthetic unavailable Range'); });
    expectFinding();
  });

  it.each(['empty', 'nonfinite'] as const)('retains analysis with %s clipping-box geometry', state => {
    buttonBox = state === 'empty' ? box(820, 475, 0, 0) : box(Number.NaN, 475, 50, 50);
    expectFinding();
  });

  it.each([
    ['transform', 'translateX(10px)'],
    ['rotate', '5deg'],
    ['direction', 'rtl'],
    ['writing-mode', 'vertical-rl'],
    ['text-shadow', '5000px 0 black'],
    ['font-style', 'italic'],
    ['clip-path', 'inset(1px)'],
    ['contain', 'paint'],
    ['will-change', 'transform'],
  ])('retains analysis for an uncertain %s paint or coordinate state', (property, value) => {
    target().style.setProperty(property, value);
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('does not infer an own overflow clip on an inline element', () => {
    target().style.display = 'inline';
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it.each(['self', 'ancestor'] as const)('retains analysis when the %s has scrolled', owner => {
    const scroller = owner === 'self' ? target() : target().parentElement!;
    scroller.scrollLeft = 1;
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('does not discard a late visible fragment when the fragment budget is exceeded', () => {
    ranges.set(label(), [...Array.from({ length: 64 }, hiddenText), visibleText()]);
    expectFinding();
  });

  it('retains analysis instead of traversing an oversized direct-child collection', () => {
    for (let i = 0; i < 65; i++) target().append(document.createComment('bounded collection'));
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('retains analysis instead of measuring an oversized text node', () => {
    label().data = 'A'.repeat(4097);
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('does not treat an uninspected deep ancestor chain as a trusted clip', () => {
    const button = target();
    for (let i = 0; i < 65; i++) {
      const wrapper = document.createElement('div');
      button.parentElement!.insertBefore(wrapper, button);
      wrapper.append(button);
    }
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('does not create text Ranges for ordinary or sufficient-contrast candidates', () => {
    target().style.textIndent = '0px';
    expectFinding();
    expect(document.createRange).not.toHaveBeenCalled();
    target().style.textIndent = '-5000px';
    target().style.color = 'black';
    expect(findings()).toEqual([]);
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('rechecks text after reveal and after hiding it again', () => {
    const hidden = findings();
    target().style.textIndent = '0px';
    ranges.set(label(), [visibleText()]);
    expectFinding();
    target().style.textIndent = '-5000px';
    ranges.set(label(), [hiddenText()]);
    expect(findings()).toEqual([]);
    expect(hidden).toEqual([]);
  });

  it('preserves names, financial evidence, choices, focus and source styles during the audit', () => {
    const choice = document.querySelector<HTMLInputElement>('#choice')!;
    const events: string[] = [];
    choice.addEventListener('input', () => events.push('input'));
    choice.addEventListener('change', () => events.push('change'));
    choice.focus();
    const sourceWithoutMarkers = () => {
      const clone = document.querySelector('main')!.cloneNode(true) as HTMLElement;
      for (const node of clone.querySelectorAll('[data-clearview-id]')) node.removeAttribute('data-clearview-id');
      return clone.outerHTML;
    };
    const before = sourceWithoutMarkers();
    const receipt = extractReceipt(document);
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    findings();
    expect(sourceWithoutMarkers()).toBe(before);
    expect(extractReceipt(document)).toEqual(receipt);
    expect(receipt).toEqual([expect.objectContaining({ numericValue: 29.99, cadence: 'monthly', isPreselected: true })]);
    expect(choice.checked).toBe(true);
    expect(events).toEqual([]);
    expect(document.activeElement).toBe(choice);
    expect(focus).not.toHaveBeenCalled();
    expect(accessibleName(target())).toBe('Search GOV.UK');
    expect(ownText(target())).toBe('Search GOV.UK');
    expect(getContrastRatio(target())).toBeCloseTo(3.91, 2);
  });
});
