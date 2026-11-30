import { beforeEach, describe, expect, it } from 'vitest';
import { auditAria } from '../src/ariaAudit';
import { applySafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });
const keyboardFindings = (root: Document | HTMLElement = document) => auditAria(root).filter(item => item.ruleId === 'WCAG-2.1.1');

describe('conservative custom-control evidence', () => {
  it.each([
    '<button><span style="cursor:pointer">Account</span><span style="cursor:pointer">Sign in</span></button>',
    '<a href="#content"><span style="cursor:pointer">Skip to content</span></a>',
    '<div role="button" tabindex="0" data-clickable><span style="cursor:pointer">Open</span></div>',
    '<label><input type="checkbox"><span style="cursor:pointer">Option</span></label>'
  ])('does not turn passive text in an existing control into another control: %s', markup => {
    document.body.innerHTML = markup;
    expect(keyboardFindings()).toEqual([]);
  });

  it('keeps cursor-only evidence as a manual check, not permission to repair', () => {
    document.body.innerHTML = '<span style="cursor:pointer">This might just be styled text</span>';
    const [result] = keyboardFindings();
    expect(result.isAutoRepairable).toBe(false);
    expect(result.title).toContain('Check keyboard access');
    expect(result.plainLanguageExplanation).toContain('does not prove');
    const report = scanDocument(document);
    applySafeMode(document, report, { findingIds: report.findings.filter(item => item.ruleId === 'WCAG-2.1.1').map(item => item.id) });
    expect(document.querySelector('span')!.hasAttribute('role')).toBe(false);
    expect(document.querySelector('span')!.hasAttribute('tabindex')).toBe(false);
  });

  it.each(['link', 'menuitem', 'checkbox', 'tab', 'switch'])('respects focusable role=%s instead of rewriting it as a button', role => {
    document.body.innerHTML = `<div role="${role}" tabindex="0" data-clickable style="cursor:pointer">Custom control</div>`;
    expect(keyboardFindings()).toEqual([]);
  });

  it('keeps a nonfocusable semantic control manual rather than replacing its role', () => {
    document.body.innerHTML = '<div role="menuitem" tabindex="-1" data-clickable>Roving item</div>';
    const [result] = keyboardFindings();
    expect(result.isAutoRepairable).toBe(false);
    expect(result.title).toContain('Check keyboard access');
  });

  it('still offers a repair for a standalone nonsemantic direct click handler', () => {
    document.body.innerHTML = '<div>Custom action</div>';
    document.querySelector('div')!.onclick = () => undefined;
    const [result] = keyboardFindings();
    expect(result.isAutoRepairable).toBe(true);
    expect(result.title).toBe('Clickable control lacks keyboard access');
  });

  it('does not hide an independent nested click handler or add a nested tab stop', () => {
    document.body.innerHTML = '<button id="owner"><span id="nested" style="cursor:pointer">Different action</span></button>';
    document.getElementById('nested')!.onclick = () => undefined;
    const [result] = keyboardFindings();
    expect(result.evidenceText).toBe('Different action');
    expect(result.isAutoRepairable).toBe(false);
    expect(result.plainLanguageExplanation).toContain('another control');
    const report = scanDocument(document);
    applySafeMode(document, report, { findingIds: report.findings.filter(item => item.ruleId === 'WCAG-2.1.1').map(item => item.id) });
    expect(document.getElementById('nested')!.hasAttribute('tabindex')).toBe(false);
    expect(document.getElementById('nested')!.hasAttribute('role')).toBe(false);
  });

  it('does not convert a click-delegation wrapper around existing controls into a button', () => {
    document.body.innerHTML = '<div data-clickable><button>Open</button><a href="#help">Help</a></div>';
    const [result] = keyboardFindings();
    expect(result.isAutoRepairable).toBe(false);
    expect(result.plainLanguageExplanation).toContain('another control');
  });

  it('preserves explicit non-widget roles when click evidence needs review', () => {
    document.body.innerHTML = '<div role="navigation" data-clickable>Navigation region</div>';
    expect(keyboardFindings()[0].isAutoRepairable).toBe(false);
  });
});

