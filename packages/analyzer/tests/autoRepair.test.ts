import {beforeEach,describe,expect,it,vi} from 'vitest';
import {applySafeMode,highlightElement,revertSafeMode,scanDocument} from '../src/index';

beforeEach(()=>{document.body.innerHTML='';});
describe('safe repair and rollback',()=>{
  it('marks owned changes without duplicating inherited fixes or merging separate controls',()=>{
    document.body.innerHTML='<section style="background:white;color:#111827"><span style="color:#aaa">01 <b>Visit</b></span><input placeholder="First field"><input placeholder="Second field"></section>';
    const root=document.querySelector('section')!;
    const report=scanDocument(root);
    const child=root.querySelector('b')!;
    const childFinding=report.findings.find(finding=>finding.clearviewId===child.getAttribute('data-clearview-id') && finding.ruleId==='WCAG-1.4.3')!;
    expect(childFinding).toBeDefined();
    const snapshot=applySafeMode(root,report);
    expect(snapshot.outcomes).toContainEqual(expect.objectContaining({findingId:childFinding.id,status:'applied'}));
    expect(child.getAttribute('style')).toBeNull();
    expect(root.querySelector(`[data-clearview-badge="${childFinding.clearviewId}"]`)).toBeNull();
    const fields=Array.from(root.querySelectorAll('input'));
    for(const field of fields) expect(root.querySelector(`[data-clearview-badge="${field.getAttribute('data-clearview-id')}"]`)).not.toBeNull();
    expect(scanDocument(root).repairSummary.nodes).toBe(3);
    expect(root.querySelectorAll('[data-clearview-badge]')).toHaveLength(3);
    fields[0].setAttribute('aria-label','New host label');
    expect(scanDocument(root).repairSummary.nodes).toBe(2);
    expect(root.querySelector(`[data-clearview-badge="${fields[0].getAttribute('data-clearview-id')}"]`)).toBeNull();
    expect(root.querySelector(`[data-clearview-badge="${fields[1].getAttribute('data-clearview-id')}"]`)).not.toBeNull();
    const step=root.querySelector('span:not([data-clearview-badge])')!;
    step.setAttribute('style','color:#065f46');
    expect(scanDocument(root).repairSummary.nodes).toBe(1);
    expect(root.querySelector(`[data-clearview-badge="${step.getAttribute('data-clearview-id')}"]`)).toBeNull();
    expect(root.querySelector(`[data-clearview-badge="${childFinding.clearviewId}"]`)).toBeNull();
    expect(root.querySelector(`[data-clearview-badge="${fields[1].getAttribute('data-clearview-id')}"]`)).not.toBeNull();
    revertSafeMode(root,snapshot);
    expect(root.querySelectorAll('[data-clearview-badge]')).toHaveLength(0);
    expect(fields[0].getAttribute('aria-label')).toBe('New host label');
    expect(fields[1].getAttribute('aria-label')).toBeNull();
    expect(step.getAttribute('style')).toBe('color:#065f46');
  });
  it('repairs the original node when the host inserts a duplicate data id',()=>{
    vi.useFakeTimers();
    document.body.innerHTML='<label><input type="checkbox" checked>Membership $20/mo</label>';
    const original=document.querySelector('input')!;
    const report=scanDocument(document);
    const id=report.findings.find(item=>item.ruleId==='DP-001')!.clearviewId;
    const impostor=document.createElement('input');impostor.type='checkbox';impostor.checked=true;
    impostor.setAttribute('data-clearview-id',id);document.body.prepend(impostor);
    expect(highlightElement(document,id)).toBe(true);
    expect(original.style.outline).toContain('3px');
    expect(impostor.style.outline).toBe('');
    const snapshot=applySafeMode(document,report);
    expect(original.checked).toBe(false);
    expect(impostor.checked).toBe(true);
    revertSafeMode(document,snapshot);
    expect(original.checked).toBe(true);
    expect(impostor.checked).toBe(true);
    vi.runAllTimers();vi.useRealTimers();
  });
  it('does not act on an unscanned replacement bearing a copied data id',()=>{
    document.body.innerHTML='<input placeholder="DOB">';
    const report=scanDocument(document);
    const id=report.findings[0].clearviewId;
    document.body.innerHTML=`<input placeholder="Different field" data-clearview-id="${id}">`;
    const replacement=document.querySelector('input')!;
    expect(highlightElement(document,id)).toBe(false);
    const snapshot=applySafeMode(document,report);
    expect(replacement.getAttribute('aria-label')).toBeNull();
    expect(snapshot.records).toHaveLength(0);
    revertSafeMode(document,snapshot);
  });
  it('rejects a report from another scope and ignores rollback for another scope',()=>{
    document.body.innerHTML='<section><input placeholder="A"></section><aside><input placeholder="B"></aside>';
    const first=document.querySelector('section')!,second=document.querySelector('aside')!;
    const report=scanDocument(first);
    expect(()=>applySafeMode(second,report)).toThrow('Scan this root before applying Safe Mode.');
    expect(scanDocument(second).safeModeActive).toBe(false);
    const snapshot=applySafeMode(first,report);
    revertSafeMode(second,snapshot);
    expect(first.querySelector('input')!.getAttribute('aria-label')).toBe('A');
    expect(scanDocument(first).safeModeActive).toBe(true);
    revertSafeMode(first,snapshot);
    expect(first.querySelector('input')!.getAttribute('aria-label')).toBeNull();
  });
  it('repairs ancestor opacity inside the scan scope and restores it exactly',()=>{
    document.body.innerHTML='<section style="opacity:0.6"><div style="opacity:0.5"><p>Facility fee $100</p></div></section>';
    const root=document.querySelector('section')!;
    const original=root.getAttribute('style');
    const snapshot=applySafeMode(root,scanDocument(root));
    expect(root.style.opacity).toBe('1');
    expect(scanDocument(root).findings.filter(finding=>finding.ruleId==='DP-002')).toHaveLength(0);
    revertSafeMode(root,snapshot);
    expect(root.getAttribute('style')).toBe(original);
    expect(root.querySelector('div')!.style.opacity).toBe('0.5');
  });
  it('repairs styles, labels, focus and choices then restores exact attributes and state',()=>{
    document.body.innerHTML='<section id="root"><label><input type="checkbox" checked>Membership $20/mo</label><p style="color:#9ca3af;font-size:9px">Facility fee $149.00</p><p style="color:#9ca3af;font-size:24px">Review the details</p><input placeholder="Patient DOB"><div data-clickable tabindex="5">Submit</div></section>';
    const root=document.getElementById('root')!;
    const checkbox=root.querySelector('input')!;
    const events:string[]=[];
    checkbox.addEventListener('change',()=>events.push('change'));
    checkbox.addEventListener('input',()=>events.push('input'));
    const report=scanDocument(root);
    const initial=Array.from(root.querySelectorAll('*')).map(element=>({element,style:element.getAttribute('style'),label:element.getAttribute('aria-label'),role:element.getAttribute('role'),tab:element.getAttribute('tabindex')}));
    const snapshot=applySafeMode(root,report);
    const repairedText=root.querySelectorAll('p');
    expect(repairedText[0].style.fontSize).toBe('16px');
    expect(repairedText[1].style.fontSize).toBe('24px');
    const badges=root.querySelectorAll<HTMLElement>('[data-clearview-badge]');
    expect(badges.length).toBeGreaterThan(0);
    for(const badge of badges){
      expect(badge.style.fontSize).toBe('14px');
      expect(badge.style.color).toBe('rgb(6, 95, 70)');
      expect(badge.style.backgroundColor).toBe('rgb(236, 253, 245)');
      expect(badge.style.borderColor).toBe('rgb(110, 231, 183)');
    }
    expect(checkbox.checked).toBe(false);
    expect(events).toEqual(['input','change']);
    expect(root.querySelector('[placeholder]')?.getAttribute('aria-label')).toBe('Patient DOB');
    const button=root.querySelector('div')!;
    expect(button.getAttribute('role')).toBe('button');
    expect(button.tabIndex).toBe(0);
    const click=vi.fn();button.addEventListener('click',click);
    button.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    button.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true}));
    expect(click).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[data-clearview-badge]')).not.toBeNull();
    expect(scanDocument(root).safeModeActive).toBe(true);
    expect(scanDocument(root).summary.totalRecurringMonthly).toBe(0);
    expect(applySafeMode(root,scanDocument(root))).toBe(snapshot);
    revertSafeMode(root,snapshot);
    expect(checkbox.checked).toBe(true);
    expect(events).toEqual(['input','change','input','change']);
    expect(scanDocument(root).safeModeActive).toBe(false);
    for(const saved of initial){expect(saved.element.getAttribute('style')).toBe(saved.style);expect(saved.element.getAttribute('aria-label')).toBe(saved.label);expect(saved.element.getAttribute('role')).toBe(saved.role);expect(saved.element.getAttribute('tabindex')).toBe(saved.tab);}
    expect(document.querySelector('[data-clearview-badge]')).toBeNull();
    button.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    expect(click).toHaveBeenCalledTimes(2);
    revertSafeMode(root,snapshot);
    expect(events).toHaveLength(4);
  });
  it('keeps repairs scoped and retains existing empty style attributes',()=>{
    document.body.innerHTML='<section><input placeholder="A" style=""></section><aside><input placeholder="B"></aside>';
    const root=document.querySelector('section')!;
    const snapshot=applySafeMode(root,scanDocument(root));
    expect(document.querySelector('aside input')!.hasAttribute('aria-label')).toBe(false);
    revertSafeMode(root,snapshot);
    expect(root.querySelector('input')!.getAttribute('style')).toBe('');
  });
  it('does not add names for unknown images or empty controls',()=>{
    document.body.innerHTML='<img src="test.png"><button></button>';
    const snapshot=applySafeMode(document,scanDocument(document));
    expect(document.querySelector('img')!.hasAttribute('alt')).toBe(false);
    expect(document.querySelector('button')!.hasAttribute('aria-label')).toBe(false);
    revertSafeMode(document,snapshot);
  });
  it('highlights a finding and restores previous outline after 1.5 seconds',()=>{
    vi.useFakeTimers();
    document.body.innerHTML='<p style="outline:1px solid blue">Fee $10</p>';
    const p=document.querySelector('p')!;
    const id=scanDocument(document).financialCommitments[0].clearviewId;
    highlightElement(document,id);
    expect(p.style.outline).toContain('3px');
    highlightElement(document,id);
    vi.advanceTimersByTime(1500);
    expect(p.style.outline).toBe('1px solid blue');
    highlightElement(document,'missing');
    vi.useRealTimers();
  });
  it('does not persist a temporary highlight in the repair snapshot',()=>{
    vi.useFakeTimers();
    document.body.innerHTML='<input placeholder="DOB">';
    const input=document.querySelector('input')!;
    const report=scanDocument(document);
    highlightElement(document,report.findings[0].clearviewId);
    const snapshot=applySafeMode(document,report);
    highlightElement(document,report.findings[0].clearviewId);
    revertSafeMode(document,snapshot);
    vi.advanceTimersByTime(2100);
    expect(input.getAttribute('style')).toBeNull();
    vi.useRealTimers();
  });
  it('pulses the outline for 1.5 seconds and cancels animation during rollback',()=>{
    vi.useFakeTimers();
    document.body.innerHTML='<input placeholder="DOB">';
    const input=document.querySelector('input')!;
    const cancel=vi.fn();
    const animate=vi.fn(()=>({cancel}));
    Object.defineProperty(input,'animate',{value:animate});
    const report=scanDocument(document);
    const id=report.findings[0].clearviewId;
    highlightElement(document,id);
    expect(animate).toHaveBeenCalledWith(
      [{outlineOffset:'4px',boxShadow:'0 0 0 0 transparent'},{outlineOffset:'8px',boxShadow:'0 0 0 2px #090D16, 0 0 0 6px #38BDF8'},{outlineOffset:'4px',boxShadow:'0 0 0 0 transparent'}],
      {duration:750,iterations:2,easing:'ease-in-out'},
    );
    vi.advanceTimersByTime(1500);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(input.getAttribute('style')).toBeNull();
    const snapshot=applySafeMode(document,report);
    highlightElement(document,id);
    revertSafeMode(document,snapshot);
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(input.getAttribute('style')).toBeNull();
    vi.useRealTimers();
  });
  it('keeps a static ring when the user requests reduced motion',()=>{
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true})));
    document.body.innerHTML='<input placeholder="DOB">';
    const input=document.querySelector('input')!;
    const animate=vi.fn();
    Object.defineProperty(input,'animate',{value:animate});
    const report=scanDocument(document);
    highlightElement(document,report.findings[0].clearviewId);
    expect(animate).not.toHaveBeenCalled();
    expect(input.style.outline).toContain('3px');
    vi.advanceTimersByTime(2000);
    expect(input.getAttribute('style')).toBeNull();
    vi.unstubAllGlobals();vi.useRealTimers();
  });
});

