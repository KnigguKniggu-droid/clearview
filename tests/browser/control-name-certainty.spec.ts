import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

const cases = [
  { id: 'native-explicit', tag: 'INPUT', role: 'button', value: 'Open account', tabindex: null, expectedName: 'Open account', review: true },
  { id: 'native-implicit', tag: 'INPUT', role: null, value: 'Open account', tabindex: null, expectedName: 'Open account', review: false },
  { id: 'empty-div', tag: 'DIV', role: 'button', value: null, tabindex: '0', expectedName: '', review: true },
] as const;
const privateMarker = 'private-name-certainty-5973';
const copy = {
  title: "Check this button or link's name",
  plainLanguageExplanation: 'ClearView could not confirm a name for this control. A screen reader may still receive one from the page.',
  recommendedAction: 'The site owner should check the name with a screen reader and add or correct it if needed. No automatic change is offered.',
};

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
    const fixture = root.querySelector<HTMLElement>('#name-certainty-fixture');
    const clone = (fixture ?? root).cloneNode(true) as HTMLElement;
    for (const element of [clone, ...Array.from(clone.querySelectorAll('*'))]) element.removeAttribute('data-clearview-id');
    return { fixturePresent: Boolean(fixture), markupWithoutClearViewIds: clone.outerHTML,
      activationCount: fixture?.dataset.activationCount ?? null,
      selectedOptions: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
        .map(input => ({ id: input.id, checked: input.checked })),
      controls: Array.from(root.querySelectorAll<HTMLElement>('[data-name-certainty-case]')).map(element => ({
        caseId: element.dataset.nameCertaintyCase!, domId: element.id, tag: element.tagName,
        role: element.getAttribute('role'), tabindex: element.getAttribute('tabindex'),
        valueAttribute: element.getAttribute('value'), valueProperty: element instanceof HTMLInputElement ? element.value : null,
        typeAttribute: element.getAttribute('type'), clearViewSourceId: element.getAttribute('data-clearview-id'),
      })) };
  });
}

async function observeControl(page: Page, cdp: CDPSession, documentNodeId: number, id: string) {
  const selector = `#name-certainty-${id}`;
  let selectorNodeIds: number[] = [], rawNodes: unknown[] = [];
  let backendDOMNodeId: number | null = null, collectionError: string | null = null;
  let dom: { domId: string; tag: string; attributes: Record<string, string>; valueProperty: string | null; clearViewSourceId: string | null } | null = null;
  try {
    selectorNodeIds = (await cdp.send('DOM.querySelectorAll', { nodeId: documentNodeId, selector })).nodeIds;
    if (selectorNodeIds.length === 1) {
      backendDOMNodeId = (await cdp.send('DOM.describeNode', { nodeId: selectorNodeIds[0] })).node.backendNodeId;
      rawNodes = (await cdp.send('Accessibility.getPartialAXTree', { nodeId: selectorNodeIds[0], fetchRelatives: false })).nodes;
      dom = await page.locator(selector).evaluate(element => ({ domId: element.id, tag: element.tagName,
        attributes: Object.fromEntries(Array.from(element.attributes).map(attribute => [attribute.name, attribute.value])),
        valueProperty: element instanceof HTMLInputElement ? element.value : null,
        clearViewSourceId: element.getAttribute('data-clearview-id') }));
    }
  } catch (error) { collectionError = String(error).slice(0, 1000); }
  return { caseId: id, selector, selectorNodeIds, backendDOMNodeId, dom, rawNodes, collectionError };
}

