import { styleOf } from './dom';

function hasLineThrough(element: HTMLElement): boolean {
  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    const style = styleOf(current);
    // Decoration propagates through painted boxes, not ordinary inheritance.
    // display:contents has no decorating box. An atomic/out-of-flow box can
    // decorate its own text, but does not carry an ancestor's line into it.
    if (style.display !== 'contents' && /\bline-through\b/.test(style.textDecorationLine || style.textDecoration)) return true;
    if (/^(?:inline-block|inline-table|inline-flex|inline-grid|inline flow-root|inline table|inline flex|inline grid)$/.test(style.display)
      || /^(?:absolute|fixed)$/.test(style.position) || Boolean(style.cssFloat && style.cssFloat !== 'none')) return false;
  }
  return false;
}

/** Mark reference evidence, never infer cancellation, a refund, or checkbox state. */
export function isPreviousPrice(element: HTMLElement, before: string): boolean {
  // Semantic deletion remains relevant even when its line is visually removed.
  if (element.closest('s, del, strike') || hasLineThrough(element)) return true;
  // Require an adjacent price label; "previous balance" and "was selected at"
  // are not enough. Do not let another amount's label change this price's role.
  return /\b(?:was|formerly|previously|(?:previous|old|original|regular|list|reference|retail)\s+(?:price|rate)|msrp|rrp|compare(?:d)?\s+(?:at|to))\s*[:=–—-]?\s*$/i.test(before);
}
