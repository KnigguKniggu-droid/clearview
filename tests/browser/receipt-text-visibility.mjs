// DOM observations only. Expectations come from the runner, never the product.
// A paragraph's outer bounds do not prove that its text can be read.
export function observeText({ selector, exposeIndex }) {
  const matches = document.querySelectorAll(selector);
  if (matches.length !== 1) return { selector, count: matches.length, fragments: [], ancestors: [] };
  const element = matches[0];
  const rect = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
  const ranges = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (let offset = 0; offset < node.length; offset++) {
      if (/\s/u.test(node.data[offset])) continue;
      const range = document.createRange();
      range.setStart(node, offset); range.setEnd(node, offset + 1);
      ranges.push({ range, parent: node.parentElement, character: node.data[offset] });
    }
  }
  if (exposeIndex !== undefined && ranges[exposeIndex]) {
    // Move one unseen line into the middle of each real vertical scrollport.
    // Never scroll overflow:hidden/clip, and never repair horizontal overflow.
    const target = ranges[exposeIndex];
    for (let ancestor = target.parent; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor === document.scrollingElement) continue;
      const css = getComputedStyle(ancestor);
      if (['auto', 'scroll'].includes(css.overflowY) && ancestor.scrollHeight > ancestor.clientHeight) {
        const bounds = ancestor.getBoundingClientRect(), glyph = target.range.getBoundingClientRect();
        ancestor.scrollTop += (glyph.top + glyph.bottom) / 2 - (bounds.top + ancestor.clientTop + ancestor.clientHeight / 2);
      }
    }
    const glyph = target.range.getBoundingClientRect();
    const rootOverflow = getComputedStyle(document.documentElement).overflowY;
    const bodyOverflow = getComputedStyle(document.body).overflowY;
    if (![rootOverflow, bodyOverflow].some(value => ['hidden', 'clip'].includes(value))) {
      window.scrollBy({ top: (glyph.top + glyph.bottom) / 2 - innerHeight / 2, behavior: 'instant' });
    }
  }
  const ancestors = [], ancestorIds = new Map();
  function ancestry(node) {
    const ids = [];
    for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
      if (!ancestorIds.has(ancestor)) {
        const css = getComputedStyle(ancestor), bounds = ancestor.getBoundingClientRect();
        const scaleX = ancestor.offsetWidth ? bounds.width / ancestor.offsetWidth : 1;
        const scaleY = ancestor.offsetHeight ? bounds.height / ancestor.offsetHeight : 1;
        ancestorIds.set(ancestor, ancestors.length);
        ancestors.push({ tag: ancestor.tagName, id: ancestor.id, className: String(ancestor.className),
          bounds: rect(bounds), clip: { left: bounds.left + ancestor.clientLeft * scaleX, right: bounds.left + (ancestor.clientLeft + ancestor.clientWidth) * scaleX, top: bounds.top + ancestor.clientTop * scaleY, bottom: bounds.top + (ancestor.clientTop + ancestor.clientHeight) * scaleY },
          display: css.display, visibility: css.visibility, opacity: css.opacity, overflowX: css.overflowX, overflowY: css.overflowY,
          clipPath: css.clipPath, contentVisibility: css.contentVisibility,
          clientWidth: ancestor.clientWidth, clientHeight: ancestor.clientHeight, scrollWidth: ancestor.scrollWidth, scrollHeight: ancestor.scrollHeight,
          scrollLeft: ancestor.scrollLeft, scrollTop: ancestor.scrollTop, scrollRangeX: Math.max(0, ancestor.scrollWidth - ancestor.clientWidth), scrollRangeY: Math.max(0, ancestor.scrollHeight - ancestor.clientHeight) });
      }
      ids.push(ancestorIds.get(ancestor));
    }
    return ids;
  }
  const fragments = ranges.map(({ range, parent, character }, index) => {
    const bounds = range.getBoundingClientRect(), ids = ancestry(parent), css = getComputedStyle(parent);
    const positive = bounds.width > 0 && bounds.height > 0;
    const effectiveOpacity = ids.reduce((value, id) => value * Number(ancestors[id].opacity), 1);
    const displayed = css.visibility === 'visible' && effectiveOpacity > 0 && !/rgba\([^)]*,\s*0\s*\)$/.test(css.color) && ids.every(id => ancestors[id].display !== 'none' && ancestors[id].contentVisibility !== 'hidden' && ancestors[id].clipPath === 'none');
    const horizontal = bounds.left >= -1 && bounds.right <= innerWidth + 1 && ids.every(id => {
      const ancestor = ancestors[id];
      return ancestor.display === 'contents' || !['hidden', 'clip', 'auto', 'scroll'].includes(ancestor.overflowX) || (bounds.left >= ancestor.clip.left - 1 && bounds.right <= ancestor.clip.right + 1);
    });
    const vertical = bounds.top >= -1 && bounds.bottom <= innerHeight + 1 && ids.every(id => {
      const ancestor = ancestors[id];
      // The root scrollport is the viewport, not the root's document-sized box.
      if (ancestor.tag === 'HTML') return true;
      return ancestor.display === 'contents' || !['hidden', 'clip', 'auto', 'scroll'].includes(ancestor.overflowY) || (bounds.top >= ancestor.clip.top - 1 && bounds.bottom <= ancestor.clip.bottom + 1);
    });
    const x = (bounds.left + bounds.right) / 2, y = (bounds.top + bounds.bottom) / 2;
    const insetX = Math.min(.5, bounds.width / 4), insetY = Math.min(.5, bounds.height / 4);
    const points = [[x, y], [bounds.left + insetX, bounds.top + insetY], [bounds.right - insetX, bounds.top + insetY], [bounds.left + insetX, bounds.bottom - insetY], [bounds.right - insetX, bounds.bottom - insetY]];
    const hits = positive && horizontal && vertical ? points.map(([px, py]) => document.elementFromPoint(px, py)) : [];
    const unobscured = hits.length === points.length && hits.every(hit => !!hit && (parent === hit || parent.contains(hit)));
    const hit = hits.find(candidate => !candidate || !(parent === candidate || parent.contains(candidate))) ?? hits[0];
    return { index, character, ...rect(bounds), ancestorIds: ids, fontSize: css.fontSize, lineHeight: css.lineHeight, letterSpacing: css.letterSpacing, wordSpacing: css.wordSpacing,
      color: css.color, effectiveOpacity, positive, displayed, horizontal, vertical, unobscured, hit: hit ? { tag: hit.tagName, id: hit.id, className: String(hit.className) } : null,
      visible: positive && displayed && horizontal && vertical && unobscured };
  });
  const bounds = element.getBoundingClientRect();
  return { selector, count: 1, textContent: element.textContent, renderedText: element.innerText, tag: element.tagName,
    bounds: rect(bounds), clientWidth: element.clientWidth, clientHeight: element.clientHeight, scrollWidth: element.scrollWidth, scrollHeight: element.scrollHeight,
    viewport: { width: innerWidth, height: innerHeight, scrollX, scrollY }, fragments, ancestors };
}