for (const width of [320, 1440]) {
  test(`name review copy distinguishes bounded evidence from native names at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await page.getByTestId('receipt-monthly').waitFor({ state: 'visible' });
    const baseline = await exportedReport(page), baselineState = await sourceState(page);
    await page.getByTestId('portal-root').evaluate((root, matrix) => {
      const section = document.createElement('section');
      section.id = 'name-certainty-fixture'; section.dataset.activationCount = '0';
      section.style.cssText = 'display:grid;gap:12px;color:#111827;background:#fff;font-size:16px;line-height:1.5';
      const privateInput = document.createElement('input');
      privateInput.type = 'hidden'; privateInput.value = 'private-name-certainty-5973'; section.append(privateInput);
      for (const item of matrix) {
        const element = document.createElement(item.tag === 'INPUT' ? 'input' : 'div');
        element.id = `name-certainty-${item.id}`; element.dataset.nameCertaintyCase = item.id;
        if (item.role !== null) element.setAttribute('role', item.role);
        if (item.tabindex !== null) element.setAttribute('tabindex', item.tabindex);
        if (item.value !== null) {
          element.setAttribute('type', 'button'); element.setAttribute('value', item.value);
        }
        element.style.cssText = 'min-height:44px;min-width:80px;color:#111827;background:#fff;font:inherit;border:1px solid #374151';
        section.append(element);
      }
      // Observation only: this probe must never activate a fixture control.
      section.addEventListener('click', event => {
        if (event.target instanceof Element && event.target.closest('[data-name-certainty-case]')) {
          section.dataset.activationCount = String(Number(section.dataset.activationCount) + 1);
        }
      });
      root.append(section);
    }, cases);
    const beforeScan = await sourceState(page);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const scanned = await exportedReport(page), afterScan = await sourceState(page);
    const controls: Awaited<ReturnType<typeof observeControl>>[] = [];
    const cdp = await page.context().newCDPSession(page);
    try {
      const document = await cdp.send('DOM.getDocument');
      for (const item of cases) controls.push(await observeControl(page, cdp, document.root.nodeId, item.id));
    } finally { await cdp.detach(); }
    const observationsSha256 = await saveJson(testInfo, 'control-name-certainty-observations', {
      status: 'OBSERVATIONS_NOT_REGRESSION_ACCEPTANCE', width, baseline, baselineState, beforeScan, scanned, afterScan, controls,
      displayedDue: await page.getByTestId('receipt-due').textContent(),
      displayedMonthly: await page.getByTestId('receipt-monthly').textContent(),
      scope: 'Three controlled targets. Raw Chromium AX names are independent of the bounded ClearView name helper. No activation, speech, native-owner or WCAG/AAA acceptance is inferred.',
    });

    expect(controls).toHaveLength(3);
    expect(new Set(controls.map(control => control.backendDOMNodeId)).size).toBe(3);
    expect(afterScan.controls).toHaveLength(3);
    const reviewFindingIds: string[] = [], reviewSourceIds: string[] = [];
    for (const item of cases) {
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
        ignored: false, role: { value: 'button' }, name: { value: item.expectedName } });
      const sourceId = control.dom!.clearViewSourceId;
      expect(await page.locator(control.selector).getAttribute('data-clearview-id'), item.id).toBe(sourceId);
      expect(control.dom!.attributes.role ?? null, item.id).toBe(item.role);
      expect(control.dom!.attributes.tabindex ?? null, item.id).toBe(item.tabindex);
      expect(control.dom!.valueProperty, item.id).toBe(item.value);
      expect(afterScan.controls.filter(state => state.caseId === item.id), item.id).toEqual([{
        caseId: item.id, domId: `name-certainty-${item.id}`, tag: item.tag,
        role: item.role, tabindex: item.tabindex, valueAttribute: item.value, valueProperty: item.value,
        typeAttribute: item.tag === 'INPUT' ? 'button' : null, clearViewSourceId: sourceId,
      }]);
      const findings = scanned.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-4.1.2'
        && finding.clearviewId === sourceId);
      if (item.review) {
        expect(sourceId, item.id).toMatch(/^cv-\d+$/);
        expect(findings, item.id).toHaveLength(1);
        expect(findings[0], item.id).toMatchObject({ id: `WCAG-4.1.2-${sourceId}`, isAutoRepairable: false });
        reviewFindingIds.push(findings[0].id); reviewSourceIds.push(sourceId!);
        expect(scanned.parsed.report.findings.filter(finding => finding.clearviewId === sourceId
          && finding.isAutoRepairable), item.id).toEqual([]);
      } else expect(findings, item.id).toEqual([]);
    }
    expect(new Set(reviewSourceIds).size).toBe(2);
    const baselineIds = new Set(baseline.parsed.report.findings.map(finding => finding.id));
    expect(scanned.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-4.1.2'
      && !baselineIds.has(finding.id)).map(finding => finding.id).sort()).toEqual([...reviewFindingIds].sort());

    await page.getByRole('button', { name: 'Reading & controls', exact: true }).click();
    const batches = Math.ceil(scanned.parsed.report.findings.filter(finding => finding.category === 'accessibility').length / 10);
    if (batches > 3) throw new Error('Controlled name-copy probe exceeded its three findings batches.');
    for (let batch = 1; batch < batches; batch++) await page.locator('.findings-more').click();
    const renderedCards = [];
    for (const id of reviewFindingIds) {
      const card = page.locator(`[data-finding-id="${id}"]`);
      await card.waitFor({ state: 'visible' });
      renderedCards.push(await card.evaluate(element => ({ findingId: element.getAttribute('data-finding-id'),
        heading: element.querySelector('h4')?.textContent,
        paragraphs: Array.from(element.querySelectorAll('.finding-body > p')).map(node => node.textContent),
        markup: element.outerHTML })));
    }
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
    const afterReview = await sourceState(page), reviewed = await exportedReport(page);
    const reviewSha256 = await saveJson(testInfo, 'control-name-certainty-review', {
      status: 'COPY_AND_REVIEW_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256,
      renderedCards, reviewChoices, reviewState, afterReview, reviewed,
    });

    for (const id of reviewFindingIds) {
      for (const exported of [scanned, reviewed]) {
        expect(exported.parsed.report.findings.find(finding => finding.id === id)).toMatchObject({ ...copy, isAutoRepairable: false });
      }
      const rendered = renderedCards.filter(card => card.findingId === id);
      expect(rendered).toHaveLength(1);
      expect(rendered[0].heading).toBe(copy.title);
      expect(rendered[0].paragraphs).toEqual([copy.plainLanguageExplanation, copy.recommendedAction]);
      const card = page.locator(`[data-finding-id="${id}"]`);
      await expect(card.getByRole('heading', { name: copy.title, exact: true })).toBeVisible();
      await expect(card.getByText(copy.plainLanguageExplanation, { exact: true })).toBeVisible();
      await expect(card.getByText(copy.recommendedAction, { exact: true })).toBeVisible();
    }
    expect(beforeScan.markupWithoutClearViewIds).toBe(afterScan.markupWithoutClearViewIds);
    expect(reviewState).toEqual(afterScan);
    expect(afterReview).toEqual(afterScan);
    expect(afterReview.activationCount).toBe('0');
    const expectedChoices = scanned.parsed.report.findings.filter(finding => finding.isAutoRepairable)
      .map(finding => ({ rule: finding.ruleId, evidence: finding.evidenceText || 'Unnamed page control', selected: finding.ruleId !== 'DP-001' }));
    expect(reviewChoices.map(choice => JSON.stringify(choice)).sort()).toEqual(expectedChoices.map(choice => JSON.stringify(choice)).sort());
    expect(reviewChoices.filter(choice => choice.rule === 'WCAG-4.1.2')).toEqual([]);
    const financialChoices = reviewChoices.filter(choice => choice.rule === 'DP-001');
    expect(financialChoices).toHaveLength(1);
    expect(financialChoices[0].selected).toBe(false);
    expect(baselineState.selectedOptions).toHaveLength(1);
    expect(baselineState.selectedOptions[0].checked).toBe(true);
    for (const state of [beforeScan, afterScan, reviewState, afterReview]) expect(state.selectedOptions).toEqual(baselineState.selectedOptions);
    for (const exported of [baseline, scanned, reviewed]) {
      expect(exported.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);
      expect(exported.parsed.report.summary.totalImmediateDue).toBe(334);
      expect(exported.parsed.report.summary.totalRecurringMonthly).toBe(29.99);
      expect(exported.parsed.report.safeModeActive).toBe(false);
      expect(exported.parsed.report.repairSummary.nodes).toBe(0);
      expect(exported.containsPrivateMarker).toBe(false);
    }
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    const nativeSourceId = controls.find(control => control.caseId === 'native-explicit')!.dom!.clearViewSourceId!;
    const nativeFindingId = `WCAG-4.1.2-${nativeSourceId}`;
    const screenshotName = 'control-name-certainty-native-explicit.png';
    const screenshotPath = testInfo.outputPath(screenshotName);
    const screenshot = await page.locator(`[data-finding-id="${nativeFindingId}"]`).screenshot({
      // Preserve input markup: the screenshot tool's default caret hiding adds inline styles.
      path: screenshotPath, type: 'png', animations: 'disabled', caret: 'initial',
    });
    await testInfo.attach('native-explicit-name-review-card', { path: screenshotPath, contentType: 'image/png' });
    expect(screenshot.byteLength).toBeGreaterThanOrEqual(24);
    expect(screenshot.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(screenshot.toString('ascii', 12, 16)).toBe('IHDR');
    const screenshotWidth = screenshot.readUInt32BE(16), screenshotHeight = screenshot.readUInt32BE(20);
    expect(screenshotWidth).toBeGreaterThan(0);
    expect(screenshotHeight).toBeGreaterThan(0);
    const afterCapture = await sourceState(page);
    expect(afterCapture).toEqual(afterReview);
    expect(afterCapture.activationCount).toBe('0');
    await saveJson(testInfo, 'control-name-certainty-regression', {
      status: 'CONTROL_NAME_CERTAINTY_REGRESSION_PASSED', width, observationsSha256, reviewSha256,
      caseIds: cases.map(item => item.id), reviewFindingIds, reviewSourceIds,
      nativeValueNamesMeasured: true, emptyDivNameMeasured: true, boundedDetectorDisagreementRetained: true,
      exactUncertaintyCopyRenderedAndExported: true, manualFindingsAbsentFromRepairChoices: true,
      sourceRoleValueAndTabindexUnchanged: true, financialOptInUnchecked: true, financialStateUnchanged: true,
      privateMarkerAbsentFromExports: true, fixtureActivationCount: afterReview.activationCount,
      afterCapture,
      visualEvidence: { filename: screenshotName, findingId: nativeFindingId, clearViewSourceId: nativeSourceId,
        bytes: screenshot.byteLength, sha256: createHash('sha256').update(screenshot).digest('hex'),
        width: screenshotWidth, height: screenshotHeight, animations: 'disabled', caret: 'initial',
        sourceUnchangedAfterCapture: true, visualReviewAccepted: false },
      applyRestoreExercised: false, keyboardActivationMeasured: false, sequentialKeyboardTabOrderMeasured: false,
      screenReaderSpeechMeasured: false, nativeOwnerChromeAcceptance: false, fullNameAlgorithmAcceptance: false,
      fullWcagOrAaaAcceptance: false,
      scope: 'Three controlled targets and calibrated manual-review copy only. Both native input values name buttons in measured AX, while the bounded analyzer flags only the explicit-role input and truly empty DIV. No fixture control was activated.',
    });
  });
}
