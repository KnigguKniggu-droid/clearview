import { test, expect } from '@playwright/test';

test('Locate does not acquire a synchronous custom-element focus style', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await page.getByTestId('facility-fee').evaluate(original => {
    customElements.define('clearview-test-fee', class extends HTMLElement {
      static observedAttributes = ['style'];
      replacingOutline = false;
      attributeChangedCallback() {
        if (this.replacingOutline || this.style.getPropertyValue('outline-width') !== '3px') return;
        this.replacingOutline = true;
        this.style.setProperty('outline', '5px solid blue', 'important');
        this.style.setProperty('outline-offset', '10px', 'important');
        this.replacingOutline = false;
      }
    });
    const replacement = document.createElement('clearview-test-fee');
    replacement.textContent = original.textContent;
    replacement.setAttribute('data-testid', 'facility-fee');
    replacement.setAttribute('data-charge', '');
    replacement.style.cssText = original.style.cssText + ';display:block';
    original.replaceWith(replacement);
  });
  const fee = page.getByTestId('facility-fee');
  await expect(fee).toHaveAttribute('data-clearview-id');
  await page.getByRole('button', { name: 'Find on Page: A price is easy to miss', exact: true }).click();
  // Verify the native callback actually replaced the locator write before
  // evaluating cleanup. This distinguishes an unsupported fixture from a defect.
  expect(await fee.evaluate(element => element.style.getPropertyValue('outline-width'))).toBe('5px');
  expect(await fee.evaluate(element => element.style.getPropertyValue('outline-offset'))).toBe('10px');
  await page.waitForTimeout(1700);
  await expect(fee).toHaveCSS('outline-color', 'rgb(0, 0, 255)');
  await expect(fee).toHaveCSS('outline-width', '5px');
  await expect(fee).toHaveCSS('outline-offset', '10px');
});

test('Locate preserves a newer host focus outline when its pulse ends', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  const fee = page.getByTestId('facility-fee');
  await page.getByRole('button', { name: 'Find on Page: A price is easy to miss', exact: true }).click();
  await expect(fee).toHaveCSS('outline-color', 'rgb(239, 68, 68)');
  // This is a controlled simulated portal, not a real payment page.
  await fee.evaluate(element => {
    element.style.setProperty('outline', '5px solid blue', 'important');
    element.style.setProperty('outline-offset', '10px', 'important');
  });
  await page.waitForTimeout(1700);
  await expect(fee).toHaveCSS('outline-color', 'rgb(0, 0, 255)');
  await expect(fee).toHaveCSS('outline-width', '5px');
  await expect(fee).toHaveCSS('outline-offset', '10px');
  expect(await fee.evaluate(element => element.style.getPropertyPriority('outline'))).toBe('important');
  await fee.screenshot({ path: testInfo.outputPath('host-focus-preserved.png') });
  await expect(page.getByTestId('portal-root').locator('input[type=checkbox]')).toBeChecked();
});

test('a host keyboard takeover produces one activation and survives Restore', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
  await page.getByTestId('safe-toggle').click();
  const review = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
  await expect(review.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
  await review.getByRole('button', { name: 'Apply Selected Changes' }).click();
  const control = page.getByTestId('portal-root').locator('.portal-pay');
  await expect(control).toHaveAttribute('role', 'button');
  await control.evaluate(element => {
    element.dataset.activations = '0';
    element.addEventListener('click', () => {
      element.dataset.activations = String(Number(element.dataset.activations) + 1);
    });
    element.setAttribute('role', 'link');
    element.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      element.click();
    });
  });
  await control.press('Enter');
  await expect(control).toHaveAttribute('data-activations', '1');
  await expect(page.getByTestId('portal-root').locator('input[type=checkbox]')).toBeChecked();
  await page.getByRole('button', { name: 'Restore Original Page', exact: true }).click();
  await expect(control).toHaveAttribute('role', 'link');
  await expect(control).toHaveAttribute('data-activations', '1');
});
