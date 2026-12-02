# Cycle 83 — Reuse the inspector after worker restart

The extension candidate reuses the existing inspector for the same source tab after its service worker restarts. It preserves the report and open Review instead of opening a second inspector. Candidate build: `cv-b4c935a96a093566`. This document records verification before publication.

## Evidence and correction

The previous fallback cache existed only in service-worker memory. The installed-runtime RED test kept the inspector open, stopped the exact worker, observed its absence, and started the worker again. A later worker time origin, missing old sentinel and ready action listener proved a new execution even though Chrome reused the worker TargetID. The next toolbar action opened a second inspector for the same source. The assertion failed with `2 !== 1`.

The correction queries the exact generated extension URL only when the cache is empty. It validates the returned tab's current ID and URL before caching or revealing it. It preserves source identity, deadlines, cancellation after attention changes and pending-click coalescing. An uncertain query or discovered-tab lookup does not open another inspector or arm a popup. No permission or persistent storage was added.

Independent review caught an intermediate timeout path that could still arm a popup. The revised catch order and a delayed-lookup regression cover timeout, late settlement and a new explicit retry. All 67 background tests passed, including 14 C83 cases.

## Installed-runtime result

The candidate passed the same bounded test in Playwright-installed headless Chromium with the actual unpacked extension. Only the `sidePanel.open` rejection was simulated to select the fallback path. Worker termination, restart, toolbar actions, Scan and Review were real runtime operations.

The query returned one exact inspector before and after the second toolbar action. Its tab, document nonce, report, open Review and default-off financial proposal remained unchanged. Source fields and the source-event list also remained unchanged. The test performed no Apply, Restore, Locate, export or financial action.

The before/after screenshots are byte-identical. Independent image review shows the full optional-extra card, unchecked proposal, non-cancellation wording and Apply/Cancel controls. This is saved-image evidence, not a claim about human comprehension or continuous interaction.

All 40 bound inputs, including 29 product source files, and all 25 extension distribution files matched at independent review. The browser and server closed. All 13 observed Windows Job members closed, with zero active, zero terminated, zero unobserved short-lived members and no cleanup error. The unchanged resource guard passed. Maximum sampled owned RSS was 982,712,320 bytes; this is not a continuous peak claim.

`npm run verify` exited 0: 594 analyzer, 59 reporting, 322 extension and 29 deployment checks passed, for 1,004 total. Lint, type checks, build and extension packaging passed. The candidate ZIP is 465,122 bytes, SHA-256 `cd6b4b7ba5055953e9a5f2592a95c3edfc8aeb0db33c4b35d0f5c24c056aa05a`.

## Preserved failures and review context

The first browser attempt failed the unchanged memory-admission gate before any child launched. A later V1 attempt incorrectly required a different worker TargetID and stopped before the second toolbar action. Both failures remain preserved. Neither is the genuine V2 duplicate-inspector RED. V2 separately proved the execution reset and then recorded the duplicate. Its 14 owned job members closed cleanly.

Browser Use URL policy denied access to the owner's installed inspector. No alternate access to that installed instance was attempted. The isolated runtime test does not establish owner-installed behavior.

The existing Google AI conversation, **Audit Clearview Accessibility Copy**, was recovered through visible history. No replacement conversation was created. Google supplied two reasoning-only hypotheses about unsupported-page recovery and source closure. It did not inspect or test the app. Those hypotheses are not reported as defects; source review and separate RED evidence established the worker-restart issue.

## Limits

This case covers a loaded inspector after forced worker restart. It does not measure natural idle-eviction frequency, discarded inspectors, multiple pre-existing inspectors, cross-window focus or all browser versions. Unit tests cover additional deadline, attention and source-invalidation branches; those mocks do not prove browser permissions.

No new full built-web suite, screen-reader speech, owner Google Chrome, WCAG AAA certification, movie change, human listening or complete demo-workflow result is claimed. The existing media remains unchanged. CI and deployment are separate publication gates.

Evidence: [verified-candidate.json](evidence/goal-cycle-83/verified-candidate.json), SHA-256 `7ddbb7614919411580224b44a178f1d4e07f77d32213be04df11671ec0061b7b`.