describe('connected CSSOM priority serialization',()=>{
  let customId=0;
  const original='color:rgb(170,170,170);background:rgb(255,255,255)';

  function connectedPrioritySerialization(targets: HTMLElement[]): void {
    const styles=new Set(targets.map(target=>target.style));
    const prototype=Object.getPrototypeOf(targets[0].style) as CSSStyleDeclaration;
    const nativeGet=Object.getOwnPropertyDescriptor(prototype,'cssText')!.get!;
    // Bounded platform shim: Chromium 159 reorders connected CSSOM declarations by priority.
    // JSDOM does not; it also retains shorthand spelling. This models only priority ordering.
    // Native evidence: work/goal-cycle-10/serialization-probe-connected.json and -grouped.json.
    vi.spyOn(prototype,'cssText','get').mockImplementation(function(this: CSSStyleDeclaration){
      if (!styles.has(this)) return nativeGet.call(this) as string;
      const normal:string[]=[],important:string[]=[];
      for(let index=0;index<this.length;index++){
        const property=this.item(index),priority=this.getPropertyPriority(property);
        (priority ? important : normal).push(`${property}: ${this.getPropertyValue(property)}${priority ? ' !important' : ''};`);
      }
      return [...normal,...important].join(' ');
    });
  }

  function setupStyles(extra=''): HTMLElement[] {
    document.body.innerHTML=`<section><p style="${original}${extra}">Known failing RGB</p><div style="background:color(srgb 0 0 0)"><p style="${original}${extra}">Known opaque cover</p></div></section>`;
    return [...document.querySelectorAll('p')];
  }

  it('reports both changed nodes, keeps Apply idempotent and restores exact original inline strings',()=>{
    const targets=setupStyles();
    const before=targets.map(target=>target.getAttribute('style'));
    connectedPrioritySerialization(targets);
    const report=scanDocument(document);
    expect(report.findings).toHaveLength(2);
    const snapshot=applySafeMode(document,report);
    expect(snapshot.outcomes.map(outcome=>outcome.status)).toEqual(['applied','applied']);
    expect(scanDocument(document)).toMatchObject({safeModeActive:true,repairState:'active',repairSummary:{applied:2,nodes:2,conflicted:0}});
    expect(targets.every(target=>target.style.getPropertyValue('background-color')==='rgb(254, 240, 138)')).toBe(true);
    expect(applySafeMode(document,report)).toBe(snapshot);
    expect(document.querySelectorAll('[data-clearview-badge]')).toHaveLength(2);
    revertSafeMode(document,snapshot);
    expect(targets.map(target=>target.getAttribute('style'))).toEqual(before);
    expect(snapshot.revertOutcomes.map(outcome=>outcome.status)).toEqual(['restored','restored']);
    expect(scanDocument(document).safeModeActive).toBe(false);
  });

  it('preserves a later shorthand host edit and restores only the still-owned target',()=>{
    const targets=setupStyles();
    connectedPrioritySerialization(targets);
    const snapshot=applySafeMode(document,scanDocument(document));
    expect(snapshot.outcomes.every(outcome=>outcome.status==='applied')).toBe(true);
    const hostStyle='background:rgb(0,0,0);color:white';
    targets[0].setAttribute('style',hostStyle);
    expect(scanDocument(document)).toMatchObject({safeModeActive:true,repairState:'partial',repairSummary:{nodes:1}});
    revertSafeMode(document,snapshot);
    expect(targets[0].getAttribute('style')).toBe(hostStyle);
    expect(targets[1].getAttribute('style')).toBe(original);
    expect(snapshot.revertOutcomes.map(outcome=>outcome.status)).toEqual(['conflict','restored']);
  });

  it.each([
    ['margin-left','margin-inline-start',''],
    ['margin-inline-start','margin-left',''],
    ['margin-left','margin-inline-start',' !important'],
    ['margin-inline-start','margin-left',' !important'],
  ])('preserves %s before %s within the same priority group%s',(first,second,priority)=>{
    const extra=`;${first}:7px${priority};${second}:13px${priority}`;
    const targets=setupStyles(extra);
    const before=targets.map(target=>target.getAttribute('style'));
    connectedPrioritySerialization(targets);
    const snapshot=applySafeMode(document,scanDocument(document));
    expect(snapshot.outcomes.every(outcome=>outcome.status==='applied')).toBe(true);
    for(const target of targets){
      const style=target.getAttribute('style')!;
      expect(style.indexOf(`${first}:`)).toBeLessThan(style.indexOf(`${second}:`));
      expect(target.style.getPropertyValue(first)).toBe('7px');
      expect(target.style.getPropertyValue(second)).toBe('13px');
      expect(target.style.getPropertyPriority(first)).toBe(priority ? 'important' : '');
      expect(target.style.getPropertyPriority(second)).toBe(priority ? 'important' : '');
    }
    revertSafeMode(document,snapshot);
    expect(targets.map(target=>target.getAttribute('style'))).toEqual(before);
  });

  it('does not adopt synchronous host style or evidence edits as an owned repair',()=>{
    const name=`cv-style-callback-${++customId}`;
    customElements.define(name,class extends HTMLParagraphElement{
      static observedAttributes=['style'];
      private updating=false;
      attributeChangedCallback(_name:string,_before:string|null,after:string|null):void{
        if(!this.isConnected || this.updating || !after?.includes('rgb(17, 24, 39)'))return;
        this.updating=true;
        this.style.setProperty('color','rgb(127, 29, 29)','important');
        this.setAttribute('aria-label','Host-verified text');
        this.updating=false;
      }
    },{extends:'p'});
    document.body.innerHTML=`<p is="${name}" style="${original}">Known failing RGB</p>`;
    const target=document.querySelector('p')!;
    connectedPrioritySerialization([target]);
    const snapshot=applySafeMode(document,scanDocument(document));
    expect(snapshot.outcomes.map(outcome=>outcome.status)).toEqual(['conflict']);
    expect(scanDocument(document).repairSummary.nodes).toBe(0);
    const hostStyle=target.getAttribute('style');
    revertSafeMode(document,snapshot);
    expect(target.getAttribute('style')).toBe(hostStyle);
    expect(target.style.color).toBe('rgb(127, 29, 29)');
    expect(target.getAttribute('aria-label')).toBe('Host-verified text');
    expect(snapshot.revertOutcomes.map(outcome=>outcome.status)).toEqual(['conflict']);
  });
});
