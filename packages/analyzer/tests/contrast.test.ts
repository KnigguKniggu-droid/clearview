import {beforeEach,describe,expect,it} from 'vitest';
import {auditContrast,composite,contrastRatio,effectiveOpacity,getContrastRatio,isLowVisibility,parseColor,relativeLuminance,resolveBackground} from '../src/contrast';
import {auditDarkPatterns} from '../src/darkPatterns';
const rgb=(value:string)=>parseColor(value)!;
beforeEach(()=>{document.body.innerHTML='';document.body.removeAttribute('style');});
describe('WCAG sRGB contrast',()=>{
  it('matches black/white and reference luminance values',()=>{
    expect(contrastRatio(rgb('#000'),rgb('#fff'))).toBe(21);
    expect(relativeLuminance(rgb('#ff0000'))).toBeCloseTo(.2126,8);
    expect(relativeLuminance(rgb('rgb(10,10,10)'))).toBeCloseTo(10/255/12.92,8);
    expect(contrastRatio(rgb('#777'),rgb('#fff'))).toBeCloseTo(4.478,3);
  });
  it('parses specified formats and rejects unsupported colors',()=>{
    expect(rgb('#abc')).toEqual({r:170,g:187,b:204,a:1});
    expect(rgb('#123456')).toEqual({r:18,g:52,b:86,a:1});
    expect(rgb('rgba(12, 24, 36, 0.5)')).toEqual({r:12,g:24,b:36,a:.5});
    expect(rgb('rgb(100% 0% 0% / 50%)').r).toBeCloseTo(255);
    expect(rgb('#0000').a).toBe(0);
    expect(rgb('#ffffff80').a).toBeCloseTo(128/255);
    expect(rgb('transparent').a).toBe(0);
    expect(rgb('white').r).toBe(255);
    expect(rgb('black').r).toBe(0);
    expect(parseColor('hsl(0, 0%, 0%)')).toBeNull();
    expect(parseColor('rgb(bad,2,3)')).toBeNull();
    expect(parseColor('rgb(1,2)')).toBeNull();
  });
  it('composites multiple transparent ancestor backgrounds',()=>{
    document.body.innerHTML='<div style="background:#000"><div style="background:rgba(255,255,255,.5)"><p style="background:rgba(255,0,0,.5)">Text</p></div></div>';
    expect(resolveBackground(document.querySelector('p')!)).toEqual({r:191.25,g:63.75,b:63.75,a:1});
    expect(composite(rgb('transparent'),rgb('transparent')).a).toBe(0);
  });
  it('uses white root fallback and includes ancestor opacity',()=>{
    document.body.innerHTML='<div style="opacity:.5"><p style="color:black;opacity:.5">Text</p></div>';
    const p=document.querySelector('p')!;
    expect(effectiveOpacity(p)).toBe(.25);
    expect(resolveBackground(p)!.r).toBe(255);
    expect(getContrastRatio(p)).toBeLessThan(2);
    expect(isLowVisibility(p)).toBe(true);
  });
  it('applies normal and large-text thresholds without duplicate ancestor findings',()=>{
    document.body.innerHTML='<section><p style="color:#777;font-size:16px">normal</p><p style="color:#777;font-size:24px">large</p><p style="color:#777;font-size:19px;font-weight:bold">bold</p><p style="color:#999;font-size:24px">large failing</p><p hidden style="color:#eee">hidden</p></section>';
    expect(auditContrast(document).map(item=>item.evidenceText)).toEqual(['normal (4.48:1)','large failing (2.85:1)']);
  });
  it('does not pretend to measure image backgrounds and blend modes',()=>{
    document.body.innerHTML='<p style="background-image:linear-gradient(white,black)">Gradient</p><p style="filter:blur(1px)">Filter</p><p style="mix-blend-mode:multiply">Blend</p>';
    for(const p of document.querySelectorAll('p'))expect(getContrastRatio(p)).toBeNull();
    expect(auditContrast(document)).toHaveLength(0);
  });
});