describe('keyboard control ownership at the audit boundary', () => {
  it('repairs a known custom control beneath an out-of-scope delegated click handler', () => {
    document.body.innerHTML = '<div id="react-root"><section id="portal"><div id="payment" data-clickable>Submit Payment &amp; Intake<span style="cursor:pointer">Continue</span></div></section></div>';
    document.getElementById('react-root')!.onclick = () => undefined;
    const portal = document.getElementById('portal')!;
    const payment = document.getElementById('payment')!;
    let activations = 0;
    payment.onclick = () => { activations += 1; };
    const report = scanDocument(portal);
    const keyboard = report.findings.filter(item => item.ruleId === 'WCAG-2.1.1');
    expect(keyboard).toHaveLength(1);
    expect(keyboard[0].isAutoRepairable).toBe(true);
    applySafeMode(portal, report, { findingIds: keyboard.map(item => item.id) });
    expect(payment.getAttribute('role')).toBe('button');
    expect(payment.tabIndex).toBe(0);
    payment.focus();
    expect(document.activeElement).toBe(payment);
    payment.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    payment.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(activations).toBe(2);
    expect(payment.querySelector('span')!.hasAttribute('tabindex')).toBe(false);
  });

  it('does not import property-only ancestor ownership when the custom control is the audit root', () => {
    document.body.innerHTML = '<div id="react-root"><div id="payment" data-clickable>Submit payment</div></div>';
    document.getElementById('react-root')!.onclick = () => undefined;
    expect(keyboardFindings(document.getElementById('payment')!)[0].isAutoRepairable).toBe(true);
  });

  it.each(['portal', 'wrapper'])('keeps a property click owner within the audited scope conservative: %s', ownerId => {
    document.body.innerHTML = '<section id="portal"><div id="wrapper"><div id="payment" data-clickable>Submit payment</div></div></section>';
    document.getElementById(ownerId)!.onclick = () => undefined;
    const payment = document.getElementById('payment')!;
    const findings = keyboardFindings(document.getElementById('portal')!);
    expect(findings.find(item => item.clearviewId === payment.getAttribute('data-clearview-id'))).toMatchObject({
      title: 'Check keyboard access for this nested action', isAutoRepairable: false
    });
  });

  it.each([
    '<button><div id="portal"><span id="nested" data-clickable>Separate action</span></div></button>',
    '<div role="button" tabindex="0"><div id="portal"><span id="nested" data-clickable>Separate action</span></div></div>',
    '<div onclick="void 0"><div id="portal"><span id="nested" data-clickable>Separate action</span></div></div>',
    '<div data-clickable><div id="portal"><span id="nested" data-clickable>Separate action</span></div></div>'
  ])('retains explicit ancestor-control safeguards outside the audit scope: %s', markup => {
    document.body.innerHTML = markup;
    const portal = document.getElementById('portal')!;
    const [result] = keyboardFindings(portal);
    expect(result.isAutoRepairable).toBe(false);
    expect(result.title).toBe('Check keyboard access for this nested action');
    const report = scanDocument(portal);
    applySafeMode(portal, report, { findingIds: report.findings.filter(item => item.ruleId === 'WCAG-2.1.1').map(item => item.id) });
    expect(document.getElementById('nested')!.hasAttribute('role')).toBe(false);
    expect(document.getElementById('nested')!.hasAttribute('tabindex')).toBe(false);
  });

  it('still suppresses passive pointer text inside an explicit control outside the audit scope', () => {
    document.body.innerHTML = '<button><span id="label" style="cursor:pointer">Continue</span></button>';
    expect(keyboardFindings(document.getElementById('label')!)).toEqual([]);
  });

  it('does not certify unknown in-document property handlers as delegated no-ops', () => {
    document.body.innerHTML = '<div id="react-root"><div id="payment" data-clickable>Submit payment</div></div>';
    document.getElementById('react-root')!.onclick = () => undefined;
    const payment = document.getElementById('payment')!;
    expect(keyboardFindings().find(item => item.clearviewId === payment.getAttribute('data-clearview-id'))).toMatchObject({
      title: 'Check keyboard access for this nested action', isAutoRepairable: false
    });
  });
});
