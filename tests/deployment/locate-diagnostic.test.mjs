import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectLocateStale } from '../../scripts/locate-diagnostic.mjs';

function fixture() {
  return {
    sourceTabId: 31,
    scanCall: {
      tabId: 31, complete: true, request: { source: 'clearview-panel', action: 'scan' },
      response: { ok: true, documentToken: 'document-a', reportId: 'report-a', report: {
        findings: [{ clearviewId: 'cv-1' }], financialCommitments: [{ clearviewId: 'cv-2' }]
      } }
    },
    call: {
      tabId: 31, complete: true,
      request: { source: 'clearview-panel', action: 'locate', documentToken: 'document-a', reportId: 'report-a', clearviewId: 'cv-1' },
      response: { ok: false, code: 'STALE_REPORT', error: 'Original refusal', locateStale: { phase: 'before-highlight', category: 'source-binding' } }
    }
  };
}

for (const phase of ['before-highlight', 'after-highlight']) {
  for (const category of ['report-identity', 'source-binding', 'url', 'automatic-evidence', 'price-evidence', 'repair-state']) {
    test(`projects only the fixed ${phase}/${category} diagnostic without mutating evidence`, () => {
      const input = fixture();
      input.call.response.locateStale = { phase, category };
      const before = structuredClone(input);
      assert.deepEqual(projectLocateStale(input), { status: 'CLASSIFIED_NOT_VERIFIED', diagnostic: { phase, category } });
      assert.deepEqual(input, before);
    });
  }
}

test('financial-only source membership is valid without copying the charge', () => {
  const input = fixture();
  input.call.request.clearviewId = 'cv-2';
  input.scanCall.response.report.financialCommitments[0].text = 'PRIVATE AMOUNT 99999';
  assert.equal(projectLocateStale(input).status, 'CLASSIFIED_NOT_VERIFIED');
  assert.ok(!JSON.stringify(projectLocateStale(input)).includes('PRIVATE'));
});

test('legacy missing data remains missing, not a guessed category', () => {
  const input = fixture();
  delete input.call.response.locateStale;
  assert.deepEqual(projectLocateStale(input), { status: 'MISSING' });
});

for (const diagnostic of [undefined, null, [], 'source-binding', 42, {}, { phase: 'before-highlight' },
  { phase: 'unknown', category: 'url' }, { phase: 'before-highlight', category: 'PRIVATE PAGE TEXT' },
  { phase: 1, category: 'url' }, { phase: 'before-highlight', category: 'url', privateValue: 'PRIVATE' }]) {
  test(`rejects invalid diagnostic ${JSON.stringify(diagnostic)}`, () => {
    const input = fixture(); input.call.response.locateStale = diagnostic;
    assert.deepEqual(projectLocateStale(input), { status: 'INVALID' });
  });
}

test('rejects inherited fields, hidden extra keys, symbols and accessors without calling them', () => {
  const inherited = Object.create({ phase: 'before-highlight', category: 'url' });
  const hidden = Object.defineProperty({ phase: 'before-highlight', category: 'url' }, 'private', { value: 'PRIVATE' });
  const symbolic = { phase: 'before-highlight', category: 'url', [Symbol('private')]: 'PRIVATE' };
  const getter = { category: 'url', get phase() { throw new Error('Must not read page-derived accessor'); } };
  for (const diagnostic of [inherited, hidden, symbolic, getter]) {
    const input = fixture(); input.call.response.locateStale = diagnostic;
    assert.deepEqual(projectLocateStale(input), { status: 'INVALID' });
  }
});

