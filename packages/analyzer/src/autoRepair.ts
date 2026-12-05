import { checkboxEvidence, documentOf, elementId, findElement, isFindingCurrent, isReportForRoot, isVisible, normalize, reviewedAccessibleName, reviewedFindingIds, sameCheckboxEvidence, styleOf, targetSignature, type CheckboxEvidence } from './dom';
import { auditDarkPatterns, canClearCheckbox } from './darkPatterns';
import { auditAria, canRepairKeyboardControl } from './ariaAudit';
import { auditContrast } from './contrast';
import type { AuditFinding, AuditReport, AuditRoot, ElementRepairRecord, RepairOptions, RepairSnapshot } from './types';

interface AttributePatch { before: string | null; after: string | null }
interface HighlightPropertyPatch { before: string; beforePriority: string; after: string; afterPriority: string }
interface HighlightRecord {
  timer: ReturnType<typeof setTimeout>;
  animation?: Animation;
  properties: Map<string, HighlightPropertyPatch>;
  originalStyleAttribute: string | null;
  originalStyleRepresentations: string[];
  expectedStyleRepresentations: string[];
}
type OwnedProperty = 'checked' | 'style' | 'aria-label' | 'role' | 'tabindex';
function signatureAfterWrite(signature: string, property: OwnedProperty, value: string | null | boolean): string {
  const evidence = JSON.parse(signature) as { attributes: Record<string, string | null>; checked?: boolean; accessibleName: string };
  if (property === 'checked') {
    if ('checked' in evidence) evidence.checked = value as boolean;
  } else {
    if (property in evidence.attributes) evidence.attributes[property] = value as string | null;
    if (property === 'aria-label') evidence.accessibleName = normalize(value as string | null);
  }
  return JSON.stringify(evidence);
}
interface RuntimeRecord {
  element: HTMLElement;
  record: ElementRepairRecord;
  patches: Map<string, AttributePatch>;
  checked?: { before: boolean; after: boolean; evidence: CheckboxEvidence };
  keyListener?: EventListener;
  badge?: HTMLElement;
}
const active = new WeakMap<AuditRoot, RepairSnapshot>();
const runtime = new WeakMap<RepairSnapshot, { root: AuditRoot; records: RuntimeRecord[] }>();
const inScope = (root: AuditRoot, element: HTMLElement): boolean => element.isConnected && (root === element || root.contains(element));
function ownsChecked(entry: RuntimeRecord): boolean {
  return Boolean(entry.checked && (entry.element as HTMLInputElement).checked === entry.checked.after && sameCheckboxEvidence(entry.element, entry.checked.evidence));
}
function restoreOwnedHighlightProperties(style: CSSStyleDeclaration, highlight: HighlightRecord): boolean {
  let complete = true;
  for (const [property, patch] of highlight.properties) {
    if (style.getPropertyValue(property) !== patch.after || style.getPropertyPriority(property) !== patch.afterPriority) { complete = false; continue; }
    if (patch.before) style.setProperty(property, patch.before, patch.beforePriority);
    else style.removeProperty(property);
  }
  return complete;
}
function currentAttribute(element: HTMLElement, name: string): string | null {
  const highlight = highlights.get(element);
  if (name !== 'style') return element.getAttribute(name);
  if (!highlight) return element.style.cssText;
  const style = element.ownerDocument.createElement('div').style;
  style.cssText = element.style.cssText;
  restoreOwnedHighlightProperties(style, highlight);
  return style.cssText;
}
function retireInvalidKeyboardRepair(root: AuditRoot, entry: RuntimeRecord): void {
  if (!entry.keyListener) return;
  const { element } = entry;
  if (inScope(root, element) && element.getAttribute('role') === entry.patches.get('role')?.after
    && element.getAttribute('tabindex') === '0' && canRepairKeyboardControl(root, element, true)) return;
  element.removeEventListener('keydown', entry.keyListener);
  delete entry.keyListener;
}
function plannedStyle(element: HTMLElement): string {
  const source=element.style;
  const planned=element.ownerDocument.createElement('div').style;
  // Connected Chromium CSSOM groups normal declarations before important ones.
  // Predict that order while detached; preserve order within each priority group.
  for (const priority of ['', 'important']) {
    for (let index=0;index<source.length;index++) {
      const property=source.item(index);
      if (source.getPropertyPriority(property) === priority) planned.setProperty(property,source.getPropertyValue(property),priority);
    }
  }
  return planned.cssText;
}
function hasOwnedPatch(root: AuditRoot, entry: RuntimeRecord): boolean {
  return inScope(root, entry.element) && (
    ownsChecked(entry)
    || [...entry.patches].some(([name, patch]) => currentAttribute(entry.element, name) === patch.after)
  );
}
export function getRepairStatus(root: AuditRoot): Pick<AuditReport, 'safeModeActive' | 'repairState' | 'repairSummary'> {
  const snapshot = active.get(root);
  const data = snapshot && runtime.get(snapshot);
  const repairSummary = { applied: 0, skipped: 0, conflicted: 0, nodes: 0 };
  if (!snapshot || !data) return { safeModeActive: false, repairState: 'inactive', repairSummary };
  for (const entry of data.records) retireInvalidKeyboardRepair(root, entry);
  for (const outcome of snapshot.outcomes) {
    if (outcome.status === 'applied') repairSummary.applied++;
    else if (outcome.status === 'skipped') repairSummary.skipped++;
    else repairSummary.conflicted++;
  }
  const changed = data.records.filter(entry => entry.checked || entry.patches.size);
  const owned = changed.filter(entry => hasOwnedPatch(root, entry));
  repairSummary.nodes = owned.length;
  const lostMutation = changed.some(entry => !inScope(root, entry.element)
    || entry.checked && !ownsChecked(entry)
    || entry.record.addedKeyListener && !entry.keyListener
    || [...entry.patches].some(([name, patch]) => currentAttribute(entry.element, name) !== patch.after));
  // An obsolete badge must not continue to claim success after a host update.
  for (const entry of changed) if (!hasOwnedPatch(root, entry)) entry.badge?.remove();
  const repairState = !owned.length ? repairSummary.applied ? 'expired' : 'inactive'
    : repairSummary.skipped || repairSummary.conflicted || lostMutation ? 'partial' : 'active';
  return { safeModeActive: Boolean(owned.length), repairState, repairSummary };
}
export const isSafeModeActive = (root: AuditRoot): boolean => getRepairStatus(root).safeModeActive;

