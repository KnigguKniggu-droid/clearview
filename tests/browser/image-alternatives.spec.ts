import { expect, test, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { parseAuditExport } from '@clearview/reporting';

async function exportedReport(page: Page) {
  await page.getByLabel('Export report', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON · Reopen in ClearView', exact: true }).click();
  const file = await pending;
  expect(await file.failure()).toBeNull();
  const text = await readFile((await file.path())!, 'utf8');
  expect(text).not.toContain('private-image-reference-9027');
  return parseAuditExport(text);
}

for (const width of [320, 1440]) {
  test(`image alternatives avoid false findings and retain source evidence at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await page.getByTestId('portal-root').evaluate(root => {
      const section = document.createElement('section');
      section.id = 'image-alternative-fixture';
      section.innerHTML = `
        <h2>Image naming sample</h2>
        <img id="image-label" aria-label="Account help">
        <span hidden id="image-reference">Contact support</span>
        <img id="image-labelled" aria-labelledby="image-reference" aria-label="Wrong fallback">
        <img id="image-title" title="Payment guide">
        <img id="image-alt" alt="Bill overview">
        <img id="image-decorative" alt="">
        <figure><img id="image-caption"><figcaption>Visit summary</figcaption></figure>
        <figure><img id="image-explicit-caption" aria-labelledby="image-caption-reference"><figcaption id="image-caption-reference">Visit details</figcaption></figure>
        <img id="image-missing">
        <img id="image-dangling" aria-labelledby="missing-image-reference">
        <span hidden id="image-empty-reference"> </span>
        <img id="image-empty" aria-labelledby="image-empty-reference" aria-label=" ">
        <img id="image-empty-fallback" aria-labelledby="image-empty-reference" aria-label="Account fallback">
        <img id="image-missing-fallback" aria-labelledby="missing-image-reference" aria-label="Account recovery">
        <label for="image-invalid-label">Nearby text is not an image label</label>
        <img id="image-invalid-label">
        <input id="image-private-reference" type="hidden" value="private-image-reference-9027">
        <img id="image-private" aria-labelledby="image-private-reference">
      `;
      for (const image of section.querySelectorAll('img')) {
        image.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#0F4C81"/></svg>');
        image.width = 32; image.height = 32;
      }
      root.append(section);
    });
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();

    // Read Chromium's accessibility tree independently of ClearView's helper.
    // This is automated browser evidence, not screen-reader speech acceptance.
    const cdp = await page.context().newCDPSession(page);
    const axNames: Record<string, string> = {};
    const axIgnored: Record<string, boolean | undefined> = {};
    const axEvidence: Record<string, unknown> = {};
    try {
      const document = await cdp.send('DOM.getDocument');
      for (const id of ['image-label', 'image-labelled', 'image-title', 'image-alt', 'image-caption', 'image-explicit-caption', 'image-empty-fallback', 'image-missing-fallback']) {
        const selected = await cdp.send('DOM.querySelector', { nodeId: document.root.nodeId, selector: `#${id}` });
        const described = await cdp.send('DOM.describeNode', { nodeId: selected.nodeId });
        const tree = await cdp.send('Accessibility.getPartialAXTree', { nodeId: selected.nodeId, fetchRelatives: false });
        axEvidence[id] = { backendDOMNodeId: described.node.backendNodeId, nodes: tree.nodes };
        const node = tree.nodes.find(item => item.backendDOMNodeId === described.node.backendNodeId);
        axIgnored[id] = node?.ignored;
        axNames[id] = String(node?.name?.value ?? '');
      }
    } finally { await cdp.detach(); }
    const axPath = testInfo.outputPath('image-accessibility-tree.json');
    await writeFile(axPath, JSON.stringify({ width, axNames, axIgnored, axEvidence }, null, 2));
    await testInfo.attach('image-accessibility-tree', { path: axPath, contentType: 'application/json' });
    for (const [id, ignored] of Object.entries(axIgnored)) expect(ignored, id).toBe(false);
    expect(axNames).toEqual({
      'image-label': 'Account help', 'image-labelled': 'Contact support',
      'image-title': 'Payment guide', 'image-alt': 'Bill overview',
      // Exact C191 AX captures showed that an implicit caption does not name
      // the image in Chromium. Its source must also remain a manual finding.
      'image-caption': '', 'image-explicit-caption': 'Visit details',
      'image-empty-fallback': 'Account fallback', 'image-missing-fallback': 'Account recovery',
    });

    const missingIds = ['image-missing', 'image-dangling', 'image-empty', 'image-invalid-label', 'image-private', 'image-caption'];
    const expectedSources = await page.locator('#image-alternative-fixture').evaluate((section, ids) => ids.map(id => {
      const source = section.querySelector(`#${id}`);
      if (!source?.getAttribute('data-clearview-id')) throw new Error(`Missing source identity for ${id}`);
      return source.getAttribute('data-clearview-id')!;
    }), missingIds);
    const first = await exportedReport(page);
    const findings = first.report.findings.filter(item => item.ruleId === 'WCAG-1.1.1');
    expect(findings.map(item => item.clearviewId).sort()).toEqual([...expectedSources].sort());
    expect(findings.every(item => item.isAutoRepairable === false)).toBe(true);
    await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();

    // Rescanning must follow actual naming changes, not a cached missing-alt flag.
    await page.locator('#image-missing').evaluate(image => image.setAttribute('aria-label', 'Contact the billing team'));
    await page.locator('#image-label').evaluate(image => image.removeAttribute('aria-label'));
    await page.getByRole('button', { name: 'Rescan portal', exact: true }).click();
    const second = await exportedReport(page);
    const nextFindings = second.report.findings.filter(item => item.ruleId === 'WCAG-1.1.1');
    const newSource = await page.locator('#image-label').getAttribute('data-clearview-id');
    const repairedSource = expectedSources[0];
    expect(nextFindings.map(item => item.clearviewId).sort()).toEqual([...expectedSources.slice(1), newSource].sort());
    expect(nextFindings.some(item => item.clearviewId === repairedSource)).toBe(false);
    expect(nextFindings.every(item => !item.isAutoRepairable)).toBe(true);
    expect(second.report.financialCommitments).toEqual(first.report.financialCommitments);
    await expect(page.getByTestId('portal-root').locator('input[type="checkbox"]')).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    const evidence = { width, axNames, initialMissingSources: expectedSources, changedMissingSources: nextFindings.map(item => item.clearviewId),
      financialCommitmentsUnchanged: true, financialChoiceStillSelected: true, automaticImageRepairsOffered: false,
      privateInputValueAbsent: true, screenReaderSpeechMeasured: false };
    const evidencePath = testInfo.outputPath('image-alternatives.json');
    await writeFile(evidencePath, JSON.stringify(evidence, null, 2));
    await testInfo.attach('image-alternatives', { path: evidencePath, contentType: 'application/json' });
  });
}
