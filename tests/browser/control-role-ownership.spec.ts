import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

const cases = [
  { id: 'exact', role: 'button', expectedRole: 'button', manual: true },
  { id: 'trimmed', role: '  button  ', expectedRole: 'button', manual: true },
  { id: 'button-link', role: 'button link', expectedRole: 'button', manual: true },
  { id: 'unknown-prefix', role: 'not-a-role button', expectedRole: 'button', manual: true },
  { id: 'abstract-prefix', role: 'widget button', expectedRole: 'button', manual: true },
  { id: 'uppercase', role: 'BUTTON', expectedRole: 'button', manual: true },
  { id: 'group-first', role: 'group button', expectedRole: 'group', manual: false },
] as const;
const privateMarker = 'private-control-ownership-6729';
const childText = (id: string) => `Nested action ${id}`;

async function saveJson(testInfo: TestInfo, name: string, value: unknown) {
  const text = JSON.stringify(value, null, 2), path = testInfo.outputPath(`${name}.json`);
  await writeFile(path, text);
  await testInfo.attach(name, { path, contentType: 'application/json' });
  return createHash('sha256').update(text).digest('hex');
}

async function exportedReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const download = await pending, failure = await download.failure();
  if (failure) throw new Error(`Report download failed: ${failure}`);
  const path = await download.path();
  if (!path) throw new Error('Report download has no readable file.');
  const raw = await readFile(path, 'utf8');
  return { parsed: parseAuditExport(raw), sha256: createHash('sha256').update(raw).digest('hex'),
    containsPrivateMarker: raw.includes(privateMarker) };
}

async function sourceState(page: Page) {
  return page.getByTestId('portal-root').evaluate(root => {
    const fixture = root.querySelector('#control-ownership-fixture');
    const copy = (fixture ?? root).cloneNode(true) as HTMLElement;
    for (const node of [copy, ...Array.from(copy.querySelectorAll('*'))]) node.removeAttribute('data-clearview-id');
    return {
      fixturePresent: Boolean(fixture), markupWithoutClearViewIds: copy.outerHTML,
      selectedOptions: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
        .map(input => ({ id: input.id, checked: input.checked })),
      controls: Array.from(root.querySelectorAll<HTMLElement>('[data-control-owner]')).map(owner => {
        const child = owner.querySelector<HTMLElement>('[data-clickable]')!;
        return { caseId: owner.dataset.controlOwner!, ownerId: owner.id,
          ownerRole: owner.getAttribute('role'), ownerName: owner.getAttribute('aria-label'),
          childId: child.id, childRole: child.getAttribute('role'), childTabindex: child.getAttribute('tabindex'),
          childSourceId: child.getAttribute('data-clearview-id'), childText: child.textContent };
      }),
    };
  });
}

async function observeOwner(page: Page, cdp: CDPSession, documentNodeId: number, id: string) {
  const ownerSelector = `#control-owner-${id}`, childSelector = `#control-child-${id}`;
  let ownerNodeIds: number[] = [], childNodeIds: number[] = [], rawNodes: unknown[] = [];
  let ownerBackendId: number | null = null, childBackendId: number | null = null;
  let collectionError: string | null = null;
  let childSourceId: string | null = null;
  try {
    ownerNodeIds = (await cdp.send('DOM.querySelectorAll', { nodeId: documentNodeId, selector: ownerSelector })).nodeIds;
    childNodeIds = (await cdp.send('DOM.querySelectorAll', { nodeId: documentNodeId, selector: childSelector })).nodeIds;
    if (ownerNodeIds.length === 1 && childNodeIds.length === 1) {
      ownerBackendId = (await cdp.send('DOM.describeNode', { nodeId: ownerNodeIds[0] })).node.backendNodeId;
      childBackendId = (await cdp.send('DOM.describeNode', { nodeId: childNodeIds[0] })).node.backendNodeId;
      rawNodes = (await cdp.send('Accessibility.getPartialAXTree', { nodeId: ownerNodeIds[0], fetchRelatives: false })).nodes;
      childSourceId = await page.locator(childSelector).getAttribute('data-clearview-id');
    }
  } catch (error) { collectionError = String(error).slice(0, 1000); }
  return { caseId: id, ownerSelector, childSelector, ownerNodeIds, childNodeIds,
    ownerBackendId, childBackendId, childSourceId, rawNodes, collectionError };
}

function financialValues(exported: Awaited<ReturnType<typeof exportedReport>>) {
  // Default contrast repair may change this detector flag, not a charge/choice.
  return exported.parsed.report.financialCommitments.map(commitment => Object.fromEntries(
    Object.entries(commitment).filter(([key]) => key !== 'isHiddenOrLowContrast')));
}

