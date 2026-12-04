import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

interface ControlCase {
  id: string;
  role: string;
  expectedRole: string;
  expectedName: string;
  missing: boolean;
  text?: string;
  label?: string;
  labelledBy?: string;
}
const cases: ControlCase[] = [
  { id: 'exact', role: 'button', expectedRole: 'button', expectedName: '', missing: true },
  { id: 'trimmed', role: ' \tbutton\n ', expectedRole: 'button', expectedName: '', missing: true },
  { id: 'uppercase', role: 'BUTTON', expectedRole: 'button', expectedName: '', missing: true },
  { id: 'button-first', role: 'button link', expectedRole: 'button', expectedName: '', missing: true },
  { id: 'unknown-prefix', role: 'not-a-role button', expectedRole: 'button', expectedName: '', missing: true },
  { id: 'abstract-prefix', role: 'widget button', expectedRole: 'button', expectedName: '', missing: true },
  { id: 'named-text', role: 'button link', expectedRole: 'button', expectedName: 'View statement', missing: false, text: 'View statement' },
  { id: 'named-label', role: 'BUTTON', expectedRole: 'button', expectedName: 'Contact billing', missing: false, label: 'Contact billing' },
  { id: 'named-labelledby', role: 'not-a-role button', expectedRole: 'button', expectedName: 'Review payment options', missing: false, labelledBy: 'control-name-reference' },
  { id: 'group-first', role: 'group button', expectedRole: 'group', expectedName: '', missing: false },
];
const privateMarker = 'private-control-name-3817';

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
    const fixture = root.querySelector('#control-name-fixture');
    const copy = (fixture ?? root).cloneNode(true) as HTMLElement;
    for (const element of [copy, ...Array.from(copy.querySelectorAll('*'))]) element.removeAttribute('data-clearview-id');
    return { fixturePresent: Boolean(fixture), markupWithoutClearViewIds: copy.outerHTML,
      selectedOptions: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
        .map(input => ({ id: input.id, checked: input.checked })),
      controls: Array.from(root.querySelectorAll<HTMLElement>('[data-control-name-case]')).map(element => ({
        caseId: element.dataset.controlNameCase!, domId: element.id,
        role: element.getAttribute('role'), tabindex: element.getAttribute('tabindex'),
        ariaLabel: element.getAttribute('aria-label'), ariaLabelledby: element.getAttribute('aria-labelledby'),
        text: element.textContent, clearViewSourceId: element.getAttribute('data-clearview-id'),
      })) };
  });
}

async function observeControl(page: Page, cdp: CDPSession, documentNodeId: number, id: string) {
  const selector = `#control-name-${id}`;
  let selectorNodeIds: number[] = [], rawNodes: unknown[] = [];
  let backendDOMNodeId: number | null = null, collectionError: string | null = null;
  let dom: { domId: string; attributes: Record<string, string>; text: string | null; clearViewSourceId: string | null } | null = null;
  try {
    selectorNodeIds = (await cdp.send('DOM.querySelectorAll', { nodeId: documentNodeId, selector })).nodeIds;
    if (selectorNodeIds.length === 1) {
      backendDOMNodeId = (await cdp.send('DOM.describeNode', { nodeId: selectorNodeIds[0] })).node.backendNodeId;
      rawNodes = (await cdp.send('Accessibility.getPartialAXTree', { nodeId: selectorNodeIds[0], fetchRelatives: false })).nodes;
      dom = await page.locator(selector).evaluate(element => ({ domId: element.id,
        attributes: Object.fromEntries(Array.from(element.attributes).map(attribute => [attribute.name, attribute.value])),
        text: element.textContent, clearViewSourceId: element.getAttribute('data-clearview-id') }));
    }
  } catch (error) { collectionError = String(error).slice(0, 1000); }
  return { caseId: id, selector, selectorNodeIds, backendDOMNodeId, dom, rawNodes, collectionError };
}

