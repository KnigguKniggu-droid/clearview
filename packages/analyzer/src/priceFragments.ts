import { elements, isVisible, normalize, styleOf } from './dom';
import { isCompletePriceToken, priceToken } from './priceToken';
import type { AuditRoot } from './types';

interface TextRange { node: Text; start: number; end: number }
export interface PriceCandidate {
  element: HTMLElement;
  amountText: string;
  token: string;
  ranges: TextRange[];
  idOffset: string;
  // Native option labels can be authored attributes, not Text nodes. Keep their
  // real source and isolated displayed text without synthesizing DOM ranges.
  nativeOption?: { select: HTMLSelectElement; text: string; offset: number };
}
const editable = 'input, textarea, [contenteditable="true" i], [contenteditable=""], [contenteditable="plaintext-only" i]';
const inlineTags = /^(?:SPAN|STRONG|B|EM|SMALL|SUP|SUB|S|DEL|STRIKE|I|U|INS|MARK|ABBR)$/;
const maxFragments = 64;
const maxCharacters = 256;

/** Price-only paint boundary; do not change accessibility exposure or isVisible. */
function fullyClipped(element: HTMLElement): boolean {
  for (let current: HTMLElement | null = element; current; current = current.parentElement) {
    const style = styleOf(current);
    const positioned = /^(?:absolute|fixed)$/.test(style.position);
    if (positioned) {
      const rect = /^rect\(\s*(-?\d+(?:\.\d+)?)(?:px)?\s*,\s*(-?\d+(?:\.\d+)?)(?:px)?\s*,\s*(-?\d+(?:\.\d+)?)(?:px)?\s*,\s*(-?\d+(?:\.\d+)?)(?:px)?\s*\)$/i.exec(style.clip);
      if (rect && (+rect[3] <= +rect[1] || +rect[2] <= +rect[4])) return true;
    }
    const inset = /^inset\(\s*([\d.%\s]+)\s*\)$/i.exec(style.clipPath);
    if (style.display !== 'contents' && inset) {
      const values = inset[1].trim().split(/\s+/);
      if (values.length >= 1 && values.length <= 4 && values.every(value => /^\d+(?:\.\d+)?%$/.test(value))) {
        const top = parseFloat(values[0]), right = parseFloat(values[1] ?? values[0]);
        const bottom = parseFloat(values[2] ?? values[0]), left = parseFloat(values[3] ?? values[1] ?? values[0]);
        if (top + bottom >= 100 || left + right >= 100) return true;
      }
    }
    // An escaping positioned descendant needs painting evidence we do not have.
    if (positioned) return false;
  }
  return false;
}

function isComponent(text: string): boolean {
  return !text.replace(/(?:USD|CAD|AUD|NZD|EUR|GBP|US|CA|AU|NZ|HK|SG|month|mo|year|yr|kWh|seat|user|unit|person|license|GB|minute|hour)/gi, '')
    .replace(/[\s\d$€£.,/+−-]/g, '');
}
function commonElement(ranges: TextRange[]): HTMLElement {
  let element = ranges[0].node.parentElement!;
  while (!ranges.every(range => element.contains(range.node))) element = element.parentElement!;
  return element;
}
function overlaps(a: TextRange[], b: TextRange[]): boolean {
  return a.some(left => b.some(right => left.node === right.node && left.start < right.end && right.start < left.end));
}

