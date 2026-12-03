import { useEffect, useId, useRef, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { AuditFinding, AuditReport } from '@clearview/analyzer';

function RepairChoice({ item, checked, onChange, label, sharedActionId }: {
  item: AuditFinding;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  sharedActionId?: string;
}) {
  const id = useId();
  const actionId = `${id}-action`;
  const nameId = `${id}-name`;
  const evidenceId = `${id}-evidence`;
  const keyboardChange = item.ruleId === 'WCAG-2.1.1' || item.ruleId === 'WCAG-2.4.3';
  const description = [sharedActionId ?? actionId, item.proposedAccessibleName !== undefined ? nameId : null, evidenceId].filter(Boolean).join(' ');
  return <div className={'repair-choice ' + (item.ruleId === 'DP-001' ? 'choice-financial' : '')}>
    <label htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} aria-describedby={description} onChange={event => onChange(event.target.checked)} />
      <strong>{label ?? (item.ruleId === 'DP-001' ? 'Uncheck selected add-on' : item.title)}</strong>
    </label>
    {!sharedActionId && <p id={actionId} className="repair-choice-action">{item.recommendedAction}{item.ruleId === 'WCAG-3.3.2' && ' The visible label may stay the same.'}{keyboardChange && ' The control may look unchanged.'}{item.ruleId === 'DP-001' && ' This changes this page only. It does not cancel a subscription with the provider.'}</p>}
    {item.proposedAccessibleName !== undefined && <p id={nameId} className="repair-proposed-name">Proposed screen-reader name: <q>{item.proposedAccessibleName}</q></p>}
    <small id={evidenceId} className="repair-evidence">{item.evidenceText || 'Unnamed page control'}</small>
    <details className="rule-details"><summary>Technical rule details</summary><p><code>{item.ruleId}</code>{item.wcagCriterion && <> · {item.wcagCriterion}</>}</p></details>
  </div>;
}

export function RepairDialog({report,onApply,onClose}: {report:AuditReport;onApply:(ids:string[])=>void;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const id = useId();
  const choices=report.findings.filter(item=>item.isAutoRepairable);
  const contrastChoices = choices.filter(item => item.ruleId === 'WCAG-1.4.3');
  // Share only identical actions. An unfamiliar action keeps its own explanation.
  const groupContrast = contrastChoices.length > 1 && contrastChoices.every(item => item.recommendedAction === contrastChoices[0].recommendedAction);
  const contrastActionId = `${id}-contrast-action`;
  const [selected,setSelected]=useState(()=>new Set(choices.filter(item=>item.ruleId!=='DP-001').map(item=>item.id)));
  const select = (choiceId: string, checked: boolean) => setSelected(previous => {
    const next = new Set(previous);
    if (checked) next.add(choiceId); else next.delete(choiceId);
    return next;
  });
  useEffect(()=>{const node=dialog.current;const opener=document.activeElement instanceof HTMLElement?document.activeElement:null;node?.showModal();return()=>{node?.close();if(opener?.isConnected)opener.focus({preventScroll:true});};},[]);
  return <dialog ref={dialog} className="repair-dialog" aria-labelledby={`${id}-title`} onCancel={onClose} onKeyDown={event=>{
    if(event.key!=='Tab'||!dialog.current)return;
    const controls=Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),summary,[tabindex="0"]')).filter(node=>node.getClientRects().length>0);
    const first=controls[0],last=controls.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }}>
    <div className="dialog-heading"><span className="eyebrow">You stay in control</span><button type="button" className="icon-button" aria-label="Close repair review" onClick={onClose}><X size={22} aria-hidden="true" /></button></div>
    <h2 id={`${id}-title`}>Choose what ClearView changes.</h2><p className="dialog-intro"><strong>Nothing has been applied yet.</strong> Checked boxes are proposed changes, not completed repairs. Review the choices, then press Apply Selected Changes. Removing a selected add-on is always your choice.</p>
    <div className="repair-choices">{choices.map(item => {
      if (groupContrast && item.ruleId === 'WCAG-1.4.3') {
        if (item.id !== contrastChoices[0].id) return null;
        return <fieldset key="contrast-choices" className="repair-choice-group">
          <legend>Make text easier to read</legend>
          <p id={contrastActionId} className="repair-group-description">{contrastChoices[0].recommendedAction}</p>
          {contrastChoices.map((choice, index) => <RepairChoice key={choice.id} item={choice} checked={selected.has(choice.id)} onChange={checked => select(choice.id, checked)} label={`Improve text contrast ${index + 1}`} sharedActionId={contrastActionId} />)}
        </fieldset>;
      }
      return <RepairChoice key={item.id} item={item} checked={selected.has(item.id)} onChange={checked => select(item.id, checked)} />;
    })}</div>
    <footer className="dialog-actions"><span>{selected.size} change{selected.size===1?'':'s'} selected. Changes affect this page only.</span><button type="button" className="primary-button" disabled={!selected.size} onClick={()=>onApply([...selected])}><ShieldCheck size={20} aria-hidden="true" />Apply Selected Changes</button></footer>
  </dialog>;
}
