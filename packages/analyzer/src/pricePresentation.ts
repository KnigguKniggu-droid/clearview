import { isVisible, normalize, styleOf } from './dom';

/** Resolve a token's position without borrowing an identical sibling price. */
export function priceTextOffset(context: Element, element: Element, ownOffset: number): number | undefined {
  const fragments: { node: Node; text: string }[] = [];
  const collect = (parent: Element) => {
    if (parent.closest('input, textarea, [contenteditable="true"], [contenteditable=""]')) return;
    for (const node of parent.childNodes) {
      if (node.nodeType === 3) {
        const text = normalize(node.textContent);
        if (text) fragments.push({ node, text });
      } else if (node.nodeType === 1 && isVisible(node as Element)) collect(node as Element);
    }
  };
  collect(context);
  let contextOffset = 0;
  let elementOffset = 0;
  for (const fragment of fragments) {
    if (fragment.node.parentElement === element) {
      if (ownOffset < elementOffset + fragment.text.length) return contextOffset + ownOffset - elementOffset;
      elementOffset += fragment.text.length + 1;
    }
    contextOffset += fragment.text.length + 1;
  }
  return undefined;
}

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
