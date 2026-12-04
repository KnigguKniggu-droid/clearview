import assert from 'node:assert/strict';
import test from 'node:test';
import { measurePanelViewport } from '../../scripts/panel-viewport.mjs';

const valid = { width: 360, height: 865, devicePixelRatio: 1 };
function fixture(values, options = {}) {
  let time = 0, calls = 0;
  const observations = [], waits = [], remaining = [];
  const read = async maximum => {
    remaining.push(maximum);
    const value = values[Math.min(calls++, values.length - 1)];
    if (value instanceof Error) throw value;
    return value;
  };
  return { observations, waits, remaining, calls: () => calls,
    run: overrides => measurePanelViewport({ read, observations, phase: 'initial-native', waitForVisibility: true,
      now: () => time, wallNow: () => time, sleep: async ms => { waits.push(ms); if (!options.fixedClock) time += ms; }, ...overrides }),
  };
}

test('a zero-sized initial surface becomes valid without another read after ready', async () => {
  const first = { width: 0, height: 865, devicePixelRatio: 1 };
  const f = fixture([first, valid, new Error('must not read after readiness')]);
  assert.equal(await f.run(), valid);
  assert.equal(f.calls(), 2); assert.deepEqual(f.waits, [100]);
  assert.deepEqual(f.observations[0].reads.map(row => row.value), [first, valid]);
  assert.deepEqual(f.observations[0].reads.map(row => row.elapsedMs), [0, 100]);
  assert.equal(f.observations[0].status, 'READY'); assert.equal(f.observations[0].acceptedRead, 2);
  assert.deepEqual(f.remaining, [3000, 2900]);
});

test('height zero and both dimensions zero are the only other waitable cases', async () => {
  for (const value of [{ ...valid, height: 0 }, { ...valid, width: 0, height: 0 }]) {
    const f = fixture([value, valid]); assert.equal(await f.run(), valid);
    assert.deepEqual(f.waits, [100]); assert.equal(f.calls(), 2);
  }
});

test('a valid initial measurement is returned after exactly one read', async () => {
  const f = fixture([valid, new Error('extra read')]); assert.equal(await f.run(), valid);
  assert.equal(f.calls(), 1); assert.deepEqual(f.waits, []);
  assert.equal(f.observations[0].acceptedRead, 1);
});

test('persistent zero dimensions stop at the visibility deadline', async () => {
  const f = fixture([{ ...valid, width: 0 }]);
  await assert.rejects(f.run(), /Timed out waiting for initial panel visibility/);
  assert.equal(f.calls(), 30); assert.equal(f.waits.length, 30);
  assert.equal(f.waits.reduce((a, b) => a + b, 0), 3000);
  assert.equal(f.observations[0].status, 'FAILED'); assert.equal(f.observations[0].elapsedMs, 3000);
  assert.equal(f.observations[0].acceptedRead, undefined);
});

test('a stalled clock still stops at 31 measurements', async () => {
  const f = fixture([{ ...valid, height: 0 }], { fixedClock: true });
  await assert.rejects(f.run(), /Initial panel visibility read limit reached/);
  assert.equal(f.calls(), 31); assert.equal(f.waits.length, 30);
  assert.equal(f.observations[0].reads.length, 31); assert.equal(f.observations[0].status, 'FAILED');
});

