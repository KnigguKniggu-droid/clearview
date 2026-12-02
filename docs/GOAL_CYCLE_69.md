# Scan returns keyboard focus to useful results

Ordinary Scan previously disabled its focused button and left focus on the page body. The same happened after rescan and a genuine loading error. This behavior predates the C68 hierarchy change.

Both Scan buttons now use the existing cancellable focus intent. Successful scans focus the result heading. Errors focus an available retry control. If the user moves focus, presses Tab, clicks elsewhere, leaves the window or changes source, completion does not take focus back. Source binding, permissions, financial opt-in, repair logic and styling are unchanged.

## Verification

Build `cv-05e0afd2170e545c` passed **897 tests**, lint, types and build. This comprises 536 analyzer, 53 reporting, 279 extension and 29 deployment tests. The extension includes 175 passing side-panel tests. Five new expectations failed before the fix while seven attention controls passed. Six built-web download and metadata tests passed after the build.

The same controlled installed-extension verifier passed 22 checks on the baseline and 22 on the candidate. Actual keyboard Scan and rescan changed from BODY focus to the result heading. A real loading error changed from BODY focus to the enabled Scan button. All three candidate targets showed a visible 3px focus ring. Trusted Tab during a pending scan preserved the chosen help control after completion.

The source checkbox stayed checked, the source field stayed empty, and no input, change or submit event was emitted. All 25 baseline and candidate extension files remained unchanged during their respective runs. Owned browsers and servers closed normally. One earlier candidate attempt stopped before browser launch because of the memory floor; it is preserved separately from the successful retry.

This probe used a fictional page in an isolated installed extension at 420x900 CSS pixels. Programmatic focus established the initial Scan position; trusted keyboard events then activated it. It does not establish full keyboard-path coverage, physical toolbar behavior or screen-reader speech. Apply, Restore, Locate and export were not performed in this probe.

[Verification evidence](evidence/goal-cycle-69/verification.json), [result focus](evidence/goal-cycle-69/first-scan.png), [retry focus](evidence/goal-cycle-69/loading-failure.png), [preserved user focus](evidence/goal-cycle-69/attention-away.png).

## Release and media limits

This is a locally verified candidate. Public app and download remain C49 while the Vercel account refresh is pending. No new Google audit, Figma synchronization or exact-source CI result is claimed.

The saved goal is active again. A separate local review player pairs the verified C68 film with all 47 matching captions and the corrected transcript. It passed 18 HTTP and 20 browser checks. Medical-chapter framing work continues separately. No new public video upload or final submission occurred.
