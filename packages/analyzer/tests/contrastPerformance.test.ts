import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditContrast, getContrastRatio, isLowVisibility } from '../src/contrast';
import { auditDarkPatterns } from '../src/darkPatterns';
import { extractReceipt } from '../src/receiptExtractor';

// Read-count contracts, not wall-time benchmarks. JSDOM geometry is explicit;
// the separate native comparison validates real layout and scan equivalence.
const rectangles = new Map<string, DOMRect>();
const box = (y = 0) => new DOMRect(0, y, 300, 100);
const target = () => document.getElementById('text') as HTMLElement;
const image = () => document.getElementById('media') as HTMLImageElement;
let imageReads = 0;
let emptyTextGeometry = false;

beforeEach(() => {
  imageReads = 0;
  emptyTextGeometry = false;
  rectangles.clear();
  document.body.style.cssText = 'background:white;color:black;font-size:16px';
  document.body.innerHTML = `<section id="stage" style="position:relative;isolation:isolate;background:white">
    <img id="media" alt="" style="position:absolute;z-index:0">
    <p id="text" style="position:relative;z-index:1;color:black;font-size:20px">Monthly fee $12/mo</p>
  </section>`;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.tagName === 'IMG') {
      imageReads++;
      return box(parseFloat(getComputedStyle(this).top) || 0);
    }
    return rectangles.get(this.id) ?? box();
  });
  const create = document.createRange.bind(document);
  vi.spyOn(document, 'createRange').mockImplementation(() => {
    const range = create();
    Object.defineProperty(range, 'getClientRects', { value: () => emptyTextGeometry ? [] : [rectangles.get(range.startContainer.parentElement?.id ?? '') ?? new DOMRect(20, 20, 160, 24)] });
    return range;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  document.body.removeAttribute('style');
});