for (const [name, value, message] of [
  ['small positive width', { ...valid, width: 100 }, 'Bounded actual panel width'],
  ['negative width', { ...valid, width: -1 }, 'Bounded actual panel width'],
  ['fractional width', { ...valid, width: 360.5 }, 'Bounded actual panel width'],
  ['over-limit width', { ...valid, width: 2049 }, 'Bounded actual panel width'],
  ['small positive height', { ...valid, height: 100 }, 'Bounded actual panel height'],
  ['over-limit height', { ...valid, height: 4097 }, 'Bounded actual panel height'],
  ['zero DPR', { ...valid, devicePixelRatio: 0 }, 'Bounded actual pixel scale'],
  ['over-limit DPR', { ...valid, devicePixelRatio: 5 }, 'Bounded actual pixel scale'],
  ['zero width with invalid height', { ...valid, width: 0, height: 100 }, 'Bounded actual panel width'],
  ['zero height with invalid DPR', { ...valid, height: 0, devicePixelRatio: 0 }, 'Bounded actual panel height'],
]) test(`${name} fails on its first retained read without waiting for valid data`, async () => {
  const f = fixture([value, valid]);
  await assert.rejects(f.run(), { message });
  assert.equal(f.calls(), 1); assert.deepEqual(f.waits, []);
  assert.deepEqual(f.observations[0].reads[0].value, value);
  assert.equal(f.observations[0].status, 'FAILED'); assert.equal(f.observations[0].acceptedRead, undefined);
});

test('nonfinite values retain their exact kind through JSON serialization', async () => {
  for (const [width, encoded] of [[NaN, 'NaN'], [Infinity, 'Infinity'], [-Infinity, '-Infinity']]) {
    const f = fixture([{ ...valid, width }, valid]); await assert.rejects(f.run(), /Bounded actual panel width/);
    const saved = JSON.parse(JSON.stringify(f.observations));
    assert.deepEqual(saved[0].reads[0].value.width, { type: 'number', value: encoded });
    assert.equal(f.calls(), 1); assert.deepEqual(f.waits, []);
  }
});

test('nonfinite height and DPR fail immediately and preserve their serialized number kind', async () => {
  for (const key of ['height', 'devicePixelRatio']) for (const value of [NaN, Infinity, -Infinity]) {
    const f = fixture([{ ...valid, [key]: value }, valid]);
    await assert.rejects(f.run(), { message: key === 'height' ? 'Bounded actual panel height' : 'Bounded actual pixel scale' });
    assert.deepEqual(JSON.parse(JSON.stringify(f.observations))[0].reads[0].value[key], { type: 'number', value: String(value) });
    assert.equal(f.calls(), 1); assert.deepEqual(f.waits, []);
  }
});

test('malformed scalar metrics are retained by type and are never coerced or awaited', async () => {
  for (const key of ['width', 'height', 'devicePixelRatio']) {
    for (const [value, recorded] of [[null, null], [undefined, { type: 'undefined' }],
      ['360', { type: 'string', value: '360', truncated: false }], [{ number: 360 }, { type: 'object' }]]) {
      const f = fixture([{ ...valid, [key]: value }, valid]);
      const message = { width: 'Bounded actual panel width', height: 'Bounded actual panel height', devicePixelRatio: 'Bounded actual pixel scale' }[key];
      await assert.rejects(f.run(), { message });
      assert.deepEqual(JSON.parse(JSON.stringify(f.observations))[0].reads[0].value[key], recorded);
      assert.equal(f.calls(), 1); assert.deepEqual(f.waits, []); assert.equal(f.observations[0].acceptedRead, undefined);
    }
  }
});

test('an invalid positive measurement after zero fails without consuming a later valid sample', async () => {
  const zero = { ...valid, width: 0 }, invalid = { ...valid, width: 100 };
  const f = fixture([zero, invalid, valid]);
  await assert.rejects(f.run(), /Bounded actual panel width/);
  assert.equal(f.calls(), 2); assert.deepEqual(f.waits, [100]);
  assert.deepEqual(f.observations[0].reads.map(row => row.value), [zero, invalid]);
  assert.equal(f.observations[0].status, 'FAILED'); assert.equal(f.observations[0].acceptedRead, undefined);
});

test('reader failure is retained and is never replaced by older measurement data', async () => {
  const failure = new Error('Synthetic viewport reader failed');
  const f = fixture([valid, failure]); await f.run({ waitForVisibility: false, phase: 'first-strict' });
  await assert.rejects(f.run({ waitForVisibility: false, phase: 'second-strict' }), failure);
  assert.equal(f.calls(), 2); assert.equal(f.observations.length, 2);
  assert.equal(f.observations[0].status, 'READY'); assert.equal(f.observations[1].status, 'FAILED');
  assert.equal(f.observations[1].reads[0].error.message, failure.message);
  assert.equal(f.observations[1].reads[0].value, undefined);
  assert.equal(f.observations[1].acceptedRead, undefined); assert.deepEqual(f.waits, []);
});

