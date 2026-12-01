import {beforeEach,describe,expect,it} from 'vitest';
import {auditDarkPatterns} from '../src/darkPatterns';
beforeEach(()=>{document.body.innerHTML='';});
describe('dark-pattern indicators',()=>{
  it('flags checked recurring options and never ordinary or unselected choices',()=>{
    document.body.innerHTML='<label><input type="checkbox" checked>Monthly membership</label><label><input type="checkbox">Device shield</label><label><input type="checkbox" checked>I accept terms</label><div><input type="checkbox" checked><span>Newsletter</span></div>';
    expect(auditDarkPatterns(document).filter(item=>item.ruleId==='DP-001')).toHaveLength(2);
  });
  it('finds ancestor context without borrowing unrelated labels',()=>{
    document.body.innerHTML='<div><label><input type="checkbox" checked>Accepted</label><label><input type="checkbox">Monthly insurance</label></div><div><section><input type="checkbox" checked></section><p>Recurring add-on</p></div>';
    expect(auditDarkPatterns(document).filter(item=>item.ruleId==='DP-001')).toHaveLength(1);
  });
  it('flags small, faint, or low-contrast financial terms',()=>{
    document.body.innerHTML='<p style="font-size:9px">Fee $149</p><p style="opacity:.65">$20/mo after trial</p><p style="color:#aaa">Cancellation fee</p><p style="font-size:9px">Ordinary fine print</p><p hidden>$99/mo</p>';
    expect(auditDarkPatterns(document).filter(item=>item.ruleId==='DP-002')).toHaveLength(3);
  });
  it('detects shaming and countdown claims without claiming intent was verified',()=>{
    document.body.innerHTML='<button>No thanks, I prefer paying full price for repairs.</button><div data-countdown>04:59</div><p>Offer ends today</p><button>No thanks</button>';
    const findings=auditDarkPatterns(document);
    expect(findings.filter(item=>item.ruleId==='DP-003')).toHaveLength(1);
    expect(findings.filter(item=>item.ruleId==='DP-004')).toHaveLength(2);
    expect(findings.find(item=>item.ruleId==='DP-004')!.plainLanguageExplanation).toContain('cannot verify');
  });
  it('ignores injected badges and opacity-zero ancestors',()=>{
    document.body.innerHTML='<span data-clearview-badge style="font-size:9px">$999/mo</span><div style="opacity:0"><p style="font-size:9px">$99/mo</p></div>';
    expect(auditDarkPatterns(document)).toHaveLength(0);
  });
});

