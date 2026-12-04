import { expect, test, type CDPSession, type Page, type TestInfo } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

const privateMarker = 'private-contrast-indent-2097';
const cases = [
  { id: 'gov', parts: ['Search GOV.UK'], width: 50, height: 50, indent: '-5000px', whiteSpace: 'nowrap', kind: 'single', name: 'Search GOV.UK' },
  { id: 'visible', parts: ['Visible search label'], width: 200, height: 50, indent: '0px', whiteSpace: 'nowrap', kind: 'single', name: 'Visible search label' },
  { id: 'partial', parts: ['Partly visible search label'], width: 200, height: 50, indent: '-24px', whiteSpace: 'nowrap', kind: 'single', name: 'Partly visible search label' },
  { id: 'wrapped', parts: ['Wrapped search words remain on later visible lines.'], width: 90, height: 108, indent: '-20px', whiteSpace: 'normal', kind: 'single', name: 'Wrapped search words remain on later visible lines.' },
  { id: 'newline', parts: ['Hidden first line\nVisible second line'], width: 200, height: 70, indent: '-5000px', whiteSpace: 'pre-line', kind: 'newline', name: 'Hidden first line Visible second line' },
  { id: 'break', parts: ['Hidden first line', 'Visible after break'], width: 200, height: 70, indent: '-5000px', whiteSpace: 'normal', kind: 'br', name: 'Hidden first line Visible after break' },
] as const;
const phases = ['baseline', 'revealed', 're-hidden'] as const;
const limits = { cases: 6, phases: 3, directTextNodes: 8, fragmentsPerTextNode: 64, axNodesPerCase: 32,
  ancestry: 64, viewportMaxHeight: 4096,
  jsonBytesPerRecord: 2 * 1024 * 1024, jsonBytesPerTest: 8 * 1024 * 1024, jsonRecordsPerTest: 4,
  jsonFailureSummaryBytes: 4096, exportJsonBytes: 1024 * 1024,
  pngBytesPerCapture: 1024 * 1024, pngBytesPerTest: 3 * 1024 * 1024 };
const jsonUsage = new WeakMap<TestInfo, { bytes: number; records: number }>();

async function saveJson(testInfo: TestInfo, name: string, value: unknown) {
  const text = JSON.stringify(value), bytes = Buffer.byteLength(text), path = testInfo.outputPath(`${name}.json`);
  const used = jsonUsage.get(testInfo) ?? { bytes: 0, records: 0 };
  // Keep a small failure receipt inside the aggregate budget, even when a raw record cannot be retained.
  if (bytes > limits.jsonBytesPerRecord || used.bytes + bytes > limits.jsonBytesPerTest - limits.jsonFailureSummaryBytes
    || used.records >= limits.jsonRecordsPerTest) {
    const summary = JSON.stringify({ status: 'EVIDENCE_SIZE_LIMIT_EXCEEDED_NOT_ACCEPTED', record: name.slice(0, 128),
      attemptedBytes: bytes, attemptedSha256: createHash('sha256').update(text).digest('hex'),
      retainedBytes: used.bytes, retainedRecords: used.records, recordLimit: limits.jsonBytesPerRecord,
      aggregateLimit: limits.jsonBytesPerTest, recordCountLimit: limits.jsonRecordsPerTest,
      reservedFailureBytes: limits.jsonFailureSummaryBytes, attemptedRecordWritten: false, acceptance: false });
    if (Buffer.byteLength(summary) > limits.jsonFailureSummaryBytes) throw new Error('JSON evidence limit exceeded; failure summary exceeded its own cap.');
    const summaryPath = testInfo.outputPath(`${name}-size-limit.json`);
    await writeFile(summaryPath, summary, { flag: 'wx' });
    await testInfo.attach(`${name}-size-limit`, { path: summaryPath, contentType: 'application/json' });
    throw new Error(`JSON evidence exceeded its explicit cap: ${name}, ${bytes} bytes; retained ${used.bytes} bytes in ${used.records} records. No acceptance receipt was created.`);
  }
  await writeFile(path, text);
  jsonUsage.set(testInfo, { bytes: used.bytes + bytes, records: used.records + 1 });
  await testInfo.attach(name, { path, contentType: 'application/json' });
  return { filename: `${name}.json`, bytes, sha256: createHash('sha256').update(text).digest('hex') };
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
  if (Buffer.byteLength(raw) > limits.exportJsonBytes) throw new Error('Export exceeded its evidence cap.');
  return { parsed: parseAuditExport(raw), sha256: createHash('sha256').update(raw).digest('hex'), containsPrivateMarker: raw.includes(privateMarker) };
}

