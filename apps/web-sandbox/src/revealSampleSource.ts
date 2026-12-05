export type SourceRevealResult = 'revealed' | 'canceled' | 'unavailable';

/** Keep native clipping/alignment, but give smooth motion only to the source pane. */
export function revealSampleSource(root: HTMLElement, target: HTMLElement, viewport: HTMLElement | null, canReveal: () => boolean): SourceRevealResult {
  const view = root.ownerDocument.defaultView;
  if (!view || !viewport || root.parentElement !== viewport || !viewport.isConnected || !root.contains(target)) return 'unavailable';
  const ancestors: HTMLElement[] = [];
  for (let ancestor = target.parentElement; ancestor; ancestor = ancestor.parentElement) {
    ancestors.push(ancestor);
    if (ancestor === viewport) break;
  }
  if (ancestors.at(-1) !== viewport) return 'unavailable';
  const valid = () => canReveal() && root.isConnected && target.isConnected && root.parentElement === viewport
    && root.contains(target) && ancestors.every((ancestor, index) =>
      (index === 0 ? target : ancestors[index - 1]).parentElement === ancestor);
  try {
    if (!valid()) return 'canceled';
    const reducedMotion = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const scrollable = (value: string) => /^(auto|scroll|hidden)$/.test(value);
    const boxes = ancestors.filter(ancestor => {
      const style = view.getComputedStyle(ancestor);
      return scrollable(style.overflowY || style.overflow) && ancestor.scrollHeight > ancestor.clientHeight
        || scrollable(style.overflowX || style.overflow) && ancestor.scrollWidth > ancestor.clientWidth;
    }).map(element => ({ element, left: element.scrollLeft, top: element.scrollTop }));
    if (typeof target.scrollIntoView !== 'function' || boxes.some(box =>
      !Number.isFinite(box.left) || !Number.isFinite(box.top) || !reducedMotion && typeof box.element.scrollTo !== 'function')) return 'unavailable';
    if (!valid()) return 'canceled';
    // Let the browser calculate all ancestors, margins, padding and clipping.
    // The document and outer ancestors stay at these measured destinations.
    target.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'nearest' });
    if (!valid()) return 'canceled';
    if (reducedMotion) return 'revealed';
    const moves = boxes.map(box => ({ ...box, destinationLeft: box.element.scrollLeft, destinationTop: box.element.scrollTop }))
      .filter(box => box.left !== box.destinationLeft || box.top !== box.destinationTop);
    if (moves.some(box => !Number.isFinite(box.destinationLeft) || !Number.isFinite(box.destinationTop))) return 'unavailable';
    // This finite plan completes before paint. Never restore or animate the
    // document, visit the assistant branch, or schedule a later correction.
    for (const box of moves) {
      if (!valid()) return 'canceled';
      box.element.scrollTo({ left: box.left, top: box.top, behavior: 'instant' });
    }
    for (const box of moves) {
      if (!valid()) return 'canceled';
      box.element.scrollTo({ left: box.destinationLeft, top: box.destinationTop, behavior: 'smooth' });
    }
    return valid() ? 'revealed' : 'canceled';
  } catch {
    return 'unavailable';
  }
}