test('later zero measurement stays a single strict failure, not initial readiness', async () => {
  const f = fixture([valid, { ...valid, width: 0 }, valid]);
  await f.run({ waitForVisibility: false, phase: 'native' });
  await assert.rejects(f.run({ waitForVisibility: false, phase: 'after-metrics-clear' }), /Bounded actual panel width/);
  assert.equal(f.calls(), 2); assert.deepEqual(f.waits, []);
  assert.equal(f.observations[1].phase, 'after-metrics-clear');
  assert.equal(f.observations[1].reads.length, 1); assert.equal(f.observations[1].acceptedRead, undefined);
});

test('the existing total deadline shortens initial readiness without a final extra read', async () => {
  const f = fixture([{ ...valid, width: 0 }]);
  await assert.rejects(f.run({ deadline: 250 }), /Timed out waiting for initial panel visibility/);
  assert.deepEqual(f.waits, [100, 100, 50]); assert.deepEqual(f.remaining, [250, 150, 50]);
  assert.equal(f.calls(), 3); assert.equal(f.observations[0].elapsedMs, 250);
});

test('an already expired total deadline dispatches no read', async () => {
  const f = fixture([valid]);
  await assert.rejects(f.run({ deadline: 0 }), /Timed out waiting for initial panel visibility/);
  assert.equal(f.calls(), 0); assert.equal(f.observations[0].status, 'FAILED');
});

test('a read that completes after the deadline is retained but never accepted', async () => {
  let time = 0; const observations = [];
  await assert.rejects(measurePanelViewport({ phase: 'initial-native', observations, waitForVisibility: true,
    now: () => time, read: async () => { time = 3001; return valid; }, sleep: async () => assert.fail('must not sleep') }), /Timed out waiting for initial panel visibility/);
  assert.deepEqual(observations[0].reads[0].value, valid); assert.equal(observations[0].acceptedRead, undefined);
});

test('a stalled or backward wall clock cannot extend the monotonic visibility budget', async () => {
  for (const backwards of [false, true]) {
    let elapsed = 0, wall = 10000, reads = 0; const observations = [], budgets = [], waits = [];
    await assert.rejects(measurePanelViewport({ phase: 'initial-native', observations, waitForVisibility: true,
      deadline: 13000, now: () => elapsed, wallNow: () => wall,
      read: async remaining => { budgets.push(remaining); reads += 1; elapsed += 400; if (backwards) wall -= 200; return { ...valid, width: 0 }; },
      sleep: async ms => { waits.push(ms); elapsed += ms; if (backwards) wall -= 200; },
    }), /Timed out waiting for initial panel visibility/);
    assert.equal(reads, 6); assert.equal(elapsed, 3000); assert.deepEqual(waits, [100, 100, 100, 100, 100, 100]);
    assert.deepEqual(budgets, [3000, 2500, 2000, 1500, 1000, 500]);
    assert.equal(observations[0].elapsedMs, 3000); assert.equal(observations[0].acceptedRead, undefined);
  }
});

test('the independent absolute deadline works when monotonic and wall clocks have different origins', async () => {
  let elapsed = 500000, wall = 1000; const observations = [], budgets = [];
  await assert.rejects(measurePanelViewport({ phase: 'initial-native', observations, waitForVisibility: true,
    deadline: 1250, now: () => elapsed, wallNow: () => wall,
    read: async remaining => { budgets.push(remaining); return { ...valid, height: 0 }; },
    sleep: async ms => { elapsed += ms; wall += ms; },
  }), /Timed out waiting for initial panel visibility/);
  assert.deepEqual(budgets, [250, 150, 50]); assert.equal(observations[0].elapsedMs, 250);
  assert.equal(observations[0].acceptedRead, undefined);
});
