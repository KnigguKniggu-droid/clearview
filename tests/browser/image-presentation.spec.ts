import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

const privateMarker = 'private-presentation-reference-4186';
type MatrixCase = { id: string; attributes: Record<string, string> };
const matrix: MatrixCase[] = [
  { id: 'none', attributes: { role: 'none' } },
  { id: 'presentation', attributes: { role: 'presentation' } },
  { id: 'none-tab-zero', attributes: { role: 'none', tabindex: '0' } },
  { id: 'presentation-tab-zero', attributes: { role: 'presentation', tabindex: '0' } },
  { id: 'none-tab-negative', attributes: { role: 'none', tabindex: '-1' } },
  { id: 'presentation-tab-negative', attributes: { role: 'presentation', tabindex: '-1' } },
  { id: 'invalid-tab', attributes: { role: 'presentation', tabindex: 'not-a-number' } },
  { id: 'empty-tab', attributes: { role: 'presentation', tabindex: '' } },
  { id: 'presentation-empty-alt-focus', attributes: { role: 'presentation', alt: '', tabindex: '0' } },
  { id: 'none-empty-alt-focus', attributes: { role: 'none', alt: '', tabindex: '-1' } },
  { id: 'empty-alt-focus-zero', attributes: { alt: '', tabindex: '0' } },
  { id: 'empty-alt-focus-negative', attributes: { alt: '', tabindex: '-1' } },
  { id: 'described', attributes: { role: 'presentation', 'aria-describedby': 'presentation-description' } },
  { id: 'empty-description', attributes: { role: 'none', 'aria-describedby': '' } },
  { id: 'missing-description', attributes: { role: 'presentation', 'aria-describedby': 'missing-presentation-description' } },
  { id: 'named', attributes: { role: 'presentation', 'aria-label': 'Account illustration' } },
  { id: 'empty-name', attributes: { role: 'presentation', 'aria-label': '' } },
  { id: 'non-global-level', attributes: { role: 'none', 'aria-level': '2' } },
  { id: 'current-false', attributes: { role: 'presentation', 'aria-current': 'false' } },
  { id: 'current-page', attributes: { role: 'presentation', 'aria-current': 'page' } },
  { id: 'whitespace-role', attributes: { role: '  presentation  ' } },
  { id: 'presentation-img', attributes: { role: 'presentation img' } },
  { id: 'img-presentation', attributes: { role: 'img presentation' } },
  { id: 'unknown-presentation', attributes: { role: 'not-a-role presentation' } },
  // These ten additions collect evidence only. Their AX and product outcomes
  // are intentionally excluded from the measured policy assertions below.
  { id: 'uppercase-presentation', attributes: { role: 'PRESENTATION' } },
  { id: 'abstract-prefix', attributes: { role: 'widget presentation' } },
  { id: 'button-prefix', attributes: { role: 'button presentation' } },
  { id: 'image-alias-prefix', attributes: { role: 'image presentation' } },
  { id: 'graphics-symbol-prefix', attributes: { role: 'graphics-symbol presentation' } },
  { id: 'doc-cover-prefix', attributes: { role: 'doc-cover presentation' } },
  { id: 'unknown-img-prefix', attributes: { role: 'not-a-role img presentation' } },
  { id: 'empty-alt-title-focus', attributes: { alt: '', title: 'Account illustration', tabindex: '0' } },
  { id: 'presentation-empty-alt-title-focus', attributes: { role: 'presentation', alt: '', title: 'Account illustration', tabindex: '0' } },
  { id: 'empty-alt-described', attributes: { alt: '', 'aria-describedby': 'presentation-description' } },
];

async function exportedReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const download = await pending;
  const failure = await download.failure();
  if (failure) throw new Error(`Report download failed: ${failure}`);
  const path = await download.path();
  if (!path) throw new Error('Report download has no readable file.');
  const raw = await readFile(path, 'utf8');
  return { parsed: parseAuditExport(raw), sha256: createHash('sha256').update(raw).digest('hex'), containsPrivateMarker: raw.includes(privateMarker) };
}