async function observeControls(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const controls: Awaited<ReturnType<typeof observeControl>>[] = [];
  try {
    const document = await cdp.send('DOM.getDocument');
    for (const item of cases) controls.push(await observeControl(page, cdp, document.root.nodeId, item.id));
  } finally { await cdp.detach(); }
  return controls;
}

async function assertControls(page: Page, controls: Awaited<ReturnType<typeof observeControls>>,
  state: Awaited<ReturnType<typeof sourceState>>, report: Awaited<ReturnType<typeof exportedReport>>,
  baseline: Awaited<ReturnType<typeof exportedReport>>, expected: ControlCase[]) {
  expect(controls).toHaveLength(expected.length);
  expect(new Set(controls.map(control => control.backendDOMNodeId)).size).toBe(expected.length);
  expect(state.controls).toHaveLength(expected.length);
  const missingSources: string[] = [];
  for (const item of expected) {
    const captured = controls.filter(control => control.caseId === item.id);
    expect(captured, item.id).toHaveLength(1);
    const control = captured[0];
    expect(control.collectionError, item.id).toBeNull();
    expect(control.selectorNodeIds, item.id).toHaveLength(1);
    expect(control.backendDOMNodeId, item.id).not.toBeNull();
    expect(control.dom, item.id).not.toBeNull();
    const matching = control.rawNodes.filter(node => node !== null && typeof node === 'object'
      && 'backendDOMNodeId' in node && node.backendDOMNodeId === control.backendDOMNodeId);
    expect(matching, item.id).toHaveLength(1);
    expect(matching[0], item.id).toMatchObject({ backendDOMNodeId: control.backendDOMNodeId,
      ignored: false, role: { value: item.expectedRole }, name: { value: item.expectedName } });
    const sourceId = control.dom!.clearViewSourceId;
    expect(control.dom!.attributes.role, item.id).toBe(item.role);
    expect(control.dom!.attributes.tabindex, item.id).toBe('0');
    expect(control.dom!.domId, item.id).toBe(`control-name-${item.id}`);
    expect(control.dom!.text, item.id).toBe(item.text ?? '');
    expect(await page.locator(control.selector).getAttribute('data-clearview-id'), item.id).toBe(sourceId);
    const source = state.controls.filter(entry => entry.caseId === item.id);
    expect(source, item.id).toHaveLength(1);
    expect(source[0], item.id).toEqual({ caseId: item.id, domId: `control-name-${item.id}`,
      role: item.role, tabindex: '0', ariaLabel: item.label ?? null, ariaLabelledby: item.labelledBy ?? null,
      text: item.text ?? '', clearViewSourceId: sourceId });
    const findings = report.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-4.1.2'
      && finding.clearviewId === sourceId);
    if (item.missing) {
      expect(sourceId, item.id).toMatch(/^cv-\d+$/);
      missingSources.push(sourceId!);
      expect(findings, item.id).toHaveLength(1);
      expect(findings[0], item.id).toMatchObject({ id: `WCAG-4.1.2-${sourceId}`, clearviewId: sourceId,
        title: "Check this button or link's name", isAutoRepairable: false });
      expect(report.parsed.report.findings.filter(finding => finding.clearviewId === sourceId
        && finding.isAutoRepairable), item.id).toEqual([]);
    } else expect(findings, item.id).toEqual([]);
  }
  expect(new Set(missingSources).size).toBe(missingSources.length);
  const baselineIds = new Set(baseline.parsed.report.findings.map(finding => finding.id));
  const newMissing = report.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-4.1.2'
    && !baselineIds.has(finding.id));
  expect(newMissing.map(finding => finding.clearviewId).sort()).toEqual([...missingSources].sort());
  return missingSources;
}