for (const [name, mutate] of [
  ['different locate tab', x => { x.call.tabId = 32; }],
  ['different scan tab', x => { x.scanCall.tabId = 32; }],
  ['string tab IDs', x => { x.sourceTabId = x.scanCall.tabId = x.call.tabId = '31'; }],
  ['non-integer tab', x => { x.sourceTabId = x.scanCall.tabId = x.call.tabId = 31.5; }],
  ['negative tab', x => { x.sourceTabId = x.scanCall.tabId = x.call.tabId = -1; }],
  ['absent source tab', x => { delete x.sourceTabId; }],
  ['wrong locate source', x => { x.call.request.source = 'page'; }],
  ['wrong locate action', x => { x.call.request.action = 'apply'; }],
  ['wrong scan source', x => { x.scanCall.request.source = 'page'; }],
  ['wrong scan action', x => { x.scanCall.request.action = 'locate'; }],
  ['different document', x => { x.call.request.documentToken = 'document-b'; }],
  ['different report', x => { x.call.request.reportId = 'report-b'; }],
  ['both document tokens missing', x => { delete x.call.request.documentToken; delete x.scanCall.response.documentToken; }],
  ['both report IDs empty', x => { x.call.request.reportId = x.scanCall.response.reportId = ''; }],
  ['unrelated source', x => { x.call.request.clearviewId = 'cv-999'; }],
  ['invalid source syntax', x => { x.call.request.clearviewId = x.scanCall.response.report.findings[0].clearviewId = 'private'; }],
  ['incomplete scan', x => { x.scanCall.complete = false; }],
  ['failed scan', x => { x.scanCall.response.ok = false; }],
  ['scan transport error', x => { x.scanCall.error = 'PRIVATE'; }],
  ['missing scan report', x => { delete x.scanCall.response.report; }],
  ['malformed source list', x => { x.scanCall.response.report.findings = {}; }],
  ['missing scan call', x => { x.scanCall = null; }]
]) {
  test(`does not attribute a category with ${name}`, () => {
    const input = fixture(); mutate(input);
    assert.deepEqual(projectLocateStale(input), { status: 'BINDING_MISMATCH' });
  });
}

for (const mutate of [x => { x.call.complete = false; }, x => { x.call.error = 'transport'; },
  x => { x.call.response.ok = 'false'; }, x => { delete x.call.response.error; },
  x => { x.call.response.error = { private: 'PRIVATE' }; }]) {
  test('rejects an incomplete or malformed stale response envelope', () => {
    const input = fixture(); mutate(input);
    assert.deepEqual(projectLocateStale(input), { status: 'INVALID_RESPONSE' });
  });
}

test('omits projection for success, non-stale errors and absent response', () => {
  for (const response of [undefined, null, [], { ok: true, code: 'STALE_REPORT' },
    { ok: false, code: 'PAGE_CHANGED' }, { ok: false, code: 'SOURCE_CLIPPED' }]) {
    const input = fixture(); input.call.response = response;
    assert.equal(projectLocateStale(input), undefined);
  }
});

test('raw private strings and invalid diagnostic contents never enter the projection', () => {
  const input = fixture();
  input.call.response.error = 'PRIVATE ORIGINAL ERROR';
  input.call.response.secret = 'PRIVATE RESPONSE VALUE';
  input.scanCall.response.report.findings[0].evidence = 'PRIVATE EVIDENCE';
  assert.deepEqual(projectLocateStale(input), {
    status: 'CLASSIFIED_NOT_VERIFIED', diagnostic: { phase: 'before-highlight', category: 'source-binding' }
  });
  input.call.response.locateStale.category = 'PRIVATE CATEGORY';
  assert.deepEqual(projectLocateStale(input), { status: 'INVALID' });
  assert.equal(input.call.response.error, 'PRIVATE ORIGINAL ERROR');
});

test('binding failure takes priority over missing or invalid diagnostic metadata', () => {
  const input = fixture(); input.call.request.reportId = 'other-report';
  delete input.call.response.locateStale;
  assert.deepEqual(projectLocateStale(input), { status: 'BINDING_MISMATCH' });
  input.call.response.locateStale = { phase: 'PRIVATE', category: 'PRIVATE' };
  assert.deepEqual(projectLocateStale(input), { status: 'BINDING_MISMATCH' });
});
