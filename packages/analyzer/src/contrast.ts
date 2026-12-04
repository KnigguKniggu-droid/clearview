import { elements, finding, isVisible, ownText, styleOf } from './dom';
import type { AuditFinding, AuditRoot } from './types';

export interface RGBA { r: number; g: number; b: number; a: number }
const white: RGBA = {r:255,g:255,b:255,a:1};
const transparent: RGBA = {r:0,g:0,b:0,a:0};
const clamp = (value: number, max = 255): number => Math.max(0, Math.min(max, value));
export function parseColor(value: string): RGBA | null {
  const color = value.trim().toLowerCase();
  if (color === 'transparent') return {...transparent};
  if (color === 'white') return {...white};
  if (color === 'black' || color === 'canvastext') return {r:0,g:0,b:0,a:1};
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(color);
  if (hex) {
    let digits = hex[1];
    if (digits.length < 5) digits = [...digits].map(digit => digit + digit).join('');
    return {r:parseInt(digits.slice(0,2),16),g:parseInt(digits.slice(2,4),16),b:parseInt(digits.slice(4,6),16),a:digits.length === 8 ? parseInt(digits.slice(6,8),16)/255 : 1};
  }
  const rgb = /^rgba?\((.+)\)$/.exec(color);
  if (!rgb) return null;
  const values = rgb[1].replace(/\//g, ' ').split(/[\s,]+/).filter(Boolean);
  if (values.length < 3 || values.length > 4) return null;
  const channels = values.slice(0,3).map(value => clamp(parseFloat(value) * (value.endsWith('%') ? 2.55 : 1)));
  const alpha = values[3] ? clamp(parseFloat(values[3]) / (values[3].endsWith('%') ? 100 : 1), 1) : 1;
  if ([...channels,alpha].some(value => !Number.isFinite(value))) return null;
  return {r:channels[0],g:channels[1],b:channels[2],a:alpha};
}
export function composite(foreground: RGBA, background: RGBA): RGBA {
  const a = foreground.a + background.a * (1-foreground.a);
  if (!a) return {...transparent};
  const channel = (front: number, back: number) => (front*foreground.a+back*background.a*(1-foreground.a))/a;
  return {r:channel(foreground.r,background.r),g:channel(foreground.g,background.g),b:channel(foreground.b,background.b),a};
}
export function relativeLuminance(color: RGBA): number {
  const linear = (value: number) => {const c = value / 255; return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;};
  return .2126*linear(color.r)+.7152*linear(color.g)+.0722*linear(color.b);
}
export function contrastRatio(first: RGBA, second: RGBA): number {
  const a=relativeLuminance(first),b=relativeLuminance(second);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
function pixel(element: Element, foreground?: RGBA): RGBA | null {
  let result = foreground ?? {...transparent};
  for (let current: Element | null = element; current; current=current.parentElement) {
    const style=styleOf(current);
    const background=parseColor(style.backgroundColor);
    // An unsupported color is harmless only while this layer is completely covered.
    if (!background && result.a !== 1) return null;
    if (background) result=composite(result,background);
    // Keep walking: group opacity can expose a farther background after an opaque layer.
    result={...result,a:result.a*Number(style.opacity || 1)};
  }
  return composite(result,white);
}
export function resolveBackground(element: Element): RGBA | null {return pixel(element);}
export function effectiveOpacity(element: Element): number {
  let opacity=1;
  for (let current: Element|null=element;current;current=current.parentElement) opacity*=Number(styleOf(current).opacity || 1);
  return opacity;
}

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;
const positiveBox = (box: Box): boolean => [box.left, box.top, box.right, box.bottom].every(Number.isFinite)
  && box.right > box.left && box.bottom > box.top;
const intersection = (a: Box, b: Box): Box => ({ left: Math.max(a.left,b.left), top: Math.max(a.top,b.top), right: Math.min(a.right,b.right), bottom: Math.min(a.bottom,b.bottom) });
const covers = (a: Box, b: Box): boolean => a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom;
const none = (value: string | undefined): boolean => !value || value === 'none';

// This is a conservative image-overlap guard, not an image color/paint engine.
// All observations are invocation-local: a later Scan or repair revalidation
// must see image, clipping, opacity and stacking changes immediately.
function hasUnmeasuredImage(element: Element): boolean {
  const images = element.ownerDocument.images;
  if (!images.length) return false;
  const styles = new Map<Element, CSSStyleDeclaration>();
  const bounds = new Map<Element, DOMRect>();
  const style = (node: Element): CSSStyleDeclaration => {
    let result=styles.get(node); if (!result) {result=styleOf(node);styles.set(node,result);} return result;
  };
  const rect = (node: Element): DOMRect => {
    let result=bounds.get(node); if (!result) {result=node.getBoundingClientRect();bounds.set(node,result);} return result;
  };
  const untransformed = (s: CSSStyleDeclaration): boolean => none(s.transform) && none(s.rotate) && none(s.scale) && none(s.translate) && none(s.perspective) && none(s.offsetPath);
  const unmodified = (s: CSSStyleDeclaration): boolean => Number(s.opacity || 1) === 1 && none(s.filter)
    && (!s.mixBlendMode || s.mixBlendMode === 'normal') && untransformed(s) && none(s.clipPath)
    && (!s.clip || s.clip === 'auto') && none(s.maskImage) && none(s.backdropFilter);
  function visibleBounds(image: Element): Box | null {
    let area: Box=rect(image);
    if (!positiveBox(area) || ['hidden','collapse'].includes(style(image).visibility)) return null;
    // Top-layer descendants can escape ordinary ancestor clipping/stacking.
    if (image.closest('dialog[open], [popover]')) return area;
    // Only a proven containing block clips a positioned image. In particular,
    // static overflow wrappers do not clip an absolute descendant whose CB is
    // outside them, and ordinary overflow does not clip viewport-fixed images.
    const position=style(image).position;
    let clipOwner: Element|null=null;
    if (position === 'absolute') {
      for (let parent=image.parentElement;parent;parent=parent.parentElement) {
        const s=style(parent);
        if (!untransformed(s) || !none(s.filter) || /layout|paint|strict|content/.test(s.contain)
          || /transform|perspective|filter|contain/.test(s.willChange) || s.contentVisibility === 'auto') break;
        if (['relative','absolute','fixed','sticky'].includes(s.position)) {clipOwner=parent;break;}
      }
    } else if (position !== 'fixed') clipOwner=image.parentElement;
    for (let node: Element|null=image;node;node=node.parentElement) {
      const s=style(node);
      if (s.display === 'none' || Number(s.opacity || 1) === 0) return null;
      // A zero-area legacy clip cannot paint; other clip shapes stay uncertain.
      const clip=/^rect\(\s*([\d.-]+)px\s*,?\s*([\d.-]+)px\s*,?\s*([\d.-]+)px\s*,?\s*([\d.-]+)px\s*\)$/.exec(s.clip);
      if (clip && ['absolute','fixed'].includes(s.position) && (+clip[3] <= +clip[1] || +clip[2] <= +clip[4])) return null;
      // The border box is an overestimate of the rectangular overflow clip.
      // Disjoint boxes prove absence; remaining intersections do not prove paint.
      const x=/^(hidden|clip|scroll|auto)$/.test(s.overflowX || s.overflow);
      const y=/^(hidden|clip|scroll|auto)$/.test(s.overflowY || s.overflow);
      // Root/body overflow can propagate to the viewport instead of clipping
      // their own border box. That box cannot prove an image is absent.
      if (node !== element.ownerDocument.body && node !== element.ownerDocument.documentElement
        && (node === image || node === clipOwner) && (x || y) && s.display !== 'inline' && s.display !== 'contents') {
        const clipBox=rect(node);
        area={left:x ? Math.max(area.left,clipBox.left) : area.left,right:x ? Math.min(area.right,clipBox.right) : area.right,
          top:y ? Math.max(area.top,clipBox.top) : area.top,bottom:y ? Math.min(area.bottom,clipBox.bottom) : area.bottom};
        if (!positiveBox(area)) return null;
      }
    }
    return area;
  }
  function opaqueCover(image: Element, text: Box[]): boolean {
    let common: Element|null=element;
    while (common && !common.contains(image)) common=common.parentElement;
    if (!common || common === element) return false;
    const branch = (node: Element): Element => {while(node.parentElement && node.parentElement !== common)node=node.parentElement;return node;};
    const front=branch(element),back=branch(image),frontStyle=style(front),backStyle=style(back),commonStyle=style(common);
    const stack = (s: CSSStyleDeclaration): number|null => ['relative','absolute'].includes(s.position) && /^\d+$/.test(s.zIndex) ? Number(s.zIndex) : null;
    const frontZ=stack(frontStyle),backZ=stack(backStyle);
    if (!(commonStyle.isolation === 'isolate' || stack(commonStyle) !== null) || frontZ === null || backZ === null || frontZ <= backZ) return false;
    if (image.closest('dialog[open], [popover]') || element.closest('dialog[open], [popover]')) return false;
    // Axis-aligned rectangles cannot prove polygon coverage after a shared or
    // farther transform. Individual CSS transforms also bypass s.transform.
    for (let ancestor: Element|null=common;ancestor;ancestor=ancestor.parentElement) if (!untransformed(style(ancestor))) return false;
    // Only text-side backgrounds below the common ancestor can cover its image.
    let cover=false;
    for (let node: Element|null=element;node && node !== common;node=node.parentElement) {
      const s=style(node);
      if (!unmodified(s)) return false;
      const background=parseColor(s.backgroundColor);
      const square=!s.borderRadius || s.borderRadius.split(/[\s/]+/).every(value=>parseFloat(value) === 0);
      if (background?.a === 1 && square && (!s.backgroundClip || s.backgroundClip === 'border-box') && text.every(box=>covers(rect(node),box))) cover=true;
    }
    return cover;
  }
  try {
    let text: Box[]|undefined;
    for (const image of images) {
      const raw=rect(image);
      if (!positiveBox(raw)) continue;
      if (!text) {
        text=[];
        for (const node of Array.from(element.childNodes)) {
          if (node.nodeType !== 3 || !node.textContent?.trim()) continue;
          const range=element.ownerDocument.createRange();range.selectNodeContents(node);
          if (typeof range.getClientRects !== 'function') return true;
          text.push(...Array.from(range.getClientRects()).filter(positiveBox));
        }
        if (!text.length) return true;
      }
      // Most site images are elsewhere. Avoid style/ancestor work for them.
      if (!text.some(box=>positiveBox(intersection(raw,box)))) continue;
      const area=visibleBounds(image);
      if (!area) continue;
      const overlap=text.filter(box=>positiveBox(intersection(area,box)));
      if (overlap.length && !opaqueCover(image,overlap)) return true;
    }
    return false;
  } catch {
    // Missing layout support is not a measured ratio (including non-browser DOMs).
    return true;
  }
}
function hasUnsupportedPaint(element: Element): boolean {
  for (let current: Element|null=element;current;current=current.parentElement) {
    const style=styleOf(current);
    if (style.backgroundImage && style.backgroundImage !== 'none' || style.filter && style.filter !== 'none' || style.mixBlendMode && style.mixBlendMode !== 'normal') return true;
  }
  return false;
}
// This candidate ignores IMG paint. Never report it without the image guard.
function cssContrastRatio(element: Element): number | null {
  const color=parseColor(styleOf(element).color || 'black');
  if (!color) return null;
  const foreground=pixel(element,color),background=resolveBackground(element);
  return foreground && background ? contrastRatio(foreground,background) : null;
}
export function getContrastRatio(element: Element): number | null {
  if (hasUnsupportedPaint(element)) return null;
  if (hasUnmeasuredImage(element)) return null;
  return cssContrastRatio(element);
}
function contrastBelow(element: Element, threshold: number): number | null {
  if (hasUnsupportedPaint(element)) return null;
  const candidate=cssContrastRatio(element);
  // Both a sufficient CSS ratio and image-unknown yield no low-contrast finding.
  // Read image geometry only when it can change that decision. All state is fresh.
  if (candidate === null || candidate >= threshold) return null;
  return hasUnmeasuredImage(element) ? null : candidate;
}
export function isLowVisibility(element: Element): boolean {
  if (parseFloat(styleOf(element).fontSize || '16') < 11 || effectiveOpacity(element) < .75) return true;
  const ratio=contrastBelow(element,4.5);
  return ratio !== null && ratio < 4.5;
}

// Contrast eligibility only: recognize a narrow visually-hidden declaration,
// never arbitrary offscreen text. Names, prices and the public ratio stay intact.
function hasTinyOffCanvasClip(element: HTMLElement): boolean {
  try {
    const document=element.ownerDocument,view=document.defaultView;
    if (!view) return false;
    const chain: { node: HTMLElement; style: CSSStyleDeclaration }[]=[];
    for (let node: HTMLElement|null=element;node;node=node.parentElement) chain.push({node,style:styleOf(node)});
    const tiny = (value: string): boolean => /^(?:\d+(?:\.\d+)?|\.\d+)px$/.test(value) && parseFloat(value)>0 && parseFloat(value)<=1;
    const clipped = (value: string): boolean => value==='hidden' || value==='clip';
    // CSS prefilter: normal-size/overflow-visible paths perform no layout reads.
    const index=chain.findIndex(({node,style:s}) => node!==document.body && node!==document.documentElement
      && ['absolute','fixed'].includes(s.position) && tiny(s.width) && tiny(s.height)
      && clipped(s.overflowX || s.overflow) && clipped(s.overflowY || s.overflow));
    if (index<0) return false;
    // overflow:clip can expand its paint area beyond this border box.
    const margin=chain[index].style.overflowClipMargin;
    if (margin && margin!=='0px') return false;
    for (let i=0;i<chain.length;i++) {
      const {node,style:s}=chain[i];
      // Do not infer a clipping relationship across escaped positioning, a
      // top layer or an uncertain coordinate/containing-block transformation.
      if (i<index && !['','static','relative'].includes(s.position)
        || node.matches('dialog[open], [popover]')
        || !none(s.transform) || !none(s.rotate) || !none(s.scale) || !none(s.translate)
        || !none(s.perspective) || !none(s.offsetPath) || !none(s.filter) || !none(s.backdropFilter)
        || /layout|paint|strict|content/.test(s.contain) || /transform|perspective|filter|contain/.test(s.willChange)
        || s.contentVisibility && s.contentVisibility!=='visible'
        || s.direction && s.direction!=='ltr' || s.writingMode && s.writingMode!=='horizontal-tb') return false;
      // Window offsets cannot account for an intervening scroller (including
      // negative RTL scrollLeft). Keep those states eligible for existing checks.
      if (node!==document.body && node!==document.documentElement && (node.scrollLeft!==0 || node.scrollTop!==0)) return false;
    }
    const owner=chain[index],bounds=owner.node.getBoundingClientRect();
    if (!positiveBox(bounds) || bounds.right-bounds.left>1 || bounds.bottom-bounds.top>1) return false;
    const x=owner.style.position==='fixed' ? 0 : view.scrollX;
    const y=owner.style.position==='fixed' ? 0 : view.scrollY;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    // This proven clip bounds all in-flow text paint; no raw Range rectangle
    // can enlarge it. Correct absolute coordinates for ordinary window scroll.
    return bounds.right+x<=0 || bounds.bottom+y<=0;
  } catch {
    // Unavailable geometry is not proof that text is hidden.
    return false;
  }
}

// Contrast eligibility heuristic for far-offscreen direct text. Range rectangles
// describe text advance, not glyph ink: require substantial separation from the
// own overflow clip. This is not a formal paint proof. Names, price evidence and
// the public CSS ratio stay outside this exception.
function hasFarOffscreenIndentedText(element: HTMLElement, style: CSSStyleDeclaration): boolean {
  const clipped = (value: string): boolean => value === 'hidden' || value === 'clip';
  if (!/^-(?:\d+(?:\.\d+)?|\.\d+)px$/.test(style.textIndent) || !(parseFloat(style.textIndent) < 0)
    || !clipped(style.overflowX || style.overflow) || !clipped(style.overflowY || style.overflow)
    || !['block', 'inline-block', 'flow-root'].includes(style.display)) return false;
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)px$/.test(style.fontSize)) return false;
  const fontSize = parseFloat(style.fontSize), separation = Math.max(256, 4 * fontSize);
  if (!Number.isFinite(fontSize) || fontSize <= 0 || !Number.isFinite(separation)) return false;
  const document = element.ownerDocument;
  if (!document.defaultView || element === document.body || element === document.documentElement) return false;
  try {
    // An expanded clip, coordinate change or text effect makes this narrow
    // heuristic uncertain. Ordinary candidates stop before any Range read.
    if (style.overflowClipMargin && style.overflowClipMargin !== '0px') return false;
    let ancestors = 0;
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
      if (++ancestors > 64) return false;
      const s = node === element ? style : styleOf(node), zoom = s.getPropertyValue('zoom');
      const stroke = s.getPropertyValue('-webkit-text-stroke-width');
      if (node.matches('dialog[open], [popover]')
        || !none(s.transform) || !none(s.rotate) || !none(s.scale) || !none(s.translate)
        || !none(s.perspective) || !none(s.offsetPath) || !none(s.filter) || !none(s.backdropFilter)
        || !none(s.clipPath) || s.clip && s.clip !== 'auto' || !none(s.maskImage)
        || !none(s.textShadow) || stroke && !/^(?:0|0px)$/.test(stroke)
        || s.fontStyle && s.fontStyle !== 'normal'
        || zoom && zoom !== '1' && zoom !== 'normal'
        || /layout|paint|strict|content/.test(s.contain) || /transform|perspective|filter|contain/.test(s.willChange)
        || s.contentVisibility && s.contentVisibility !== 'visible'
        || s.direction && s.direction !== 'ltr' || s.writingMode && s.writingMode !== 'horizontal-tb'
        || node.scrollLeft !== 0 || node.scrollTop !== 0) return false;
    }
    const bounds = element.getBoundingClientRect();
    if (!positiveBox(bounds) || element.childNodes.length > 64) return false;
    const separatedLeft = bounds.left - separation;
    if (!Number.isFinite(separatedLeft)) return false;
    let fragments = 0, characters = 0;
    for (const node of element.childNodes) {
      if (node.nodeType !== 3) continue;
      const text = node.textContent ?? '';
      characters += text.length;
      if (characters > 4096) return false;
      if (!text.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if (typeof range.getClientRects !== 'function') return false;
      const rects = range.getClientRects();
      if (!Number.isInteger(rects.length) || rects.length < 1 || rects.length > 64 - fragments) return false;
      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i];
        // Keep candidates at or inside the uncertainty margin. Do not treat
        // advance rectangles touching the clip as glyph-ink bounds.
        if (!rect || !positiveBox(rect) || rect.right >= separatedLeft) return false;
        fragments++;
      }
    }
    return fragments > 0;
  } catch {
    return false;
  }
}

export function auditContrast(root: AuditRoot, targets = elements(root)): AuditFinding[] {
  return targets.flatMap(element => {
    if (!isVisible(element) || !ownText(element)) return [];
    const style=styleOf(element),size=parseFloat(style.fontSize || '16'),weight=style.fontWeight;
    const threshold=size>=24 || size>=18.66 && (Number(weight)>=700 || weight==='bold') ? 3 : 4.5;
    const ratio=contrastBelow(element,threshold);
    if (ratio===null || ratio>=threshold || hasTinyOffCanvasClip(element) || hasFarOffscreenIndentedText(element,style)) return [];
    return [finding(element,'WCAG-1.4.3','accessibility','warning','Text is difficult to read',`Measured contrast is ${ratio.toFixed(2)}:1; this text needs at least ${threshold}:1.`, 'Optional page change: add dark text on a light background and enlarge small text.',true,`${ownText(element)} (${ratio.toFixed(2)}:1)`)];
  });
}
