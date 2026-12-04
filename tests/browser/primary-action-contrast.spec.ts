import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

type FrameSample = {
  time: number; label: string; visualActive: boolean; enabled: boolean;
  foreground: string; background: string; ratio: number; hovered: boolean; fullyVisible: boolean;
};
type SamplingWindow = Window & { primaryActionSamples?: { frames: FrameSample[]; done: boolean } };

async function startSampling(page: Page, selector = '[data-testid="safe-toggle"]') {
  await page.evaluate(selector => new Promise<void>(resolve => {
    const state = { frames: [] as FrameSample[], done: false };
    (window as SamplingWindow).primaryActionSamples = state;
    const started = performance.now();
    const luminance = (color: string) => {
      const channels = color.match(/[\d.]+/g)?.map(Number);
      if (!channels || channels.length < 3 || (channels.length === 4 && channels[3] !== 1)) {
        throw new Error(`Expected an opaque computed RGB color, received ${color}`);
      }
      const linear = channels.slice(0, 3).map(value => {
        const normalized = value / 255;
        return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
      });
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    };
    const sample = (now: number) => {
      const button = document.querySelector<HTMLButtonElement>(selector);
      if (!button) throw new Error('Primary action disappeared during the live transition');
      const foreground = getComputedStyle(button.querySelector('span') ?? button).color;
      const background = getComputedStyle(button).backgroundColor;
      const bounds = button.getBoundingClientRect();
      const foregroundLuminance = luminance(foreground), backgroundLuminance = luminance(background);
      state.frames.push({ time: now - started, label: button.textContent?.trim() ?? '',
        visualActive: button.classList.contains('active'), enabled: !button.disabled, foreground, background,
        ratio: (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05),
        hovered: button.matches(':hover'), fullyVisible: bounds.width > 0 && bounds.height > 0 && bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight });
      if (state.frames.length === 1) resolve();
      if (now - started < 1200) requestAnimationFrame(sample);
      else state.done = true;
    };
    requestAnimationFrame(sample);
  }), selector);
  await page.waitForFunction(() => ((window as SamplingWindow).primaryActionSamples?.frames.length ?? 0) >= 4);
}

async function finishSampling(page: Page) {
  await page.waitForFunction(() => (window as SamplingWindow).primaryActionSamples?.done);
  return page.evaluate(() => (window as SamplingWindow).primaryActionSamples!.frames);
}

test('primary action text stays at least 7:1 through real Apply and Restore transitions', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const action = page.getByTestId('safe-toggle');
  await expect(action).toBeEnabled();
  await expect(action).toHaveText('Review Suggested Changes');
  await action.click();
  const apply = page.getByRole('dialog').getByRole('button', { name: 'Apply Selected Changes' });
  await expect(apply).toBeEnabled();

  await startSampling(page);
  await apply.click();
  await expect(action).toHaveText('Restore Original Page');
  const applied = await finishSampling(page);

  await startSampling(page);
  await action.click();
  await expect(action).toHaveText('Review Suggested Changes');
  const restored = await finishSampling(page);

  const timelines = [
    { direction: 'Apply to Restore', before: 'Review Suggested Changes', after: 'Restore Original Page', frames: applied },
    { direction: 'Restore to Review', before: 'Restore Original Page', after: 'Review Suggested Changes', frames: restored }
  ];
  const evidencePath = testInfo.outputPath('primary-action-contrast-timelines.json');
  await writeFile(evidencePath, JSON.stringify({ url: page.url(), minimumRequired: 7, reducedMotion: 'no-preference', timelines }, null, 2));
  await testInfo.attach('primary-action-contrast-timelines', { path: evidencePath, contentType: 'application/json' });
  for (const timeline of timelines) {
    const before = timeline.frames.filter(frame => frame.label === timeline.before);
    const after = timeline.frames.filter(frame => frame.label === timeline.after);
    expect(before.length, `${timeline.direction}: sampled actual starting label`).toBeGreaterThanOrEqual(4);
    expect(after.length, `${timeline.direction}: enough frames after the state changed`).toBeGreaterThanOrEqual(12);
    expect(after.at(-1)!.time - after[0].time, `${timeline.direction}: settled state observed`).toBeGreaterThan(300);
    expect(new Set(timeline.frames.map(frame => frame.visualActive))).toEqual(new Set([false, true]));
    expect(before.every(frame => frame.visualActive === (timeline.before === 'Restore Original Page'))).toBe(true);
    expect(after.every(frame => frame.visualActive === (timeline.after === 'Restore Original Page'))).toBe(true);
    const enabled = timeline.frames.filter(frame => frame.enabled);
    const worst = enabled.reduce((lowest, frame) => frame.ratio < lowest.ratio ? frame : lowest);
    expect.soft(worst.ratio, `${timeline.direction}: ${JSON.stringify(worst)}`).toBeGreaterThanOrEqual(7);
  }
});

