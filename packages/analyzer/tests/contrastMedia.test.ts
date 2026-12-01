import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditContrast, getContrastRatio, isLowVisibility } from '../src/contrast';
import { auditDarkPatterns } from '../src/darkPatterns';
import { extractReceipt, receiptTotals } from '../src/receiptExtractor';
import { applySafeMode, revertSafeMode, scanDocument } from '../src/index';

// JSDOM has no layout. These explicit geometry contracts exercise the guard's
// branches; the preserved C53 Chromium fixture supplies independent paint proof.
const boxes = new Map<string, DOMRect>();
let textRects: DOMRect[];
const box = (x = 0, y = 0, width = 300, height = 100) => new DOMRect(x, y, width, height);
const target = () => document.getElementById('text')!;
const image = () => document.getElementById('media')!;
function fixture(cover = false, wrapper = false) {
  document.body.style.background = 'white';
  document.body.innerHTML = `<section id="stage" style="position:relative;isolation:isolate;background:white">
    <img id="media" alt="" style="position:absolute;z-index:0">
    ${wrapper ? '<div id="cover" style="position:relative;z-index:1;background:white">' : ''}
    <p id="text" style="position:relative;z-index:1;color:white;background:${cover ? 'white' : 'transparent'};font-size:20px">Monthly fee $12/mo</p>
    ${wrapper ? '</div>' : ''}</section>`;
}
beforeEach(() => {
  boxes.clear();
  textRects = [box(20, 20, 160, 24)];
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return boxes.get(this.id) ?? box();
  });
  const create = document.createRange.bind(document);
  vi.spyOn(document, 'createRange').mockImplementation(() => {
    const range = create();
    Object.defineProperty(range, 'getClientRects', { value: () => textRects });
    return range;
  });
  fixture();
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.body.removeAttribute('style');
  document.body.removeAttribute('id');
  document.documentElement.removeAttribute('style');
});

