import {useLayoutEffect, useRef, type ReactNode, type RefObject} from 'react';
import type {AuditReport} from '@clearview/analyzer';
import {LockKeyhole, ExternalLink, ArrowUpRight, LocateFixed, ShieldCheck, AlertTriangle} from 'lucide-react';
export function PortalFrame({children,portalRef,viewportRef,domain,scenario,report,selectedSource,onReturn,onRepeat}: {
  children: ReactNode; portalRef: RefObject<HTMLDivElement|null>; viewportRef: RefObject<HTMLDivElement|null>; domain:string; scenario:string; report:AuditReport|null; selectedSource:{ id:string; text:string }|null; onReturn:() => void; onRepeat:(trigger:HTMLButtonElement) => void;
}) {
  const actions = useRef<HTMLDivElement>(null);
  const sourceId = selectedSource?.id;
  useLayoutEffect(() => {
    if (!sourceId || !actions.current) return;
    const element = actions.current;
    const style = document.documentElement.style;
    const property = '--cv-source-actions-space';
    const previous = style.getPropertyValue(property);
    const priority = style.getPropertyPriority(property);
    let owned: string | undefined;
    const measure = () => {
      const height = element.getBoundingClientRect().height;
      if (height <= 0) return;
      // Reserve the actual wrapping controls, bottom offset and focus clearance.
      // The CSS adds the safe-area inset to both scrollports separately.
      owned = `${Math.ceil(height) + 32}px`;
      style.setProperty(property, owned);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      if (owned !== undefined && style.getPropertyValue(property) === owned && style.getPropertyPriority(property) === '') {
        if (previous) style.setProperty(property, previous, priority);
        else style.removeProperty(property);
      }
    };
  }, [sourceId]);
  const active = report?.safeModeActive ?? false;
  const fullApply = report?.repairState === 'active' && report.repairSummary.skipped === 0 && report.repairSummary.conflicted === 0;
  const status = !report ? 'Checking this sample page' : active
    ? fullApply ? 'Selected changes applied' : 'Some selected changes applied'
    : report.findings.some(item => item.isAutoRepairable) ? 'Suggested changes available' : 'No automatic changes suggested';
  return <section id="source-panel" className={'portal-column' + (selectedSource ? ' has-source-selection' : '')} tabIndex={-1} aria-label="Interactive sample portal">
    <div className="pane-heading"><h2>Try it on this sample page</h2><a href={'?standalone=' + scenario} target="_blank" rel="noreferrer">Open sample <ExternalLink size={17} /></a></div>
    <div className="browser-frame"><div className={'portal-protection ' + (active ? 'protected' : '')}>{active ? <ShieldCheck size={20} /> : <AlertTriangle size={20} />}<span>{status}</span></div>
      <div className="browser-chrome"><div className="address"><LockKeyhole size={16} /><span>{domain}</span></div></div>
      <div className="source-context"><span>Simulated website. No real transaction.</span></div>
      {selectedSource && <div className="source-selection" role="status"><strong>You are inspecting this item</strong><p>{selectedSource.text}</p><p>Finding this item does not remove or dispute a charge.</p><div ref={actions} className="source-selection-actions"><button onClick={onReturn}>Back to the finding I opened <ArrowUpRight aria-hidden="true" size={18} /></button><button onClick={event => onRepeat(event.currentTarget)}><LocateFixed aria-hidden="true" size={18} />Highlight again</button></div></div>}
      <div ref={viewportRef} className="portal-viewport"><div ref={portalRef} data-testid="portal-root">{children}</div></div>
    </div><p className="portal-caption">This sample contains deliberate problems. Changes affect this page only, not a provider’s records.</p>
  </section>;
}