function writeChecked(element: HTMLInputElement, checked: boolean): void {
  const window = element.ownerDocument.defaultView!;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'checked')?.set;
  if (setter) setter.call(element, checked); else element.checked = checked;
}
function notifyChecked(element: HTMLInputElement): void {
  const window = element.ownerDocument.defaultView!;
  element.dispatchEvent(new window.Event('input', { bubbles: true }));
  element.dispatchEvent(new window.Event('change', { bubbles: true }));
}
function dispose(records: RuntimeRecord[]): void {
  for (const entry of records) {
    entry.badge?.remove();
    if (entry.keyListener) entry.element.removeEventListener('keydown', entry.keyListener);
  }
}

export function applySafeMode(root: AuditRoot, report: AuditReport, options: RepairOptions = {}): RepairSnapshot {
  if (!isReportForRoot(root, report)) throw new Error('Scan this root before applying Safe Mode.');
  const allowed = new Set(reviewedFindingIds(report));
  if (options.findingIds?.some(id => !allowed.has(id))) throw new Error('Select findings from the reviewed report.');
  const previous = active.get(root);
  if (previous && getRepairStatus(root).safeModeActive) return previous;
  if (previous) { dispose(runtime.get(previous)?.records ?? []); runtime.delete(previous); }
  const snapshot: RepairSnapshot = { appliedAt: Date.now(), records: [], outcomes: [], revertOutcomes: [] };
  const records: RuntimeRecord[] = [];
  const expected = new Map<HTMLElement, string>();
  const expectedChoices = new Map<HTMLElement, CheckboxEvidence>();
  const expectedCurrent = (element: HTMLElement): boolean => expected.get(element) === targetSignature(element)
    && (!expectedChoices.has(element) || sameCheckboxEvidence(element, expectedChoices.get(element)!));
  active.set(root, snapshot);
  runtime.set(snapshot, { root, records });
  const ownedWrite = (element: HTMLElement, property: OwnedProperty, value: string | null | boolean, change: () => void): boolean => {
    const signature = expected.get(element);
    const choice = records.find(entry => entry.element === element && entry.checked && sameCheckboxEvidence(element, entry.checked.evidence));
    const wasCurrent = signature !== undefined && expectedCurrent(element);
    change();
    // Predict only the intended field delta. Attribute callbacks and checkbox
    // events may change other evidence, which must never acquire authorization.
    if (wasCurrent) {
      expected.set(element, signatureAfterWrite(signature, property, value));
      const context = expectedChoices.get(element);
      if (context) expectedChoices.set(element, { ...context, signature: signatureAfterWrite(context.signature, property, value) });
    }
    if (choice?.checked) choice.checked.evidence.signature = signatureAfterWrite(choice.checked.evidence.signature, property, value);
    return inScope(root, element) && (!wasCurrent || expectedCurrent(element));
  };
  const capture = (element: HTMLElement): RuntimeRecord => {
    const existing = records.find(entry => entry.element === element);
    if (existing) return existing;
    clearHighlight(element);
    const record: ElementRepairRecord = { clearviewElementId: elementId(element), originalStyleCssText: element.style.cssText,
      originalStyleAttribute: element.getAttribute('style'), originalAriaLabel: element.getAttribute('aria-label'),
      originalRole: element.getAttribute('role'), originalTabIndex: element.getAttribute('tabindex') };
    const entry: RuntimeRecord = { element, record, patches: new Map() };
    records.push(entry); snapshot.records.push(record);
    return entry;
  };
  const patch = (entry: RuntimeRecord, name: Exclude<OwnedProperty, 'checked'>, change: (target: HTMLElement) => void): boolean => {
    const previousPatch = entry.patches.get(name);
    const before = previousPatch ? previousPatch.before : entry.element.getAttribute(name);
    const scratch = entry.element.ownerDocument.createElement('div');
    const current = entry.element.getAttribute(name);
    if (current !== null) scratch.setAttribute(name, current);
    change(scratch);
    const after = name === 'style' ? plannedStyle(scratch) : currentAttribute(scratch, name);
    const currentEvidence = ownedWrite(entry.element, name, after, () => {
      if (after === null) entry.element.removeAttribute(name); else entry.element.setAttribute(name, after);
    });
    if (before !== after) entry.patches.set(name, { before, after });
    return currentEvidence && currentAttribute(entry.element, name) === after;
  };
  const selected = options.findingIds === undefined ? undefined : new Set(options.findingIds);
  const grouped = new Map<string, AuditFinding[]>();
  for (const finding of report.findings) {
    if (selected ? !selected.has(finding.id) : !finding.isAutoRepairable) continue;
    const group = grouped.get(finding.clearviewId) ?? [];
    group.push(finding); grouped.set(finding.clearviewId, group);
  }
  const planned: { id: string; element: HTMLElement; findings: AuditFinding[] }[] = [];
  for (const [id, findings] of grouped) {
    const element = findElement(root, id);
    if (element) clearHighlight(element);
    const eligible = findings.filter(finding => {
      const reason = !finding.isAutoRepairable ? 'This finding requires manual review.'
        : !element || !isFindingCurrent(root, report, finding) ? 'Page evidence changed. Rescan before choosing this repair.' : undefined;
      if (reason) snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: 'skipped', reason });
      return !reason;
    });
    if (!element || !eligible.length) continue;
    expected.set(element, targetSignature(element));
    if (element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'checkbox') expectedChoices.set(element, checkboxEvidence(element as HTMLInputElement));
    planned.push({ id, element, findings: eligible });
  }
  for (const { id, element, findings } of planned) {
    const entry = capture(element);
    let applied = false;
    for (const finding of findings) {
      const rule = finding.ruleId;
      let failure: string | undefined;
      if (!inScope(root, element) || !isVisible(element) || !expectedCurrent(element)) {
        snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: 'skipped', reason: 'Page evidence changed. Rescan before choosing this repair.' });
        continue;
      }
      const current = (rule.startsWith('DP-') ? auditDarkPatterns(root, [element]) : rule === 'WCAG-1.4.3' ? auditContrast(root, [element]) : auditAria(root, [element]))
        .find(item => item.id === finding.id && item.isAutoRepairable);
      if (!current) {
        const satisfiedByOwnedRepair = rule === 'WCAG-2.4.3' && entry.patches.has('tabindex') && element.tabIndex === 0
          || (rule === 'DP-002' || rule === 'WCAG-1.4.3') && records.some(record => record.patches.has('style') && (record.element === element || record.element.contains(element)));
        snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: satisfiedByOwnedRepair ? 'applied' : 'skipped',
          ...(!satisfiedByOwnedRepair ? { reason: 'This finding no longer meets the repair conditions. Rescan before choosing this repair.' } : {}) });
        if (satisfiedByOwnedRepair) applied = true;
        continue;
      }
      if (rule === 'DP-001') {
        const checkbox = element as HTMLInputElement;
        if (element.tagName !== 'INPUT' || checkbox.type !== 'checkbox' || !canClearCheckbox(checkbox)) {
          snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: 'skipped', reason: 'This choice is no longer eligible to clear.' });
          continue;
        }
        if (!expectedCurrent(checkbox)) {
          snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: 'skipped', reason: 'Page evidence changed. Rescan before choosing this repair.' });
          continue;
        }
        const before = checkbox.checked;
        ownedWrite(checkbox, 'checked', false, () => writeChecked(checkbox, false));
        const evidence = checkboxEvidence(checkbox);
        notifyChecked(checkbox);
        if (checkbox.checked) failure = 'The page did not accept the checkbox change. Review the original page.';
        else { entry.checked = { before, after: false, evidence }; entry.record.originalChecked = before; }
      } else if (rule === 'DP-002' || rule === 'WCAG-1.4.3') {
        const readableFontSize = `${Math.max(16, Number.parseFloat(styleOf(element).fontSize) || 16)}px`;
        if (!patch(entry, 'style', target => {
          for (const [property, value] of Object.entries({ 'background-color': '#FEF08A', color: '#111827', 'font-size': readableFontSize, opacity: '1', padding: '2px 6px', 'border-radius': '4px', 'font-weight': '600' })) target.style.setProperty(property, value, 'important');
        })) failure = 'Page evidence changed during the repair. Review the original page.';
        for (let ancestor = element.parentElement; !failure && ancestor && (root.nodeType === 9 || root.contains(ancestor)); ancestor = ancestor.parentElement) {
          if (Number(styleOf(ancestor).opacity || 1) < 1) {
            const parentEntry = capture(ancestor);
            if (!patch(parentEntry, 'style', target => target.style.setProperty('opacity', '1', 'important'))) failure = 'Page evidence changed during the repair. Review the original page.';
          }
          if (ancestor === root) break;
        }
      } else if (rule === 'WCAG-3.3.2') {
        // Earlier selected actions may synchronously change a later field's
        // inference source. Validate again immediately before this label write.
        const name = reviewedAccessibleName(report, finding, element);
        if (name === undefined) {
          snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: 'skipped', reason: 'The proposed field name changed. Rescan before choosing this repair.' });
          continue;
        }
        if (!patch(entry, 'aria-label', target => target.setAttribute('aria-label', name))) failure = 'Page evidence changed during the repair. Review the original page.';
      } else if (rule === 'WCAG-2.1.1') {
        if (!patch(entry, 'role', target => target.setAttribute('role', 'button'))
          || !canRepairKeyboardControl(root, element, true)
          || !patch(entry, 'tabindex', target => target.setAttribute('tabindex', '0'))
          || !canRepairKeyboardControl(root, element, true)) {
          snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: 'conflict', reason: 'Page evidence changed during the repair. Review the original page.' });
          continue;
        }
        entry.keyListener = (event: Event) => {
          retireInvalidKeyboardRepair(root, entry);
          const key = event as KeyboardEvent;
          if (entry.keyListener && !event.defaultPrevented && event.target === element && !key.repeat && !element.hasAttribute('disabled') && element.getAttribute('aria-disabled') !== 'true' && (key.key === 'Enter' || key.key === ' ')) {
            event.preventDefault(); element.click();
          }
        };
        element.addEventListener('keydown', entry.keyListener); entry.record.addedKeyListener = true;
      } else if (rule === 'WCAG-2.4.3') {
        if (!patch(entry, 'tabindex', target => target.setAttribute('tabindex', '0'))) failure = 'Page evidence changed during the repair. Review the original page.';
      } else failure = 'No supported repair is available for this rule.';
      snapshot.outcomes.push({ findingId: finding.id, clearviewId: id, status: failure ? 'conflict' : 'applied', ...(failure ? { reason: failure } : {}) });
      if (!failure) applied = true;
    }
    if (applied && hasOwnedPatch(root, entry)) {
      const badge = documentOf(root).createElement('span');
      badge.setAttribute('data-clearview-badge', id); badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '✓';
      badge.title = entry.checked ? 'ClearView · option cleared' : 'ClearView · adjusted';
      badge.style.cssText = 'display:inline-block!important;flex:0 0 auto!important;font:600 14px/1.4 system-ui!important;color:#065F46!important;background:#ECFDF5!important;border:1px solid #6EE7B7!important;border-radius:4px!important;padding:2px 5px!important;margin:3px!important;white-space:nowrap!important;pointer-events:none!important;';
      if (element.parentElement && !['OPTION', 'TR', 'TD', 'TH', 'TBODY', 'THEAD', 'TFOOT'].includes(element.tagName)) {
        element.insertAdjacentElement('afterend', badge); entry.badge = badge;
      }
    }
  }
  return snapshot;
}

