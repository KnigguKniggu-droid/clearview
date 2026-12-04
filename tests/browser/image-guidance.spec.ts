import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

const privateMarker = 'private-image-guidance-6041';
const title = "Check this image's text alternative";
const cases = [
  { id: 'conflict', role: 'presentation', alt: '', tabindex: '0',
    explanation: 'This image is marked decorative but has focus or accessibility settings that may expose it to assistive technology. ClearView did not find a supported text alternative; its purpose needs human review.',
    action: 'The site author should check whether the image needs a meaningful text alternative or an unnecessary focus setting should be removed. No automatic change is offered.' },
  { id: 'missing-alt', role: null, alt: null, tabindex: null,
    explanation: 'ClearView did not find a supported text alternative. The image’s purpose requires human review.',
    action: 'The site author should provide a meaningful text alternative or mark the image decorative.' },
] as const;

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
    const fixture = root.querySelector('#image-guidance-fixture');
    return { fixtureMarkup: fixture?.outerHTML ?? null,
      images: Array.from(root.querySelectorAll<HTMLImageElement>('[data-image-guidance-case]')).map(image => ({
        caseId: image.dataset.imageGuidanceCase!, domId: image.id, tag: image.tagName,
        attributes: Object.fromEntries(Array.from(image.attributes).map(attribute => [attribute.name, attribute.value])),
        role: image.getAttribute('role'), alt: image.getAttribute('alt'), tabindex: image.getAttribute('tabindex'),
        clearViewSourceId: image.getAttribute('data-clearview-id'), styleAttribute: image.getAttribute('style'),
        outline: image.style.getPropertyValue('outline'), outlinePriority: image.style.getPropertyPriority('outline'),
        outlineOffset: image.style.getPropertyValue('outline-offset'),
      })),
      selectedOptions: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
        .map(input => ({ id: input.id, checked: input.checked,
          attributes: Object.fromEntries(Array.from(input.attributes).map(attribute => [attribute.name, attribute.value])) })),
    };
  });
}

async function sourceBindings(cdp: CDPSession) {
  const root = (await cdp.send('DOM.getDocument')).root.nodeId;
  const bindings: { caseId: string; selector: string; nodeIds: number[]; backendDOMNodeId: number | null; error: string | null }[] = [];
  for (const item of cases) {
    const selector = `#image-guidance-${item.id}`;
    let nodeIds: number[] = [], backendDOMNodeId: number | null = null, error: string | null = null;
    try {
      nodeIds = (await cdp.send('DOM.querySelectorAll', { nodeId: root, selector })).nodeIds;
      if (nodeIds.length === 1) backendDOMNodeId = (await cdp.send('DOM.describeNode', { nodeId: nodeIds[0] })).node.backendNodeId;
    } catch (caught) { error = String(caught).slice(0, 1000); }
    bindings.push({ caseId: item.id, selector, nodeIds, backendDOMNodeId, error });
  }
  return bindings;
}

function bindingIdentity(bindings: Awaited<ReturnType<typeof sourceBindings>>) {
  // Frontend CDP node IDs are recorded, but backend IDs bind the actual nodes across captures.
  return bindings.map(({ caseId, selector, backendDOMNodeId, error, nodeIds }) => ({
    caseId, selector, backendDOMNodeId, error, selectorMatchCount: nodeIds.length,
  }));
}

async function geometry(page: Page, selector: string) {
  return page.locator(selector).evaluate(target => {
    const rect = target.getBoundingClientRect(), clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    for (let parent = target.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const style = getComputedStyle(parent), bounds = parent.getBoundingClientRect();
      if (/^(auto|scroll|hidden|clip)$/.test(style.overflowX)) {
        clip.left = Math.max(clip.left, bounds.left + parent.clientLeft);
        clip.right = Math.min(clip.right, bounds.left + parent.clientLeft + parent.clientWidth);
      }
      if (/^(auto|scroll|hidden|clip)$/.test(style.overflowY)) {
        clip.top = Math.max(clip.top, bounds.top + parent.clientTop);
        clip.bottom = Math.min(clip.bottom, bounds.top + parent.clientTop + parent.clientHeight);
      }
    }
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return { rect: rect.toJSON(), clip, viewport: { width: innerWidth, height: innerHeight },
      centerHitIsSource: hit === target,
      visible: rect.width > 0 && rect.height > 0 && rect.left >= clip.left - 1 && rect.right <= clip.right + 1
        && rect.top >= clip.top - 1 && rect.bottom <= clip.bottom + 1 };
  });
}

