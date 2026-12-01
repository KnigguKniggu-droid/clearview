# Cycle 44 — editable text in report evidence

A compiled-analyzer probe found synthetic `contenteditable="plaintext-only"` text in `DP-002` and `WCAG-1.4.3` finding evidence. The lowercase fixture's price extraction excluded it and retained the adjacent public $12/month charge. This established a report-data boundary defect, not external transmission or exfiltration. [Sanitized evidence summary](evidence/cycle44/privacy-boundary.json)

The fix shares the input, textarea, and editable-ancestor exclusion across the generic text helpers and bounded name traversal. It includes true, empty, and plaintext-only editors. The existing conservative policy still excludes a noneditable child inside an editable ancestor; public noneditable content outside an editor remains collectable.

The first full-report test run had **13 failures and eight passes**. A text-helper-only patch still had **nine failures and 12 passes** because uppercase editable keywords bypassed the price collector's separate selector. One synthetic public-$12/private-$317 fixture incorrectly totaled $329. The final change adds case-insensitive matching to the existing editable-price exclusions without changing amount parsing or price association.

All **21 dedicated report-privacy tests** passed within a **127-test focused run**. All **420 analyzer tests** passed. The adjacent public-price cases now require exactly $12/month and no synthetic private marker anywhere in the serialized report. Tests also preserve source identity, text, and field values. These are full-report assertions, not only helper-name checks.

The final actual-extension fixture on `cv-b7ccd4161985d657` passed **25/25 checks**, including absence of every synthetic private sentinel from the Scan response, the exact public $12 monthly total, and unchanged fields, checkboxes, and source nodes. It performed Scan and Locate only. Its separate stale-Locate finding and correction are recorded in [Cycle 43](GOAL_CYCLE_43.md).

![Actual extension panel on the synthetic fixture showing an identified monthly charge of 12 dollars and five issues](evidence/cycle44/extension-scan-panel.png)

The screenshot shows the displayed synthetic receipt. It does not itself prove private-text exclusion; the response assertions provide that evidence. [Capture identity and caption](evidence/cycle44/capture-manifest.json)

Combined local verification passed 745 unit/deployment tests, lint, type checks, builds, and a separate 102-test web E2E run. Historical CI failures, the listener-readiness test setup correction, and its limits remain explicit in the [verification summary](evidence/cycle43/verification.json). Publication and the exact runtime CI now pass; see the [current release](CURRENT_RELEASE.md).

Raw logs and complete synthetic reports remain private. This work does not certify all privacy/export paths or editable mechanisms, whole-WCAG AAA compliance, owner-installed behavior, assistive-technology speech, human comprehension, or audio listening quality. No real user secrets were used in these fixtures.
