import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

const fields = [
  { name: 'patient-date-of-birth', proposal: 'Patient date of birth', value: '02/03/1940', image: 'dob' },
  { name: 'insurance-member-id', proposal: 'Insurance member ID', value: 'CV-FICTIONAL-MEMBER-9027', image: 'insurance' },
] as const;

async function exportReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  const path = await download.path();
  expect(path).not.toBeNull();
  const text = await readFile(path!, 'utf8');
  for (const field of fields) expect(text).not.toContain(field.value);
  return parseAuditExport(text).report;
}

async function readAX(page: Page, testInfo: TestInfo, phase: string) {
  const cdp = await page.context().newCDPSession(page);
  const evidence = [];
  try {
    const document = await cdp.send('DOM.getDocument');
    for (const field of fields) {
      const selector = `[data-testid="portal-root"] input[name="${field.name}"]`;
      expect(await page.locator(selector).count()).toBe(1);
      const selected = await cdp.send('DOM.querySelector', { nodeId: document.root.nodeId, selector });
      expect(selected.nodeId).toBeGreaterThan(0);
      const described = await cdp.send('DOM.describeNode', { nodeId: selected.nodeId });
      const tree = await cdp.send('Accessibility.getPartialAXTree', { nodeId: selected.nodeId, fetchRelatives: false });
      evidence.push({ field: field.name, backendDOMNodeId: described.node.backendNodeId, nodes: tree.nodes,
        sourceId: await page.locator(selector).getAttribute('data-clearview-id') });
    }
  } finally { await cdp.detach(); }
  // Preserve actual Chromium observations before checking the expected names.
  const path = testInfo.outputPath(`medical-labels-${phase}-ax.json`);
  const text = JSON.stringify({ status: 'RAW_CHROMIUM_AX_OBSERVATION', phase, syntheticValuesOnly: true, evidence }, null, 2);
  expect(Buffer.byteLength(text)).toBeLessThan(128 * 1024);
  await writeFile(path, text);
  await testInfo.attach(`medical-labels-${phase}-ax`, { path, contentType: 'application/json' });
  return evidence.map(item => {
    const matches = item.nodes.filter(node => node.backendDOMNodeId === item.backendDOMNodeId);
    expect(matches, item.field).toHaveLength(1);
    const node = matches[0];
    expect(node.ignored, item.field).toBe(false);
    expect(node.role?.value, item.field).toBe('textbox');
    expect(item.sourceId, item.field).toMatch(/^cv-/);
    return { field: item.field, backendDOMNodeId: item.backendDOMNodeId, sourceId: item.sourceId, name: node.name?.value ?? '' };
  });
}