for (const width of [320, 1440]) {
  test(`role button names stay manual and follow current source roles at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await page.getByTestId('receipt-monthly').waitFor({ state: 'visible' });
    const baseline = await exportedReport(page), baselineState = await sourceState(page);
    await page.getByTestId('portal-root').evaluate((root, matrix) => {
      const section = document.createElement('section');
      section.id = 'control-name-fixture';
      section.style.cssText = 'display:grid;gap:12px;color:#111827;background:#fff;font-size:16px;line-height:1.5';
      const privateInput = document.createElement('input');
      privateInput.type = 'hidden'; privateInput.value = 'private-control-name-3817'; section.append(privateInput);
      const reference = document.createElement('span');
      reference.id = 'control-name-reference'; reference.hidden = true;
      reference.textContent = 'Review payment options'; section.append(reference);
      for (const item of matrix) {
        const control = document.createElement('div');
        control.id = `control-name-${item.id}`; control.dataset.controlNameCase = item.id;
        control.setAttribute('role', item.role); control.tabIndex = 0;
        control.style.cssText = 'min-height:44px;min-width:80px;border:1px solid #374151';
        if (item.text) control.textContent = item.text;
        if (item.label) control.setAttribute('aria-label', item.label);
        if (item.labelledBy) control.setAttribute('aria-labelledby', item.labelledBy);
        section.append(control);
      }
      root.append(section);
    }, cases);
    const beforeScan = await sourceState(page);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const scanned = await exportedReport(page), afterScan = await sourceState(page), controls = await observeControls(page);
    const observationsSha256 = await saveJson(testInfo, 'control-name-roles-observations', {
      status: 'OBSERVATIONS_NOT_REGRESSION_ACCEPTANCE', width, baseline, baselineState,
      beforeScan, scanned, afterScan, controls,
      displayedDue: await page.getByTestId('receipt-due').textContent(),
      displayedMonthly: await page.getByTestId('receipt-monthly').textContent(),
      scope: 'Prospective target-bound Chromium role/name observations. No speech, keyboard traversal, native-owner Chrome or WCAG/AAA acceptance is assumed.',
    });
    const initialMissingSources = await assertControls(page, controls, afterScan, scanned, baseline, cases);
    expect(initialMissingSources).toHaveLength(6);
    expect(beforeScan.markupWithoutClearViewIds).toBe(afterScan.markupWithoutClearViewIds);
    expect(baselineState.selectedOptions).toHaveLength(1);
    expect(baselineState.selectedOptions[0].checked).toBe(true);
    expect(beforeScan.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(afterScan.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(scanned.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);

    await page.getByTestId('safe-toggle').click();
    const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
    await dialog.waitFor({ state: 'visible' });
    const reviewChoices = await dialog.locator('.repair-choice').evaluateAll(rows => rows.map(row => ({
      rule: row.querySelector('.rule-details code')?.textContent,
      evidence: row.querySelector('.repair-evidence')?.textContent,
      selected: row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked,
    })));
    const reviewState = await sourceState(page);
    await dialog.getByRole('button', { name: 'Close repair review', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    const afterReview = await sourceState(page);
    const reviewSha256 = await saveJson(testInfo, 'control-name-roles-review', {
      status: 'REVIEW_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256, reviewChoices, reviewState, afterReview,
    });
    expect(reviewState).toEqual(afterScan);
    expect(afterReview).toEqual(afterScan);
    const expectedChoices = scanned.parsed.report.findings.filter(finding => finding.isAutoRepairable)
      .map(finding => ({ rule: finding.ruleId, evidence: finding.evidenceText || 'Unnamed page control', selected: finding.ruleId !== 'DP-001' }));
    expect(reviewChoices.map(choice => JSON.stringify(choice)).sort()).toEqual(expectedChoices.map(choice => JSON.stringify(choice)).sort());
    expect(reviewChoices.filter(choice => choice.rule === 'WCAG-4.1.2')).toEqual([]);
    const financialChoices = reviewChoices.filter(choice => choice.rule === 'DP-001');
    expect(financialChoices).toHaveLength(1);
    expect(financialChoices[0].selected).toBe(false);

    // The same targets change role. The next scan must use current semantics.
    await page.locator('#control-name-uppercase').evaluate(element => element.setAttribute('role', 'group button'));
    await page.locator('#control-name-group-first').evaluate(element => element.setAttribute('role', 'BUTTON'));
    const beforeRescan = await sourceState(page);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const rescanned = await exportedReport(page), afterRescan = await sourceState(page), rescannedControls = await observeControls(page);
    const rescanSha256 = await saveJson(testInfo, 'control-name-roles-rescan', {
      status: 'RESCAN_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256, reviewSha256,
      beforeRescan, rescanned, afterRescan, controls: rescannedControls,
    });
    const changedCases = cases.map(item => item.id === 'uppercase'
      ? { ...item, role: 'group button', expectedRole: 'group', missing: false }
      : item.id === 'group-first' ? { ...item, role: 'BUTTON', expectedRole: 'button', missing: true } : item);
    const rescannedMissingSources = await assertControls(page, rescannedControls, afterRescan, rescanned, baseline, changedCases);
    expect(rescannedMissingSources).toHaveLength(6);
    for (const control of rescannedControls) {
      expect(control.backendDOMNodeId, control.caseId).toBe(controls.find(previous => previous.caseId === control.caseId)!.backendDOMNodeId);
    }
    const oldSource = controls.find(control => control.caseId === 'uppercase')!.dom!.clearViewSourceId!;
    const newSource = rescannedControls.find(control => control.caseId === 'group-first')!.dom!.clearViewSourceId!;
    expect(newSource).not.toBe(oldSource);
    expect(rescannedControls.find(control => control.caseId === 'uppercase')!.dom!.clearViewSourceId).toBe(oldSource);
    expect([...rescannedMissingSources].sort()).toEqual([...initialMissingSources.filter(source => source !== oldSource), newSource].sort());
    expect(beforeRescan.markupWithoutClearViewIds).toBe(afterRescan.markupWithoutClearViewIds);
    expect(beforeRescan.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(afterRescan.selectedOptions).toEqual(baselineState.selectedOptions);
    expect(rescanned.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);
    for (const exported of [baseline, scanned, rescanned]) {
      expect(exported.containsPrivateMarker).toBe(false);
      expect(exported.parsed.report.safeModeActive).toBe(false);
      expect(exported.parsed.report.summary.totalImmediateDue).toBe(334);
      expect(exported.parsed.report.summary.totalRecurringMonthly).toBe(29.99);
    }
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
    await saveJson(testInfo, 'control-name-roles-regression', {
      status: 'CONTROL_NAME_ROLE_REGRESSION_PASSED', width, observationsSha256, reviewSha256, rescanSha256,
      initialMissingSources, rescannedMissingSources, oldSource, newSource,
      unnamedCaseIds: cases.filter(item => item.missing).map(item => item.id),
      namedCaseIds: cases.filter(item => item.expectedName).map(item => item.id),
      initialNonButtonControlId: 'group-first', rescannedNonButtonControlId: 'uppercase',
      targetAxRolesAndNamesMatched: true, sourceBindingsMatched: true,
      manualFindingsAbsentFromRepairChoices: true, authoredRoleTransitionRescanned: true,
      reviewDidNotMutateSource: true, financialOptInUnchecked: true, financialStateUnchanged: true,
      privateValueAbsentFromExports: true, applyRestoreExercised: false, keyboardActivationMeasured: false,
      screenReaderSpeechMeasured: false, sequentialKeyboardTabOrderMeasured: false,
      completeRoleCatalogAcceptance: false, nativeOwnerChromeAcceptance: false, fullWcagOrAaaAcceptance: false,
      scope: 'Ten controlled DIV targets at this width; six empty-name button variants, three authored-name controls and one group-first control. A current-role rescan swaps two cases. Manual detection and Review exclusion only.',
    });
  });
}