async function sourceState(page: Page) {
  return page.getByTestId('portal-root').evaluate(root => {
    const fixture = root.querySelector<HTMLElement>('#contrast-indent-fixture');
    const clone = fixture?.cloneNode(true) as HTMLElement | undefined;
    const portalClone = root.cloneNode(true) as HTMLElement;
    // Retain exact markup too. Only analyzer-owned source-ID metadata is excluded from this authored-markup comparison.
    if (clone) for (const node of [clone, ...Array.from(clone.querySelectorAll('*'))]) node.removeAttribute('data-clearview-id');
    for (const node of [portalClone, ...Array.from(portalClone.querySelectorAll('*'))]) node.removeAttribute('data-clearview-id');
    const saved = Reflect.get(window, '__contrastIndentNodes') as { root: Element; controls: Element[]; choices: Element[] } | undefined;
    const events = Reflect.get(window, '__contrastIndentEvents') as { events: { type: string; target: string | null }[]; overflow: boolean } | undefined;
    return {
      fixtureMarkup: fixture?.outerHTML ?? null, authoredMarkup: clone?.outerHTML ?? null,
      portalMarkup: root.outerHTML, authoredPortalMarkup: portalClone.outerHTML,
      samePortalNode: saved ? saved.root === root : null,
      controls: Array.from(root.querySelectorAll<HTMLElement>('[data-contrast-indent-case]')).map((element, index) => ({
        caseId: element.dataset.contrastIndentCase!, tag: element.tagName, domId: element.id,
        sameNode: saved ? saved.controls[index] === element : null,
        attributes: Object.fromEntries(Array.from(element.attributes).map(attribute => [attribute.name, attribute.value])),
        styleAttribute: element.getAttribute('style'), sourceId: element.getAttribute('data-clearview-id'),
      })),
      selectedOptions: Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).map((input, index) => ({
        id: input.id, checked: input.checked, sameNode: saved ? saved.choices[index] === input : null,
        attributes: Object.fromEntries(Array.from(input.attributes).map(attribute => [attribute.name, attribute.value])),
      })),
      sourceEvents: events?.events ?? [], sourceEventOverflow: events?.overflow ?? false,
    };
  });
}

async function scrollState(page: Page) {
  return page.getByTestId('portal-root').evaluate((root, cap) => {
    const chain = [];
    let node: HTMLElement | null = root.querySelector<HTMLElement>('#contrast-indent-fixture') ?? root as HTMLElement;
    while (node && chain.length < cap) {
      chain.push({ tag: node.tagName, id: node.id, className: node.className,
        scrollLeft: node.scrollLeft, scrollTop: node.scrollTop, scrollWidth: node.scrollWidth, scrollHeight: node.scrollHeight,
        clientWidth: node.clientWidth, clientHeight: node.clientHeight });
      node = node.parentElement;
    }
    return { windowX: scrollX, windowY: scrollY, chain, truncated: node !== null };
  }, limits.ancestry);
}

