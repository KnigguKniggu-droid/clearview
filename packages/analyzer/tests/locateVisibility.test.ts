import { beforeEach, describe, expect, it, vi } from 'vitest';
import { elementId } from '../src/dom';
import { isSourceProvablyClipped } from '../src/index';

function geometry(element: HTMLElement, box: DOMRect, count = 1) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(box);
  vi.spyOn(element, 'getClientRects').mockReturnValue(Array.from({ length: count }, () => box) as unknown as DOMRectList);
  vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(Math.round(box.width));
  vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(Math.round(box.height));
}

function fixture() {
  document.body.innerHTML = '<main style="display:block"><div id="clip" style="display:block;height:0;overflow:clip"><button style="display:inline-block" tabindex="2">Review details</button></div></main>';
  const owner = document.querySelector<HTMLElement>('#clip')!;
  const target = owner.querySelector<HTMLButtonElement>('button')!;
  const outer = document.querySelector<HTMLElement>('main')!;
  geometry(target, new DOMRect(20, 40, 150, 44));
  geometry(owner, new DOMRect(20, 40, 320, 0));
  const id = elementId(target);
  return { target, owner, outer, id };
}

beforeEach(() => { document.body.innerHTML = ''; document.body.removeAttribute('style'); document.documentElement.removeAttribute('style'); });

describe('Locate-only zero-area clip proof', () => {
  it('refuses a zero-height clip without mutating or scrolling and reevaluates expansion', () => {
    const { target, owner, id } = fixture();
    const scroll = vi.fn(); target.scrollIntoView = scroll;
    const before = document.body.innerHTML;
    expect(isSourceProvablyClipped(document, id)).toBe(true);
    expect(scroll).not.toHaveBeenCalled(); expect(document.body.innerHTML).toBe(before);
    owner.style.height = '100px'; geometry(owner, new DOMRect(20, 40, 320, 100));
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it('recognizes a zero-width hidden block aperture', () => {
    const { owner, id } = fixture(); owner.style.overflow = 'hidden';
    geometry(owner, new DOMRect(20, 40, 0, 100));
    expect(isSourceProvablyClipped(document, id)).toBe(true);
  });

  it('does not mistake rounded subpixel client dimensions for zero paint area', () => {
    const { owner, id } = fixture(); geometry(owner, new DOMRect(20, 40, 320, .4));
    expect(owner.clientHeight).toBe(0); expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['visible', 'auto', 'scroll'])('does not expand the proof to overflow %s', overflow => {
    const { owner, id } = fixture(); owner.style.overflow = overflow;
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['target', 'ancestor'] as const)('treats fragmented %s geometry as unproven', which => {
    const { target, owner, id } = fixture();
    geometry(which === 'target' ? target : owner, which === 'target' ? new DOMRect(20, 40, 150, 44) : new DOMRect(20, 40, 320, 0), 2);
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['inline', 'contents', 'table'])('does not use %s ancestor geometry as a block clip proof', display => {
    const { owner, id } = fixture(); owner.style.display = display;
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it('does not infer a block proof for an inline target', () => {
    const { target, id } = fixture(); target.style.display = 'inline';
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['absolute', 'fixed', 'relative', 'sticky'])('treats a %s target as unproven', position => {
    const { target, id } = fixture(); target.style.position = position;
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it('does not prove clipping across a positioned ancestor', () => {
    const { outer, id } = fixture(); outer.style.position = 'relative';
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each([
    ['transform', 'rotate(45deg)'], ['perspective', '100px'], ['rotate', '45deg'],
    ['translate', '10px'], ['scale', '2'], ['offset-path', 'path("M0,0 L10,10")'],
    ['filter', 'blur(1px)'], ['clip-path', 'inset(1px)'], ['mask-image', 'linear-gradient(black,white)'],
  ])('rejects a %s ambiguity above the clipping ancestor', (property, value) => {
    const { outer, id } = fixture(); outer.style.setProperty(property, value);
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it('treats modeled computed zoom above the clipping ancestor as unproven', () => {
    const { outer, id } = fixture();
    // JSDOM drops the CSS zoom declaration. Model its computed value explicitly;
    // this verifies the guard, not native layout or CSS parsing support.
    const readStyle = window.getComputedStyle.bind(window);
    const computed = readStyle(outer), readProperty = computed.getPropertyValue.bind(computed);
    vi.spyOn(computed, 'getPropertyValue').mockImplementation(property => property === 'zoom' ? '2' : readProperty(property));
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => element === outer ? computed : readStyle(element, pseudo));
    expect(window.getComputedStyle(outer).getPropertyValue('zoom')).toBe('2');
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it('does not ignore an extended overflow clip margin', () => {
    const { owner, id } = fixture(); owner.style.setProperty('overflow-clip-margin', '8px');
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['dialog', 'popover'])('does not infer ordinary-ancestor clipping for a possible %s top layer', kind => {
    const { owner, id } = fixture();
    if (kind === 'dialog') { const dialog = document.createElement('dialog'); dialog.open = true; owner.parentElement!.replaceWith(dialog); dialog.append(owner); }
    else owner.setAttribute('popover', '');
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['body', 'html'] as const)('does not use %s overflow propagation as a zero-area ancestor proof', tag => {
    const { owner, target, id } = fixture(); owner.style.overflow = 'visible';
    const root = tag === 'body' ? document.body : document.documentElement;
    root.style.overflow = 'hidden'; geometry(root, new DOMRect(0, 0, 320, 0));
    expect(target.isConnected).toBe(true); expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it.each(['zero target', 'missing target boxes', 'throwing target', 'throwing owner', 'nonfinite owner'] as const)('treats %s geometry as unproven', failure => {
    const { target, owner, id } = fixture();
    if (failure === 'zero target') geometry(target, new DOMRect());
    if (failure === 'missing target boxes') geometry(target, new DOMRect(20, 40, 150, 44), 0);
    if (failure === 'throwing target') vi.spyOn(target, 'getBoundingClientRect').mockImplementation(() => { throw new Error('Unavailable geometry'); });
    if (failure === 'throwing owner') vi.spyOn(owner, 'getBoundingClientRect').mockImplementation(() => { throw new Error('Unavailable geometry'); });
    if (failure === 'nonfinite owner') geometry(owner, new DOMRect(0, 0, NaN, 0));
    expect(isSourceProvablyClipped(document, id)).toBe(false);
  });

  it('does not authorize a replacement that copies the public source ID', () => {
    const { target, id } = fixture(); const replacement = target.cloneNode(true) as HTMLElement;
    target.replaceWith(replacement); geometry(replacement, new DOMRect(20, 40, 150, 44));
    expect(isSourceProvablyClipped(document, id)).toBe(false);
    expect(isSourceProvablyClipped(document, 'cv-999999')).toBe(false);
  });
});
