import type { AuditFinding, AuditReport, AuditRoot, FindingCategory, FindingSeverity } from './types';

const ids = new WeakMap<Element, string>();
const counters = new WeakMap<Document, number>();
const reportRoots = new WeakMap<AuditReport, AuditRoot>();
interface AccessibleNameProposal { name: string; kind: string; source: Element; context: string; nearbyAncestors?: Element[] }
const nameProposals = new WeakMap<AuditFinding, AccessibleNameProposal>();
const reviewedTargets = new WeakMap<AuditReport, Map<string, { element: HTMLElement; signature: string; checkbox?: CheckboxEvidence; nameProposal?: AccessibleNameProposal }>>();

function isNegativeFocusContainer(element: Element): boolean {
  const raw = element.getAttribute('tabindex')?.trim() ?? '';
  const value = Number(raw);
  return element.matches('div, section, main, article, aside, nav, header, footer, form, fieldset')
    && /^-\d+$/.test(raw) && Number.isSafeInteger(value) && value < 0
    && (element as HTMLElement).tabIndex === value;
}

function nearbyNameProposal(element: HTMLElement): AccessibleNameProposal | undefined {
  const wrapper = element.parentElement, sibling = element.previousElementSibling;
  // A small, dedicated wrapper and a corroborating authored identifier limit
  // this guess. Arbitrary neighboring instructions do not gain priority.
  if (!wrapper || wrapper.tagName !== 'DIV' || wrapper.children.length !== 2
    || wrapper.firstElementChild !== sibling || wrapper.lastElementChild !== element
    || !sibling || sibling.tagName !== 'SPAN' || sibling.childElementCount !== 0
    || Array.from(wrapper.childNodes).some(node => node.nodeType === 3 && normalize(node.textContent))) return undefined;
  const textControl = element.tagName === 'INPUT'
    && ['text', 'email', 'tel', 'url', 'search', 'password', 'number', 'date', 'datetime-local', 'month', 'week', 'time'].includes((element as HTMLInputElement).type);
  if (!textControl && element.tagName !== 'SELECT' && element.tagName !== 'TEXTAREA') return undefined;
  const excludedContext = `${privateTextContent}, [aria-hidden="true" i], [inert], [role], [onclick], [data-clickable], a, button, label`;
  if (sibling.hasAttribute('tabindex') || wrapper.hasAttribute('tabindex')
    || sibling.closest(excludedContext) || wrapper.closest(excludedContext) || !isVisible(sibling)
    || typeof (sibling as HTMLElement).onclick === 'function' || typeof wrapper.onclick === 'function'
    || styleOf(sibling).cursor === 'pointer') return undefined;
  const name = visibleText(sibling);
  const identifier = normalize(element.getAttribute('name')) || element.id;
  if (!name || name.length > 80 || !/\p{L}/u.test(name)
    || normalize(identifier.replace(/[-_]/g, ' ')).toLowerCase() !== name.toLowerCase()) return undefined;
  const nearbyAncestors: Element[] = [];
  for (let ancestor: Element | null = wrapper; ancestor; ancestor = ancestor.parentElement) {
    // A programmatic focus destination does not itself own the nested field.
    // Keep direct focus settings and other interactive/private contexts excluded.
    if (ancestor.hasAttribute('tabindex') && !isNegativeFocusContainer(ancestor)) return undefined;
    nearbyAncestors.push(ancestor);
  }
  return { name, kind: 'qualified-nearby-label', source: sibling, context: name, nearbyAncestors };
}

function inferredNameProposal(element: HTMLElement): AccessibleNameProposal | undefined {
  const primary = [['placeholder', element.getAttribute('placeholder')], ['name', element.getAttribute('name')], ['id', element.id.replace(/[-_]/g, ' ')]]
    .map(([kind, raw]) => ({ kind: kind!, name: normalize(raw) })).find(candidate => candidate.name);
  // Preserve the existing manual boundary before considering any shorter guess.
  if (primary && primary.name.length > 200) return undefined;
  const nearby = nearbyNameProposal(element);
  if (nearby) return nearby;
  if (primary) return { ...primary, source: element, context: primary.name };
  const sibling = element.previousElementSibling;
  const context = sibling ? visibleText(sibling) : '';
  return { name: context.slice(0, 80) || 'Unlabeled field — confirm its purpose', kind: 'sibling-or-fallback', source: sibling ?? element, context };
}

