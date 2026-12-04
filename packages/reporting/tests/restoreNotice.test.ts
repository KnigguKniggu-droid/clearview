import { expect, it } from 'vitest';
import { formatRestoreNotice } from '../src';

it.each([
  [{ restored: 8, conflicted: 0, detached: 0 }, 'ClearView undid 8 of its changes.'],
  [{ restored: 1, conflicted: 1, detached: 1 }, 'ClearView undid 1 of its changes. It kept 1 later page change. It skipped 1 of its changes because the affected page content is no longer available.'],
  [{ restored: 3, conflicted: 2, detached: 4 }, 'ClearView undid 3 of its changes. It kept 2 later page changes. It skipped 4 of its changes because the affected page content is no longer available.'],
  [{ restored: 0, conflicted: 0, detached: 0 }, 'ClearView did not undo any of its changes.'],
  [{ restored: 0, conflicted: 1, detached: 0 }, 'ClearView did not undo any of its changes. It kept 1 later page change.'],
  [{ restored: 0, conflicted: 0, detached: 2 }, 'ClearView did not undo any of its changes. It skipped 2 of its changes because the affected page content is no longer available.'],
] as const)('formats existing outcome counts without changing their units: %j', (counts, expected) => {
  expect(formatRestoreNotice(counts)).toBe(expected);
});