describe('countdown evidence',()=>{
  const countdowns=()=>auditDarkPatterns(document).filter(item=>item.ruleId==='DP-004');

  it.each([
    ['captured encyclopedia footer','<li id="footer-info-lastmod" data-clearview-id="cv-1"> This page was last edited on 27 November 2026, at 07:12<span class="anonymous-show">&nbsp;(UTC)</span>.</li>'],
    ['ordinary paragraph with the same text','<p>This page was last edited on 27 November 2026, at 07:12 (UTC).</p>'],
    ['publication timestamp','<p>Published 27 November 2026, 07:12 UTC</p>'],
    ['appointment time','<p>Your appointment is at 07:12.</p>'],
    ['video duration','<p>Video duration: 07:12</p>'],
    ['clock reading','<p>Current time: 07:12:30 UTC</p>'],
    ['office hours','<p>Support closes at 17:00 UTC</p>'],
    ['static cutoff','<p>Same-day cutoff: 05:00 PM</p>'],
    ['machine-readable time','<time datetime="2026-11-27T07:12:00Z">07:12</time>'],
    ['unmarked numeric timer','<span>04:59</span>'],
    ['generic timer text','<p>Timer 04:59</p>'],
    ['generic timer role','<span role="timer">04:59</span>'],
    ['elapsed timer role','<span role="timer" aria-label="Elapsed time">04:59</span>'],
    ['elapsed timer label','<span id="elapsed">Elapsed time</span><span role="timer" aria-labelledby="elapsed">04:59</span>'],
    ['elapsed label over countdown aria-label','<span id="elapsed">Elapsed time</span><span role="timer" aria-labelledby="elapsed" aria-label="Countdown">04:59</span>'],
    ['untimed reservation','<p>Reserved for library staff</p>'],
    ['unassociated name','<span aria-label="Countdown">04:59</span>'],
  ])('does not treat %s as urgency',(_name,html)=>{
    document.body.innerHTML=html;
    expect(countdowns()).toHaveLength(0);
  });

  it.each([
    'Offer ends today',
    'Offer ends at 04:59 UTC on 27 November 2026',
    'Expires in 04:59',
    'Act now',
    'Session expires in 04:59',
    'Time remaining 04:59',
    '04:59 remaining',
    'Time remaining: 5 minutes',
    '5 minutes remaining',
    'Time left to submit 7 minutes',
    'Time remaining to submit: 7 minutes',
    'Time left in this session: 04:59',
    'Time remaining to complete this form: 7 minutes',
    'Reserved for 5 minutes',
    'Reserved for you for 04:59',
    'Reserved for library staff. Time remaining 04:59',
  ])('keeps a nonrepairable warning for %s',(text)=>{
    const element=document.createElement('p');element.textContent=text;document.body.append(element);
    const findings=countdowns();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ruleId:'DP-004',category:'dark-pattern',severity:'warning',isAutoRepairable:false,evidenceText:text});
    expect(findings[0].plainLanguageExplanation).toContain('cannot verify whether its deadline is genuine');
    expect(findings[0].clearviewId).toBe(element.getAttribute('data-clearview-id'));
    expect(countdowns()[0].id).toBe(findings[0].id);
  });

  it('reports one explicit countdown wrapper rather than its unmarked numeric child',()=>{
    document.body.innerHTML='<div data-countdown><span>04:59</span></div>';
    const findings=countdowns();
    expect(findings).toHaveLength(1);
    expect(findings[0].evidenceText).toBe('04:59');
    expect(findings[0].clearviewId).toBe(document.querySelector('[data-countdown]')!.getAttribute('data-clearview-id'));
  });

  it.each([
    'Session expires in 04:59',
    'Time remaining: 04:59',
  ])('keeps %s in a short source excerpt despite long surrounding prose',(signal)=>{
    const prefix='Routine reference information. '.repeat(6);
    const suffix=' Additional reference information.'.repeat(6);
    const text=`${prefix}${signal}${suffix}`;
    const element=document.createElement('p');element.textContent=text;document.body.append(element);
    const findings=countdowns();
    expect(findings).toHaveLength(1);
    const evidence=findings[0].evidenceText;
    expect(evidence).toContain(signal);
    expect(evidence.length).toBeLessThanOrEqual(120);
    expect(evidence.startsWith('…')).toBe(true);
    expect(evidence.endsWith('…')).toBe(true);
    expect(text).toContain(evidence.slice(1,-1));
  });

  it('reserves room for a complete timer value after a 115-character label',()=>{
    const label=`${'x'.repeat(100)} Time remaining`;
    document.body.innerHTML=`<span role="timer" aria-label="${label}">04:59</span>`;
    const findings=countdowns();
    expect(label).toHaveLength(115);
    expect(findings).toHaveLength(1);
    const evidence=findings[0].evidenceText;
    expect(evidence).toContain('Time remaining: 04:59');
    expect(evidence.length).toBeLessThanOrEqual(120);
    expect(evidence.startsWith('…')).toBe(true);
    expect(label).toContain(evidence.slice(1,-7));
  });

  it('keeps whole words around the form countdown from the real narrow-panel capture',()=>{
    const text='This is background information for this test. '.repeat(6)+'Your form session expires in 04:59.';
    const element=document.createElement('p');element.textContent=text;document.body.append(element);
    const findings=countdowns();
    expect(findings).toHaveLength(1);
    const evidence=findings[0].evidenceText;
    expect(evidence).toContain('Your form session expires in 04:59.');
    expect(evidence.length).toBeLessThanOrEqual(120);
    expect(evidence.startsWith('…')).toBe(true);
    expect(evidence.endsWith('…')).toBe(false);
    const excerpt=evidence.slice(1);
    const offset=text.indexOf(excerpt);
    expect(offset).toBeGreaterThan(0);
    expect(text[offset-1]).toBe(' ');
    expect(offset+excerpt.length).toBe(text.length);
  });

  it('ends a shortened countdown excerpt at a whole word when trailing context has spaces',()=>{
    const text='Session expires in 04:59. '+'Please read these additional instructions carefully. '.repeat(6);
    const element=document.createElement('p');element.textContent=text;document.body.append(element);
    const evidence=countdowns()[0].evidenceText;
    expect(evidence).toContain('Session expires in 04:59.');
    expect(evidence.length).toBeLessThanOrEqual(120);
    expect(evidence.startsWith('…')).toBe(false);
    expect(evidence.endsWith('…')).toBe(true);
    const excerpt=evidence.slice(0,-1);
    expect(text.startsWith(excerpt)).toBe(true);
    expect(text[excerpt.length]).toBe(' ');
  });

  it.each([
    ['aria-label','<span role="timer" aria-label="Time remaining">04:59</span>','Time remaining'],
    ['aria-labelledby','<span id="countdown-name">Countdown</span><span role="timer" aria-labelledby="countdown-name">04:59</span>','Countdown'],
    ['multiple label references','<span id="task">Session</span><span id="remaining">Time remaining</span><span role="timer" aria-labelledby="task remaining"><b>04:59</b></span>','Session Time remaining'],
  ])('includes the affirmative %s name in timer evidence',(_name,html,label)=>{
    document.body.innerHTML=html;
    const findings=countdowns();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({evidenceText:`${label}: 04:59`,category:'dark-pattern',severity:'warning',isAutoRepairable:false});
    expect(findings[0].clearviewId).toBe(document.querySelector('[role="timer"]')!.getAttribute('data-clearview-id'));
  });

  it.each([
    '<div hidden><p>Offer ends today</p><span role="timer" aria-label="Countdown">04:59</span></div>',
    '<div style="display:none" data-countdown>04:59</div>',
    '<div style="opacity:0"><p>Session expires in 04:59</p></div>',
    '<details><summary>More</summary><p>Time remaining 04:59</p></details>',
    '<span data-clearview-badge>Offer ends today</span>',
    '<textarea>Session expires in 04:59</textarea><input value="Offer ends today">',
    '<div contenteditable="true"><span role="timer" aria-label="Countdown">04:59</span><p>Act now</p></div>',
    '<div contenteditable="" data-countdown>04:59</div>',
    '<input role="timer" aria-label="Countdown" value="04:59">',
    '<span role="timer" aria-labelledby="missing">04:59</span>',
    '<span id="name" hidden>Countdown</span><span role="timer" aria-labelledby="name">04:59</span>',
    '<span id="name" contenteditable="true">Countdown</span><span role="timer" aria-labelledby="name">04:59</span>',
    '<span id="name" hidden>Elapsed time</span><span role="timer" aria-labelledby="name" aria-label="Countdown">04:59</span>',
    '<span role="timer" aria-labelledby="missing" aria-label="Countdown">04:59</span>',
    '<span id="name">Countdown</span><span role="timer" aria-labelledby="name missing" aria-label="Countdown">04:59</span>',
    '<div contenteditable="plaintext-only">Session expires in 04:59</div>',
    '<div contenteditable="plaintext-only"><span role="timer" aria-label="Countdown">04:59</span></div>',
    '<div contenteditable="plaintext-only"><span data-countdown>04:59</span></div>',
    '<span id="name" contenteditable="plaintext-only">Countdown</span><span role="timer" aria-labelledby="name">04:59</span>',
    '<div contenteditable="true"><span contenteditable="false" role="timer" aria-label="Countdown">04:59</span></div>',
  ])('excludes hidden, editable or missing evidence: %s',(html)=>{
    document.body.innerHTML=html;
    expect(countdowns()).toHaveLength(0);
  });

  it('does not borrow unrelated sibling text or a label outside the audit root',()=>{
    document.body.innerHTML='<p id="outside">Elapsed time</p><section><p>Reservation</p><span role="timer" aria-labelledby="outside" aria-label="Countdown">04:59</span></section>';
    const root=document.querySelector('section')!;
    expect(auditDarkPatterns(root).filter(item=>item.ruleId==='DP-004')).toHaveLength(0);
  });

  it('does not aggregate an ancestor named as the timer label',()=>{
    document.body.innerHTML='<section id="context">Countdown information <span role="timer" aria-labelledby="context">04:59</span></section>';
    expect(countdowns()).toHaveLength(0);
  });

  it('does not collect plaintext-only descendants into a timer name or value',()=>{
    document.body.innerHTML='<span id="name"><span contenteditable="plaintext-only">Countdown</span></span><span role="timer" aria-labelledby="name">04:59</span>';
    expect(countdowns()).toHaveLength(0);
    document.body.innerHTML='<span role="timer" aria-label="Countdown">04:59 <span contenteditable="plaintext-only">Personal edited text</span></span>';
    expect(countdowns()[0].evidenceText).toBe('Countdown: 04:59');
  });
});
