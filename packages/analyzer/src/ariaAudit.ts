import { accessibleName, elements, finding, hasControlLabel, hasImageTextAlternative, isVisible, styleOf, withAccessibleNameProposal } from './dom';
import { firstRecognizedRole, imagePresentationState } from './imagePresentation';
import type { AuditFinding, AuditRoot } from './types';

const nativeControlSelector = 'button, a[href], area[href], input:not([type="hidden"]), select, textarea, summary, label';
const interactiveRoles = new Set([
  'button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'option', 'combobox', 'textbox', 'searchbox', 'slider', 'spinbutton',
  'scrollbar', 'treeitem', 'gridcell', 'listbox', 'tree', 'grid', 'menu', 'menubar',
  'radiogroup', 'tablist', 'toolbar'
]);
const roleOf = (element: HTMLElement): string => element.getAttribute('role')?.trim() ?? '';
const hasExplicitClickEvidence = (element: HTMLElement): boolean => element.hasAttribute('onclick')
  || element.hasAttribute('data-clickable');
const hasDirectClickEvidence = (element: HTMLElement): boolean => hasExplicitClickEvidence(element)
  || typeof element.onclick === 'function';
const isExplicitControlOwner = (element: HTMLElement): boolean => element.matches(nativeControlSelector)
  || interactiveRoles.has(firstRecognizedRole(element) ?? '') || hasExplicitClickEvidence(element);
const isControlOwner = (element: HTMLElement): boolean => isExplicitControlOwner(element)
  || typeof element.onclick === 'function';

function hasControlAncestor(element: HTMLElement, root: AuditRoot): boolean {
  for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
    // Framework hosts may install delegated/no-op onclick properties outside the
    // audited subtree. Those properties alone do not establish a control owner.
    // Explicit controls still guard against nested repairs across a sliced root.
    if (isExplicitControlOwner(ancestor) || root.contains(ancestor) && hasDirectClickEvidence(ancestor)) return true;
  }
  return false;
}

export function canRepairKeyboardControl(root: AuditRoot, element: HTMLElement, ownedButtonRole = false): boolean {
  const nonsemantic = ['DIV', 'SPAN', 'A'].includes(element.tagName) && !(element.tagName === 'A' && element.hasAttribute('href'));
  const role = roleOf(element);
  return nonsemantic && isVisible(element) && !element.closest('[aria-hidden="true"], [inert]')
    && hasDirectClickEvidence(element) && !hasControlAncestor(element, root)
    && (!role || ownedButtonRole && role === 'button')
    && !elements(element).some(control => control !== element && isVisible(control) && isControlOwner(control));
}

export function auditAria(root: AuditRoot, targets?: HTMLElement[]): AuditFinding[] {
  const findings: AuditFinding[]=[];
  const visibleElements = (targets ?? elements(root)).filter(isVisible);
  const controlOwners = (targets ? targets.flatMap(element => elements(element).filter(isVisible)) : visibleElements).filter(isControlOwner);
  for (const element of visibleElements) {
    if (element.closest('[aria-hidden="true"], [inert]')) continue;
    const tag=element.tagName;
    if ((tag==='INPUT' && !['hidden','submit','button','reset','image'].includes((element as HTMLInputElement).type) || tag==='SELECT' || tag==='TEXTAREA') && !hasControlLabel(element)) {
      findings.push(withAccessibleNameProposal(element, finding(element,'WCAG-3.3.2','accessibility','critical','Form field has no label','Assistive technology may not identify this field. A placeholder is not a persistent label.','Optional page change: add a guessed name for screen readers. Check that it describes this field correctly.',true)));
    }
    if ((tag==='BUTTON' || tag==='A' && element.hasAttribute('href') || firstRecognizedRole(element)==='button') && !accessibleName(element)) {
      findings.push(finding(element,'WCAG-4.1.2','accessibility','warning',"Check this button or link's name",'ClearView could not confirm a name for this control. A screen reader may still receive one from the page.','The site owner should check the name with a screen reader and add or correct it if needed. No automatic change is offered.',false));
    }
    const nonsemantic=['DIV','SPAN','A'].includes(tag) && !(tag==='A' && element.hasAttribute('href'));
    if (nonsemantic) {
      const directClick = hasDirectClickEvidence(element);
      const pointerOnly = !directClick && styleOf(element).cursor === 'pointer';
      const ownedByControl = (directClick || pointerOnly) && hasControlAncestor(element, root);
      const role = roleOf(element);
      const focusableWidget = interactiveRoles.has(role) && element.tabIndex >= 0;
      const containsControl = directClick && controlOwners.some(control => control !== element && element.contains(control));

      // A pointer cursor is inherited by text inside buttons and links. It is not
      // evidence of a separate action and must never authorize a new tab stop.
      if (pointerOnly && !ownedByControl && !focusableWidget) {
        findings.push(finding(element,'WCAG-2.1.1','accessibility','warning','Check keyboard access for this possible control','Pointer styling suggests an action, but does not prove this element is interactive or lacks keyboard support.','Check whether this element performs an action and whether the keyboard can reach and activate it. No automatic change is offered.',false));
      } else if (directClick && (ownedByControl || containsControl)) {
        findings.push(finding(element,'WCAG-2.1.1','accessibility','warning','Check keyboard access for this nested action','This click handler is inside or contains another control. Its keyboard behavior needs review; adding another button or tab stop could interfere with the page.','Test the separate actions with a keyboard. The site author should resolve nested interactions; no automatic change is offered.',false));
      } else if (directClick && !focusableWidget) {
        if (role) {
          findings.push(finding(element,'WCAG-2.1.1','accessibility','warning','Check keyboard access for this custom control','This element has a click handler and an existing role. Focus may be managed by a larger widget; keyboard support cannot be established from these attributes alone.','Check keyboard navigation and activation in the complete widget. ClearView will not replace its existing role with button semantics.',false));
        } else {
          findings.push(finding(element,'WCAG-2.1.1','accessibility','warning','Clickable control lacks keyboard access','This custom control may not be reachable or identifiable from a keyboard.',"Optional page change: add Tab access and Enter or Space activation. Use it only when you intend to perform this control's action.",true));
        }
      }
    }
    if (element.tabIndex>0) findings.push(finding(element,'WCAG-2.4.3','accessibility','warning','Focus order overrides the page order','A positive tabindex moves this element ahead of natural keyboard order.',"Optional page change: put this control in the page's normal Tab order. Check the order with Tab and Shift+Tab.",true));
    if (tag === 'IMG') {
      const presentation = imagePresentationState(element);
      if (!presentation.exempt && !hasImageTextAlternative(element)) {
        findings.push(finding(element, 'WCAG-1.1.1', 'accessibility', 'warning',
          "Check this image's text alternative",
          presentation.conflict ? 'This image is marked decorative but has focus or accessibility settings that may expose it to assistive technology. ClearView did not find a supported text alternative; its purpose needs human review.'
            : 'ClearView did not find a supported text alternative. The image’s purpose requires human review.',
          presentation.conflict && presentation.hasFocusSetting ? 'The site author should check whether the image needs a meaningful text alternative or an unnecessary focus setting should be removed. No automatic change is offered.'
            : presentation.conflict ? 'The site author should resolve the conflicting accessibility settings and provide a meaningful text alternative when needed. No automatic change is offered.'
            : 'The site author should provide a meaningful text alternative or mark the image decorative.', false));
      }
    }
  }
  return findings;
}