describe('unsupported contrast colors stay unknown',()=>{
  const modernColors=[['color(srgb 0 0 0)','color(srgb 0 0 0)'],['oklch(0% 0 0)','oklch(0 0 0)']];

  it.each(modernColors)('does not report white text on %s as a measured failure',(input,computed)=>{
    document.body.innerHTML=`<p style="color:white;background-color:${input};font-size:16px">Readable sample text</p>`;
    const p=document.querySelector('p')!;
    // These are real JSDOM computed values, matching the recorded Chromium spellings. No style mock.
    expect(getComputedStyle(p).backgroundColor).toBe(computed);
    expect(parseColor(computed)).toBeNull();
    expect(resolveBackground(p)).toBeNull();
    expect(getContrastRatio(p)).toBeNull();
    expect(auditContrast(document)).toHaveLength(0);
  });

  it.each(['transparent','rgba(255, 255, 255, .5)','rgba(0, 0, 0, .999)'])('propagates an unknown ancestor through a %s descendant',(background)=>{
    document.body.innerHTML=`<div style="background-color:color(srgb 0 0 0)"><p style="color:white;background-color:${background};font-size:16px">Text</p></div>`;
    const p=document.querySelector('p')!;
    expect(resolveBackground(p)).toBeNull();
    expect(getContrastRatio(p)).toBeNull();
    expect(auditContrast(document)).toHaveLength(0);
  });

  it.each(modernColors)('can ignore %s when an opaque child covers it',(input)=>{
    document.body.innerHTML=`<div style="background-color:${input}"><p style="color:white;background-color:black;font-size:16px">Text</p></div>`;
    const p=document.querySelector('p')!;
    expect(resolveBackground(p)).toEqual({r:0,g:0,b:0,a:1});
    expect(getContrastRatio(p)).toBe(21);
    expect(auditContrast(document)).toHaveLength(0);
  });

  it.each(modernColors)('keeps group opacity after a covered %s ancestor, over a known backdrop',(input)=>{
    document.body.innerHTML=`<div style="background-color:white"><section style="background-color:${input};opacity:.5"><p style="color:white;background-color:black;font-size:16px">Text</p></section></div>`;
    const p=document.querySelector('p')!;
    expect(resolveBackground(p)).toEqual({r:127.5,g:127.5,b:127.5,a:1});
    expect(getContrastRatio(p)).toBeCloseTo(3.976653,6);
    expect(auditContrast(document)).toHaveLength(1);
  });

  it('does not stop at an opaque child before later opacity reveals an unknown backdrop',()=>{
    document.body.innerHTML='<div style="background-color:oklch(0% 0 0)"><section style="opacity:.5"><p style="color:white;background-color:black;font-size:16px">Text</p></section></div>';
    const p=document.querySelector('p')!;
    expect(resolveBackground(p)).toBeNull();
    expect(getContrastRatio(p)).toBeNull();
    expect(auditContrast(document)).toHaveLength(0);
  });

  it('does not reuse an earlier opaque cover after group opacity exposes a farther unknown layer',()=>{
    document.body.innerHTML='<div style="background-color:oklch(0% 0 0)"><section style="background-color:color(srgb 0 0 0);opacity:.5"><p style="color:white;background-color:black;font-size:16px">Text</p></section></div>';
    const p=document.querySelector('p')!;
    expect(resolveBackground(p)).toBeNull();
    expect(getContrastRatio(p)).toBeNull();
    expect(auditContrast(document)).toHaveLength(0);
  });

  it.each(modernColors)('keeps an unsupported %s foreground unknown',(input,computed)=>{
    document.body.innerHTML=`<p style="color:${input};background-color:white;font-size:16px">Text</p>`;
    const p=document.querySelector('p')!;
    expect(getComputedStyle(p).color).toBe(computed);
    expect(resolveBackground(p)).toEqual({r:255,g:255,b:255,a:1});
    expect(getContrastRatio(p)).toBeNull();
    expect(auditContrast(document)).toHaveLength(0);
  });

  it.each([
    ['white','black',21,false],
    ['black','white',21,false],
    ['rgb(170, 170, 170)','white',2.323123,true],
  ] as const)('retains supported %s on %s controls',(foreground,background,ratio,fails)=>{
    document.body.innerHTML=`<p style="color:${foreground};background-color:${background};font-size:16px">Text</p>`;
    const p=document.querySelector('p')!;
    expect(getContrastRatio(p)).toBeCloseTo(ratio,6);
    expect(auditContrast(document)).toHaveLength(fails ? 1 : 0);
  });

  it.each([
    ['small text','font-size:9px',true],
    ['low group opacity','font-size:16px;opacity:.5',true],
    ['ordinary size and opacity','font-size:16px',false],
  ] as const)('keeps independent visibility evidence for %s when contrast is unknown',(_name,style,lowVisibility)=>{
    document.body.innerHTML=`<p style="color:white;background-color:color(srgb 0 0 0);${style}">Monthly fee $12</p>`;
    const p=document.querySelector('p')!;
    expect(getContrastRatio(p)).toBeNull();
    expect(isLowVisibility(p)).toBe(lowVisibility);
    expect(auditContrast(document)).toHaveLength(0);
    const findings=auditDarkPatterns(document).filter(item=>item.ruleId==='DP-002');
    expect(findings).toHaveLength(lowVisibility ? 1 : 0);
    if (lowVisibility) expect(findings[0].isAutoRepairable).toBe(true);
  });
});
