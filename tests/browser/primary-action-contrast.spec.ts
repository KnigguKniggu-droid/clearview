import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

type FrameSample = {
  time: number; label: string; active: string | null; enabled: boolean;
  foreground: string; background: string; ratio: number; hovered: boolean;
};
type SamplingWindow = Window & { primaryActionSamples?: { frames: FrameSample[]; done: boolean } };

async function startSampling(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => {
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
      const button = document.querySelector<HTMLButtonElement>('[data-testid="safe-toggle"]');
      if (!button) throw new Error('Primary action disappeared during the live transition');
      const foreground = getComputedStyle(button.querySelector('span') ?? button).color;
      const background = getComputedStyle(button).backgroundColor;
      const foregroundLuminance = luminance(foreground), backgroundLuminance = luminance(background);
      state.frames.push({ time: now - started, label: button.textContent?.trim() ?? '',
        active: button.getAttribute('aria-pressed'), enabled: !button.disabled, foreground, background,
        ratio: (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05),
        hovered: button.matches(':hover') });
      if (state.frames.length === 1) resolve();
      if (now - started < 1200) requestAnimationFrame(sample);
      else state.done = true;
    };
    requestAnimationFrame(sample);
  }));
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
    expect(new Set(timeline.frames.map(frame => frame.active)).size).toBe(2);
    const enabled = timeline.frames.filter(frame => frame.enabled);
    const worst = enabled.reduce((lowest, frame) => frame.ratio < lowest.ratio ? frame : lowest);
    expect.soft(worst.ratio, `${timeline.direction}: ${JSON.stringify(worst)}`).toBeGreaterThanOrEqual(7);
  }
});