async function sourceState(page: Page) {
  return page.getByTestId('portal-root').evaluate(root => {
    const copy = root.cloneNode(true) as HTMLElement;
    for (const element of [copy, ...Array.from(copy.querySelectorAll('*'))]) element.removeAttribute('data-clearview-id');
    return {
      markupWithoutClearViewIds: copy.outerHTML,
      checked: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).map(input => ({ id: input.id, checked: input.checked })),
    };
  });
}

async function observeDom(page: Page, selector: string) {
  return page.locator(selector).evaluate(element => {
    const image = element as HTMLImageElement;
    const previous = document.activeElement;
    image.focus({ preventScroll: true });
    const programmaticFocusAccepted = document.activeElement === image;
    if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    return {
      domId: image.id, tagName: image.tagName,
      clearViewSourceId: image.getAttribute('data-clearview-id'),
      attributes: Object.fromEntries(Array.from(image.attributes).map(attribute => [attribute.name, attribute.value])),
      tabIndexProperty: image.tabIndex, programmaticFocusAccepted,
      previousFocusRestored: document.activeElement === previous,
    };
  });
}

async function observeImage(page: Page, cdp: CDPSession, documentNodeId: number, item: MatrixCase) {
  const selector = `#image-presentation-${item.id}`;
  let selectorNodeIds: number[] = [];
  let backendDOMNodeId: number | null = null;
  let rawNodes: unknown[] = [];
  let matchingNodeCount = 0;
  let ignored: boolean | null = null;
  let role: unknown = null;
  let computedName: unknown = null;
  let computedDescription: unknown = null;
  let dom: Awaited<ReturnType<typeof observeDom>> | null = null;
  let collectionError: string | null = null;
  try {
    const selected = await cdp.send('DOM.querySelectorAll', { nodeId: documentNodeId, selector });
    selectorNodeIds = selected.nodeIds;
    if (selectorNodeIds.length === 1) {
      const described = await cdp.send('DOM.describeNode', { nodeId: selectorNodeIds[0] });
      backendDOMNodeId = described.node.backendNodeId;
      const tree = await cdp.send('Accessibility.getPartialAXTree', { nodeId: selectorNodeIds[0], fetchRelatives: false });
      rawNodes = tree.nodes;
      const matches = tree.nodes.filter(node => node.backendDOMNodeId === backendDOMNodeId);
      matchingNodeCount = matches.length;
      if (matches.length === 1) {
        ignored = matches[0].ignored;
        role = matches[0].role?.value ?? null;
        computedName = matches[0].name?.value ?? null;
        computedDescription = matches[0].description?.value ?? null;
      }
      dom = await observeDom(page, selector);
    }
  } catch (error) {
    collectionError = String(error).slice(0, 1000);
  }
  return { caseId: item.id, requestedAttributes: item.attributes, selector, selectorNodeIds, backendDOMNodeId,
    matchingNodeCount, ignored, role, computedName, computedDescription, rawNodes, dom, collectionError };
}

