# C108 — reject incomplete price amounts

ClearView could read the beginning of an unsupported numeric format as a complete charge. For example, `$1.234,56` became `$1.23`, and `$1 234.56` became `$1`. A rejected amount split across elements could also leave its smaller `$1` prefix in the receipt.

The analyzer now rejects incomplete numeric matches and prevents their overlapping fragments from entering the receipt. It evaluates each separate price independently. A valid `$5/mo` beside an unsupported amount remains available, including when the valid price spans unwrapped sibling elements.

This change does not add international number-format support. Unsupported amounts can be omitted. ClearView's recognized amounts remain an incomplete inspection of the page, not a guaranteed bill total. Source text, source citations, checkbox ownership and financial opt-in rules remain part of the verification contract.

## Verification

The original analyzer baseline failed five malformed-number cases and passed two valid-price controls. The old extension also reproduced wrong totals in two controlled Chromium cases. The first fix passed 140 focused tests but failed a new test where an unsupported amount suppressed an independent, split `$5/mo` price. That failure led to the per-price correction.

The revised code passed 142 focused tests across six files. These cover existing fragmented prices, choice association and reference-price behavior, plus 18 numeric-boundary cases. The checks include ordinary punctuation, valid grouped USD, billing-unit quantities, unsupported-price checkbox association, the unwrapped valid neighbor and conflicting billing units. Source text remains unchanged in the targeted fixtures.

The complete `npm run verify` command passed: 612 analyzer tests, 59 reporting tests, 381 extension tests and 29 deployment checks, plus lint, TypeScript, builds and extension packaging. A separate coverage command passed the same 612 analyzer tests with 98.55% line coverage and 95.69% branch coverage. Coverage measures the exercised code; it does not establish correctness on all websites.

The local verification wrapper reported FAIL after those commands exited zero. Its input list incorrectly treated the generated extension ZIP as immutable. A separate reconciliation confirmed that the other 221 bound inputs were unchanged and that the new ZIP contained exactly the 25 rebuilt extension files. The original failure remains recorded. All 152 retained job members closed; the memory monitor recorded no threshold failure. This is not an all-descendants-zero-exit claim.

The rebuilt extension, `cv-bd7091026d556bc1`, then passed 97 checks across 15 controlled Chromium cases. The three new variants cover unsupported whole numbers, cross-node prefix fallback and the valid split-price neighbor. Scan, Locate, export and review preserve the original text, source identity and unchecked financial proposals. Existing stale-source rejection and explicit-rescan recovery checks also passed. Root inspected the malformed-number receipt and the shared-row receipt/source screenshots: both receipts show only the valid $5 monthly charge.

Source CI and public deployment are separate gates. Consult [the current release record](CURRENT_RELEASE.md) for the published runtime.

## Limits

Controlled Chromium fixtures do not prove behavior on every website or the owner's installed Chrome profile. These results do not establish complete accessibility conformance. No new Google AI review, demo-video acceptance or final hackathon submission is claimed by this cycle.

## Published release

Runtime `cccd876fed9b7169462b266a354ddd4ec7418539` is now public, with extension build `cv-bd7091026d556bc1`. Exact-source CI passed all 22 steps. Vercel reports the deployment Ready in production. Bound local and public gates each passed 42 file checks, 8 routes, 3 expected missing routes and 2 current/C103-predecessor flows. Both flows retained default-OFF financial removal and exact captured-source Restore. Each gate closed all 7 owned members without cleanup errors. Earlier resource-guard failures remain preserved.

The release includes C107's long imported-report reference wrapping fix. See [the current release record](CURRENT_RELEASE.md) and [publication evidence](evidence/goal-cycle-108/release.json). This documentation closure does not change the deployed runtime. The original Google AI conversation stalled before the C109 prompt was submitted; there is no new review result.