async function verifyEnablingFrames(frames: FrameSample[]) {
  const disabled = frames.filter(frame => !frame.enabled && frame.fullyVisible);
  expect(disabled.length, 'disabled state was actually observed').toBeGreaterThanOrEqual(4);
  const enabled = frames.filter(frame => frame.enabled && frame.fullyVisible && frame.time > disabled.at(-1)!.time);
  expect(enabled.length, 'reenabled action was visible for sufficient frames').toBeGreaterThanOrEqual(12);
  expect(enabled.at(-1)!.time - enabled[0].time, 'settled enabled state was observed').toBeGreaterThan(300);
  const worst = enabled.reduce((a, b) => a.ratio < b.ratio ? a : b);
  expect(worst.ratio, JSON.stringify(worst)).toBeGreaterThanOrEqual(7);
}

test('Apply remains readable when a nonfinancial choice re-enables it', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByTestId('safe-toggle').click();
  for (const choice of await page.getByRole('dialog').getByRole('checkbox').all()) await choice.uncheck();
  const apply = page.getByRole('button', { name: 'Apply Selected Changes' });
  await expect(apply).toBeDisabled();
  const choice = page.locator('.repair-choice:not(.choice-financial) input').last();
  await choice.scrollIntoViewIfNeeded();
  await apply.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250); // Observe the completed disabled styling before re-enabling.
  await startSampling(page, '.dialog-actions .primary-button');
  await choice.check();
  await expect(apply).toBeEnabled();
  const frames = await finishSampling(page);
  const evidence = testInfo.outputPath('apply-enabling-frames.json');
  await writeFile(evidence, JSON.stringify(frames));
  await testInfo.attach('apply-enabling-frames', { path: evidence, contentType: 'application/json' });
  await verifyEnablingFrames(frames);
  await expect(page.getByTestId('portal-root').locator('input[type=checkbox]')).toBeChecked();
  await expect(page.getByTestId('portal-root').locator('[data-clearview-badge]')).toHaveCount(0);
});

test('report opener remains readable after a delayed malformed-file read', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open report', exact: true }).click();
  const open = page.getByRole('button', { name: 'Open a ClearView report', exact: true });
  await open.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const original = File.prototype.text;
    File.prototype.text = function () {
      return new Promise<void>(resolve => setTimeout(resolve, 400)).then(() => original.call(this));
    };
  });
  await startSampling(page, '.report-empty .primary-button');
  await page.getByLabel('Open ClearView report file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{broken') });
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(open).toBeEnabled();
  const frames = await finishSampling(page);
  const evidence = testInfo.outputPath('import-enabling-frames.json');
  await writeFile(evidence, JSON.stringify({ injectedReadDelayMs: 400, frames }));
  await testInfo.attach('import-enabling-frames', { path: evidence, contentType: 'application/json' });
  expect(frames.some(frame => !frame.enabled && frame.label === 'Reading report…')).toBe(true);
  await verifyEnablingFrames(frames);
});