describe('image geometry is read only when it can affect a finding', () => {
  it.each([0, 400])('skips geometry for readable text, with image at y=%i', y => {
    image().style.top = `${y}px`;
    expect(auditContrast(document, [target()])).toEqual([]);
    expect(isLowVisibility(target())).toBe(false);
    expect(imageReads).toBe(0);
    expect(document.createRange).not.toHaveBeenCalled();
  });

  it('keeps public high-contrast-over-image measurements unknown', () => {
    expect(getContrastRatio(target())).toBeNull();
    expect(imageReads).toBeGreaterThan(0);
    image().style.top = '400px';
    expect(getContrastRatio(target())).toBe(21);
  });

  it.each(['font-size:9px', 'opacity:.5'])('keeps independent financial visibility evidence without image reads: %s', change => {
    const [property, value] = change.split(':');
    target().style.setProperty(property, value);
    expect(isLowVisibility(target())).toBe(true);
    expect(auditDarkPatterns(document, [target()]).map(f => f.ruleId)).toEqual(['DP-002']);
    expect(extractReceipt(document)[0]).toMatchObject({ numericValue: 12, isHiddenOrLowContrast: true });
    expect(imageReads).toBe(0);
  });

  it.each([
    ['20px', '400', '#767676', false, '4.5'],
    ['20px', '400', '#777777', true, '4.5'],
    ['24px', '400', '#949494', false, '3'],
    ['24px', '400', '#959595', true, '3'],
    ['18.66px', '700', '#949494', false, '3'],
    ['18.65px', '700', '#949494', true, '4.5'],
    ['18.66px', '600', '#949494', true, '4.5'],
  ])('keeps threshold classification for %s/%s/%s', (size, weight, color, fails, threshold) => {
    target().style.fontSize = size;
    target().style.fontWeight = weight;
    target().style.color = color;
    image().style.top = '400px';
    const findings = auditContrast(document, [target()]);
    expect(findings).toHaveLength(fails ? 1 : 0);
    if (fails) {
      expect(findings[0].plainLanguageExplanation).toContain(`at least ${threshold}:1`);
      expect(imageReads).toBeGreaterThan(0);
    } else expect(imageReads).toBe(0);
  });

  it('never emits a low numeric candidate over unknown image paint', () => {
    target().style.color = 'white';
    expect(auditContrast(document, [target()])).toEqual([]);
    expect(isLowVisibility(target())).toBe(false);
    expect(extractReceipt(document)[0]).toMatchObject({ numericValue: 12, isHiddenOrLowContrast: false });
    expect(imageReads).toBeGreaterThan(0);
  });

  it('preserves an emitted numeric failure when an opaque surface covers the image', () => {
    target().style.color = 'white';
    target().style.background = 'white';
    expect(auditContrast(document, [target()])[0].plainLanguageExplanation).toBe('Measured contrast is 1.00:1; this text needs at least 4.5:1.');
    expect(isLowVisibility(target())).toBe(true);
    expect(imageReads).toBeGreaterThan(0);
  });

  it.each(['background-image:linear-gradient(white,black)', 'filter:blur(1px)', 'mix-blend-mode:multiply', 'color:oklch(50% .2 20)'])('keeps unsupported paint unknown: %s', change => {
    const [property, value] = change.split(':');
    target().style.setProperty(property, value);
    expect(getContrastRatio(target())).toBeNull();
    expect(auditContrast(document, [target()])).toEqual([]);
    expect(isLowVisibility(target())).toBe(false);
  });

  it.each(['range-throws', 'range-empty', 'image-throws'])('withholds low numeric findings with %s', failure => {
    target().style.color = 'white';
    if (failure === 'range-throws') vi.mocked(document.createRange).mockImplementation(() => { throw new Error('Missing layout'); });
    if (failure === 'range-empty') emptyTextGeometry = true;
    if (failure === 'image-throws') vi.spyOn(image(), 'getBoundingClientRect').mockImplementation(() => { throw new Error('Missing image geometry'); });
    expect(auditContrast(document, [target()])).toEqual([]);
  });

  it('keeps the public geometry guard before resolving foreground/background colors', () => {
    vi.mocked(document.createRange).mockImplementation(() => { throw new Error('Missing layout'); });
    const read = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(node => new Proxy(read(node), {
      get(style, key, receiver) {
        if (key === 'backgroundColor') throw new Error('Color read must stay after the public guard');
        return Reflect.get(style, key, receiver);
      },
    }));
    expect(getContrastRatio(target())).toBeNull();
  });

  it('re-reads image geometry after finding metadata changes sibling CSS', () => {
    const first = document.createElement('p');
    first.id = 'first'; first.style.color = 'white'; first.textContent = 'First low contrast text';
    document.getElementById('stage')!.before(first);
    rectangles.set('first', new DOMRect(20, 220, 160, 24));
    const css = document.createElement('style');
    css.textContent = '#media{top:400px} #first[data-clearview-id] ~ #stage #media{top:0}';
    document.body.prepend(css);
    target().style.color = 'white';
    const findings = auditContrast(document, [first, target()]);
    expect(first.hasAttribute('data-clearview-id')).toBe(true);
    expect(getComputedStyle(image()).top).toBe('0px');
    expect(findings.map(f => f.clearviewId)).toEqual([first.getAttribute('data-clearview-id')]);
    expect(getContrastRatio(target())).toBeNull();
  });

  it('sees an image added by a synchronous finding-metadata reaction', () => {
    const tag = 'cv-performance-image-inserter';
    if (!customElements.get(tag)) customElements.define(tag, class extends HTMLElement {
      static observedAttributes = ['data-clearview-id'];
      attributeChangedCallback() {
        if (!document.getElementById('media')) {
          const media = document.createElement('img');
          media.id = 'media'; media.style.cssText = 'position:absolute;z-index:0';
          document.getElementById('stage')!.prepend(media);
        }
      }
    });
    image().remove();
    const first = document.createElement(tag);
    first.id = 'first'; first.style.cssText = 'display:block;color:white'; first.textContent = 'First low contrast text';
    document.getElementById('stage')!.before(first);
    target().style.color = 'white';
    const findings = auditContrast(document, [first, target()]);
    expect(image()).not.toBeNull();
    expect(findings.map(f => f.clearviewId)).toEqual([first.getAttribute('data-clearview-id')]);
    expect(getContrastRatio(target())).toBeNull();
  });
});
