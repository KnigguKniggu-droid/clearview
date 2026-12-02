import { findElement } from './dom';
import type { AuditRoot } from './types';

export const CLIPPED_SOURCE_MESSAGE = 'The page is hiding this source. Open its section on the page, then try Find on Page again.';

const blockBoxes = new Set(['block', 'inline-block', 'flow-root', 'flex', 'inline-flex', 'grid', 'inline-grid']);
const clips = (value: string): boolean => value === 'hidden' || value === 'clip';
const finiteBox = (box: DOMRect): boolean => [box.x, box.y, box.width, box.height].every(Number.isFinite)
  && box.width >= 0 && box.height >= 0;

/** A narrow Locate refusal, not a visibility test. False means unproven.
 * Do not change page layout to reveal a source. No cache survives this call.
 */
export function isSourceProvablyClipped(root: AuditRoot, id: string): boolean {
  const target = findElement(root, id);
  const view = target?.ownerDocument.defaultView;
  if (!target?.isConnected || !view) return false;
  try {
    const targetBoxes = target.getClientRects();
    const targetBox = target.getBoundingClientRect();
    if (targetBoxes.length !== 1 || !finiteBox(targetBox) || targetBox.width <= 0 || targetBox.height <= 0
      || !finiteBox(targetBoxes[0]) || targetBoxes[0].width <= 0 || targetBoxes[0].height <= 0) return false;
    let clipped = false;
    for (let current: HTMLElement | null = target; current; current = current.parentElement) {
      const style = view.getComputedStyle(current);
      // Positioned descendants and top-layer elements can escape ordinary
      // ancestor clips. Inline/fragmented and transformed geometry need a
      // different proof; do not infer it from an axis-aligned bounding box.
      if (current.namespaceURI !== 'http://www.w3.org/1999/xhtml'
        || current.matches('dialog[open], [popover]')
        || style.position && style.position !== 'static'
        || style.display && !blockBoxes.has(style.display)
        || style.writingMode && style.writingMode !== 'horizontal-tb'
        || ['transform', 'perspective', 'translate', 'rotate', 'scale', 'offset-path', 'filter', 'backdrop-filter', 'clip-path', 'mask-image']
          .some(property => { const value = style.getPropertyValue(property); return value !== '' && value !== 'none'; })
        || style.getPropertyValue('zoom') && !['1', 'normal'].includes(style.getPropertyValue('zoom'))) return false;
      // Body/root overflow may propagate to the viewport. Their own zero-size
      // boxes are not proof that a descendant is clipped.
      if (current === target || current === target.ownerDocument.body || current === target.ownerDocument.documentElement) continue;
      const x = clips(style.overflowX || style.overflow), y = clips(style.overflowY || style.overflow);
      if (!x && !y) continue;
      const clipMargin = style.getPropertyValue('overflow-clip-margin');
      if (clipMargin && !/^0(?:px)?$/.test(clipMargin)) return false;
      const boxes = current.getClientRects(), box = current.getBoundingClientRect();
      if (boxes.length !== 1 || !finiteBox(box) || !finiteBox(boxes[0])) return false;
      // client sizes round fractions. Require the real border box to be zero
      // too, so a subpixel aperture does not become a false zero-area proof.
      if (x && box.width === 0 && boxes[0].width === 0 && current.clientWidth === 0
        || y && box.height === 0 && boxes[0].height === 0 && current.clientHeight === 0) clipped = true;
    }
    return clipped;
  } catch {
    // Missing/throwing geometry (including non-layout test DOMs) is unknown.
    return false;
  }
}
