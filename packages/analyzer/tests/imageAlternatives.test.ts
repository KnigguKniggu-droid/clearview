import { beforeEach, describe, expect, it } from 'vitest';
import { auditAria } from '../src/ariaAudit';
import { applySafeMode, scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });
const imageFindings = () => auditAria(document).filter(item => item.ruleId === 'WCAG-1.1.1');

describe('image text alternatives', () => {
  it.each([
    ['alt', '<img alt="A signed form">'],
    ['empty decorative alt', '<img alt="">'],
    ['whitespace decorative alt', '<img alt="   ">'],
    ['aria-label', '<img aria-label="A signed form">'],
    ['aria-labelledby', '<span id="name">A signed form</span><img aria-labelledby="name">'],
    ['multiple references with a missing token', '<span id="one">Signed</span><span id="two">form</span><img aria-labelledby="missing one two">'],
    ['referenced image alternative', '<span id="name"><img alt="Signed form"></span><img aria-labelledby="name">'],
    ['title', '<img title="A signed form">'],
    ['missing reference with aria-label', '<img aria-labelledby="missing" aria-label="Signed form">'],
    ['missing reference with alt', '<img aria-labelledby="missing" alt="Signed form">'],
    ['missing reference with title', '<img aria-labelledby="missing" title="Signed form">'],
  ])('does not flag the supported %s mechanism', (_name, html) => {
    document.body.innerHTML = html;
    expect(imageFindings()).toEqual([]);
  });

  it.each(['hidden', 'style="display:none"', 'style="visibility:hidden"', 'aria-hidden="true"'])('accepts an explicit authored reference with %s', attribute => {
    document.body.innerHTML = `<span id="name" ${attribute}>A signed form</span><img aria-labelledby="name">`;
    expect(imageFindings()).toEqual([]);
  });

  it.each([
    ['absent alternatives', '<img>'],
    ['empty aria-label', '<img aria-label="   ">'],
    ['empty reference list', '<img aria-labelledby="   ">'],
    ['dangling references', '<img aria-labelledby="missing also-missing">'],
    ['empty reference', '<span id="name">  </span><img aria-labelledby="name">'],
    ['empty title', '<img title="   ">'],
    ['unrelated label-for', '<label for="photo">Account number</label><img id="photo">'],
    ['invalid wrapping label', '<label>Account number<img></label>'],
    ['self reference', '<img id="photo" aria-labelledby="photo">'],
    ['cyclic reference without authored text', '<span id="name" aria-labelledby="photo"></span><img id="photo" aria-labelledby="name">'],
  ])('keeps a manual finding for %s', (_name, html) => {
    document.body.innerHTML = html;
    const findings = imageFindings();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: 'WCAG-1.1.1', isAutoRepairable: false });
  });

  it.each(['role="presentation"', 'role="none"', 'hidden', 'style="display:none"', 'aria-hidden="true"'])('preserves the existing decorative/hidden exclusion: %s', attribute => {
    document.body.innerHTML = `<img ${attribute}>`;
    expect(imageFindings()).toEqual([]);
  });

  it.each(['aria-hidden="true"', 'inert', 'hidden'])('preserves ancestor exclusion: %s', attribute => {
    document.body.innerHTML = `<div ${attribute}><img></div>`;
    expect(imageFindings()).toEqual([]);
  });

  it('keeps an implicit figure caption in manual review when Chromium exposes no image name', () => {
    document.body.innerHTML = '<figure> \n<img><!-- neutral --><figcaption>A signed <strong>form</strong></figcaption>\n </figure>';
    const findings = imageFindings();
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: 'WCAG-1.1.1', isAutoRepairable: false });
  });

  it.each([
    ['additional text', '<figure>Account overview<img><figcaption>Signed form</figcaption></figure>'],
    ['additional flow element', '<figure><img><p>Account overview</p><figcaption>Signed form</figcaption></figure>'],
    ['empty title attribute', '<figure><img title=""><figcaption>Signed form</figcaption></figure>'],
    ['empty caption', '<figure><img><figcaption> </figcaption></figure>'],
    ['hidden caption', '<figure><img><figcaption hidden>Signed form</figcaption></figure>'],
    ['multiple captions', '<figure><img><figcaption>One</figcaption><figcaption>Two</figcaption></figure>'],
    ['non-HTML whitespace', '<figure>&nbsp;<img><figcaption>Signed form</figcaption></figure>'],
  ])('does not borrow a caption with %s', (_name, html) => {
    document.body.innerHTML = html;
    expect(imageFindings()).toHaveLength(1);
  });

  it('does not borrow a shared caption for two images', () => {
    document.body.innerHTML = '<figure><img><img><figcaption>Signed forms</figcaption></figure>';
    expect(imageFindings()).toHaveLength(2);
  });

  it('accepts an explicit caption reference without borrowing an implicit caption', () => {
    document.body.innerHTML = '<figure><p>Account overview</p><img aria-labelledby="caption"><figcaption id="caption">Signed form</figcaption></figure>';
    expect(imageFindings()).toEqual([]);
  });

  it('keeps entered values and image-only price alternatives out of report text and totals', () => {
    document.body.innerHTML = '<input id="entered" aria-label="Account number" value="private-account-$999">'
      + '<textarea id="notes" aria-label="Notes">private-notes-$888</textarea>'
      + '<span id="editable" contenteditable="true">private-editor-$777</span>'
      + '<img aria-labelledby="entered"><img aria-labelledby="notes"><img aria-labelledby="editable">'
      + '<span id="authored" hidden>private-authored-$666</span><img aria-labelledby="authored">'
      + '<img aria-label="private-label-$555"><img title="private-title-$444"><img alt="private-alt-$333">';
    const report = scanDocument(document);
    expect(report.findings.filter(item => item.ruleId === 'WCAG-1.1.1')).toHaveLength(3);
    expect(JSON.stringify(report)).not.toContain('private-');
    expect(report.financialCommitments).toEqual([]);
    expect(report.summary.totalImmediateDue).toBe(0);
    expect(report.summary.totalRecurringMonthly).toBe(0);
  });

  it('does not offer or apply a guessed image alternative', () => {
    document.body.innerHTML = '<img id="photo" src="sample.png">';
    const image = document.querySelector('img')!;
    const report = scanDocument(document);
    const finding = report.findings.find(item => item.ruleId === 'WCAG-1.1.1')!;
    expect(finding.isAutoRepairable).toBe(false);
    const before = image.outerHTML;
    const snapshot = applySafeMode(document, report, { findingIds: [finding.id] });
    expect(snapshot.records).toEqual([]);
    expect(image.outerHTML).toBe(before);
  });

  it('checks an image supplied as the root without changing input-image scope', () => {
    document.body.innerHTML = '<img aria-label="Signed form"><input type="image">';
    expect(auditAria(document.querySelector('img')!).filter(item => item.ruleId === 'WCAG-1.1.1')).toEqual([]);
    expect(imageFindings()).toEqual([]);
  });
});
