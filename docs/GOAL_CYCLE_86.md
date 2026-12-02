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

## Release closure — 2 December 2026

Source [`2d95da5`](https://github.com/KnigguKniggu-droid/clearview/commit/2d95da5251de861fb7c23dc29b4637d3ab26520e) is now released. [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46918988059) passed all 21 steps. Deployment `dpl_65qZERnT43bAJWCLsunyqnnodasD` is Ready at the [immutable deployment](https://clearview-hygak65yo-kartikeya-lathi.vercel.app) and the [public alias](https://clearview-brown.vercel.app). The candidate evidence above remains a historical pre-release record.

The local check at `local-guarded-20261202T155205.495133Z` and public check at `public-guarded-20261202T155453.868102Z` both exited 0. Each passed 40 exact files (39 current, one retained), eight routes, three expected 404 responses and two current/C85-predecessor interaction cases. Each case kept financial opt-in off by default, applied only after explicit selection and restored the exact captured source properties. The predecessor case uses the frozen predecessor document against the current deployment.

The earlier local attempt at `local-guarded-20261202T154820.088932Z` remains an admission failure. Available RAM was 1,992,183,808 bytes, below the unchanged 4 GiB requirement. No child or browser started. The later local and public runs passed the same guard. Each closed all seven observed Windows Job members, with zero active, terminated or unobserved members and no cleanup errors. The public browser closed; no local server was started for that public run. Maximum sampled public owned RSS was 571,502,592 bytes.

All 113 bound payloads and seven dependencies match. Both run receipts confirm unchanged release inputs and HEAD. Public file hashes match the local checked files. The public extension ZIP remains 465,367 bytes with SHA-256 `69e0ba8e314de7c7f7c25bc50175fe832989098597fccf1a7016ffd2310bf149`. The local extension archive is 462,278 bytes with SHA-256 `806fa37fb7e330b8f7f3f10657db170715774f5d1e8dd46ba1c731665b6a576d`; its container differs, but all 25 extracted payload files agree.

The source archive contains 1,489 exact-source files. It is 102,094,852 bytes with SHA-256 `0c433b54fc7561c1280d45f7403810e2af4713f58025cdb7c7648f3338876e87`. Its candidate/deployment-pending annotations describe the archive creation point. The later release receipts supersede those annotations without rewriting the original evidence. Archive QA checks a preserved historical C76 movie; it does not establish current media acceptance.

The sanitized [release evidence](evidence/goal-cycle-86/release-verification.json) has SHA-256 `73ab7af2737d77df7e5bcc535c2cd24fd81c2c35e77919184730353d8524eefa`. The candidate JSON remains unchanged. This closure adds no owner-profile, screen-reader, arbitrary-site or whole-WCAG claim.
