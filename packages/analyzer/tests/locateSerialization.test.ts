import { afterEach, expect, it, vi } from 'vitest';
import { applySafeMode, highlightElement, revertSafeMode, scanDocument } from '../src/index';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); document.body.innerHTML = ''; });

function fixture(inline: string | null) {
  document.body.innerHTML = '<style>.low-contrast {color:#aaa;font-size:16px;opacity:1}</style><main><p class="low-contrast">Free Penguins</p></main>';
  const root = document.querySelector('main')!, target = root.querySelector('p')!;
  if (inline !== null) target.setAttribute('style', inline);
  const report = scanDocument(root);
  const finding = report.findings.find(item => item.ruleId === 'WCAG-1.4.3' && item.clearviewId === target.dataset.clearviewId)!;
  expect(finding).toBeDefined();
  vi.useFakeTimers();
  return { root, target, report, finding };
}

const originals = [
  null, '', 'color:#aaa;font-size:16px;opacity:1',
  'color:#aaa;outline:1px dashed blue!important;outline-offset:2px!important',
  '/* original source spelling */color:#aaa;font-size:16px;opacity:1;outline:1px dashed blue!important;outline-offset:2px!important',
  '/* keep source spelling */color:#aaa;font-size:16px;margin-left:7px;margin-inline-start:13px!important',
];

for (const finish of ['expired', 'apply-during-pulse'] as const) {
  it.each(originals)('keeps reviewed inline serialization through Locate→Apply→Restore (%s, ' + finish + ')', original => {
    const { root, target, report, finding } = fixture(original);
    expect(highlightElement(root, finding.clearviewId, { reveal: 'none' })).toBe(true);
    if (finish === 'expired') {
      vi.advanceTimersByTime(1500);
      expect(target.getAttribute('style')).toBe(original);
    }
    const repair = applySafeMode(root, report, { findingIds: [finding.id] });
    expect(repair.outcomes).toEqual([expect.objectContaining({ findingId: finding.id, status: 'applied' })]);
    expect(target.style.color).toBe('rgb(17, 24, 39)');
    expect(target.style.backgroundColor).toBe('rgb(254, 240, 138)');
    revertSafeMode(root, repair);
    vi.advanceTimersByTime(2000);
    expect(target.getAttribute('style')).toBe(original);
    expect(root.querySelector('[data-clearview-badge]')).toBeNull();
    expect(repair.revertOutcomes.every(outcome => outcome.status === 'restored')).toBe(true);
  });
}

it('keeps one original raw declaration through repeated Locate and eventual Apply', () => {
  const original = 'color:#aaa;outline:1px solid green!important;outline-offset:2px';
  const { root, target, report, finding } = fixture(original);
  for (let count = 0; count < 3; count++) {
    expect(highlightElement(root, finding.clearviewId, { reveal: 'none' })).toBe(true);
    vi.advanceTimersByTime(500);
  }
  vi.advanceTimersByTime(1000);
  expect(target.getAttribute('style')).toBe(original);
  const repair = applySafeMode(root, report, { findingIds: [finding.id] });
  expect(repair.outcomes[0].status).toBe('applied');
  revertSafeMode(root, repair);
  expect(target.getAttribute('style')).toBe(original);
});