export function withAccessibleNameProposal(element: HTMLElement, item: AuditFinding): AuditFinding {
  const proposal = inferredNameProposal(element);
  if (proposal) {
    item.proposedAccessibleName = proposal.name;
    nameProposals.set(item, proposal);
  } else item.isAutoRepairable = false;
  return item;
}

/** Validate the private proposal; serialized text never authorizes a new name. */
export function reviewedAccessibleName(report: AuditReport, item: AuditFinding, element: HTMLElement): string | undefined {
  const target = reviewedTargets.get(report)?.get(item.id);
  const expected = target?.nameProposal;
  if (!expected || target?.element !== element || item.proposedAccessibleName !== expected.name) return undefined;
  const current = inferredNameProposal(element);
  return current && current.name === expected.name && current.kind === expected.kind
    && current.source === expected.source && current.context === expected.context
    && (current.nearbyAncestors?.length ?? 0) === (expected.nearbyAncestors?.length ?? 0)
    && (current.nearbyAncestors?.every((ancestor, index) => ancestor === expected.nearbyAncestors?.[index]) ?? true) ? expected.name : undefined;
}
export function targetSignature(element: HTMLElement): string {
  const checkbox = element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'checkbox';
  return JSON.stringify({
    tag: element.tagName,
    attributes: Object.fromEntries(['id', 'type', 'required', 'disabled', 'aria-disabled', 'aria-label', 'aria-labelledby', 'role', 'tabindex', 'style', 'placeholder', 'name', 'value', 'form'].map(name => {
      const value = element.getAttribute(name);
      // CSSOM/caret tooling may leave style="" where no inline style existed.
      // Only that empty representation is equivalent; real style changes stay stale.
      return [name, name === 'style' && value === null ? '' : value];
    })),
    checked: checkbox ? (element as HTMLInputElement).checked : undefined,
    disabled: checkbox ? element.matches(':disabled') : undefined,
    visible: isVisible(element),
    accessibleName: accessibleName(element),
    choiceRow: checkbox ? checkboxRowText(element as HTMLInputElement) : undefined,
    text: checkbox ? labelText(element) || checkboxRowText(element as HTMLInputElement) : visibleText(element),
  });
}
export function checkboxRow(element: HTMLInputElement): Element {
  const explicit = element.closest('[data-charge], [data-price-row], tr, li');
  if (explicit?.querySelectorAll('input[type="checkbox"]').length === 1) return explicit;
  const parent = element.parentElement;
  const context = parent?.parentElement;
  return context?.querySelectorAll('input[type="checkbox"]').length === 1 ? context : parent ?? element;
}
export function checkboxRowText(element: HTMLInputElement): string {
  // Keep both upfront and recurring option prices. Identified aggregate rows
  // legitimately update after selection events and are not the option's price.
  return visibleText(checkboxRow(element), candidate => candidate.hasAttribute('data-receipt-total')
    || !candidate.querySelector('input[type="checkbox"]') && /^(?:subtotal|grand total|total due|total today|estimated total|order total|monthly total|total monthly|total\s*:)/i.test(visibleText(candidate)));
}
// Private reference evidence binds the reviewed choice to its actual form and
// row controls. Equal text or copied DOM attributes do not transfer authority.
export interface CheckboxEvidence { signature: string; ancestors: Element[]; controls: Element[]; form: HTMLFormElement | null }
export function checkboxEvidence(element: HTMLInputElement): CheckboxEvidence {
  const ancestors: Element[] = [];
  for (let parent = element.parentElement; parent; parent = parent.parentElement) ancestors.push(parent);
  const row = checkboxRow(element);
  return {
    form: element.form, ancestors, controls: Array.from(row.querySelectorAll('input, select, textarea, button')),
    signature: JSON.stringify({
      type: element.type, required: element.required, disabled: element.matches(':disabled'),
      attributes: Object.fromEntries(['id', 'type', 'name', 'value', 'form', 'required', 'disabled', 'aria-disabled', 'aria-label', 'aria-labelledby', 'role'].map(name => [name, element.getAttribute(name)])),
      label: labelText(element), accessibleName: accessibleName(element),
      form: element.form ? ['id', 'action', 'method'].map(name => element.form!.getAttribute(name)) : null,
      // A base change can redirect a relative action without changing its attribute.
      resolvedFormAction: element.form?.action ?? null,
      row: checkboxRowText(element),
    }),
  };
}
export function sameCheckboxEvidence(element: HTMLElement, evidence: CheckboxEvidence): boolean {
  if (element.tagName !== 'INPUT' || (element as HTMLInputElement).type !== 'checkbox') return false;
  const current = checkboxEvidence(element as HTMLInputElement);
  return current.signature === evidence.signature && current.form === evidence.form
    && current.ancestors.length === evidence.ancestors.length && current.ancestors.every((ancestor, index) => ancestor === evidence.ancestors[index])
    && current.controls.length === evidence.controls.length && current.controls.every((control, index) => control === evidence.controls[index]);
}
export function registerReport(root: AuditRoot, report: AuditReport): AuditReport {
  reportRoots.set(report, root);
  // Registration performs no DOM writes. Resolve private identities once for
  // this report, preserving findElement's root-inclusive first-match ordering.
  const sources = new Map<string, HTMLElement>();
  if (report.findings.length) for (const element of elements(root)) {
    const id = ids.get(element);
    if (id && !sources.has(id)) sources.set(id, element);
  }
  reviewedTargets.set(report, new Map(report.findings.map(finding => {
    const element = sources.get(finding.clearviewId)!;
    return [finding.id, { element, signature: targetSignature(element),
      ...(nameProposals.has(finding) ? { nameProposal: nameProposals.get(finding) } : {}),
      ...(element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'checkbox' ? { checkbox: checkboxEvidence(element as HTMLInputElement) } : {}) }];
  })));
  return report;
}
export const isReportForRoot = (root: AuditRoot, report: AuditReport): boolean => reportRoots.get(report) === root;
export const reviewedFindingIds = (report: AuditReport): string[] => [...(reviewedTargets.get(report)?.keys() ?? [])];
export function isFindingCurrent(root: AuditRoot, report: AuditReport, finding: AuditFinding): boolean {
  const target = reviewedTargets.get(report)?.get(finding.id);
  return Boolean(target && target.element.isConnected && findElement(root, finding.clearviewId) === target.element && target.signature === targetSignature(target.element)
    && (!target.checkbox || sameCheckboxEvidence(target.element, target.checkbox))
    && (finding.ruleId !== 'WCAG-3.3.2' || reviewedAccessibleName(report, finding, target.element) !== undefined));
}
export const documentOf = (root: AuditRoot): Document => root.nodeType === 9 ? root as Document : root.ownerDocument!;
export const elements = (root: AuditRoot): HTMLElement[] => [
  ...(root.nodeType === 1 ? [root as HTMLElement] : []),
  ...Array.from(root.querySelectorAll<HTMLElement>('*')),
];
export const styleOf = (element: Element): CSSStyleDeclaration => element.ownerDocument.defaultView!.getComputedStyle(element);
export function elementId(element: Element): string {
  let id = ids.get(element);
  if (!id) {
    const document = element.ownerDocument;
    const next = (counters.get(document) ?? 0) + 1;
    counters.set(document, next);
    id = `cv-${next}`;
    ids.set(element, id);
  }
  if (element.getAttribute('data-clearview-id') !== id) element.setAttribute('data-clearview-id', id);
  return id;
}
export function findElement(root: AuditRoot, id: string): HTMLElement | undefined {
  // Host-controlled attributes are presentation metadata, not identity proof.
  return elements(root).find(element => ids.get(element) === id);
}
export function isVisible(element: Element): boolean {
  if (element.closest('[data-clearview-badge], [data-clearview-ignore], script, style, template, noscript')) return false;
  if (element.tagName === 'INPUT' && element.getAttribute('type') === 'hidden') return false;
  for (let current: Element | null = element; current; current = current.parentElement) {
    const style = styleOf(current);
    if (current.hasAttribute('hidden') || style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || Number(style.opacity || 1) === 0) return false;
    if (current.tagName === 'DETAILS' && !current.hasAttribute('open') && element !== current && !current.querySelector('summary')?.contains(element)) return false;
  }
  return true;
}
export const normalize = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();
// Keep the existing conservative ancestor policy, including false child islands:
// an editable ancestor is still a private text boundary for report collection.
const privateTextContent = 'input, textarea, [contenteditable="true" i], [contenteditable=""], [contenteditable="plaintext-only" i]';
export function ownText(element: Element): string {
  if(element.closest(privateTextContent))return '';
  return normalize(Array.from(element.childNodes).filter(node => node.nodeType === 3).map(node => node.textContent).join(' '));
}
export function visibleText(element: Element, exclude?: (candidate: Element) => boolean): string {
  if (exclude?.(element)) return '';
  if(element.closest(privateTextContent))return '';
  return normalize(Array.from(element.childNodes).map(node => node.nodeType === 3 ? node.textContent : node.nodeType === 1 && isVisible(node as Element) ? visibleText(node as Element, exclude) : '').join(' '));
}
export function labelText(element: Element): string {
  const id = element.id;
  const labels = Array.from(element.ownerDocument.querySelectorAll('label')).filter(label => label.htmlFor === id && id || label.contains(element));
  return normalize(labels.map(label => visibleText(label)).join(' '));
}
// Names and visible financial text have different semantics. In particular,
// opacity-zero content can name a control, and image alternatives are not prices.
function nameHidden(element: Element): boolean {
  if (element.closest('[hidden], [aria-hidden="true"], [inert]')) return true;
  for (let current: Element | null = element; current; current = current.parentElement) {
    const style = styleOf(current);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return true;
    if (current.tagName === 'DETAILS' && !current.hasAttribute('open') && element !== current && !current.querySelector('summary')?.contains(element)) return true;
  }
  return false;
}
function referencedName(element: Element): string {
  const references = element.getAttribute('aria-labelledby')?.trim().split(/\s+/) ?? [];
  return normalize(references.map(id => {
    const target = element.ownerDocument.getElementById(id);
    // A referenced hidden subtree can supply its authored alternative. Do not
    // follow another labelledby chain: self/cyclic references use contents.
    return target ? descendantName(target, true, nameHidden(target)) : '';
  }).join(' '));
}
function descendantName(element: Element, inReference: boolean, includeHidden: boolean): string {
  if (element.closest(privateTextContent) || element.closest('[data-clearview-badge], [data-clearview-ignore], script, style, template, noscript')) return '';
  if (!includeHidden && nameHidden(element)) return '';
  const role = element.getAttribute('role');
  if (element.tagName === 'IMG' || role === 'img') {
    if (role === 'presentation' || role === 'none') return '';
    return (!inReference && referencedName(element)) || normalize(element.getAttribute('aria-label'))
      || (element.tagName === 'IMG' ? normalize(element.getAttribute('alt')) : '');
  }
  return nameFromContent(element, inReference, includeHidden);
}
function nameFromContent(element: Element, inReference = false, includeHidden = false): string {
  if (element.closest(privateTextContent)) return '';
  return normalize(Array.from(element.childNodes).map(node => node.nodeType === 3 ? node.textContent
    : node.nodeType === 1 ? descendantName(node as Element, inReference, includeHidden) : '').join(' '));
}
export function hasImageTextAlternative(element: Element): boolean {
  // A nonempty authored alternative is separate from decorative exemption.
  // Keep the existing reference privacy boundary and never borrow HTML labels.
  if (referencedName(element) || normalize(element.getAttribute('aria-label'))) return true;
  const alt = element.getAttribute('alt');
  if (alt !== null) return Boolean(normalize(alt));
  // The tested Chromium AX tree did not name an image from its implicit figure
  // caption. Explicit caption references are handled above. Title is a fallback
  // only when alt is absent; an empty alt is not a title-derived description.
  return Boolean(normalize(element.getAttribute('title')));
}
function authoredLabelName(element: Element): string {
  const authoredName = referencedName(element) || normalize(element.getAttribute('aria-label'));
  if (authoredName) return authoredName;
  const id = element.id;
  const labels = Array.from(element.ownerDocument.querySelectorAll('label')).filter(label => label.htmlFor === id && id || label.contains(element));
  return normalize(labels.map(label => nameFromContent(label)).join(' '));
}
export function accessibleName(element: Element): string {
  return authoredLabelName(element) || nameFromContent(element)
    || normalize(element.getAttribute('title')) || normalize(element.getAttribute('alt'));
}
export function hasControlLabel(element: Element): boolean {
  // Persistent form labels exclude title/placeholder/value and arbitrary contents.
  return Boolean(authoredLabelName(element));
}
export function finding(element: Element, ruleId: string, category: FindingCategory, severity: FindingSeverity, title: string, explanation: string, action: string, repairable: boolean, evidence?: string): AuditFinding {
  const clearviewId = elementId(element);
  const identifier=element.tagName==='INPUT' ? `input (${(element as HTMLInputElement).type})` : element.tagName.toLowerCase();
  return {id: `${ruleId}-${clearviewId}`, clearviewId, ruleId, category, severity, title,
    plainLanguageExplanation: explanation, recommendedAction: action,
    evidenceText: normalize(evidence || visibleText(element) || element.getAttribute('placeholder') || identifier).slice(0,120),
    isAutoRepairable: repairable,
    ...(ruleId.startsWith('WCAG-') ? {wcagCriterion: `WCAG 2.1 ${ruleId.slice(5)}`} : {}),
  };
}
