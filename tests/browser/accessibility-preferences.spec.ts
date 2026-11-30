import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('receipt-due')).toHaveText('$334.00');
});

test('selected issue filter stays visually distinct in forced colors after focus leaves', async ({ page }, testInfo) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const filters = page.locator('.filter-tabs button');
  await filters.nth(1).click();
  await filters.nth(1).press('Tab');
  await expect(filters.nth(1)).toHaveAttribute('aria-pressed', 'true');
  const state = await filters.evaluateAll(buttons => buttons.map(button => {
    const style = getComputedStyle(button);
    return {
      selected: button.getAttribute('aria-pressed') === 'true',
      appearance: { decoration: style.textDecorationLine,
      weight: style.fontWeight,
      borderStyle: style.borderStyle,
      borderWidth: style.borderWidth,
      background: style.backgroundColor,
      color: style.color,
      marker: getComputedStyle(button, '::before').content },
    };
  }));
  const selected = state.find(item => item.selected)!;
  for (const unselected of state.filter(item => !item.selected)) {
    expect(selected.appearance).not.toEqual(unselected.appearance);
  }
  await page.screenshot({ path: testInfo.outputPath('forced-colors.png') });
});

test('desktop header grows without overlap when all header text doubles', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => {
    const sizes = Array.from(document.querySelectorAll<HTMLElement>('.topbar, .topbar *'))
      .map(element => [element, parseFloat(getComputedStyle(element).fontSize)] as const);
    for (const [element, size] of sizes) element.style.setProperty('font-size', `${size * 2}px`, 'important');
  });
  const layout = await page.locator('.topbar').evaluate(header => {
    const bounds = header.getBoundingClientRect();
    const groups = Array.from(header.children).map(child => {
      const rect = child.getBoundingClientRect();
      return { label: child.textContent, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
    });
    return { bounds: { top: bounds.top, bottom: bounds.bottom, left: bounds.left, right: bounds.right }, groups,
      viewport: innerWidth, content: document.documentElement.scrollWidth };
  });
  expect(layout.content).toBeLessThanOrEqual(layout.viewport);
  for (const group of layout.groups) {
    expect(group.top, group.label ?? '').toBeGreaterThanOrEqual(layout.bounds.top);
    expect(group.bottom, group.label ?? '').toBeLessThanOrEqual(layout.bounds.bottom);
    expect(group.left, group.label ?? '').toBeGreaterThanOrEqual(layout.bounds.left);
    expect(group.right, group.label ?? '').toBeLessThanOrEqual(layout.bounds.right);
  }
  for (let i = 0; i < layout.groups.length; i++) {
    for (let j = i + 1; j < layout.groups.length; j++) {
      const a = layout.groups[i], b = layout.groups[j];
      expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
    }
  }
  await page.screenshot({ path: testInfo.outputPath('doubled-header.png') });
});