describe('overlapping image paint stays unmeasured', () => {
  it('does not claim white-on-white for a transparent text box above an image', () => {
    expect(getContrastRatio(target())).toBeNull();
    expect(auditContrast(document).filter(f => f.clearviewId === target().getAttribute('data-clearview-id'))).toEqual([]);
  });
  it('includes pointer-events:none and aria-hidden images because they can still paint', () => {
    image().setAttribute('aria-hidden', 'true');
    (image() as HTMLElement).style.pointerEvents = 'none';
    expect(getContrastRatio(target())).toBeNull();
  });
  it('preserves a known CSS background without image geometry work', () => {
    image().remove();
    (target().parentElement as HTMLElement).style.background = '#003b64';
    vi.mocked(document.createRange).mockClear();
    expect(getContrastRatio(target())).toBeCloseTo(11.6047368984);
    expect(document.createRange).not.toHaveBeenCalled();
  });
  it.each(['display:none', 'visibility:hidden', 'opacity:0'])('ignores conclusively absent image: %s', style => {
    image().setAttribute('style', style);
    expect(getContrastRatio(target())).toBe(1);
  });
  it('ignores image ancestry with zero opacity', () => {
    const wrap = document.createElement('div');
    image().replaceWith(wrap); wrap.append(imageElement());
    wrap.style.opacity = '0';
    expect(getContrastRatio(target())).toBe(1);
  });
  it('ignores zero-area and unrelated image rectangles without suppressing known failures', () => {
    boxes.set('media', box(0, 0, 0, 0));
    expect(getContrastRatio(target())).toBe(1);
    boxes.set('media', box(500, 500));
    expect(getContrastRatio(target())).toBe(1);
    boxes.set('media', box(0, 75, 300, 25)); // intersects the container's padding, not text
    expect(getContrastRatio(target())).toBe(1);
  });
  it('keeps partial text overlap and large image coverage unknown', () => {
    boxes.set('media', box(170, 20, 80, 80));
    expect(getContrastRatio(target())).toBeNull();
    boxes.set('media', box(-500, -500, 2000, 2000));
    expect(getContrastRatio(target())).toBeNull();
  });
  it('does not treat unknown PNG alpha or incomplete images as transparent', () => {
    expect((image() as HTMLImageElement).naturalWidth).toBe(0);
    expect(getContrastRatio(target())).toBeNull();
  });
  it('returns unknown instead of throwing when text geometry is unavailable', () => {
    vi.mocked(document.createRange).mockImplementation(() => { throw new Error('No layout provider'); });
    expect(getContrastRatio(target())).toBeNull();
  });
  it('returns unknown when no text rectangle can be established in an image-bearing case', () => {
    textRects = [];
    expect(getContrastRatio(target())).toBeNull();
  });
  it('respects a conclusive overflow clip without guessing complex clipping', () => {
    const media = image(), wrap = document.createElement('div');
    wrap.id = 'clip'; wrap.style.overflow = 'hidden'; wrap.style.position = 'relative'; media.replaceWith(wrap); wrap.append(media);
    boxes.set('clip', box(0, 70, 300, 30));
    expect(getContrastRatio(target())).toBe(1);
    boxes.set('clip', box(0, 0, 300, 100));
    wrap.style.clipPath = 'circle(5px at 90% 90%)';
    expect(getContrastRatio(target())).toBeNull();
  });
  it('ignores only a proven zero-area absolute clip', () => {
    (image() as HTMLElement).style.clip = 'rect(0px, 0px, 0px, 0px)';
    expect(getContrastRatio(target())).toBe(1);
    (image() as HTMLElement).style.clip = 'rect(0px, 200px, 100px, 0px)';
    expect(getContrastRatio(target())).toBeNull();
  });
  it.each(['absolute', 'fixed'])('does not clip a %s image at a non-containing overflow ancestor', position => {
    const media = image(), wrap = document.createElement('div');
    wrap.id = 'escape'; wrap.style.overflow = 'hidden';
    media.replaceWith(wrap); wrap.append(media); (media as HTMLElement).style.position = position;
    boxes.set('escape', box(0, 70, 300, 30));
    expect(getContrastRatio(target())).toBeNull();
  });
  it('does not use the body border box when overflow propagates to the viewport', () => {
    document.documentElement.style.overflow = 'visible';
    document.body.id = 'body'; document.body.style.cssText = 'background:white;overflow:hidden;height:100px';
    document.body.innerHTML = '<img id="media" alt="" style="position:relative;top:150px"><p id="text" style="position:absolute;top:160px;color:white">Viewport-clipped image remains behind this text</p>';
    boxes.set('body', box(0, 0, 300, 100)); boxes.set('media', box(0, 150, 300, 100));
    textRects = [box(20, 160, 160, 24)];
    expect(getContrastRatio(target())).toBeNull();
  });
});

function imageElement() { const media = document.createElement('img'); media.id = 'media'; media.alt = ''; return media; }