const normalized = text => (text ?? '').replace(/\s+/gu, ' ').trim();

export async function inspectReceiptText(page, { targets, scopeSelector, firstLabelSelector, sectionSelector, totalsSelector }, capture) {
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
  const result = { targets: [], order: null, passed: true };
  if (scopeSelector && firstLabelSelector) {
    result.order = await page.evaluate(({ scopeSelector, firstLabelSelector, sectionSelector, totalsSelector }) => {
      const scope = document.querySelector(scopeSelector), label = document.querySelector(firstLabelSelector);
      const section = document.querySelector(sectionSelector), totals = document.querySelector(totalsSelector);
      if (!scope || !label || !section || !totals) return { passed: false, missing: true };
      function fragments(node) {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), rects = [];
        while (walker.nextNode()) for (let i = 0; i < walker.currentNode.length; i++) {
          if (/\s/u.test(walker.currentNode.data[i])) continue;
          const range = document.createRange(); range.setStart(walker.currentNode, i); range.setEnd(walker.currentNode, i + 1);
          const r = range.getBoundingClientRect(); rects.push({ top: r.top + scrollY, bottom: r.bottom + scrollY });
        }
        return rects;
      }
      const qualifier = fragments(scope), firstLabel = fragments(label);
      const scopeBottom = Math.max(...qualifier.map(r => r.bottom)), labelTop = Math.min(...firstLabel.map(r => r.top));
      const domOrder = !!(scope.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING);
      const heading = document.getElementById(section.getAttribute('aria-labelledby'));
      const nativeSemantics = section.tagName === 'SECTION' && !!heading && /^H[1-6]$/.test(heading.tagName) && totals.tagName === 'DL' && totals.querySelectorAll('dt').length === 2 && totals.querySelectorAll('dd').length === 2;
      return { domOrder, scopeBottom, labelTop, nativeSemantics, passed: qualifier.length > 0 && firstLabel.length > 0 && domOrder && scopeBottom <= labelTop + 1 && nativeSemantics };
    }, { scopeSelector, firstLabelSelector, sectionSelector, totalsSelector });
    result.passed &&= result.order.passed;
  }
  for (const target of targets) {
    const first = await page.evaluate(observeText, { selector: target.selector });
    const record = { name: target.name, selector: target.selector, expected: target.text, exact: first.count === 1 && normalized(first.textContent) === normalized(target.text) && normalized(first.renderedText) === normalized(target.text), observations: [first], screenshots: [] };
    const covered = new Set(first.fragments.filter(fragment => fragment.visible).map(fragment => fragment.index));
    const count = first.fragments.length;
    // Each observation covers every currently visible line. At most 32 scrolls
    // per target; hidden text fails instead of retrying indefinitely.
    if (capture && target.capture && covered.size) record.screenshots.push(await capture(`${target.name}-start`));
    for (let step = 0; step < 32 && covered.size < count; step++) {
      const index = first.fragments.find(fragment => !covered.has(fragment.index)).index;
      await page.evaluate(observeText, { selector: target.selector, exposeIndex: index });
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const observation = await page.evaluate(observeText, { selector: target.selector });
      record.observations.push(observation);
      const previous = covered.size;
      for (const fragment of observation.fragments) if (fragment.visible) covered.add(fragment.index);
      if (capture && target.capture && covered.size > previous) record.screenshots.push(await capture(`${target.name}-${step + 1}`));
      if (covered.size === previous) break;
    }
    record.fragmentCount = count; record.coveredCount = covered.size;
    record.unseen = first.fragments.filter(fragment => !covered.has(fragment.index)).map(fragment => ({ index: fragment.index, character: fragment.character }));
    record.passed = record.exact && count > 0 && covered.size === count && record.observations.every(observation => observation.count === 1 && normalized(observation.textContent) === normalized(target.text) && observation.fragments.length === count);
    result.passed &&= record.passed; result.targets.push(record);
  }
  return result;
}

export async function tabTo(page, selector, { backwards = false, limit = 60 } = {}) {
  const path = [];
  for (let step = 0; step <= limit; step++) {
    const focus = await page.evaluate(selector => {
      const active = document.activeElement, bounds = active?.getBoundingClientRect(), css = active ? getComputedStyle(active) : null;
      return { matched: active?.matches(selector) ?? false, tag: active?.tagName, text: active?.textContent, disabled: active?.matches(':disabled') ?? false, focusVisible: active?.matches(':focus-visible') ?? false,
        rect: bounds ? { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom, height: bounds.height } : null,
        viewport: { width: innerWidth, height: innerHeight }, outline: css ? { width: css.outlineWidth, style: css.outlineStyle } : null };
    }, selector);
    path.push(focus);
    if (focus.matched) return { reached: true, path, focus };
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
  }
  return { reached: false, path, focus: path.at(-1) };
}
