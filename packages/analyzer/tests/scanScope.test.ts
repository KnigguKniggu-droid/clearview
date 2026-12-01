import { beforeEach, expect, it } from 'vitest';
import { scanDocument } from '../src/index';

beforeEach(() => { document.body.innerHTML = ''; });

it('discloses excluded shadow and frame content even when it is open or same-origin', () => {
  document.body.innerHTML = '<p data-charge>Main service $51.11/mo</p><div id="shadow-host"></div><iframe title="Embedded checkout"></iframe>';
  const shadow = document.querySelector('#shadow-host')!.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<p data-charge>Shadow service $29.99/mo</p>';
  const frameDocument = document.querySelector('iframe')!.contentDocument!;
  frameDocument.body.innerHTML = '<p data-charge>Frame service $55/mo</p>';

  expect(shadow.querySelector('p')?.textContent).toContain('$29.99/mo');
  expect(frameDocument.querySelector('p')?.textContent).toContain('$55/mo');
  const report = scanDocument(document);
  expect(report.financialCommitments.map(price => price.amountText)).toEqual(['$51.11/mo']);
  expect(report.summary.totalRecurringMonthly).toBe(51.11);
  expect(report.limitations).toContain('These checks do not enter shadow roots or embedded frames. Pseudo-elements, background images, and unavailable content also require manual review.');
});