for (const width of [320, 1440]) {
  test(`measured image presentation policy retains manual findings at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await page.getByTestId('receipt-monthly').waitFor({ state: 'visible' });
    const baseline = await exportedReport(page);
    const baselineState = await sourceState(page);
    await page.getByTestId('portal-root').evaluate((root, cases) => {
      const section = document.createElement('section');
      section.id = 'image-presentation-fixture';
      section.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(48px,1fr));gap:12px';
      const description = document.createElement('span');
      description.id = 'presentation-description'; description.hidden = true;
      description.textContent = 'Illustration for account support.';
      section.append(description);
      const privateInput = document.createElement('input');
      privateInput.type = 'hidden'; privateInput.value = 'private-presentation-reference-4186';
      section.append(privateInput);
      const src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#0F4C81"/></svg>');
      for (const item of cases) {
        const image = document.createElement('img');
        image.id = `image-presentation-${item.id}`;
        image.src = src; image.width = 32; image.height = 32;
        for (const [name, value] of Object.entries(item.attributes)) image.setAttribute(name, value);
        section.append(image);
      }
      root.append(section);
    }, matrix);
    const fixtureBeforeScan = await sourceState(page);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const afterRescan = await exportedReport(page);
    const cdp = await page.context().newCDPSession(page);
    const images: Awaited<ReturnType<typeof observeImage>>[] = [];
    try {
      const document = await cdp.send('DOM.getDocument');
      for (const item of matrix) images.push(await observeImage(page, cdp, document.root.nodeId, item));
    } finally { await cdp.detach(); }
    const fixtureAfterObservation = await sourceState(page);
    const imageFindings = afterRescan.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-1.1.1');
    const observations = {
      status: 'OBSERVATIONS_NOT_RULE_ACCEPTANCE', width,
      scope: 'Actual Chromium AX and ClearView outputs. No assumed role/name result, WCAG verdict, keyboard-tab-order or screen-reader acceptance. Programmatic focus is measured after each AX capture.',
      baseline, afterRescan, baselineState, fixtureBeforeScan, fixtureAfterObservation,
      displayedDue: await page.getByTestId('receipt-due').textContent(),
      displayedMonthly: await page.getByTestId('receipt-monthly').textContent(),
      images: images.map(image => ({ ...image, matchingImageFindings: image.dom?.clearViewSourceId
        ? imageFindings.filter(finding => finding.clearviewId === image.dom!.clearViewSourceId) : [] })),
      imageFindings,
    };
    // Preserve raw observations before assertions can stop this evidence probe.
    // AX filename fallbacks remain raw browser values, not authored-name claims.
    const observationText = JSON.stringify(observations, null, 2);
    const observationPath = testInfo.outputPath('image-presentation-observations.json');
    await writeFile(observationPath, observationText);
    await testInfo.attach('image-presentation-observations', { path: observationPath, contentType: 'application/json' });

    expect(images).toHaveLength(matrix.length);
    for (const image of images) {
      expect(image.collectionError, image.caseId).toBeNull();
      expect(image.selectorNodeIds, image.caseId).toHaveLength(1);
      expect(image.backendDOMNodeId, image.caseId).not.toBeNull();
      expect(image.matchingNodeCount, image.caseId).toBe(1);
      expect(image.dom?.domId, image.caseId).toBe(`image-presentation-${image.caseId}`);
      expect(image.dom?.tagName, image.caseId).toBe('IMG');
    }
    expect(new Set(images.map(image => image.backendDOMNodeId)).size).toBe(matrix.length);
    const sourceIds = images.flatMap(image => image.dom?.clearViewSourceId ? [image.dom.clearViewSourceId] : []);
    expect(new Set(sourceIds).size).toBe(sourceIds.length);
    const baselineImageIds = new Set(baseline.parsed.report.findings.filter(finding => finding.ruleId === 'WCAG-1.1.1').map(finding => finding.id));
    for (const finding of imageFindings) {
      if (!baselineImageIds.has(finding.id)) expect(sourceIds.filter(id => id === finding.clearviewId), finding.id).toHaveLength(1);
      expect(finding.isAutoRepairable, finding.id).toBe(false);
    }
    expect(afterRescan.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);
    for (const report of [baseline.parsed.report, afterRescan.parsed.report]) {
      expect(report.summary.totalImmediateDue).toBe(334);
      expect(report.summary.totalRecurringMonthly).toBe(29.99);
    }
    expect(observations.displayedDue).toBe('$334.00');
    expect(observations.displayedMonthly).toBe('$29.99');
    expect(baselineState.checked).toHaveLength(1);
    expect(baselineState.checked[0].checked).toBe(true);
    expect(fixtureBeforeScan.checked).toEqual(baselineState.checked);
    expect(fixtureAfterObservation.checked).toEqual(baselineState.checked);
    expect(fixtureAfterObservation.markupWithoutClearViewIds).toBe(fixtureBeforeScan.markupWithoutClearViewIds);
    expect(baseline.containsPrivateMarker).toBe(false);
    expect(afterRescan.containsPrivateMarker).toBe(false);

    const checksPath = testInfo.outputPath('image-presentation-checks.json');
    await writeFile(checksPath, JSON.stringify({
      status: 'PROBE_SAFETY_CHECKS_PASSED', width, caseCount: matrix.length,
      observationsSha256: createHash('sha256').update(observationText).digest('hex'),
      uniqueDomAndAxBindings: true, newImageFindingsBoundToFixture: true,
      baselineFinancialCommitmentsUnchanged: true, knownTotalsRetained: true,
      selectedFinancialCheckboxUnchanged: true, sourceUnchangedExceptClearViewIds: true,
      privateMarkerAbsentFromExports: true, noAutomaticImageRepairOffered: true,
      accessibilityRuleAcceptance: false, applyRestoreExercised: false, screenReaderSpeechMeasured: false,
    }, null, 2));
    await testInfo.attach('image-presentation-checks', { path: checksPath, contentType: 'application/json' });

    // C193's independent baseline exposed these four unnamed images and allowed
    // programmatic focus, while ClearView omitted their manual image findings.
    // This receipt accepts only the narrow focus cases. The separate policy
    // receipt below covers the remaining previously measured cases.
    const focusCaseIds = ['none-tab-zero', 'presentation-tab-zero', 'none-tab-negative', 'presentation-tab-negative'];
    const decorativeCaseIds = ['none', 'presentation', 'invalid-tab', 'empty-tab'];
    const focusResults: Array<{
      caseId: string; domId: string; backendDOMNodeId: number | null;
      clearViewSourceId: string | null; findingId: string; isAutoRepairable: boolean;
      programmaticFocusAccepted: boolean; previousFocusRestored: boolean;
    }> = [];
    for (const caseId of focusCaseIds) {
      const matches = observations.images.filter(image => image.caseId === caseId);
      expect(matches, caseId).toHaveLength(1);
      const image = matches[0], dom = image.dom!;
      const boundNodes = image.rawNodes.filter(node => node !== null && typeof node === 'object'
        && 'backendDOMNodeId' in node && node.backendDOMNodeId === image.backendDOMNodeId);
      expect(boundNodes, caseId).toHaveLength(1);
      expect(boundNodes[0], caseId).toMatchObject({
        backendDOMNodeId: image.backendDOMNodeId, ignored: false,
        role: { value: 'image' }, name: { value: '' },
      });
      expect(image.ignored, caseId).toBe(false);
      expect(image.role, caseId).toBe('image');
      expect(image.computedName, caseId).toBe('');
      expect(dom.programmaticFocusAccepted, caseId).toBe(true);
      const currentSourceId = await page.locator(image.selector).getAttribute('data-clearview-id');
      expect(currentSourceId, caseId).toMatch(/^cv-\d+$/);
      expect(currentSourceId, caseId).toBe(dom.clearViewSourceId);
      expect(image.matchingImageFindings, caseId).toHaveLength(1);
      const finding = image.matchingImageFindings[0];
      expect(finding, caseId).toMatchObject({ ruleId: 'WCAG-1.1.1', clearviewId: currentSourceId, isAutoRepairable: false });
      focusResults.push({
        caseId, domId: dom.domId, backendDOMNodeId: image.backendDOMNodeId,
        clearViewSourceId: currentSourceId, findingId: finding.id, isAutoRepairable: finding.isAutoRepairable,
        programmaticFocusAccepted: dom.programmaticFocusAccepted,
        previousFocusRestored: dom.previousFocusRestored,
      });
    }
    for (const caseId of decorativeCaseIds) {
      const matches = observations.images.filter(image => image.caseId === caseId);
      expect(matches, caseId).toHaveLength(1);
      const image = matches[0];
      expect(image.ignored, caseId).toBe(true);
      expect(image.role, caseId).toBe('none');
      expect(image.dom?.programmaticFocusAccepted, caseId).toBe(false);
      expect(image.matchingImageFindings, caseId).toEqual([]);
    }
    const namedMatches = observations.images.filter(image => image.caseId === 'named');
    expect(namedMatches).toHaveLength(1);
    const named = namedMatches[0];
    expect(named.ignored).toBe(false);
    expect(named.role).toBe('image');
    expect(named.computedName).toBe('Account illustration');
    expect(named.dom?.programmaticFocusAccepted).toBe(false);
    expect(named.matchingImageFindings).toEqual([]);

    const regressionPath = testInfo.outputPath('image-presentation-focus-regression.json');
    await writeFile(regressionPath, JSON.stringify({
      status: 'FOCUS_CONFLICT_REGRESSION_PASSED', width,
      observationsSha256: createHash('sha256').update(observationText).digest('hex'),
      checkedFocusCaseIds: focusCaseIds, checkedDecorativeCaseIds: decorativeCaseIds,
      checkedNamedControlCaseId: 'named', focusResults,
      scope: 'Four measured exact-role tabindex focus conflicts require one source-bound manual image finding each. Bare/invalid-tab controls and the measured named control retain their recorded behavior. Previous focus restoration remains observed, not asserted.',
      globalAriaPolicyAcceptance: false, emptyAltFocusPolicyAcceptance: false, roleTokenPolicyAcceptance: false,
      fullWcagOrAaaAcceptance: false, screenReaderSpeechMeasured: false, applyRestoreExercised: false,
    }, null, 2));
    await testInfo.attach('image-presentation-focus-regression', { path: regressionPath, contentType: 'application/json' });

    const measuredFocusIds = [...focusCaseIds, 'presentation-empty-alt-focus', 'none-empty-alt-focus', 'empty-alt-focus-zero', 'empty-alt-focus-negative'];
    const measuredNonfocusIds = ['described', 'empty-description', 'missing-description', 'empty-name', 'current-false', 'current-page', 'img-presentation'];
    const measuredManualIds = [...measuredFocusIds, ...measuredNonfocusIds];
    const measuredExcludedIds = [...decorativeCaseIds, 'named', 'non-global-level', 'whitespace-role', 'presentation-img', 'unknown-presentation'];
    const observationOnlyIds = ['uppercase-presentation', 'abstract-prefix', 'button-prefix', 'image-alias-prefix',
      'graphics-symbol-prefix', 'doc-cover-prefix', 'unknown-img-prefix', 'empty-alt-title-focus',
      'presentation-empty-alt-title-focus', 'empty-alt-described'];
    const partition = [...measuredManualIds, ...measuredExcludedIds, ...observationOnlyIds];
    expect(new Set(partition).size).toBe(matrix.length);
    expect([...partition].sort()).toEqual(matrix.map(item => item.id).sort());
    const policyResults: Array<{
      caseId: string; disposition: 'manual' | 'excluded'; domId: string;
      backendDOMNodeId: number | null; clearViewSourceId: string | null;
      ignored: boolean | null; role: unknown; computedName: unknown;
      programmaticFocusAccepted: boolean; findingIds: string[];
    }> = [];
    for (const caseId of measuredManualIds) {
      const matches = observations.images.filter(image => image.caseId === caseId);
      expect(matches, caseId).toHaveLength(1);
      const image = matches[0], dom = image.dom!;
      const boundNodes = image.rawNodes.filter(node => node !== null && typeof node === 'object'
        && 'backendDOMNodeId' in node && node.backendDOMNodeId === image.backendDOMNodeId);
      expect(boundNodes, caseId).toHaveLength(1);
      expect(boundNodes[0], caseId).toMatchObject({
        backendDOMNodeId: image.backendDOMNodeId, ignored: false,
        role: { value: 'image' }, name: { value: '' },
      });
      expect(image.ignored, caseId).toBe(false);
      expect(image.role, caseId).toBe('image');
      expect(image.computedName, caseId).toBe('');
      expect(dom.programmaticFocusAccepted, caseId).toBe(measuredFocusIds.includes(caseId));
      const currentSourceId = await page.locator(image.selector).getAttribute('data-clearview-id');
      expect(currentSourceId, caseId).toMatch(/^cv-\d+$/);
      expect(currentSourceId, caseId).toBe(dom.clearViewSourceId);
      expect(image.matchingImageFindings, caseId).toHaveLength(1);
      expect(image.matchingImageFindings[0], caseId).toMatchObject({
        ruleId: 'WCAG-1.1.1', clearviewId: currentSourceId, isAutoRepairable: false,
      });
      policyResults.push({ caseId, disposition: 'manual', domId: dom.domId,
        backendDOMNodeId: image.backendDOMNodeId, clearViewSourceId: currentSourceId,
        ignored: image.ignored, role: image.role, computedName: image.computedName,
        programmaticFocusAccepted: dom.programmaticFocusAccepted,
        findingIds: image.matchingImageFindings.map(finding => finding.id) });
    }
    for (const caseId of measuredExcludedIds) {
      const matches = observations.images.filter(image => image.caseId === caseId);
      expect(matches, caseId).toHaveLength(1);
      const image = matches[0], dom = image.dom!;
      const boundNodes = image.rawNodes.filter(node => node !== null && typeof node === 'object'
        && 'backendDOMNodeId' in node && node.backendDOMNodeId === image.backendDOMNodeId);
      expect(boundNodes, caseId).toHaveLength(1);
      const namedControl = caseId === 'named';
      const expectedRole = namedControl ? 'image' : 'none';
      const expectedName = namedControl ? 'Account illustration' : null;
      expect(boundNodes[0], caseId).toMatchObject({ backendDOMNodeId: image.backendDOMNodeId,
        ignored: !namedControl, role: { value: expectedRole } });
      const rawNode = boundNodes[0] as { name?: { value?: unknown } };
      expect(rawNode.name?.value ?? null, caseId).toBe(expectedName);
      expect(image.ignored, caseId).toBe(!namedControl);
      expect(image.role, caseId).toBe(expectedRole);
      expect(image.computedName, caseId).toBe(expectedName);
      expect(dom.programmaticFocusAccepted, caseId).toBe(false);
      expect(image.matchingImageFindings, caseId).toEqual([]);
      policyResults.push({ caseId, disposition: 'excluded', domId: dom.domId,
        backendDOMNodeId: image.backendDOMNodeId, clearViewSourceId: dom.clearViewSourceId,
        ignored: image.ignored, role: image.role, computedName: image.computedName,
        programmaticFocusAccepted: dom.programmaticFocusAccepted, findingIds: [] });
    }
    const policyPath = testInfo.outputPath('image-presentation-policy-regression.json');
    await writeFile(policyPath, JSON.stringify({
      status: 'MEASURED_IMAGE_POLICY_REGRESSION_PASSED', width,
      observationsSha256: createHash('sha256').update(observationText).digest('hex'),
      measuredCaseCount: measuredManualIds.length + measuredExcludedIds.length,
      measuredManualIds, measuredExcludedIds, policyResults,
      observationOnlyIds, observationOnlyCasesAccepted: false,
      scope: 'Only the original 24 measured Chromium cases are asserted: 15 source-bound manual findings and 9 exclusions. The ten new role-catalog/title/empty-alt-description cases remain raw observations requiring review, even when this test passes.',
      completeRoleOrAriaCatalogAcceptance: false, fullWcagOrAaaAcceptance: false,
      screenReaderSpeechMeasured: false, applyRestoreExercised: false,
    }, null, 2));
    await testInfo.attach('image-presentation-policy-regression', { path: policyPath, contentType: 'application/json' });
  });
}