/** Private DOM text ranges prevent partial-token duplicates and retain the source. */
export function collectPriceCandidates(root: AuditRoot): PriceCandidate[] {
  const plain: PriceCandidate[] = [];
  const composite: PriceCandidate[] = [];
  const nativeOptions: PriceCandidate[] = [];
  const rejected = new Map<Text, TextRange[]>();
  const overlapsRejected = (ranges: TextRange[]): boolean => ranges.some(range => overlaps([range], rejected.get(range.node) ?? []));
  const compositeStarts = new Map<Text, Set<number>>();
  const wrappers = new Map<HTMLElement, Text[] | null>();
  // This collector performs reads only. Discard these results before source-ID
  // writes and later classification, which can observe changed host styles.
  const visibility = new Map<HTMLElement, boolean>();
  const clipping = new Map<HTMLElement, boolean>();
  const visible = (element: HTMLElement): boolean => {
    if (!visibility.has(element)) visibility.set(element, isVisible(element));
    return visibility.get(element)!;
  };
  const clipped = (element: HTMLElement): boolean => {
    if (!clipping.has(element)) clipping.set(element, fullyClipped(element));
    return clipping.get(element)!;
  };
  const all = elements(root);
  const parts = (element: HTMLElement): Text[] | null => {
    if (wrappers.has(element)) return wrappers.get(element)!;
    if (!inlineTags.test(element.tagName) || !visible(element) || element.closest(editable)
      || element.matches('[role="button"], [role="link"], [tabindex]') || clipped(element)) {
      wrappers.set(element, null); return null;
    }
    const style = styleOf(element);
    if (!['', 'inline', 'inline-block', 'contents'].includes(style.display)
      || /^(?:absolute|fixed)$/.test(style.position) || Boolean(style.cssFloat && style.cssFloat !== 'none')) {
      wrappers.set(element, null); return null;
    }
    const nodes: Text[] = [];
    for (const child of element.childNodes) {
      if (child.nodeType === 3 && isComponent(child.textContent ?? '')) nodes.push(child as Text);
      else if (child.nodeType === 1) {
        if ((child as Element).hasAttribute('data-clearview-badge')) continue;
        const nested = parts(child as HTMLElement);
        if (!nested) { wrappers.set(element, null); return null; }
        nodes.push(...nested);
      } else if (child.nodeType !== 8) { wrappers.set(element, null); return null; }
      if (nodes.length > maxFragments) { wrappers.set(element, null); return null; }
    }
    wrappers.set(element, nodes); return nodes;
  };
  const addGroup = (nodes: Text[]) => {
    if (nodes.length < 2 || nodes.length > maxFragments) return;
    let source = '';
    const points: ({ node: Text; offset: number } | null)[] = [];
    let space = false;
    for (const node of nodes) {
      const raw = node.textContent ?? '';
      const text = normalize(raw);
      if (!text) { space ||= /\s/.test(raw); continue; }
      if (source && (space || /^\s/.test(raw))) { source += ' '; points.push(null); }
      for (let offset = 0; offset < text.length; offset++) { source += text[offset]; points.push({ node, offset }); }
      space = /\s$/.test(raw);
      if (source.length > maxCharacters) return;
    }
    let canonical = '';
    const sourceIndices: number[] = [];
    for (let index = 0; index < source.length; index++) {
      // Only explicit decimal/cadence separators allow this whitespace change.
      // The source quote itself remains unchanged.
      if (source[index] === ' ' && (/\d/.test(source[index - 1] ?? '') && source[index + 1] === '.'
        || source[index - 1] === '.' && /\d/.test(source[index + 1] ?? '')
        || source[index - 1] === '/' && /[a-z]/i.test(source[index + 1] ?? ''))) continue;
      canonical += source[index]; sourceIndices.push(index);
    }
    const matches = [...canonical.matchAll(priceToken)];
    if (!matches.length) return;
    for (const [matchIndex, match] of matches.entries()) {
      const from = sourceIndices[match.index];
      const to = sourceIndices[match.index + match[0].length - 1] + 1;
      const ranges: TextRange[] = [];
      let previous: { node: Text; offset: number } | null = null;
      let digitJoin = false;
      for (let index = from; index < to; index++) {
        const point = points[index];
        if (!point) { previous = null; continue; }
        if (previous && previous.node !== point.node && /\d/.test(source[index - 1]) && /\d/.test(source[index])) digitJoin = true;
        const last = ranges.at(-1);
        if (last?.node === point.node) last.end = point.offset + 1;
        else ranges.push({ node: point.node, start: point.offset, end: point.offset + 1 });
        previous = point;
      }
      const nextStart = matches[matchIndex + 1]?.index ?? canonical.length;
      const unmatchedAfter = canonical.slice(match.index + match[0].length, nextStart).trim();
      const unmatchedBefore = matchIndex === 0 && canonical.slice(0, match.index).trim();
      const ambiguousAfter = unmatchedAfter && !/^[.,]+$/.test(unmatchedAfter);
      const ambiguousBefore = unmatchedBefore && !/^[.,]+$/.test(unmatchedBefore);
      if (!isCompletePriceToken(canonical, match[0], match.index) || digitJoin || ambiguousAfter || ambiguousBefore) {
        // A rejected whole expression must not leave its own smaller plain or
        // nested composite price behind. A separate next price keeps its ranges.
        for (const range of ranges) rejected.set(range.node, [...(rejected.get(range.node) ?? []), range]);
        continue;
      }
      // Completeness belongs to this currency-delimited expression, not every
      // price in the inline run. A rejected neighbor cannot suppress this one.
      if (ranges.length < 2) continue;
      const first = ranges[0];
      const seen = compositeStarts.get(first.node) ?? new Set<number>();
      if (seen.has(first.start)) continue;
      seen.add(first.start); compositeStarts.set(first.node, seen);
      composite.push({ element: commonElement(ranges), amountText: source.slice(from, to), token: match[0], ranges, idOffset: '' });
    }
  };
  for (const element of all) {
    const select = element.closest<HTMLSelectElement>('select');
    if (select) {
      if (element.tagName !== 'OPTION' || !visible(select) || select.closest(editable) || clipped(select)
        || element.closest(editable + ', [data-clearview-badge], [data-clearview-ignore]')) continue;
      const option = element as HTMLOptionElement;
      const optionVisible = visible(option) && !clipped(option);
      // A hidden selected option can still supply a closed single select's label.
      // Disabled controls/options can also display a current plan. Neither
      // state changes selectedness. Listboxes do not paint a closed label.
      const closedSelection = !select.multiple && select.size <= 1 && option.selected;
      if (!optionVisible && !closedSelection) continue;
      const text = normalize(option.getAttribute('label') || option.text);
      for (const match of text.matchAll(priceToken)) {
        if (isCompletePriceToken(text, match[0], match.index)) nativeOptions.push({
          element: option, amountText: match[0], token: match[0], ranges: [], idOffset: String(match.index),
          nativeOption: { select, text, offset: match.index }
        });
      }
      continue;
    }
    if (!visible(element) || element.closest(editable) || clipped(element)) continue;
    let ownOffset = 0;
    let group: Text[] = [];
    const flush = () => { addGroup(group); group = []; };
    for (const node of element.childNodes) {
      if (node.nodeType === 3) {
        const text = normalize(node.textContent);
        for (const match of text.matchAll(priceToken)) {
          if (isCompletePriceToken(text, match[0], match.index)) plain.push({ element, amountText: match[0], token: match[0],
            ranges: [{ node: node as Text, start: match.index, end: match.index + match[0].length }], idOffset: String(ownOffset + match.index) });
        }
        if (text) ownOffset += text.length + 1;
        if (isComponent(node.textContent ?? '')) group.push(node as Text); else flush();
      } else if (node.nodeType === 1) {
        if ((node as Element).hasAttribute('data-clearview-badge')) continue;
        const nested = parts(node as HTMLElement);
        if (nested) group.push(...nested); else flush();
      } else if (node.nodeType !== 8) flush();
      if (group.length > maxFragments) flush();
    }
    flush();
  }
  const acceptedComposite = composite.filter(candidate => !overlapsRejected(candidate.ranges));
  const consumed = new Map<Text, TextRange[]>();
  for (const candidate of acceptedComposite) for (const range of candidate.ranges) consumed.set(range.node, [...(consumed.get(range.node) ?? []), range]);
  return [...plain.filter(candidate => !overlapsRejected(candidate.ranges)
    && !candidate.ranges.some(range => overlaps([range], consumed.get(range.node) ?? []))), ...acceptedComposite, ...nativeOptions]
    .sort((a, b) => {
      const left = a.ranges[0]?.node ?? a.element, right = b.ranges[0]?.node ?? b.element;
      return left === right ? (a.ranges[0]?.start ?? a.nativeOption!.offset) - (b.ranges[0]?.start ?? b.nativeOption!.offset)
        : left.compareDocumentPosition(right) & 4 ? -1 : 1;
    });
}