for (const width of [320, 1440]) {
  test(`resolved owner role prevents nested keyboard repair at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await page.getByTestId('receipt-monthly').waitFor({ state: 'visible' });
    const baseline = await exportedReport(page), baselineState = await sourceState(page);
    await page.getByTestId('portal-root').evaluate((root, matrix) => {
      const section = document.createElement('section');
      section.id = 'control-ownership-fixture';
      section.style.cssText = 'display:grid;gap:16px;color:#111827;background:#fff;font-size:16px;line-height:1.5';
      const privateInput = document.createElement('input');
      privateInput.type = 'hidden'; privateInput.value = 'private-control-ownership-6729';
      section.append(privateInput);
      for (const item of matrix) {
        const owner = document.createElement('div');
        owner.id = `control-owner-${item.id}`; owner.dataset.controlOwner = item.id;
        owner.setAttribute('role', item.role); owner.setAttribute('aria-label', `Control owner ${item.id}`);
        const child = document.createElement('span');
        child.id = `control-child-${item.id}`; child.setAttribute('data-clickable', '');
        child.textContent = `Nested action ${item.id}`;
        owner.append(child); section.append(owner);
      }
      root.append(section);
    }, cases);
    const beforeScan = await sourceState(page);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const scanned = await exportedReport(page), afterScan = await sourceState(page);
    const cdp = await page.context().newCDPSession(page);
    const owners: Awaited<ReturnType<typeof observeOwner>>[] = [];
    try {
      const document = await cdp.send('DOM.getDocument');
      for (const item of cases) owners.push(await observeOwner(page, cdp, document.root.nodeId, item.id));
    } finally { await cdp.detach(); }
    const observations = { status: 'OBSERVATIONS_NOT_REGRESSION_ACCEPTANCE', width,
      scope: 'Prospective Chromium role-token ownership regression. No prior AX pass, speech, Tab-order or WCAG conformance is assumed.',
      baseline, baselineState, beforeScan, scanned, afterScan, owners,
      displayedDue: await page.getByTestId('receipt-due').textContent(),
      displayedMonthly: await page.getByTestId('receipt-monthly').textContent() };
    const observationsSha256 = await saveJson(testInfo, 'control-role-ownership-observations', observations);

    expect(owners).toHaveLength(cases.length);
    expect(new Set(owners.flatMap(owner => [owner.ownerBackendId, owner.childBackendId])).size).toBe(cases.length * 2);
    expect(afterScan.controls).toHaveLength(cases.length);
    expect(new Set(afterScan.controls.map(control => control.childSourceId)).size).toBe(cases.length);
    expect(beforeScan.markupWithoutClearViewIds).toBe(afterScan.markupWithoutClearViewIds);
    expect(baselineState.selectedOptions).toHaveLength(1);
    expect(baselineState.selectedOptions[0].checked).toBe(true);
    expect(beforeScan.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(afterScan.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(scanned.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);
    expect(observations.displayedDue).toBe('$334.00');
    expect(observations.displayedMonthly).toBe('$29.99');
    for (const item of cases) {
      const captured = owners.filter(owner => owner.caseId === item.id);
      expect(captured, item.id).toHaveLength(1);
      const owner = captured[0];
      expect(owner.collectionError, item.id).toBeNull();
      expect(owner.ownerNodeIds, item.id).toHaveLength(1);
      expect(owner.childNodeIds, item.id).toHaveLength(1);
      expect(owner.ownerBackendId, item.id).not.toBeNull();
      expect(owner.childBackendId, item.id).not.toBeNull();
      const nodes = owner.rawNodes.filter(node => node !== null && typeof node === 'object'
        && 'backendDOMNodeId' in node && node.backendDOMNodeId === owner.ownerBackendId);
      expect(nodes, item.id).toHaveLength(1);
      expect(nodes[0], item.id).toMatchObject({ backendDOMNodeId: owner.ownerBackendId, ignored: false,
        role: { value: item.expectedRole }, name: { value: `Control owner ${item.id}` } });
      const state = afterScan.controls.find(control => control.caseId === item.id)!;
      expect(state, item.id).toMatchObject({ ownerId: `control-owner-${item.id}`, ownerRole: item.role,
        ownerName: `Control owner ${item.id}`, childId: `control-child-${item.id}`,
        childRole: null, childTabindex: null, childText: childText(item.id) });
      expect(owner.childSourceId, item.id).toMatch(/^cv-\d+$/);
      expect(state.childSourceId, item.id).toBe(owner.childSourceId);
      expect(await page.locator(owner.childSelector).getAttribute('data-clearview-id'), item.id).toBe(owner.childSourceId);
      const findings = scanned.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-2.1.1'
        && finding.clearviewId === owner.childSourceId);
      expect(findings, item.id).toHaveLength(1);
      expect(findings[0], item.id).toMatchObject({ id: `WCAG-2.1.1-${owner.childSourceId}`,
        isAutoRepairable: !item.manual, evidenceText: childText(item.id) });
    }

    await page.getByTestId('safe-toggle').click();
    const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
    await dialog.waitFor({ state: 'visible' });
    const reviewChoices = await dialog.locator('.repair-choice').evaluateAll(rows => rows.map(row => ({
      evidence: row.querySelector('.repair-evidence')?.textContent,
      rule: row.querySelector('.rule-details code')?.textContent,
      selected: row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked,
    })));
    const reviewState = await sourceState(page);
    const reviewSha256 = await saveJson(testInfo, 'control-role-ownership-review', {
      status: 'REVIEW_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256, reviewChoices, reviewState,
    });
    expect(reviewState).toEqual(afterScan);
    for (const item of cases) {
      const choices = reviewChoices.filter(choice => choice.evidence === childText(item.id));
      if (item.manual) expect(choices, item.id).toEqual([]);
      else expect(choices, item.id).toEqual([{ evidence: childText(item.id), rule: 'WCAG-2.1.1', selected: true }]);
    }
    const financialChoices = reviewChoices.filter(choice => choice.rule === 'DP-001');
    expect(financialChoices).toHaveLength(1);
    expect(financialChoices[0].selected).toBe(false);
    await expect(dialog.getByRole('checkbox', { name: /^Uncheck selected add-on/ })).not.toBeChecked();
    await dialog.getByRole('button', { name: 'Apply Selected Changes', exact: true }).click();
    await page.getByRole('button', { name: 'Restore Original Page', exact: true }).waitFor({ state: 'visible' });
    const applied = await exportedReport(page), appliedState = await sourceState(page);
    const appliedSha256 = await saveJson(testInfo, 'control-role-ownership-applied', {
      status: 'APPLY_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256, reviewSha256, applied, appliedState,
    });
    expect(applied.parsed.report.safeModeActive).toBe(true);
    expect(appliedState.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(financialValues(applied)).toEqual(financialValues(baseline));
    for (const item of cases) {
      const original = afterScan.controls.find(control => control.caseId === item.id)!;
      const state = appliedState.controls.find(control => control.caseId === item.id)!;
      expect(state, item.id).toEqual({ ...original, childRole: item.manual ? null : 'button', childTabindex: item.manual ? null : '0' });
      if (item.manual) {
        const findings = applied.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-2.1.1'
          && finding.clearviewId === original.childSourceId);
        expect(findings, item.id).toHaveLength(1);
        expect(findings[0], item.id).toMatchObject({ isAutoRepairable: false });
      }
    }
    await page.getByRole('button', { name: 'Restore Original Page', exact: true }).click();
    await page.getByRole('button', { name: 'Review Suggested Changes', exact: true }).waitFor({ state: 'visible' });
    const restored = await exportedReport(page), restoredState = await sourceState(page);
    const restoredSha256 = await saveJson(testInfo, 'control-role-ownership-restored', {
      status: 'RESTORE_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256, appliedSha256, restored, restoredState,
    });
    expect(restoredState).toEqual(afterScan);
    expect(restored.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);
    expect(restored.parsed.report.safeModeActive).toBe(false);
    for (const report of [baseline, scanned, applied, restored]) {
      expect(report.containsPrivateMarker).toBe(false);
      expect(report.parsed.report.summary.totalImmediateDue).toBe(334);
      expect(report.parsed.report.summary.totalRecurringMonthly).toBe(29.99);
    }
    await saveJson(testInfo, 'control-role-ownership-regression', {
      status: 'CONTROL_ROLE_OWNERSHIP_REGRESSION_PASSED', width,
      observationsSha256, reviewSha256, appliedSha256, restoredSha256,
      manualOwnerCaseIds: cases.filter(item => item.manual).map(item => item.id),
      noninteractiveFirstControlId: 'group-first',
      ownerAxRolesAndAuthoredNamesMatched: true, childSourceBindingsMatched: true,
      nestedManualActionsAbsentFromReview: true, defaultApplyPreservedNestedChildRoleAndTabindex: true,
      groupFirstChildRepairAppliedAndRestored: true, originalFixtureRestored: true,
      financialChoicesAndAmountsPreserved: true, privateMarkerAbsentFromExports: true,
      scope: 'These seven controlled owner/child cases only. Authored owner names are not synthesized. Default Apply and Restore are exercised without financial opt-in. Contrast detector flags may change during Apply; charge/choice fields remain compared.',
      completeRoleCatalogAcceptance: false, screenReaderSpeechMeasured: false,
      sequentialKeyboardTabOrderMeasured: false, fullWcagOrAaaAcceptance: false,
    });
  });
}