async function geometry(page: Page, selector: string) {
  return page.locator(selector).evaluate((target, caps) => {
    const element = target as HTMLElement, style = getComputedStyle(element), bounds = element.getBoundingClientRect();
    const clip = { left: bounds.left + element.clientLeft, top: bounds.top + element.clientTop,
      right: bounds.left + element.clientLeft + element.clientWidth, bottom: bounds.top + element.clientTop + element.clientHeight };
    const textNodes = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE);
    const directText = textNodes.slice(0, caps.directTextNodes).map((node, index) => {
      const range = document.createRange(); range.selectNodeContents(node);
      const raw = Array.from(range.getClientRects());
      return { index, text: node.textContent, hasNonWhitespace: /\S/.test(node.textContent ?? ''), fragmentCount: raw.length,
        fragmentsTruncated: raw.length > caps.fragmentsPerTextNode,
        fragments: raw.slice(0, caps.fragmentsPerTextNode).map(rect => {
          const rawRect = { x: rect.x, y: rect.y, top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height };
          const nonFiniteFields = Object.entries(rawRect).filter(([, value]) => !Number.isFinite(value)).map(([field, value]) => ({ field, value: String(value) }));
          const finite = nonFiniteFields.length === 0, positive = finite && rect.width > 0 && rect.height > 0;
          return { ...rawRect, finite, nonFiniteFields, positive,
            intersectsClip: positive && Math.min(rect.right, clip.right) > Math.max(rect.left, clip.left)
              && Math.min(rect.bottom, clip.bottom) > Math.max(rect.top, clip.top) } as {
                x: number; y: number; top: number; right: number; bottom: number; left: number; width: number; height: number;
                finite: boolean; nonFiniteFields: { field: string; value: string }[]; positive: boolean; intersectsClip: boolean;
              };
        }) };
    });
    const ancestry = [];
    let ancestor: HTMLElement | null = element;
    while (ancestor && ancestry.length < caps.ancestry) {
      const ancestorStyle = getComputedStyle(ancestor);
      ancestry.push({ tag: ancestor.tagName, id: ancestor.id, className: ancestor.className,
        scrollLeft: ancestor.scrollLeft, scrollTop: ancestor.scrollTop, rect: ancestor.getBoundingClientRect().toJSON(),
        clientWidth: ancestor.clientWidth, clientHeight: ancestor.clientHeight,
        computed: { overflowX: ancestorStyle.overflowX, overflowY: ancestorStyle.overflowY,
          transform: ancestorStyle.transform, rotate: ancestorStyle.rotate, scale: ancestorStyle.scale, translate: ancestorStyle.translate,
          perspective: ancestorStyle.perspective, filter: ancestorStyle.filter, backdropFilter: ancestorStyle.backdropFilter,
          clip: ancestorStyle.clip, clipPath: ancestorStyle.clipPath, maskImage: ancestorStyle.maskImage,
          textShadow: ancestorStyle.textShadow, fontStyle: ancestorStyle.fontStyle, zoom: ancestorStyle.getPropertyValue('zoom'),
          textStrokeWidth: ancestorStyle.getPropertyValue('-webkit-text-stroke-width'), contain: ancestorStyle.contain,
          willChange: ancestorStyle.willChange, contentVisibility: ancestorStyle.contentVisibility,
          direction: ancestorStyle.direction, writingMode: ancestorStyle.writingMode },
      });
      ancestor = ancestor.parentElement;
    }
    const svg = element.querySelector('svg');
    return { selector: `#${element.id}`, sourceId: element.getAttribute('data-clearview-id'), markup: element.outerHTML,
      rect: bounds.toJSON(), clip, directTextNodeCount: textNodes.length, directTextNodesTruncated: textNodes.length > caps.directTextNodes, directText,
      computed: { display: style.display, position: style.position, fontSize: style.fontSize, fontWeight: style.fontWeight,
        lineHeight: style.lineHeight, textAlign: style.textAlign, textIndent: style.textIndent, whiteSpace: style.whiteSpace,
        overflowX: style.overflowX, overflowY: style.overflowY, color: style.color, backgroundColor: style.backgroundColor,
        direction: style.direction, writingMode: style.writingMode, transform: style.transform, clip: style.clip, clipPath: style.clipPath },
      svg: svg ? { markup: svg.outerHTML, rect: svg.getBoundingClientRect().toJSON(), ariaHidden: svg.getAttribute('aria-hidden'),
        focusable: svg.getAttribute('focusable'), color: getComputedStyle(svg).color } : null,
      ancestry, ancestryTruncated: ancestor !== null,
      viewport: { width: innerWidth, height: innerHeight, scrollX, scrollY },
      scope: 'Intersections use this controlled owner overflow box, not the viewport. Zero-area/whitespace fragments are retained and excluded from positive-text assertions.',
    };
  }, limits);
}

async function matrixGeometry(page: Page) {
  const controls = [];
  for (const item of cases) controls.push({ caseId: item.id, geometry: await geometry(page, `#contrast-indent-${item.id}`) });
  return controls;
}

async function observeTarget(page: Page, cdp: CDPSession, documentNodeId: number, id: string) {
  const selector = `#contrast-indent-${id}`;
  let nodeIds: number[] = [], backendDOMNodeId: number | null = null, rawAXNodes: unknown[] = [], axNodeCount = 0;
  let geometryRecord: Awaited<ReturnType<typeof geometry>> | null = null, collectionError: string | null = null;
  try {
    nodeIds = (await cdp.send('DOM.querySelectorAll', { nodeId: documentNodeId, selector })).nodeIds;
    if (nodeIds.length === 1) {
      backendDOMNodeId = (await cdp.send('DOM.describeNode', { nodeId: nodeIds[0] })).node.backendNodeId;
      const nodes = (await cdp.send('Accessibility.getPartialAXTree', { nodeId: nodeIds[0], fetchRelatives: false })).nodes;
      axNodeCount = nodes.length; rawAXNodes = nodes.slice(0, limits.axNodesPerCase);
      geometryRecord = await geometry(page, selector);
    }
  } catch (error) { collectionError = String(error).slice(0, 1000); }
  return { caseId: id, selector, nodeIds, backendDOMNodeId, rawAXNodes, axNodeCount,
    axNodesTruncated: axNodeCount > limits.axNodesPerCase, geometry: geometryRecord, collectionError };
}