async function locateOnce(page: Page, cdp: CDPSession, id: string, sourceId: string) {
  const selector = `#image-guidance-${id}`, findingId = `WCAG-1.1.1-${sourceId}`;
  const opener = page.locator(`[data-finding-id="${findingId}"]`).getByRole('button', { name: `Find on Page: ${title}`, exact: true });
  const before = await sourceState(page);
  await page.locator(selector).evaluate(target => {
    const events: { oldStyle: string | null; style: string | null; outline: string; priority: string; offset: string;
      outlineStyle: string; outlineWidth: string; outlineColor: string }[] = [];
    const observer = new MutationObserver(records => {
      const element = target as HTMLElement;
      for (const record of records) if (events.length < 16) events.push({ oldStyle: record.oldValue,
        style: target.getAttribute('style'), outline: element.style.getPropertyValue('outline'),
        priority: element.style.getPropertyPriority('outline'), offset: element.style.getPropertyValue('outline-offset'),
        outlineStyle: element.style.outlineStyle, outlineWidth: element.style.outlineWidth, outlineColor: element.style.outlineColor });
    });
    observer.observe(target, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
    Reflect.set(window, '__imageGuidanceLocate', { events, observer });
  });
  await opener.click();
  let highlightWaitError: string | null = null, cleanupWaitError: string | null = null;
  try {
    await page.waitForFunction(() => Reflect.get(window, '__imageGuidanceLocate').events
      .some((event: { outline: string; priority: string; offset: string }) => event.outline !== '' && event.priority === 'important' && event.offset === '4px'),
    undefined, { timeout: 2500 });
  } catch (error) { highlightWaitError = String(error).slice(0, 1000); }
  const during = await sourceState(page), notice = await page.locator('#clearview-session-notice').textContent();
  const selection = await page.locator('.source-selection').textContent();
  const originalStyle = before.images.find(image => image.caseId === id)!.styleAttribute;
  try {
    await page.waitForFunction(({ selector, originalStyle }) => document.querySelector(selector)?.getAttribute('style') === originalStyle,
      { selector, originalStyle }, { timeout: 4000 });
  } catch (error) { cleanupWaitError = String(error).slice(0, 1000); }
  const afterCleanup = await sourceState(page), sourceGeometry = await geometry(page, selector);
  const bindingsAfterCleanup = await sourceBindings(cdp);
  const styleEvents = await page.evaluate(() => {
    const captured = Reflect.get(window, '__imageGuidanceLocate');
    captured.observer.disconnect();
    return captured.events as { oldStyle: string | null; style: string | null; outline: string; priority: string; offset: string;
      outlineStyle: string; outlineWidth: string; outlineColor: string }[];
  });
  await page.getByRole('button', { name: 'Back to the finding I opened', exact: true }).click();
  const openerFocused = await opener.evaluate(button => document.activeElement === button);
  return { caseId: id, selector, sourceId, findingId, before, during, notice, selection,
    highlightWaitError, cleanupWaitError, styleEvents, afterCleanup, sourceGeometry, bindingsAfterCleanup,
    openerFocused, afterReturn: await sourceState(page) };
}

async function headingLayout(page: Page, findingId: string) {
  return page.locator(`[data-finding-id="${findingId}"]`).evaluate(card => {
    const heading = card.querySelector('h4')!, title = card.querySelector('.finding-title')!;
    const range = document.createRange(); range.selectNodeContents(heading);
    const style = getComputedStyle(heading);
    const clippingAncestors = [];
    for (let parent = heading.parentElement; parent; parent = parent.parentElement) {
      const computed = getComputedStyle(parent);
      if (/(auto|scroll|hidden|clip)/.test(computed.overflowX + ' ' + computed.overflowY)) {
        clippingAncestors.push({ tag: parent.tagName, className: parent.className,
          rect: parent.getBoundingClientRect().toJSON(), overflowX: computed.overflowX, overflowY: computed.overflowY });
      }
    }
    return { cardRect: card.getBoundingClientRect().toJSON(), titleRect: title.getBoundingClientRect().toJSON(),
      headingRect: heading.getBoundingClientRect().toJSON(),
      lineRects: Array.from(range.getClientRects()).filter(rect => rect.width > 0).map(rect => rect.toJSON()),
      font: style.font, overflowWrap: style.overflowWrap, minWidth: style.minWidth, whiteSpace: style.whiteSpace,
      clippingAncestors, fontStatus: document.fonts.status,
      viewport: { width: innerWidth, height: innerHeight, documentScrollWidth: document.documentElement.scrollWidth } };
  });
}

for (const width of [320, 1440]) {
  test(`manual image guidance keeps its conditional action and source at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await page.getByTestId('receipt-monthly').waitFor({ state: 'visible' });
    const baseline = await exportedReport(page), baselineState = await sourceState(page);
    await page.getByTestId('portal-root').evaluate((root, matrix) => {
      const section = document.createElement('section'); section.id = 'image-guidance-fixture';
      section.style.cssText = 'display:grid;gap:16px;padding:16px;background:#fff;color:#111827';
      const secret = document.createElement('input'); secret.type = 'hidden'; secret.value = 'private-image-guidance-6041'; section.append(secret);
      for (const item of matrix) {
        const image = document.createElement('img'); image.id = `image-guidance-${item.id}`;
        image.dataset.imageGuidanceCase = item.id; image.width = 80; image.height = 64;
        image.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="64"><rect width="80" height="64" fill="#dbeafe"/><circle cx="40" cy="32" r="18" fill="#0f4c81"/></svg>');
        if (item.role !== null) image.setAttribute('role', item.role);
        if (item.alt !== null) image.setAttribute('alt', item.alt);
        if (item.tabindex !== null) image.setAttribute('tabindex', item.tabindex);
        section.append(image);
      }
      root.append(section);
      const inputEvents: string[] = []; Reflect.set(window, '__imageGuidanceInputEvents', inputEvents);
      for (const event of ['input', 'change', 'submit']) root.addEventListener(event, observed => inputEvents.push(observed.type));
    }, cases);
    const beforeScan = await sourceState(page);
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const scanned = await exportedReport(page), afterScan = await sourceState(page);
    const cdp = await page.context().newCDPSession(page);
    try {
      const bindings = await sourceBindings(cdp);
      const observationsSha256 = await saveJson(testInfo, 'image-guidance-observations', {
        status: 'IMAGE_GUIDANCE_OBSERVATIONS_NOT_ACCEPTANCE', width, baseline, baselineState, beforeScan, scanned, afterScan, bindings,
        scope: 'Two controlled IMG sources. DOM/backend bindings do not measure AX or screen-reader speech. No repair or fixture activation is requested.',
      });
      expect(afterScan.images).toHaveLength(2);
      expect(new Set(bindings.map(binding => binding.backendDOMNodeId)).size).toBe(2);
      const findingIds: string[] = [], sourceIds: string[] = [];
      for (const item of cases) {
        const image = afterScan.images.find(image => image.caseId === item.id)!;
        const original = beforeScan.images.find(image => image.caseId === item.id)!;
        const binding = bindings.find(binding => binding.caseId === item.id)!;
        expect(binding.error).toBeNull(); expect(binding.nodeIds).toHaveLength(1); expect(binding.backendDOMNodeId).not.toBeNull();
        expect(image.clearViewSourceId).toMatch(/^cv-\d+$/);
        expect(image.attributes).toEqual({ ...original.attributes, 'data-clearview-id': image.clearViewSourceId });
        expect(image).toMatchObject({ role: item.role, alt: item.alt, tabindex: item.tabindex, styleAttribute: null });
        const findings = scanned.parsed.report.findings.filter(finding => finding.clearviewId === image.clearViewSourceId && finding.ruleId === 'WCAG-1.1.1');
        expect(findings).toHaveLength(1);
        expect(findings[0]).toMatchObject({ id: `WCAG-1.1.1-${image.clearViewSourceId}`, title,
          plainLanguageExplanation: item.explanation, recommendedAction: item.action, evidenceText: 'img', isAutoRepairable: false });
        expect(scanned.parsed.report.findings.filter(finding => finding.clearviewId === image.clearViewSourceId && finding.isAutoRepairable)).toEqual([]);
        findingIds.push(findings[0].id); sourceIds.push(image.clearViewSourceId!);
      }
      expect(new Set(sourceIds).size).toBe(2);
      await page.getByRole('button', { name: 'Reading & controls', exact: true }).click();
      const batches = Math.ceil(scanned.parsed.report.findings.filter(finding => finding.category === 'accessibility').length / 10);
      if (batches > 3) throw new Error('Controlled image-guidance probe exceeded its three findings batches.');
      for (let batch = 1; batch < batches; batch++) await page.locator('.findings-more').click();
      const renderedCards = [];
      for (const findingId of findingIds) {
        const card = page.locator(`[data-finding-id="${findingId}"]`); await card.waitFor({ state: 'visible' });
        renderedCards.push(await card.evaluate(element => ({ findingId: element.getAttribute('data-finding-id'),
          heading: element.querySelector('h4')?.textContent, paragraphs: Array.from(element.querySelectorAll('.finding-body > p')).map(p => p.textContent),
          locateLabel: element.querySelector('.show-source')?.getAttribute('aria-label'),
          locateSourceId: element.querySelector('.show-source')?.getAttribute('data-cv-source'),
          context: element.querySelector('.finding-context')?.textContent ?? null,
          quotedEvidence: element.querySelector('blockquote')?.textContent ?? null,
          evidenceTag: element.querySelector('.finding-evidence')?.tagName ?? null, markup: element.outerHTML })));
      }
      await page.getByTestId('safe-toggle').click();
      const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' }); await dialog.waitFor({ state: 'visible' });
      const reviewChoices = await dialog.locator('.repair-choice').evaluateAll(rows => rows.map(row => ({
        rule: row.querySelector('.rule-details code')?.textContent, evidence: row.querySelector('.repair-evidence')?.textContent,
        selected: row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked,
      })));
      const reviewState = await sourceState(page);
      await dialog.getByRole('button', { name: 'Close repair review', exact: true }).click(); await dialog.waitFor({ state: 'hidden' });
      const afterReview = await sourceState(page), reviewed = await exportedReport(page);
      const reviewSha256 = await saveJson(testInfo, 'image-guidance-review', {
        status: 'IMAGE_GUIDANCE_CARD_AND_REVIEW_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256,
        renderedCards, reviewChoices, reviewState, afterReview, reviewed,
      });
      for (const item of cases) {
        const sourceId = afterScan.images.find(image => image.caseId === item.id)!.clearViewSourceId!;
        const findingId = `WCAG-1.1.1-${sourceId}`, captured = renderedCards.filter(card => card.findingId === findingId);
        expect(captured).toHaveLength(1);
        expect(captured[0]).toMatchObject({ heading: title, paragraphs: [item.explanation, item.action],
          locateLabel: `Find on Page: ${title}`, locateSourceId: sourceId, context: 'Image on this page', quotedEvidence: null, evidenceTag: 'DIV' });
        const card = page.locator(`[data-finding-id="${findingId}"]`);
        await expect(card.getByRole('heading', { name: title, exact: true })).toBeVisible();
        await expect(card.getByText(item.action, { exact: true })).toBeVisible();
        await expect(card.getByRole('button', { name: `Find on Page: ${title}`, exact: true })).toHaveAttribute('data-cv-source', sourceId);
        expect(reviewed.parsed.report.findings.find(finding => finding.id === findingId)).toMatchObject({
          title, plainLanguageExplanation: item.explanation, recommendedAction: item.action, evidenceText: 'img', isAutoRepairable: false });
      }
      expect(reviewState).toEqual(afterScan); expect(afterReview).toEqual(afterScan);
      const expectedChoices = scanned.parsed.report.findings.filter(finding => finding.isAutoRepairable).map(finding => ({
        rule: finding.ruleId, evidence: finding.evidenceText || 'Unnamed page control', selected: finding.ruleId !== 'DP-001',
      }));
      expect(reviewChoices.map(choice => JSON.stringify(choice)).sort()).toEqual(expectedChoices.map(choice => JSON.stringify(choice)).sort());
      expect(reviewChoices.filter(choice => choice.rule === 'WCAG-1.1.1')).toEqual([]);
      expect(reviewChoices.filter(choice => choice.rule === 'DP-001')).toEqual([expect.objectContaining({ selected: false })]);

      const locateRecords = [];
      for (const item of cases) locateRecords.push(await locateOnce(page, cdp, item.id,
        afterScan.images.find(image => image.caseId === item.id)!.clearViewSourceId!));
      const located = await exportedReport(page);
      const inputEvents = await page.evaluate(() => Reflect.get(window, '__imageGuidanceInputEvents') as string[]);
      const locateSha256 = await saveJson(testInfo, 'image-guidance-locate', {
        status: 'IMAGE_GUIDANCE_LOCATE_OBSERVATIONS_NOT_ACCEPTANCE', width, observationsSha256, reviewSha256,
        locateRecords, located, inputEvents,
        expectedTransientScope: 'The real Locate implementation temporarily writes inline outline and outline-offset. Raw attributes and style mutations are retained. No style attribute is normalized or removed by this test.',
      });
      for (const record of locateRecords) {
        expect(record.highlightWaitError).toBeNull(); expect(record.cleanupWaitError).toBeNull();
        expect(record.styleEvents.length).toBeGreaterThan(0); expect(record.styleEvents.length).toBeLessThan(16);
        expect(record.styleEvents.some(event => event.outlineStyle === 'solid' && event.outlineWidth === '3px' && event.outlineColor === 'rgb(239, 68, 68)'
          && event.priority === 'important' && event.offset === '4px')).toBe(true);
        expect(record.notice).toContain('Matching source found.');
        expect(record.sourceGeometry.visible).toBe(true); expect(record.sourceGeometry.centerHitIsSource).toBe(true);
        expect(record.before).toEqual(afterScan); expect(record.afterCleanup).toEqual(afterScan); expect(record.afterReturn).toEqual(afterScan);
        expect(bindingIdentity(record.bindingsAfterCleanup)).toEqual(bindingIdentity(bindings)); expect(record.openerFocused).toBe(true);
        for (const image of record.during.images) {
          const original = afterScan.images.find(original => original.caseId === image.caseId)!;
          expect({ role: image.role, alt: image.alt, tabindex: image.tabindex, clearViewSourceId: image.clearViewSourceId })
            .toEqual({ role: original.role, alt: original.alt, tabindex: original.tabindex, clearViewSourceId: original.clearViewSourceId });
        }
        expect(record.during.selectedOptions).toEqual(baselineState.selectedOptions);
      }
      expect(inputEvents).toEqual([]);
      expect(baselineState.selectedOptions).toHaveLength(1); expect(baselineState.selectedOptions[0].checked).toBe(true);
      for (const exported of [baseline, scanned, reviewed, located]) {
        expect(exported.parsed.report.financialCommitments).toEqual(baseline.parsed.report.financialCommitments);
        expect(exported.parsed.report.summary.totalImmediateDue).toBe(334);
        expect(exported.parsed.report.summary.totalRecurringMonthly).toBe(29.99);
        expect(exported.parsed.report.safeModeActive).toBe(false); expect(exported.parsed.report.repairSummary.nodes).toBe(0);
        expect(exported.containsPrivateMarker).toBe(false);
      }
      await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
      await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
      const conflictSourceId = afterScan.images.find(image => image.caseId === 'conflict')!.clearViewSourceId!;
      const conflictFindingId = `WCAG-1.1.1-${conflictSourceId}`;
      const beforeCapture = await sourceState(page), filename = 'image-guidance-conflict.png', path = testInfo.outputPath(filename);
      const png = await page.locator(`[data-finding-id="${conflictFindingId}"]`).screenshot({ path, type: 'png', caret: 'initial', animations: 'disabled' });
      await testInfo.attach('image-guidance-conflict-card', { path, contentType: 'image/png' });
      const layout = await headingLayout(page, conflictFindingId);
      const viewportFilename = 'image-guidance-viewport.png', viewportPath = testInfo.outputPath(viewportFilename);
      const viewportPng = await page.screenshot({ path: viewportPath, type: 'png', fullPage: false, caret: 'initial', animations: 'disabled' });
      await testInfo.attach('image-guidance-viewport', { path: viewportPath, contentType: 'image/png' });
      const viewportEvidence = { filename: viewportFilename, bytes: viewportPng.byteLength,
        sha256: createHash('sha256').update(viewportPng).digest('hex'),
        width: viewportPng.byteLength >= 24 ? viewportPng.readUInt32BE(16) : null,
        height: viewportPng.byteLength >= 24 ? viewportPng.readUInt32BE(20) : null,
        findingId: conflictFindingId, clearViewSourceId: conflictSourceId,
        caret: 'initial', animations: 'disabled', fullPage: false, visualReviewAccepted: false };
      const afterCapture = await sourceState(page), bindingsAfterCapture = await sourceBindings(cdp);
      const visualEvidence = { filename, bytes: png.byteLength, sha256: createHash('sha256').update(png).digest('hex'),
        width: png.byteLength >= 24 ? png.readUInt32BE(16) : null, height: png.byteLength >= 24 ? png.readUInt32BE(20) : null,
        caseId: 'conflict', findingId: conflictFindingId, clearViewSourceId: conflictSourceId,
        backendDOMNodeId: bindings.find(binding => binding.caseId === 'conflict')!.backendDOMNodeId,
        caret: 'initial', animations: 'disabled', visualReviewAccepted: false };
      const visualSha256 = await saveJson(testInfo, 'image-guidance-visual', {
        status: 'IMAGE_GUIDANCE_VISUAL_CAPTURE_NOT_ACCEPTANCE', width, observationsSha256, reviewSha256, locateSha256,
        visualEvidence, viewportEvidence, layout, beforeCapture, afterCapture, bindingsAfterCapture,
      });
      expect(png.byteLength).toBeGreaterThanOrEqual(24);
      expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(png.toString('ascii', 12, 16)).toBe('IHDR');
      expect(visualEvidence.width).toBeGreaterThan(0); expect(visualEvidence.height).toBeGreaterThan(0);
      expect(viewportPng.byteLength).toBeGreaterThanOrEqual(24);
      expect(viewportPng.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(viewportPng.toString('ascii', 12, 16)).toBe('IHDR');
      expect(viewportEvidence.width).toBe(width); expect(viewportEvidence.height).toBe(1000);
      expect(layout.fontStatus).toBe('loaded');
      expect(layout.headingRect.left).toBeGreaterThanOrEqual(layout.cardRect.left - 1);
      expect(layout.headingRect.right).toBeLessThanOrEqual(layout.cardRect.right + 1);
      expect(layout.lineRects.length).toBeGreaterThan(0);
      for (const line of layout.lineRects) {
        expect(line.left).toBeGreaterThanOrEqual(layout.headingRect.left - 1);
        expect(line.right).toBeLessThanOrEqual(layout.headingRect.right + 1);
      }
      expect(beforeCapture).toEqual(afterScan); expect(afterCapture).toEqual(beforeCapture);
      expect(bindingIdentity(bindingsAfterCapture)).toEqual(bindingIdentity(bindings));
      await saveJson(testInfo, 'image-guidance-regression', {
        status: 'IMAGE_GUIDANCE_REGRESSION_PASSED', width, observationsSha256, reviewSha256, locateSha256, visualSha256,
        caseIds: cases.map(item => item.id), findingIds, sourceIds, visualEvidence, viewportEvidence, layout,
        exactConditionalGuidanceRenderedAndExported: true, sourceBoundLocateNames: true, actualSourceHighlightObserved: true,
        exactSourceStateRestoredAfterLocate: true, sourceIdentityUnchangedAfterCapture: true,
        financialOptInUnchecked: true, financialStateUnchanged: true, privateMarkerAbsentFromExports: true,
        manualImagesAbsentFromRepairChoices: true, inputChangeSubmitEvents: inputEvents,
        applyRestoreExercised: false, screenReaderSpeechMeasured: false, sequentialKeyboardTabOrderMeasured: false,
        nativeOwnerChromeAcceptance: false, fullWcagOrAaaAcceptance: false,
        scope: 'Two controlled manual IMG findings and their web guidance/Locate paths only. No image purpose, native assistive-technology behavior, or visual acceptance is inferred.',
      });
    } finally { await cdp.detach(); }
  });
}