for (const width of [320, 1440]) {
  test(`medical field proposals change only reviewed names and Restore at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const portal = page.getByTestId('portal-root');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    for (const field of fields) await portal.locator(`input[name="${field.name}"]`).fill(field.value);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    await expect(page.locator('.session-notice')).toContainText('Scan updated.');

    const sourceState = () => portal.evaluate(root => ({ html: root.innerHTML,
      inputs: [...root.querySelectorAll('input')].map(input => ({ name: input.name, value: input.value, checked: input.checked })) }));
    const original = await sourceState();
    const source = await portal.evaluateHandle(root => {
      const inputs = [...root.querySelectorAll('input')];
      const events: string[] = [];
      const observe = (event: Event) => events.push(event.type);
      for (const type of ['input', 'change', 'submit']) root.addEventListener(type, observe);
      return { root, inputs, events, observe };
    });
    try {
      const before = await exportReport(page);
      const initialAX = await readAX(page, testInfo, 'before');
      for (const [index, field] of fields.entries()) {
        const input = portal.locator(`input[name="${field.name}"]`);
        await expect(input).not.toHaveAttribute('aria-label');
        const findings = before.findings.filter(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === initialAX[index].sourceId);
        expect(findings).toHaveLength(1);
        expect(findings[0].proposedAccessibleName).toBe(field.proposal);
        expect(findings[0].isAutoRepairable).toBe(true);
      }

      await page.getByTestId('safe-toggle').press('Enter');
      const review = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
      await expect(review).toBeVisible();
      const financialChoice = review.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
      await expect(financialChoice).toHaveCount(1);
      await expect(financialChoice).not.toBeChecked();
      // Isolate these two real name repairs; never select the financial action.
      for (const choice of await review.getByRole('checkbox').all()) if (await choice.isChecked()) await choice.uncheck();
      for (const field of fields) {
        const card = review.locator('.repair-choice').filter({ has: page.locator('.repair-proposed-name q', { hasText: field.proposal }) });
        await expect(card).toHaveCount(1);
        await expect(card.locator('.repair-proposed-name')).toHaveText(`Proposed screen-reader name: ${field.proposal}`);
        await expect(card.locator('.repair-choice-action')).toContainText(/guess/i);
        await card.getByRole('checkbox').check();
        await card.locator('q').scrollIntoViewIfNeeded();
        await expect(card.locator('q')).toBeInViewport();
        expect(await sourceState()).toEqual(original);
        await page.screenshot({ path: testInfo.outputPath(`medical-label-review-${field.image}.png`), caret: 'initial' });
        expect(await sourceState()).toEqual(original);
        await expect(portal.locator(`input[name="${field.name}"]`)).not.toHaveAttribute('aria-label');
      }
      await expect(review.locator('input[type="checkbox"]:checked')).toHaveCount(2);
      await expect(financialChoice).not.toBeChecked();
      expect(await sourceState()).toEqual(original);
      await review.getByRole('button', { name: 'Apply Selected Changes', exact: true }).press('Enter');
      await expect(review).not.toBeVisible();
      await expect(page.getByTestId('safe-toggle')).toHaveText('Restore Original Page');

      const appliedAX = await readAX(page, testInfo, 'applied');
      for (const [index, field] of fields.entries()) {
        const input = portal.locator(`input[name="${field.name}"]`);
        await expect(input).toHaveAttribute('aria-label', field.proposal);
        await expect(input).toHaveAccessibleName(field.proposal);
        await expect(input).toHaveValue(field.value);
        expect(appliedAX[index]).toEqual({ ...initialAX[index], name: field.proposal });
      }
      const applied = await exportReport(page);
      expect(applied.repairSummary.applied).toBe(2);
      expect(applied.repairSummary.skipped).toBe(0);
      expect(applied.financialCommitments).toEqual(before.financialCommitments);
      for (const item of initialAX) expect(applied.findings.some(finding => finding.ruleId === 'WCAG-3.3.2' && finding.clearviewId === item.sourceId)).toBe(false);
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      await expect(portal.getByTestId('portal-monthly')).toHaveText('$29.99/mo');
      await expect(portal.locator('input[type="checkbox"]')).toBeChecked();

      await page.getByTestId('safe-toggle').press('Enter');
      await expect(page.getByTestId('safe-toggle')).toHaveText('Review Suggested Changes');
      for (const field of fields) await expect(portal.locator(`input[name="${field.name}"]`)).not.toHaveAttribute('aria-label');
      expect(await sourceState()).toEqual(original);
      const restoredAX = await readAX(page, testInfo, 'restored');
      expect(restoredAX).toEqual(initialAX);
      const restored = await exportReport(page);
      expect(restored.financialCommitments).toEqual(before.financialCommitments);
      for (const [index, field] of fields.entries()) {
        const findings = restored.findings.filter(item => item.ruleId === 'WCAG-3.3.2' && item.clearviewId === initialAX[index].sourceId);
        expect(findings).toHaveLength(1);
        expect(findings[0].proposedAccessibleName).toBe(field.proposal);
      }
      expect(await source.evaluate(state => ({ sameRoot: state.root === document.querySelector('[data-testid="portal-root"]'),
        sameInputs: state.inputs.every((input, index) => input === state.root.querySelectorAll('input')[index]), events: state.events })))
        .toEqual({ sameRoot: true, sameInputs: true, events: [] });
      await expect(portal.locator('.portal-message')).toHaveCount(0);
      expect(errors).toEqual([]);
      const path = testInfo.outputPath('medical-labels-checks.json');
      await writeFile(path, JSON.stringify({ status: 'SCOPED_MEDICAL_NAME_APPLY_RESTORE_CHECKS_PASSED', width,
        initialAX, appliedAX, restoredAX, selectedNameRepairs: 2, financialChoiceSelected: false,
        financialCommitmentsUnchanged: true, originalSourceRestored: true, syntheticValuesPreserved: true,
        reportExcludesSyntheticValues: true, sourceEvents: [], screenReaderSpeechMeasured: false,
        ownerInstalledChromeTested: false, fullWCAGAcceptance: false }, null, 2));
      await testInfo.attach('medical-labels-checks', { path, contentType: 'application/json' });
    } finally {
      await source.evaluate(state => { for (const type of ['input', 'change', 'submit']) state.root.removeEventListener(type, state.observe); });
      await source.dispose();
    }
  });
}
