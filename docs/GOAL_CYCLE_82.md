# Cycle 82: preserve attention during delayed report import

Goal ACTIVE. The web candidate passed local verification and the full built-browser suite. Publication remains pending. The extension remains `cv-bbba3ff383673026`; this cycle does not change its payload, permissions or financial authority.

## Problem and bounded fix

A delayed invalid report import could move focus back to “Open another” after the user scrolled away. Wheel input changed the view without changing keyboard focus, so the existing attention counter did not detect it.

The fix adds a passive capture wheel listener to the existing attention mechanism. A nonzero wheel delta cancels recovery based on an older attention token. Cleanup removes the same listener. No scroll-event listener or `preventDefault` was added. Programmatic scrolling and layout changes alone do not cancel recovery. Existing removed-control recovery, import sequencing, report validation and financial behavior remain unchanged.

Independent source review found no concrete blocker in this six-line change. It did not substitute for browser verification.

## Observed RED and GREEN

The two new cases run at 320 × 800 in Playwright-managed headless Chromium. This is not the owner's Google Chrome window or physical wheel input. The test delays delivery of the real `File.text()` result without changing its text or error. It verifies a trusted browser wheel event and excludes intervening key, pointer and focus events.

| Case | Outer scroll Y | Focus and view after completion |
| --- | --- | --- |
| RED control | 0 → 0 | The exact “Open another” button receives recovery focus. Pass. |
| RED wheel | 0 → 700 → 354 | Completion refocuses the opener and returns it to the viewport. Four assertions fail. |
| GREEN control | 0 → 0 | The exact opener still receives recovery focus. Pass. |
| GREEN wheel | 0 → 700 → 852 | The prior focus identity remains. The opener stays above the viewport. Pass. |

In GREEN, error insertion changes layout, so identical numeric scroll Y is not claimed. The opener's bottom remains at −63.90625 before completion and −63.53125 afterward. Only one trusted wheel event is recorded; no later focus event appears in that observation. The control's change from the initial focus identity is expected because it restores focus to the opener.

Both new cases preserve the saved report title, findings, $334.00 one-time amount and $29.99 monthly amount. They retain the saved-report limitation and expose no Apply/Restore authority. Independent review of both GREEN screenshots confirms the wheel case remains at the saved charges and the control shows the error and focused opener. The error does not force the wheel case back to the top.

## Verification and closure

`npm run verify` exited 0: 594 analyzer, 59 reporting, 308 extension and 29 deployment checks passed, for 990 total. Lint, type checks, build and extension packaging passed.

The full built-web run passed all 125 cases with one worker, zero retries, zero flaky cases and zero skipped cases. This includes the existing removed-focus, navigation, report and Restore regressions. The server closed. Independent hashes match all 74 web distribution files, all 25 extension distribution files and all 112 bound inputs before/after the run and at review time.

The unchanged resource guard passed. Minimum available memory was 5,623,742,464 bytes. Maximum sampled simultaneous owned RSS was 1,112,735,744 bytes against a 1,342,177,280-byte limit. Windows Job accounting ended with 154 observed members, zero active and zero terminated. The directly monitored test process exited 0. No cleanup error was recorded.

## Limits

The new regression verifies vertical wheel diversion during a failed import at one narrow viewport. It checks the state after a 600 ms observation period and retains intermediate samples; it does not certify continuous state at every instant, every device, every successful-import combination or screen-reader speech. The handler also accepts dispatched nonzero WheelEvents; trusted-input evidence comes from the test, not an `isTrusted` filter in the product.

No browser, test or build was rerun by the independent reviewer. No demo audio or movie changed. This document describes a verified candidate, not a deployed release.

Evidence: [verified-candidate.json](evidence/goal-cycle-82/verified-candidate.json), SHA-256 `b17be93452552972b1cbae0681bf0a45f95a68ba0a223073a531d3f6c9cb14b5`.

## Release closure

The release is now verified at [clearview-brown.vercel.app](https://clearview-brown.vercel.app/). This section supersedes the pending-publication statements above. The candidate receipt remains unchanged as historical evidence.

Source commit `b8a5dbeec2d6270424e2cf69848070466351a4f5` passed [CI run 46878569597](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46878569597). All 21 steps succeeded. Archive QA verified 1,477 source files against that exact commit. The source ZIP is 102,039,736 bytes, SHA-256 `ec39b6981a3d6eb6c95ca198063bcd06faa1142c982c25bc05f9c5cb41b8093b`. Independent review matched the archive hash/count and all 122 release bindings.

Both local and public release checks passed: 40 served files, eight routes, three expected missing-file responses and two document cases. The new count is 40; the separately bound C79 predecessor inventory has 42 files. The compatibility case substitutes the saved C79 document once and loads its assets from the tested origin. Both document cases retain default financial opt-in=false and restore the exact captured source after the bounded Apply/Restore check.

The first deployment attempt remains preserved as exit 1, `Not authorized`. A retry from the staged directory with the existing explicit scope succeeded without an account/settings change. The cause of the first failure remains unisolated. Saved inspection confirms Ready production deployment `dpl_4yY8jmN3oiTGSKyViZjX2TDBeLVw` and the public alias.

The public check exited 0 and closed its browser. Both release guards passed with seven observed job members each, zero active, zero terminated and no cleanup errors. The local owned server closed; the public check owned no server. The extension remains `cv-bbba3ff383673026`. The served ZIP is unchanged at 464,969 bytes, SHA-256 `e37a306720b0b01079f9249fc4c95f818c0423aa0ccf6f291d5ef48dcf84f165`.

No new media or broader accessibility guarantee follows from release closure. Evidence: [release-verification.json](evidence/goal-cycle-82/release-verification.json), SHA-256 `796e8efaf151c45698c4496e732c0913773138e46c924b3667819b1264aa482a`.
