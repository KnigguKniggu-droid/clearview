import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

const visibilityLimits = Object.freeze({ timeoutMs: 3000, intervalMs: 100, maxReads: 31 });

function assertViewport(value) {
  assert(Number.isInteger(value.width) && value.width >= 280 && value.width <= 2048, 'Bounded actual panel width');
  assert(Number.isInteger(value.height) && value.height >= 480 && value.height <= 4096, 'Bounded actual panel height');
  assert(Number.isFinite(value.devicePixelRatio) && value.devicePixelRatio > 0 && value.devicePixelRatio <= 4, 'Bounded actual pixel scale');
}

function observedMetric(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Object.is(value, -0)) return { type: 'number', value: Object.is(value, -0) ? '-0' : String(value) };
    return value;
  }
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return { type: 'string', value: value.slice(0, 256), truncated: value.length > 256 };
  return { type: typeof value };
}
function errorDetail(error) {
  const message = String(error?.message ?? error), name = String(error?.name ?? 'Error');
  return { name: name.slice(0, 128), message: message.slice(0, 2048), truncated: name.length > 128 || message.length > 2048 };
}
function zeroSurfaceOnly(value) {
  return (value.width === 0 || value.height === 0)
    && Number.isInteger(value.width) && (value.width === 0 || (value.width >= 280 && value.width <= 2048))
    && Number.isInteger(value.height) && (value.height === 0 || (value.height >= 480 && value.height <= 4096))
    && Number.isFinite(value.devicePixelRatio) && value.devicePixelRatio > 0 && value.devicePixelRatio <= 4;
}

// The first native surface may wait only for a zero dimension. No metric is
// substituted, and subsequent measurements remain single strict reads.
export async function measurePanelViewport({ read, observations, phase, waitForVisibility = false,
  deadline = Infinity, now = () => performance.now(), wallNow = Date.now, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  const started = now(), localEnd = waitForVisibility ? started + visibilityLimits.timeoutMs : Infinity;
  const remaining = () => Math.min(localEnd - now(), deadline - wallNow());
  const observation = { phase, mode: waitForVisibility ? 'initial-zero-surface-readiness' : 'single-strict-read',
    elapsedClock: 'monotonic', limits: waitForVisibility ? visibilityLimits : { maxReads: 1 }, reads: [], status: 'READING' };
  observations.push(observation);
  const timeoutMessage = waitForVisibility ? 'Timed out waiting for initial panel visibility' : 'Total action deadline reached: panel viewport';
  try {
    for (;;) {
      assert(remaining() > 0, timeoutMessage);
      const row = { read: observation.reads.length + 1, startedElapsedMs: now() - started };
      observation.reads.push(row);
      let value;
      try {
        const maximum = remaining(); row.remainingMs = observedMetric(maximum);
        value = await read(maximum);
        // Persist the actual returned metrics before any dimensional assertion.
        // JSON would otherwise silently serialize NaN and infinities as null.
        row.value = { width: observedMetric(value?.width), height: observedMetric(value?.height), devicePixelRatio: observedMetric(value?.devicePixelRatio) };
        row.elapsedMs = now() - started;
      } catch (error) { row.error = errorDetail(error); row.elapsedMs = now() - started; throw error; }
      assert(remaining() >= 0, timeoutMessage);
      if (!waitForVisibility || !zeroSurfaceOnly(value)) {
        assertViewport(value);
        observation.status = 'READY'; observation.acceptedRead = row.read;
        return value;
      }
      assert(row.read < visibilityLimits.maxReads, 'Initial panel visibility read limit reached');
      const available = remaining();
      assert(available > 0, timeoutMessage);
      row.waitMs = Math.min(visibilityLimits.intervalMs, available);
      await sleep(row.waitMs);
    }
  } catch (error) {
    observation.status = 'FAILED'; observation.error = errorDetail(error); throw error;
  } finally { observation.elapsedMs = now() - started; }
}
