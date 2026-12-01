# Cycle 41 — public-site extension evidence

The actual unpacked extension was tested once on six public pages in an owned isolated Chromium profile. This improves test evidence, not the analyzer's detection rules. It does not establish operation in the owner's installed browser.

The runner now waits for the installed toolbar listener, opens the actual panel, binds each scan to its full URL, numeric tab ID, document token and report ID, and tries one available Find on Page control. A Locate pass requires the expected source outline. It saves complete responses and source/panel screenshots and checks all 25 extension files before and after. No Apply, Restore, transaction or form submission occurred. Scanning assigns source IDs; Locate briefly highlights an element.

| Page | Findings / price entries | Locate | Result |
| --- | --- | --- | --- |
| NHS | 0 / 0 | Not applicable | Pass |
| GOV.UK | 1 / 0 | Source highlight observed | Pass |
| Best Buy | Not scanned | Not attempted | Navigation unavailable |
| Wikipedia: Web accessibility | 103 / 2 | `STALE_REPORT` | Not verified |
| W3C BAD after | 0 / 0 | Not applicable | Pass |
| W3C BAD before | 44 / 0 | Source highlight observed | Pass |

Overall: **INCOMPLETE**, process exit 1. All 25 extension files stayed unchanged at `cv-861638a01939fd3a`. Counts are detector observations, not independently confirmed defects. The two Wikipedia price entries did not enter totals: one had unknown cadence and one used a non-USD currency.

Best Buy rendered content but did not reach `domcontentloaded` within 30 seconds. This is not proof of blocking. Wikipedia returned the stale-report error. Its source screenshots before and after were byte-identical, but the report signature at rejection was not captured. The exact changed field and comparison checkpoint remain unknown. Do not weaken the source check on this evidence.

Syntax and direct ESLint checks passed. An earlier `npx eslint` process failed with `VirtualAlloc failed` before producing lint results; it is preserved as a tooling failure. The final runner derives its default build identity from the inspected manifest and retains an optional exact expected-build override. It describes stale responses without asserting an unobserved source delta. Those reporting/binding edits received static checks; no second full site run occurred.

See the [bounded public results](evidence/cycle41/public-sites.json). Private full evidence remains under `work/goal-cycle-41/`. Next investigation: capture a precise signature difference on a controlled dynamic page and examine the 92 nameless-link observations without presuming that they are false positives.