/** Reconstruct classification context once per row, never use it as a source quote. */
export function priceContexts(candidates: PriceCandidate[]) {
  const starts = new Map<Text, PriceCandidate[]>();
  for (const candidate of candidates) {
    if (candidate.nativeOption) continue;
    starts.set(candidate.ranges[0].node, [...(starts.get(candidate.ranges[0].node) ?? []), candidate]);
  }
  const cache = new Map<Element, { quote: string; canonical: string; offsets: Map<PriceCandidate, number> }>();
  return (row: Element) => {
    const previous = cache.get(row);
    if (previous) return previous;
    const nodes = new Map<Text, number>();
    const texts: string[] = [];
    let length = 0;
    const collect = (parent: Element) => {
      if (parent.closest(editable) || parent.tagName === 'SELECT') return;
      for (const node of parent.childNodes) {
        if (node.nodeType === 3) {
          const text = normalize(node.textContent);
          if (text && !fullyClipped(parent as HTMLElement)) { nodes.set(node as Text, length); texts.push(text); length += text.length + 1; }
        } else if (node.nodeType === 1 && isVisible(node as Element)) collect(node as Element);
      }
    };
    collect(row);
    const quote = texts.join(' ');
    const spans: { candidate: PriceCandidate; start: number; end: number }[] = [];
    for (const [node, start] of nodes) for (const candidate of starts.get(node) ?? []) {
      const first = candidate.ranges[0], last = candidate.ranges.at(-1)!;
      const lastStart = nodes.get(last.node);
      if (lastStart !== undefined) spans.push({ candidate, start: start + first.start, end: lastStart + last.end });
    }
    spans.sort((a, b) => a.start - b.start);
    let canonical = '', cursor = 0;
    const offsets = new Map<PriceCandidate, number>();
    for (const span of spans) {
      canonical += quote.slice(cursor, span.start);
      offsets.set(span.candidate, canonical.length);
      if (!span.candidate.idOffset && span.candidate.element === row) span.candidate.idOffset = `split-${span.start}`;
      canonical += span.candidate.token;
      cursor = span.end;
    }
    canonical += quote.slice(cursor);
    const result = { quote, canonical, offsets };
    cache.set(row, result); return result;
  };
}
