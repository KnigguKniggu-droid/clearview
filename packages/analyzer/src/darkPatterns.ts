import { isLowVisibility } from './contrast';
import { elements, finding, isVisible, labelText, normalize, ownText, visibleText } from './dom';
import type { AuditFinding, AuditRoot } from './types';

const addOn=/auto[- ]?renew|monthly|recurring|trial|protection|shield|insurance|membership|subscription|billed|add[- ]?on|telehealth|offset|newsletter|router care/i;
const disclosure=/[$€£]\s*\d|auto[- ]?renew|cancellation fee|non[- ]?refundable|variable rate|surcharge|facility fee|after trial|per month|\/mo/i;
const shaming=/no thanks.*(prefer|like|want|hate|don't want|pay full|miss out|overpay|stay unprotected|risk)/i;
const urgency=/\b(?:expires\s+in|offer\s+ends|act\s+now)\b/i;
const duration=String.raw`(?:\d+(?::\d{2}){1,2}|\d+(?:\.\d+)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?))`;
const timedActivity=String.raw`(?:\s+(?:to\s+(?:submit(?:\s+(?:this|the)\s+form)?|complete(?:\s+(?:this|the))?\s+form)|in\s+(?:(?:this|the)\s+)?session))?`;
const remainingTime=new RegExp(String.raw`\b(?:time\s+(?:remaining|left)|remaining\s+time|countdown)${timedActivity}\s*:?\s*${duration}\b|\b${duration}\s+(?:remaining|left)\b|\breserved\s+for\s+(?:you\s+(?:for\s+)?)?${duration}\b`,'i');
const countdownName=/\b(?:countdown|time\s+(?:remaining|left)|remaining\s+time)\b/i;
const countdownEditable='input, textarea, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]';
const countdownText=(element: Element): string=>visibleText(element,candidate=>Boolean(candidate.closest(countdownEditable)));

function countdownExcerpt(text: string, index: number, matchLength: number, limit=120): string {
  if (text.length <= limit) return text;
  const budget=limit-2;
  let start=Math.max(0,index-Math.max(0,Math.floor((budget-matchLength)/2)));
  let end=Math.min(text.length,start+budget);
  // Trim only context at space boundaries; never trim the matched signal to improve the excerpt.
  if (start > 0 && text[start-1] !== ' ' && text[start] !== ' ') {
    const nextWord=text.indexOf(' ',start)+1;
    if (nextWord > 0 && nextWord <= index) start=nextWord;
  }
  if (end < text.length && text[end-1] !== ' ' && text[end] !== ' ') {
    const previousWord=text.lastIndexOf(' ',end-1);
    if (previousWord >= index+matchLength) end=previousWord;
  }
  return `${start > 0 ? '…' : ''}${text.slice(start,end).trim()}${end < text.length ? '…' : ''}`;
}

function countdownEvidence(root: AuditRoot, element: Element, text: string): string | undefined {
  if (element.closest(countdownEditable)) return;
  if (element.hasAttribute('data-countdown')) return text || countdownText(element) || 'data-countdown';
  const directMatch=urgency.exec(text) ?? remainingTime.exec(text);
  if (directMatch) return countdownExcerpt(text,directMatch.index,directMatch[0].length);
  // A timer may show elapsed time. Only its explicit, bounded name can establish remaining-time context.
  if (element.getAttribute('role') !== 'timer') return;
  const references=element.getAttribute('aria-labelledby')?.trim().split(/\s+/).filter(Boolean) ?? [];
  const labels=references.map(id=>{
    const label=element.ownerDocument.getElementById(id);
    return label && root.contains(label) && !label.contains(element) && isVisible(label) ? countdownText(label) : '';
  });
  // Detector evidence policy, not a full accessible-name implementation: do not bypass an unsafe explicit reference.
  if (labels.some(label=>!label)) return;
  const name=references.length ? normalize(labels.join(' ')) : normalize(element.getAttribute('aria-label'));
  const nameMatch=countdownName.exec(name) ?? urgency.exec(name);
  if (name.length > 120 || !nameMatch) return;
  const timer=countdownText(element);
  const timerMatch=new RegExp(duration,'i').exec(timer);
  const timerExcerpt=countdownExcerpt(timer,timerMatch?.index ?? 0,timerMatch?.[0].length ?? 0,48);
  return `${countdownExcerpt(name,nameMatch.index,nameMatch[0].length,120-timerExcerpt.length-2)}: ${timerExcerpt}`;
}
export function checkboxContext(element: HTMLInputElement): string {
  const label=labelText(element);
  if (label) return label;
  const parent=element.parentElement;
  if (parent && parent.querySelectorAll('input[type="checkbox"]').length===1 && addOn.test(visibleText(parent))) return visibleText(parent);
  const grandparent=parent?.parentElement;
  return grandparent && grandparent.querySelectorAll('input[type="checkbox"]').length===1 ? visibleText(grandparent) : visibleText(parent ?? element);
}
export function canClearCheckbox(element: HTMLInputElement): boolean {
  return element.checked && !element.required && !element.matches(':disabled') && element.getAttribute('aria-disabled') !== 'true'
    && !/\b(?:agree|consent|terms|privacy|mandatory|required)\b/i.test(checkboxContext(element));
}
export function auditDarkPatterns(root: AuditRoot, targets = elements(root)): AuditFinding[] {
  const findings: AuditFinding[]=[];
  for (const element of targets.filter(isVisible)) {
    const text=ownText(element);
    if (element.tagName==='INPUT' && (element as HTMLInputElement).type==='checkbox' && (element as HTMLInputElement).checked && addOn.test(checkboxContext(element as HTMLInputElement))) {
      const repairable = canClearCheckbox(element as HTMLInputElement);
      findings.push(finding(element,'DP-001','dark-pattern',repairable ? 'critical' : 'info',repairable ? 'Recurring or add-on option is selected' : 'Selected commitment needs manual review','This choice is checked. A scan cannot establish who selected it or whether it is optional.',repairable ? 'You can choose to clear this option. Confirm the page accepts the change.' : 'This appears required, disabled, or related to consent. Review it on the original page.',repairable,checkboxContext(element as HTMLInputElement)));
    }
    if (text && disclosure.test(text) && isLowVisibility(element)) {
      findings.push(finding(element,'DP-002','hidden-fee','critical','Financial terms are hard to see','A price or billing condition appears in small, faint, or low-contrast text.','Optional page change: highlight these terms. Check whether they apply to you.',true,text));
    }
    if ((['BUTTON','A'].includes(element.tagName) || element.getAttribute('role')==='button') && shaming.test(visibleText(element))) findings.push(finding(element,'DP-003','dark-pattern','warning','Decline option uses pressure language','The wording may discourage you from declining an option.','Review the actual terms before deciding. ClearView does not change this wording.',false));
    const countdown=countdownEvidence(root,element,text);
    if (countdown !== undefined) findings.push(finding(element,'DP-004','dark-pattern','warning','Countdown or urgency language','The page uses a timer or urgency claim. This audit cannot verify whether its deadline is genuine.','Review the terms at your own pace. Confirm the deadline independently.',false,countdown));
  }
  return findings;
}