export function revertSafeMode(root: AuditRoot, snapshot: RepairSnapshot): void {
  const data = runtime.get(snapshot);
  if (!data || data.root !== root || active.get(root) !== snapshot) return;
  for (const entry of data.records) {
    const { element, record } = entry;
    clearHighlight(element);
    entry.badge?.remove();
    if (entry.keyListener) element.removeEventListener('keydown', entry.keyListener);
    // Check the post-apply meaning before reverting our own label/role patches.
    // Restoring an unchecked bit alone must never opt into a repurposed choice.
    if (entry.checked) {
      const checkbox = element as HTMLInputElement;
      let status: 'restored' | 'conflict' | 'detached' = 'restored';
      if (!inScope(root, element)) status = 'detached';
      else if (!ownsChecked(entry) || !isVisible(element) || checkbox.required || checkbox.matches(':disabled') || checkbox.getAttribute('aria-disabled') === 'true') status = 'conflict';
      else {
        writeChecked(checkbox, entry.checked.before);
        notifyChecked(checkbox);
        if (checkbox.checked !== entry.checked.before) status = 'conflict';
      }
      snapshot.revertOutcomes.push({ clearviewId: record.clearviewElementId, property: 'checked', status });
    }
    for (const [property, patch] of entry.patches) {
      let status: 'restored' | 'conflict' | 'detached' = 'restored';
      if (!inScope(root, element)) status = 'detached';
      else if (currentAttribute(element, property) !== patch.after) status = 'conflict';
      else if (patch.before !== null) element.setAttribute(property, patch.before);
      else {
        // Flush Blink's lazy CSSOM serialization before removing absent style.
        if (property === 'style') element.getAttribute('style');
        element.removeAttribute(property);
      }
      snapshot.revertOutcomes.push({ clearviewId: record.clearviewElementId, property, status });
    }
  }
  active.delete(root); runtime.delete(snapshot);
}
const highlights=new WeakMap<HTMLElement,HighlightRecord>();
function clearHighlight(element:HTMLElement):void {
  const initial=highlights.get(element);if(!initial)return;
  clearTimeout(initial.timer);
  initial.animation?.cancel();
  // CSSOM writes canonicalize the whole style attribute. Restore its original
  // spelling only if the complete predicted locator state is still present.
  // Keep the existing property-level cleanup for any newer host style change.
  const ownsWholeStyle=initial.properties.size===2 && initial.expectedStyleRepresentations.includes(element.getAttribute('style') ?? '');
  const expectedCleanupAttributes:Array<string|null>=[];
  if(ownsWholeStyle) {
    const projected=element.ownerDocument.createElement('div');
    projected.setAttribute('style',element.getAttribute('style') ?? '');
    restoreOwnedHighlightProperties(projected.style,initial);
    // Raw CSSOM cleanup and its canonical declarations differ in JSDOM when
    // the final restored property is important. Predict both off-page. Null is
    // not an expected CSSOM cleanup value: a host removed that attribute.
    expectedCleanupAttributes.push(projected.getAttribute('style'),projected.style.cssText,plannedStyle(projected));
  }
  const restoredAll=restoreOwnedHighlightProperties(element.style,initial);
  const cleanedStyle=element.style.cssText;
  if(ownsWholeStyle && restoredAll && expectedCleanupAttributes.includes(element.getAttribute('style'))
    && initial.originalStyleRepresentations.includes(cleanedStyle)) {
    if(initial.originalStyleAttribute===null) element.removeAttribute('style');
    else if(element.getAttribute('style')!==initial.originalStyleAttribute) element.setAttribute('style',initial.originalStyleAttribute);
  }
  highlights.delete(element);
}
export type HighlightOptions = { reveal?: 'native' | 'none' };
export function highlightElement(root:AuditRoot,clearviewId:string,options:HighlightOptions={}):boolean {
  const element=findElement(root,clearviewId);if(!element)return false;
  const reducedMotion=element.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if(options.reveal!=='none') element.scrollIntoView?.({behavior:reducedMotion ? 'auto' : 'smooth',block:'center',inline:'nearest'});
  // Clear only still-owned locator values before starting another pulse. A host
  // focus/validation update becomes the new baseline, never our old snapshot.
  clearHighlight(element);
  const originalStyleAttribute=element.getAttribute('style');
  const projected=element.ownerDocument.createElement('div');
  if(originalStyleAttribute!==null) projected.setAttribute('style',originalStyleAttribute);
  // Retain order within each priority group. JSDOM and connected Chromium use
  // different serialization ordering; both predictions are made off-page.
  const originalStyleRepresentations=[projected.style.cssText,plannedStyle(projected)];
  // Canonicalize the intended values off-page. A synchronous host callback
  // after a write must not become the value that ClearView claims to own.
  const locatorStyle=element.ownerDocument.createElement('div').style;
  locatorStyle.setProperty('outline','3px solid #EF4444','important');locatorStyle.setProperty('outline-offset','4px');
  const properties=new Map<string,HighlightPropertyPatch>();
  for(const property of ['outline','outline-offset']) properties.set(property,{before:element.style.getPropertyValue(property),beforePriority:element.style.getPropertyPriority(property),after:locatorStyle.getPropertyValue(property),afterPriority:locatorStyle.getPropertyPriority(property)});
  for(const [property,patch] of properties) projected.style.setProperty(property,patch.after,patch.afterPriority);
  // A live raw attribute can retain a declaration order different from cssText.
  // Predict that raw serialization off-page as well; never adopt live host edits.
  const expectedStyleRepresentations=[projected.getAttribute('style') ?? '',projected.style.cssText,plannedStyle(projected)];
  for(const [property,patch] of properties){
    // An earlier style write can synchronously change a later property.
    if(element.style.getPropertyValue(property)!==patch.before || element.style.getPropertyPriority(property)!==patch.beforePriority){properties.delete(property);continue;}
    element.style.setProperty(property,patch.after,patch.afterPriority);
  }
  const animation=!reducedMotion && typeof element.animate==='function' ? element.animate(
    [{outlineOffset:'4px',boxShadow:'0 0 0 0 transparent'},{outlineOffset:'8px',boxShadow:'0 0 0 2px #090D16, 0 0 0 6px #38BDF8'},{outlineOffset:'4px',boxShadow:'0 0 0 0 transparent'}],
    {duration:750,iterations:2,easing:'ease-in-out'},
  ) : undefined;
  const timer=setTimeout(()=>clearHighlight(element),1500);
  highlights.set(element,{properties,timer,animation,originalStyleAttribute,originalStyleRepresentations,expectedStyleRepresentations});
  return true;
}