for (const finish of ['expired', 'apply-during-pulse'] as const) {
  for (const change of ['color', 'outline', 'priority', 'font', 'text', 'replacement'] as const) {
    it('preserves a host ' + change + ' change and rejects stale Apply (' + finish + ')', () => {
      const { root, target, report, finding } = fixture('color:#aaa;font-size:16px');
      highlightElement(root, finding.clearviewId, { reveal: 'none' });
      if (change === 'color') target.style.setProperty('color', '#123456', 'important');
      if (change === 'outline') target.style.setProperty('outline', '7px dotted blue', 'important');
      if (change === 'priority') target.style.setProperty('outline', target.style.outline);
      if (change === 'font') target.style.setProperty('font-size', '23px');
      if (change === 'text') target.textContent = 'Changed page meaning';
      if (change === 'replacement') target.replaceWith(target.cloneNode(true));
      if (finish === 'expired') vi.advanceTimersByTime(1500);
      const repair = applySafeMode(root, report, { findingIds: [finding.id] });
      expect(repair.outcomes[0]).toMatchObject({ status: 'skipped', reason: 'Page evidence changed. Rescan before choosing this repair.' });
      expect(root.querySelector('[data-clearview-badge]')).toBeNull();
      if (change === 'color') { expect(target.style.color).toBe('rgb(18, 52, 86)'); expect(target.style.getPropertyPriority('color')).toBe('important'); }
      if (change === 'outline') { expect(target.style.outline).toBe('7px dotted blue'); expect(target.style.getPropertyPriority('outline')).toBe('important'); }
      if (change === 'priority') { expect(target.style.outline).toContain('3px'); expect(target.style.getPropertyPriority('outline')).toBe(''); }
      if (change === 'font') expect(target.style.fontSize).toBe('23px');
      if (change === 'text') expect(target.textContent).toBe('Changed page meaning');
      if (change === 'replacement') expect(root.querySelector('p')).not.toBe(target);
      revertSafeMode(root, repair);
    });
  }
}

it.each(['write', 'cleanup'] as const)('does not overwrite a synchronous host color edit during %s', when => {
  const { root, target, report, finding } = fixture('color:#aaa;font-size:16px');
  const set = target.style.setProperty.bind(target.style), remove = target.style.removeProperty.bind(target.style);
  let changed = false;
  if (when === 'write') vi.spyOn(target.style, 'setProperty').mockImplementation((name, value, priority) => {
    set(name, value, priority);
    if (name === 'outline' && !changed) { changed = true; set('color', '#123456', 'important'); }
  });
  else vi.spyOn(target.style, 'removeProperty').mockImplementation(name => {
    const result = remove(name);
    if (name === 'outline' && !changed) { changed = true; set('color', '#123456', 'important'); }
    return result;
  });
  highlightElement(root, finding.clearviewId, { reveal: 'none' });
  vi.advanceTimersByTime(1500);
  expect(changed).toBe(true);
  expect(target.style.color).toBe('rgb(18, 52, 86)');
  expect(target.style.getPropertyPriority('color')).toBe('important');
  const repair = applySafeMode(root, report, { findingIds: [finding.id] });
  expect(repair.outcomes[0].status).toBe('skipped');
  revertSafeMode(root, repair);
});

it.each(['remove-after-outline', 'remove-after-offset', 'comment-after-offset'] as const)('preserves synchronous host raw style mutation: %s', mutation => {
  const { root, target, report, finding } = fixture(mutation === 'comment-after-offset' ? 'color:#aaa;font-size:16px' : '');
  const remove = target.style.removeProperty.bind(target.style);
  let changed = false, hostStyle: string | null = null;
  vi.spyOn(target.style, 'removeProperty').mockImplementation(name => {
    const result = remove(name);
    if (name === (mutation === 'remove-after-outline' ? 'outline' : 'outline-offset') && !changed) {
      changed = true;
      if (mutation === 'comment-after-offset') {
        hostStyle = '/* newer host spelling */' + target.style.cssText;
        target.setAttribute('style', hostStyle);
      } else target.removeAttribute('style');
    }
    return result;
  });
  highlightElement(root, finding.clearviewId, { reveal: 'none' });
  vi.advanceTimersByTime(1500);
  expect(changed).toBe(true);
  expect(target.getAttribute('style')).toBe(hostStyle);
  const repair = applySafeMode(root, report, { findingIds: [finding.id] });
  // Existing report semantics intentionally equate absent and empty style.
  // A foreign nonempty raw declaration must remain stale.
  expect(repair.outcomes[0].status).toBe(mutation === 'comment-after-offset' ? 'skipped' : 'applied');
  revertSafeMode(root, repair);
  expect(target.getAttribute('style')).toBe(hostStyle);
});