describe('opaque cover proof is narrow', () => {
  it.each([false, true])('preserves an opaque white cover (intervening wrapper: %s)', wrapper => {
    fixture(!wrapper, wrapper);
    expect(getContrastRatio(target())).toBe(1);
    expect(auditContrast(document).some(f => f.ruleId === 'WCAG-1.4.3')).toBe(true);
  });
  it.each(['opacity:.5', 'clip-path:circle(40%)', 'border-radius:50%', 'transform:rotate(5deg)', 'background-clip:text', 'filter:blur(1px)'])('does not claim an opaque cover with %s', change => {
    fixture(true);
    target().setAttribute('style', target().getAttribute('style') + ';' + change);
    expect(getContrastRatio(target())).toBeNull();
  });
  it('does not let the common ancestor background cover its image descendant', () => {
    expect(getComputedStyle(target().parentElement!).backgroundColor).toBe('rgb(255, 255, 255)');
    expect(getContrastRatio(target())).toBeNull();
  });
  it.each(['auto', '1', '2', '-1'])('does not prove a cover across unsupported image stack level %s', z => {
    fixture(true); (image() as HTMLElement).style.zIndex = z;
    expect(getContrastRatio(target())).toBeNull();
  });
  it('keeps a partial opaque cover unknown', () => {
    fixture(false, true); boxes.set('cover', box(0, 0, 70, 100));
    expect(getContrastRatio(target())).toBeNull();
  });
  it('does not reuse a cover after its opacity or image position changes', () => {
    fixture(true); expect(getContrastRatio(target())).toBe(1);
    (target() as HTMLElement).style.opacity = '.5'; expect(getContrastRatio(target())).toBeNull();
    boxes.set('media', box(500, 500)); expect(getContrastRatio(target())).not.toBeNull();
    boxes.set('media', box()); expect(getContrastRatio(target())).toBeNull();
  });
  it('cannot infer order in an unestablished common stacking context', () => {
    fixture(true); (target().parentElement as HTMLElement).style.isolation = 'auto';
    expect(getContrastRatio(target())).toBeNull();
  });
  it.each(['dialog', 'popover'])('does not place an image in a descendant %s below an opaque branch', kind => {
    fixture(true);
    const media = image(), branch = document.createElement('div'), top = document.createElement(kind === 'dialog' ? 'dialog' : 'div');
    branch.style.cssText = 'position:absolute;z-index:0';
    if (kind === 'dialog') top.setAttribute('open', ''); else top.setAttribute('popover', '');
    media.replaceWith(branch); branch.append(top); top.append(media);
    expect(getContrastRatio(target())).toBeNull();
  });
  it.each(['common', 'outer'])('does not infer opaque polygon coverage from AABBs under a %s transform', where => {
    fixture(true);
    const stage = target().parentElement!;
    const transformed = where === 'common' ? stage : document.body;
    (transformed as HTMLElement).style.transform = 'rotate(45deg)';
    // Geometry rectangles alone cannot prove coverage of transformed polygons.
    expect(getContrastRatio(target())).toBeNull();
  });
  it.each(['rotate:45deg', 'scale:2', 'translate:10px', 'perspective:100px', 'offset-path:path("M 0 0 L 100 100")'])('rejects a cover with individual transform ambiguity: %s', declaration => {
    fixture(true); target().setAttribute('style', target().getAttribute('style') + ';' + declaration);
    expect(getContrastRatio(target())).toBeNull();
  });
});

describe('all contrast consumers share uncertainty', () => {
  it('preserves the price but removes contrast-only hidden-fee evidence', () => {
    expect(isLowVisibility(target())).toBe(false);
    expect(auditDarkPatterns(document).some(f => f.ruleId === 'DP-002')).toBe(false);
    const receipt = extractReceipt(document);
    expect(receipt).toHaveLength(1);
    expect(receipt[0]).toMatchObject({ amountText: '$12/mo', numericValue: 12, cadence: 'monthly', isHiddenOrLowContrast: false, includedInTotals: true });
    expect(receiptTotals(receipt).totalRecurringMonthly).toBe(12);
  });
  it.each(['font-size:9px', 'opacity:.5'])('keeps independent financial visibility evidence: %s', change => {
    target().setAttribute('style', target().getAttribute('style') + ';' + change);
    expect(getContrastRatio(target())).toBeNull();
    expect(isLowVisibility(target())).toBe(true);
    expect(auditDarkPatterns(document).some(f => f.ruleId === 'DP-002')).toBe(true);
    expect(extractReceipt(document)[0].isHiddenOrLowContrast).toBe(true);
  });
  it('revalidates a reviewed repair after a new image appears', () => {
    const media = image(); media.remove();
    const report = scanDocument(document);
    const finding = report.findings.find(f => f.ruleId === 'WCAG-1.4.3')!;
    expect(finding).toBeTruthy();
    target().parentElement!.prepend(media);
    const original = target().getAttribute('style');
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.outcomes).toEqual([expect.objectContaining({ status: 'skipped' })]);
    expect(target().getAttribute('style')).toBe(original);
    revertSafeMode(document, snapshot);
  });
});
