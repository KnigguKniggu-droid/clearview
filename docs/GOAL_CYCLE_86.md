# Cycle 86 — Make unavailable Scan state explicit

Candidate build `cv-c67dcef6724e7a3b` labels the disabled Scan control “Scan unavailable” when no page is ready. Its neutral border appears immediately. This is verified candidate evidence. Source commit and public release are pending; C85 remains public at this verification point.

## Change and safety

Busy state keeps priority and says “Checking this page…”. Ready and previously scanned states retain “Scan this page” and “Scan this page again”. The disabled control uses border `#64748B` and `transition: none`, so the previous active border does not linger during a pending lookup.

The change affects displayed text and disabled appearance. It preserves the native disabled predicate, source identity, command handlers, focus rules, Help, permissions, financial defaults and Restore logic. It adds no automatic Scan or active-tab fallback.

## Verification

The private component baseline failed three of four selected cases; the ready/busy/rescan control passed. The corrected private candidate passed all 229 sidepanel and target-tab cases. An initial verifier failure remains preserved: explicit Retry removes the old Retry element. The corrected assertion requires that old node to disconnect and focus to reach the current connected, enabled Retry. That correction changed no product bytes. Component results do not prove native styling.

The installed C85 baseline then completed four fresh-session cases and failed the Scan appearance requirements in all four. Existing focus and recovery-copy checks passed. The C86 V3 candidate passed all four cases, all 18 Scan checks and all 21 recovery-copy/geometry checks with the actual unpacked extension in Playwright-installed headless Chromium.

The cases cover source closure and source navigation, each with retained attention or a later trusted Help action. Source events are real. The harness discloses a simulated side-panel capability rejection and a controlled delay before invoking the exact real source lookup. It preserves the API result or error. Each case has a separate owned browser and guard; no cases overlap.

All eight disabled observations report the accessible name “Scan unavailable”, native disabled state, 16px text and the immediate neutral border. Opaque computed text and fill colors measure 8.3252:1 contrast. The retained controls and text fit at 420px and 320px. The actual same-source Retry remains available at 320px. Retained attention reaches the exact Retry or ready Scan; later Help keeps exact focus and visible hit-tested geometry.

All four cases retain unchecked financial proposals, clear stale report/Review/Apply/export authority and record no source-field events. Each case sends only its one setup Scan. No Apply, Restore, Locate or export occurs. The closed source cannot be inspected after removal; evidence retains its last live snapshot and events.

`npm run verify` exited 0: 594 analyzer, 59 reporting, 341 extension and 29 deployment checks passed, totaling 1,023. Lint, type checks, build and packaging passed. All 48 bound source/adapter inputs and 25 distribution files match.

Each candidate browser and server closed. The four Windows Jobs contain 15, 15, 14 and 14 observed members respectively, with zero active, terminated or unobserved members. All direct child exits are zero and cleanup errors are empty. Maximum sampled owned RSS is 1,083,363,328 bytes. The guard thresholds remain unchanged.

## Preserved failures and limits

The earlier candidate run remains failed. It exceeded the 1,342,177,280-byte RSS cap at 1,345,597,440 bytes after three case files. Those files exposed the pending-border transition; later settled readings passed. The product fix removes that disabled transition. The fresh-session method does not prove reduced product memory usage or one persistent browser completing four cases. Two wrapper contract defects were corrected before execution without weakening the case assertions or guard.

The evidence does not establish screen-reader speech, owner-profile Chrome behavior, physical-window focus, every viewport/zoom, human comprehension or full WCAG/AAA conformance. Busy Scan timing and transient recovery also rely on component-test scope. No media changed.

The candidate download ZIP is 465,367 bytes with SHA-256 `69e0ba8e314de7c7f7c25bc50175fe832989098597fccf1a7016ffd2310bf149`. The sanitized [candidate evidence](evidence/goal-cycle-86/verified-candidate.json) has SHA-256 `0d8bc1cfd8249fa2e2d5b5545b84885c649c39a2c2f57314c522973319007ce9`. Release validation remains pending.

## Same-conversation visual re-audit

The original Google AI conversation, “Audit Clearview Accessibility Copy”, reviewed the actual 420px and 320px candidate captures. It considered the earlier disabled-Scan affordance concern resolved and identified no further consequential issue in those images. Root also inspected both images. This is untrusted visual review input, not proof of accessibility or comprehension. The response repeated supplied test and contrast facts; those remain grounded in the local evidence above.
