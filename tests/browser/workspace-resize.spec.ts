import { test, expect, type Page } from '@playwright/test';

const sourceState = (page: Page) => page.getByTestId('portal-root').locator('*:not([data-clearview-badge])').evaluateAll(nodes => nodes.map(node => ({
  attributes: Array.from(node.attributes).map(attribute => [attribute.name, attribute.value]),
  value: node instanceof HTMLInputElement ? node.value : undefined,
  checked: node instanceof HTMLInputElement ? node.checked : undefined,
})));

for (const optIn of [false, true]) {
  test(`responsive workspace keeps source nodes, focus and repairs with financial opt-in ${optIn}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/');
    await expect(page.getByTestId('receipt-monthly')).toHaveText('$29.99');
    const portal = page.getByTestId('portal-root');
    const member = portal.getByPlaceholder('Member ID');
    await portal.getByPlaceholder('MM / DD / YYYY').fill('01/02/2000');
    await member.fill('DEMO-014');
    const identities = await portal.evaluateHandle(root => ({ root, nodes: Array.from(root.querySelectorAll('*')) }));
    const before = await sourceState(page);
    const observations: object[] = [];
    const checkResize = async (width: number, applied: boolean) => {
      await page.setViewportSize({ width, height: 1000 });
      // Allow the application's 80ms resize-rescan debounce to finish before checking repair ownership.
      await page.waitForTimeout(220);
      await expect(member).toBeFocused();
      await expect(member).toHaveValue('DEMO-014');
      await expect(portal.getByPlaceholder('MM / DD / YYYY')).toHaveValue('01/02/2000');
      const identity = await identities.evaluate(({ root, nodes }) => ({
        sameRoot: root === document.querySelector('[data-testid="portal-root"]'),
        originalNodesStillConnected: nodes.every(node => node.isConnected && root.contains(node)),
        originalNodeCount: nodes.length,
      }));
      expect(identity.sameRoot).toBe(true);
      expect(identity.originalNodesStillConnected).toBe(true);
      await expect(portal.locator('input[type=checkbox]')).toBeChecked({ checked: !applied || !optIn });
      await expect(page.getByTestId('safe-toggle')).toHaveText(applied ? 'Restore Original Page' : 'Review Suggested Changes');
      await expect(page.getByTestId('safe-toggle')).not.toHaveAttribute('aria-pressed');
      await expect(page.getByTestId('receipt-monthly')).toHaveText(applied && optIn ? '$0.00' : '$29.99');
      const layout = await page.evaluate(() => {
        const source = document.querySelector('.portal-column')!.getBoundingClientRect();
        const assistant = document.querySelector('.guard-column')!.getBoundingClientRect();
        return { width: innerWidth, overflow: document.documentElement.scrollWidth > innerWidth,
          source: { x: source.x, y: source.y, width: source.width },
          assistant: { x: assistant.x, y: assistant.y, width: assistant.width } };
      });
      expect(layout.overflow).toBe(false);
      if (width > 980) {
        expect(layout.source.x).toBeLessThan(layout.assistant.x);
        expect(Math.abs(layout.source.y - layout.assistant.y)).toBeLessThan(1);
        expect(layout.source.width / layout.assistant.width).toBeCloseTo(55 / 45, 1);
      } else expect(layout.assistant.y).toBeLessThan(layout.source.y);
      let badge;
      if (applied && optIn) {
        badge = await portal.locator('.addon-row>[data-clearview-badge]').evaluate(marker => {
          const box = marker.getBoundingClientRect();
          const range = document.createRange(); range.selectNodeContents(marker);
          const text = range.getBoundingClientRect();
          const recommendation = marker.parentElement!.querySelector('em')!.getBoundingClientRect();
          return { left: box.left, right: box.right, textLeft: text.left, textRight: text.right,
            recommendationLeft: recommendation.left, width: box.width, clientWidth: marker.clientWidth, scrollWidth: marker.scrollWidth };
        });
        expect(badge.textLeft).toBeGreaterThanOrEqual(badge.left);
        expect(badge.textRight).toBeLessThanOrEqual(badge.right);
        expect(badge.right).toBeLessThanOrEqual(badge.recommendationLeft);
        expect(badge.scrollWidth).toBeLessThanOrEqual(badge.clientWidth);
      }
      observations.push({ applied, identity, layout, badge });
    };
    await member.click();
    for (const width of [320, 768, 1440]) await checkResize(width, false);
    expect(await sourceState(page)).toEqual(before);
    await page.getByTestId('safe-toggle').click();
    const review = page.getByRole('dialog', { name: 'Choose what ClearView changes.' });
    const financial = review.getByRole('checkbox', { name: /^Uncheck selected add-on/ });
    await expect(financial).not.toBeChecked();
    if (optIn) await financial.check();
    await review.getByRole('button', { name: 'Apply Selected Changes' }).click();
    await expect(page.getByTestId('safe-toggle')).toHaveText('Restore Original Page');
    await expect(page.getByTestId('safe-toggle')).not.toHaveAttribute('aria-pressed');
    await expect(portal.locator('[data-clearview-badge]').first()).toBeVisible();
    await member.click();
    for (const width of [320, 768, 1440, 320]) await checkResize(width, true);
    await page.getByRole('button', { name: 'Restore Original Page', exact: true }).click();
    await expect(portal.locator('[data-clearview-badge]')).toHaveCount(0);
    expect(await sourceState(page)).toEqual(before);
    expect(await identities.evaluate(({ root, nodes }) => root === document.querySelector('[data-testid="portal-root"]') && nodes.every(node => node.isConnected && root.contains(node)))).toBe(true);
    await identities.dispose();
    await testInfo.attach('responsive-source-identity.json', { body: JSON.stringify({ optIn, observations, exactRestore: true }), contentType: 'application/json' });
  });
}