async function reviewOnly(page: Page) {
  const opener = page.getByTestId('safe-toggle');
  const beforeScroll = await scrollState(page), beforeGeometry = await matrixGeometry(page);
  const openerBefore = await opener.evaluate(element => ({ rect: element.getBoundingClientRect().toJSON(),
    inViewport: element.getBoundingClientRect().top >= 0 && element.getBoundingClientRect().bottom <= innerHeight }));
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Choose what ClearView changes.' }); await dialog.waitFor({ state: 'visible' });
  const choices = await dialog.locator('.repair-choice').evaluateAll(rows => rows.map(row => ({
    rule: row.querySelector('.rule-details code')?.textContent,
    evidence: row.querySelector('.repair-evidence')?.textContent,
    selected: row.querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked,
  })));
  const during = await sourceState(page), duringScroll = await scrollState(page), duringGeometry = await matrixGeometry(page);
  await dialog.getByRole('button', { name: 'Close repair review', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  let focusWaitError: string | null = null;
  try { await page.waitForFunction(() => document.activeElement === document.querySelector('[data-testid="safe-toggle"]'), undefined, { timeout: 2500 }); }
  catch (error) { focusWaitError = String(error).slice(0, 1000); }
  return { choices, beforeScroll, beforeGeometry, openerBefore, during, duringScroll, duringGeometry,
    after: await sourceState(page), afterScroll: await scrollState(page), focusWaitError, focusReturnedToOpener: await opener.evaluate(element => document.activeElement === element) };
}

for (const width of [320, 1440]) {
  test(`indented direct-text geometry preserves visible contrast checks at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(60000);
    // The tall controlled viewport accommodates the source matrix without capture-driven scroll.
    await page.setViewportSize({ width, height: 1600 });
    await page.goto('/');
    await page.getByTestId('receipt-monthly').waitFor({ state: 'visible' });
    const originalReport = await exportedReport(page), originalState = await sourceState(page), originalScroll = await scrollState(page);
    const fixtureArrangement = await page.locator('.split-view').evaluate(element => {
      const grid = element as HTMLElement;
      const before = { style: grid.getAttribute('style'), areas: getComputedStyle(grid).gridTemplateAreas, rect: grid.getBoundingClientRect().toJSON(), scrollX, scrollY };
      // Controlled fixture arrangement: source first at narrow widths. Product CSS is unchanged.
      if (innerWidth <= 980) grid.style.gridTemplateAreas = '"source" "assistant"';
      return { reason: 'Keep the controlled source matrix in view before baseline; no scroll reset is performed.', before,
        after: { style: grid.getAttribute('style'), areas: getComputedStyle(grid).gridTemplateAreas, rect: grid.getBoundingClientRect().toJSON(), scrollX, scrollY } };
    });
    await page.getByTestId('portal-root').evaluate((root, { matrix, privateMarker }) => {
      const fixture = document.createElement('section'); fixture.id = 'contrast-indent-fixture';
      fixture.style.cssText = 'display:grid;gap:12px;padding:12px;box-sizing:border-box;max-width:100%;background:#fff;color:#111827';
      const secret = document.createElement('input'); secret.type = 'hidden'; secret.value = privateMarker; fixture.append(secret);
      for (const item of matrix) {
        const button = document.createElement('button'); button.type = 'button';
        button.id = `contrast-indent-${item.id}`; button.dataset.contrastIndentCase = item.id;
        button.style.cssText = `display:block;position:relative;box-sizing:content-box;width:${item.width}px;height:${item.height}px;min-width:0;min-height:0;max-width:none;padding:0;border:0;border-radius:0;font:400 13.3333px/18px Arial,sans-serif;color:#1d70b8;background:#d2e2f1;text-align:left;text-indent:${item.indent};white-space:${item.whiteSpace};overflow:hidden;direction:ltr;writing-mode:horizontal-tb`;
        item.parts.forEach((part, index) => { if (index && item.kind === 'br') button.append(document.createElement('br')); button.append(document.createTextNode(part)); });
        if (item.id === 'gov') {
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', '0 0 27 27'); svg.setAttribute('width', '20'); svg.setAttribute('height', '20');
          svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
          svg.style.cssText = 'position:absolute;left:15px;top:15px';
          svg.innerHTML = '<circle cx="12" cy="11" r="8.5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M18 18L26 26" stroke="currentColor" stroke-width="3"/>';
          button.append(svg);
        }
        fixture.append(button);
      }
      root.prepend(fixture);
      Reflect.set(window, '__contrastIndentNodes', { root, controls: Array.from(fixture.querySelectorAll('[data-contrast-indent-case]')),
        choices: Array.from(root.querySelectorAll('input[type="checkbox"]')) });
      const observation = { events: [] as { type: string; target: string | null }[], overflow: false };
      Reflect.set(window, '__contrastIndentEvents', observation);
      const capture = (event: Event) => {
        if (observation.events.length >= 64) { observation.overflow = true; return; }
        observation.events.push({ type: event.type, target: event.target instanceof Element ? event.target.id || event.target.tagName : null });
      };
      for (const name of ['input', 'change', 'submit']) root.addEventListener(name, capture);
      for (const name of ['click', 'focusin']) fixture.addEventListener(name, capture);
    }, { matrix: cases, privateMarker });
    const viewportArrangement = await page.evaluate(() => {
      const selectors = ['#contrast-indent-fixture', '[data-testid="safe-toggle"]', '[aria-label="Rescan portal"]'];
      const elements = selectors.map(selector => ({ selector, rect: document.querySelector(selector)!.getBoundingClientRect().toJSON() }));
      return { before: { width: innerWidth, height: innerHeight, scrollX, scrollY }, elements,
        requestedHeight: Math.max(innerHeight, Math.ceil(Math.max(...elements.map(item => item.rect.bottom + scrollY)) + 128)),
        reason: 'One initial bounded viewport-height arrangement keeps both source matrix and actual Review trigger in view. No scroll reset or per-phase resize.' };
    });
    await page.setViewportSize({ width, height: Math.min(viewportArrangement.requestedHeight, limits.viewportMaxHeight) });
    const initialState = await sourceState(page), initialScroll = await scrollState(page), initialGeometry = await matrixGeometry(page);
    const originalGovStyle = initialState.controls.find(item => item.caseId === 'gov')!.styleAttribute;
    const cdp = await page.context().newCDPSession(page);
    const records = [], evidence = [];
    let previousPhaseSha256: string | null = null, pngBytes = 0;
    try {
      for (const phase of phases) {
        const intentionalMutation = phase === 'baseline' ? null : await page.locator('#contrast-indent-gov').evaluate((element, { phase, originalGovStyle }) => {
          const before = element.getAttribute('style');
          if (phase === 'revealed') (element as HTMLElement).style.textIndent = '0px';
          else if (originalGovStyle !== null) element.setAttribute('style', originalGovStyle);
          return { property: 'style/text-indent', reason: phase === 'revealed' ? 'Reveal the same direct text' : 'Restore the authored hidden style', before, after: element.getAttribute('style') };
        }, { phase, originalGovStyle });
        const beforeScanFocusScroll = await scrollState(page), scanButton = page.getByRole('button', { name: 'Rescan portal', exact: true });
        await scanButton.focus();
        const focusBeforeScan = await scanButton.evaluate(element => {
          Reflect.set(window, '__contrastIndentScanFocus', document.activeElement);
          return { isScanTrigger: document.activeElement === element, tag: document.activeElement?.tagName, text: document.activeElement?.textContent };
        });
        const beforeScan = await sourceState(page), beforeScanScroll = await scrollState(page), beforeScanGeometry = await matrixGeometry(page);
        await scanButton.click();
        const focusAfterScan = await scanButton.evaluate(element => ({ isScanTrigger: document.activeElement === element,
          sameElement: document.activeElement === Reflect.get(window, '__contrastIndentScanFocus') }));
        const afterScan = await sourceState(page), afterScanScroll = await scrollState(page), afterScanGeometry = await matrixGeometry(page);
        // Capture scan-time geometry before export/Review can move focus or the document viewport.
        const beforeCapture = await sourceState(page), beforeCaptureScroll = await scrollState(page), beforeCaptureGeometry = await matrixGeometry(page);
        await page.evaluate(() => Reflect.set(window, '__contrastIndentCaptureFocus', document.activeElement));
        const filename = `contrast-text-indent-${phase}.png`, path = testInfo.outputPath(filename);
        const captureBox = await page.locator('#contrast-indent-fixture').evaluate(element => {
          const rect = element.getBoundingClientRect(), viewport = element.closest<HTMLElement>('.portal-viewport')!;
          const source = viewport.getBoundingClientRect();
          return { rect: rect.toJSON(), sourceViewport: source.toJSON(), windowX: scrollX, windowY: scrollY,
            inWindow: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight,
            inSourceViewport: rect.left >= source.left + viewport.clientLeft && rect.right <= source.left + viewport.clientLeft + viewport.clientWidth
              && rect.top >= source.top + viewport.clientTop && rect.bottom <= source.top + viewport.clientTop + viewport.clientHeight };
        });
        let png: Buffer | null = null, captureError: string | null = null;
        if (!captureBox.inWindow || !captureBox.inSourceViewport || captureBox.windowX !== 0 || captureBox.windowY !== 0) {
          captureError = 'Controlled fixture is not fully in the unscrolled source and window viewports. No screenshot or scroll correction was attempted.';
        } else {
          // A page clip does not perform locator scrollIntoView. This preserves scan-time source scrolling.
          png = await page.screenshot({ type: 'png', caret: 'initial', animations: 'allow',
            clip: { x: captureBox.rect.left, y: captureBox.rect.top, width: captureBox.rect.width, height: captureBox.rect.height } });
          pngBytes += png.byteLength;
          if (png.byteLength > limits.pngBytesPerCapture || pngBytes > limits.pngBytesPerTest) throw new Error('PNG evidence exceeded its explicit cap.');
          await writeFile(path, png); await testInfo.attach(`contrast-text-indent-${phase}`, { path, contentType: 'image/png' });
        }
        const afterCapture = await sourceState(page), focusUnchangedByCapture = await page.evaluate(() => document.activeElement === Reflect.get(window, '__contrastIndentCaptureFocus'));
        const afterCaptureScroll = await scrollState(page), afterCaptureGeometry = await matrixGeometry(page);
        const documentNodeId = (await cdp.send('DOM.getDocument')).root.nodeId;
        const controls = [];
        for (const item of cases) controls.push(await observeTarget(page, cdp, documentNodeId, item.id));
        const scanned = await exportedReport(page), review = await reviewOnly(page), reviewed = await exportedReport(page);
        const record = { status: 'CONTRAST_TEXT_INDENT_PHASE_OBSERVATIONS_NOT_ACCEPTANCE', width, phase, previousPhaseSha256, limits,
          originalReport: phase === 'baseline' ? originalReport : undefined, originalState: phase === 'baseline' ? originalState : undefined,
          fixtureArrangement: phase === 'baseline' ? { ...fixtureArrangement, viewportArrangement,
            actualViewport: page.viewportSize(), originalScroll, initialState, initialScroll, initialGeometry, insertion: 'prepend inside existing portal-root' } : undefined,
          intentionalMutation, beforeScanFocusScroll, beforeScan, beforeScanScroll, beforeScanGeometry,
          afterScan, afterScanScroll, afterScanGeometry, scanned, review, reviewed, focusBeforeScan, focusAfterScan,
          beforeCapture, beforeCaptureScroll, beforeCaptureGeometry, afterCapture, afterCaptureScroll, afterCaptureGeometry, focusUnchangedByCapture, controls,
          displayedDue: await page.getByTestId('receipt-due').textContent(), displayedMonthly: await page.getByTestId('receipt-monthly').textContent(),
          screenshot: { filename: png ? filename : null, bytes: png?.byteLength ?? 0, sha256: png ? createHash('sha256').update(png).digest('hex') : null,
            width: png && png.byteLength >= 24 ? png.readUInt32BE(16) : null, height: png && png.byteLength >= 24 ? png.readUInt32BE(20) : null,
            captureBox, captureError, method: 'page clip, without locator autoscroll', caret: 'initial', animations: 'allow', visualReviewAccepted: false },
          scope: 'Controlled text geometry and real exported contrast eligibility. One explicit Rescan plus the normal Review-triggered scan per phase; existing automatic observer scans are not disabled or counted. SVG icon contrast is not SC 1.4.3 text acceptance. No fixture activation or Apply/Restore.',
        };
        const saved = await saveJson(testInfo, `contrast-text-indent-${phase}`, record);
        records.push(record); evidence.push(saved); previousPhaseSha256 = saved.sha256;
      }
    } finally { await cdp.detach(); }

    expect(records).toHaveLength(3);
    expect(viewportArrangement.requestedHeight).toBeLessThanOrEqual(limits.viewportMaxHeight);
    expect(originalState.selectedOptions).toHaveLength(1); expect(originalState.selectedOptions[0].checked).toBe(true);
    for (const record of records) {
      expect(record.controls).toHaveLength(cases.length);
      expect(record.focusBeforeScan.isScanTrigger).toBe(true);
      expect(record.focusAfterScan).toEqual({ isScanTrigger: true, sameElement: true });
      expect(record.beforeScan.authoredMarkup).toBe(record.afterScan.authoredMarkup);
      expect(record.beforeScan.authoredPortalMarkup).toBe(record.afterScan.authoredPortalMarkup);
      expect(record.review.during).toEqual(record.afterScan); expect(record.review.after).toEqual(record.afterScan);
      expect(record.review.focusWaitError).toBeNull(); expect(record.review.focusReturnedToOpener).toBe(true);
      expect(record.afterCapture).toEqual(record.beforeCapture); expect(record.focusUnchangedByCapture).toBe(true);
      expect(record.afterCaptureScroll).toEqual(record.beforeCaptureScroll);
      expect(record.afterCaptureGeometry).toEqual(record.beforeCaptureGeometry);
      expect(record.screenshot.captureError).toBeNull(); expect(record.screenshot.bytes).toBeGreaterThan(0);
      expect(record.review.openerBefore.inViewport).toBe(true);
      for (const scroll of [record.beforeScanScroll, record.afterScanScroll, record.beforeCaptureScroll, record.afterCaptureScroll,
        record.review.beforeScroll, record.review.duringScroll, record.review.afterScroll]) {
        expect(scroll.truncated).toBe(false); expect(scroll.windowX).toBe(0); expect(scroll.windowY).toBe(0);
        expect(scroll.chain.every(node => node.scrollLeft === 0 && node.scrollTop === 0)).toBe(true);
      }
      for (const state of [record.beforeScan, record.afterScan, record.review.after, record.afterCapture]) {
        expect(state.samePortalNode).toBe(true); expect(state.controls.every(item => item.sameNode)).toBe(true);
        expect(state.sourceEvents).toEqual([]); expect(state.sourceEventOverflow).toBe(false);
        expect(state.selectedOptions).toEqual(initialState.selectedOptions);
      }
      // Review performs a real fresh scan. Keep both exact timestamps in raw evidence, and compare all other report content.
      const { timestamp: scanTimestamp, ...scanContent } = record.scanned.parsed.report;
      const { timestamp: reviewTimestamp, ...reviewContent } = record.reviewed.parsed.report;
      expect(Number.isFinite(Date.parse(scanTimestamp))).toBe(true); expect(Number.isFinite(Date.parse(reviewTimestamp))).toBe(true);
      expect(reviewContent).toEqual(scanContent);
      for (const exported of [record.scanned, record.reviewed]) {
        expect(exported.parsed.report.financialCommitments).toEqual(originalReport.parsed.report.financialCommitments);
        expect(exported.parsed.report.summary.totalImmediateDue).toBe(334);
        expect(exported.parsed.report.summary.totalRecurringMonthly).toBe(29.99);
        expect(exported.parsed.report.safeModeActive).toBe(false); expect(exported.parsed.report.repairSummary.nodes).toBe(0);
        expect(exported.containsPrivateMarker).toBe(false);
      }
      expect(record.displayedDue).toBe('$334.00'); expect(record.displayedMonthly).toBe('$29.99');
      const expectedChoices = record.scanned.parsed.report.findings.filter(item => item.isAutoRepairable)
        .map(item => ({ rule: item.ruleId, evidence: item.evidenceText || 'Unnamed page control', selected: item.ruleId !== 'DP-001' }));
      expect(record.review.choices.map(item => JSON.stringify(item)).sort()).toEqual(expectedChoices.map(item => JSON.stringify(item)).sort());
      expect(record.review.choices.filter(item => item.rule === 'DP-001')).toEqual([expect.objectContaining({ selected: false })]);
      expect(new Set(record.controls.map(item => item.backendDOMNodeId)).size).toBe(cases.length);
      for (const item of cases) {
        const observed = record.controls.find(control => control.caseId === item.id)!;
        expect(observed.collectionError, `${record.phase}/${item.id}`).toBeNull(); expect(observed.nodeIds).toHaveLength(1);
        expect(observed.backendDOMNodeId).not.toBeNull(); expect(observed.axNodesTruncated).toBe(false); expect(observed.geometry).not.toBeNull();
        const matchingAX = observed.rawAXNodes.filter(node => node !== null && typeof node === 'object'
          && 'backendDOMNodeId' in node && node.backendDOMNodeId === observed.backendDOMNodeId);
        expect(matchingAX).toHaveLength(1);
        expect(matchingAX[0]).toMatchObject({ ignored: false, role: { value: 'button' } });
        const name = (matchingAX[0] as { name?: { value?: unknown } }).name?.value;
        expect(typeof name).toBe('string'); expect(String(name).replace(/\s+/g, ' ').trim()).toBe(item.name);
        const hidden = item.id === 'gov' && record.phase !== 'revealed';
        const measured = observed.geometry!;
        for (const snapshot of [record.beforeScanGeometry, record.afterScanGeometry, record.beforeCaptureGeometry,
          record.afterCaptureGeometry, record.review.beforeGeometry, record.review.duringGeometry]) {
          const geometry = snapshot.find(control => control.caseId === item.id)!.geometry;
          expect(geometry.ancestryTruncated).toBe(false);
          expect(geometry.ancestry.every(node => node.scrollLeft === 0 && node.scrollTop === 0)).toBe(true);
          expect(geometry.viewport.scrollX).toBe(0); expect(geometry.viewport.scrollY).toBe(0);
          expect(geometry.directTextNodesTruncated).toBe(false); expect(geometry.directText.every(node => !node.fragmentsTruncated)).toBe(true);
          expect(geometry.computed.overflowX).toBe('hidden'); expect(geometry.computed.overflowY).toBe('hidden');
          const textNodes = geometry.directText.filter(node => node.hasNonWhitespace), rawFragments = textNodes.flatMap(node => node.fragments);
          const positiveFragments = rawFragments.filter(rect => rect.positive);
          expect(textNodes.length).toBeGreaterThan(0);
          expect(positiveFragments.length, `${record.phase}/${item.id}: non-vacuous text geometry`).toBeGreaterThan(0);
          expect(positiveFragments.some(rect => rect.intersectsClip)).toBe(!hidden);
          if (hidden) {
            // A disjoint advance box alone is not proof of invisible glyph ink. This fixture intentionally sits far beyond the conservative uncertainty margin.
            const fontSize = Number.parseFloat(geometry.computed.fontSize), margin = Math.max(256, 4 * fontSize);
            expect(Number.isFinite(fontSize) && fontSize > 0).toBe(true);
            expect(textNodes.every(node => node.fragmentCount > 0)).toBe(true);
            for (const fragment of rawFragments) {
              expect(fragment.finite).toBe(true); expect(fragment.nonFiniteFields).toEqual([]); expect(fragment.positive).toBe(true);
              expect(fragment.intersectsClip).toBe(false); expect(fragment.right).toBeLessThan(geometry.rect.left - margin);
            }
          }
          if (item.id === 'partial') expect(positiveFragments.some(rect => rect.intersectsClip && rect.left < geometry.clip.left)).toBe(true);
          if (['wrapped', 'newline', 'break'].includes(item.id)) expect(new Set(positiveFragments.map(rect => Math.round(rect.top * 100))).size).toBeGreaterThan(1);
          if (['newline', 'break'].includes(item.id)) expect(positiveFragments.some(rect => !rect.intersectsClip)).toBe(true);
          if (item.id === 'break') expect(textNodes).toHaveLength(2);
          if (item.id === 'gov') expect(geometry.computed.textIndent).toBe(hidden ? '-5000px' : '0px');
        }
        const sourceId = measured.sourceId;
        expect(sourceId).toBe(record.afterScan.controls.find(control => control.caseId === item.id)!.sourceId);
        const findings = record.scanned.parsed.report.findings.filter(finding => finding.clearviewId === sourceId && finding.ruleId === 'WCAG-1.4.3');
        expect(findings, `${record.phase}/${item.id}`).toHaveLength(hidden ? 0 : 1);
        if (!hidden) {
          expect(sourceId).not.toBeNull(); expect(findings[0].isAutoRepairable).toBe(true);
          expect(record.review.choices.filter(choice => choice.rule === 'WCAG-1.4.3' && choice.evidence === findings[0].evidenceText))
            .toEqual([expect.objectContaining({ selected: true })]);
        } else {
          expect(record.scanned.parsed.report.findings.filter(finding => finding.clearviewId === sourceId && finding.isAutoRepairable)).toEqual([]);
          expect(record.review.choices.some(choice => choice.evidence?.includes('Search GOV.UK'))).toBe(false);
        }
        if (item.id === 'gov') {
          expect(measured.computed.textIndent).toBe(hidden ? '-5000px' : '0px');
          expect(measured.svg).toMatchObject({ ariaHidden: 'true', focusable: 'false' });
          expect(measured.svg!.rect.width).toBeGreaterThan(0); expect(measured.svg!.rect.height).toBeGreaterThan(0);
          expect(measured.svg!.rect.left).toBeGreaterThanOrEqual(measured.clip.left);
          expect(measured.svg!.rect.right).toBeLessThanOrEqual(measured.clip.right);
          expect(measured.svg!.rect.top).toBeGreaterThanOrEqual(measured.clip.top);
          expect(measured.svg!.rect.bottom).toBeLessThanOrEqual(measured.clip.bottom);
        }
        const original = records[0].controls.find(control => control.caseId === item.id)!;
        expect(observed.backendDOMNodeId).toBe(original.backendDOMNodeId);
        if (item.id !== 'gov') {
          expect(measured.sourceId).toBe(original.geometry!.sourceId);
          expect(record.afterScan.controls.find(control => control.caseId === item.id)!.styleAttribute)
            .toBe(records[0].afterScan.controls.find(control => control.caseId === item.id)!.styleAttribute);
        }
      }
    }
    expect(records[2].afterScan.authoredMarkup).toBe(records[0].afterScan.authoredMarkup);
    expect(records[2].afterScan.authoredPortalMarkup).toBe(records[0].afterScan.authoredPortalMarkup);
    expect(records[2].afterScan.controls.find(item => item.caseId === 'gov')!.sourceId)
      .toBe(records[1].afterScan.controls.find(item => item.caseId === 'gov')!.sourceId);
    await saveJson(testInfo, 'contrast-text-indent-regression', {
      status: 'CONTRAST_TEXT_INDENT_REGRESSION_PASSED', width, limits, phaseEvidence: evidence,
      cases: cases.map(item => item.id), hiddenRevealedRehiddenOnSameNodes: true, directTextGeometryMeasured: true,
      actualAXButtonNamesPreserved: true, visibleContrastChoicesPreserved: true, hiddenContrastChoiceAbsent: true,
      sourceMarkupPreservedAcrossScans: true, fullPortalComparedExcludingOnlySourceIds: true,
      scanAndReviewGeometryMeasuredWithoutSourceScroll: true, captureDidNotScrollOrChangeGeometry: true,
      initialFixtureArrangementRecorded: true, explicitRescanClicks: 3, reviewTriggeredScans: 3, automaticObserverScanCount: 'NOT_MEASURED',
      scanFocusPreserved: true, cancelReturnsFocus: true,
      financialStateUnchanged: true, financialOptInUnchecked: true, sourceEvents: [], privateMarkerAbsentFromExports: true,
      screenshots: records.map(record => record.screenshot), visualReviewAccepted: false,
      applyRestoreExercised: false, svgIconContrastAccepted: false, unknownGeometryAccepted: false,
      screenReaderSpeechMeasured: false, nativeOwnerChromeAcceptance: false, keyboardTabOrderMeasured: false, fullWcagOrAaaAcceptance: false,
    });
  });
}
