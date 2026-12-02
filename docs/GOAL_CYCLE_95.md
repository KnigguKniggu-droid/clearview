# Cycle 95: keep Restore available after an export error

A failed report export disabled **Restore Original Page**, even when ClearView still held an intact applied snapshot. Export also cleared the shared error state, so a successful file operation could erase an unrelated scan error.

The web app now stores export errors separately. Export clears only its own error. The existing alert can show both messages, with the operational error first. Operational errors still reach the unchanged Review/Restore guard. Existing explicit recovery and message-clear paths remain available. Source binding, conflict-aware Restore, financial opt-in, import validation, and C93 focus cancellation are unchanged.

## Verification

- The frozen C93 built baseline failed exactly one enabled-Restore assertion, with test exit 1. The recorded export error disabled Restore while the applied source remained unchanged. The financial proposal was unselected; the source membership remained checked at **$29.99/month**. Baseline cleanup then dismissed the error, reached Restore with Tab, and activated it with Enter. The exact original source returned. Cleanup did not turn the failed assertion into a pass. All 9 owned process members closed; none required termination.
- The candidate passed all **19 report-focus cases**, once each, with no skipped, flaky, or unexpected cases. In the new C95 case, Restore remained enabled while the export alert was present. No dismissal occurred. Tab reached Restore, Enter activated it, and the exact source returned with the membership and $29.99 monthly amount unchanged.
- The coexistence case used an actual Rescan click and a one-use portal-query fault. The recorded input was trusted; the analyzer consumed `'*'` once and the original query method was restored. The app showed the named scan error. A valid report later coexisted with that error, and Restore remained disabled. Failed export retained both errors. A successful export download cleared only the file error. Explicit Rescan then cleared the operational error and permitted exact keyboard Restore.
- `reportPresentImmediatelyAfterFault` was false in that run. This is an observation, not a general timing guarantee or proof that one particular passive event caused recovery. The test records this transient state instead of requiring it.
- Full verification exited0: **1,040 checks** (594 analyzer, 59 reporting, 358 extension, 29 deployment), plus lint, types, builds and packaging. Independent source and saved-receipt/image review found no blocker for this bounded candidate.

The candidate run preserved all 81 built web files, 25 extension files and 116 bound inputs before/after execution. Both runtime guards passed. All 27 owned process members closed, with zero terminated or active members. The loopback server closed. Initial scheduling was deferred for low available RAM; resources recovered naturally. No unowned process was stopped.

The reviewed **320 px and 1440 px screenshots** belong to the existing responsive export tests. Those tests explicitly selected financial removal and showed **$0/month**. They are separate from the new C95 nonfinancial cases at $29.99/month. The reviewer found the alert readable in both samples; the desktop screenshot did not include the upper Restore action. Images do not replace the interaction assertions.

## Verified deployment

Runtime commit `7c2117fbbd3eb1c123a4c6250fe21c68c05b72ce` is pushed. [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46939493548) and its verify job report completed/success, with no annotations. Individual step records are incomplete in the retained API response; no all-steps count is claimed.

Deployment `dpl_8FS8XtK3bE5t4ntXKQk3M2QEsCwD` is READY in production at [the stable alias](https://clearview-brown.vercel.app/) and [the immutable deployment](https://clearview-adc6unr1y-kartikeya-lathi.vercel.app). Both the local and final public release gates passed 40 files, eight routes, three expected 404s and two financial Apply/Restore flows. Each closed all seven owned members, with zero active or terminated members. The final public attempt was `public-guarded-20261202T185650.649370Z`, exit 0. Inputs and source bindings remained unchanged. See [release evidence](evidence/goal-cycle-95/release.json).

The source archive contains 1,510 exact-commit files. The unchanged extension payload matches the local and public package. Detailed private release evidence is retained under `work/goal-cycle-95/release/`.

A later strict public attempt passed 14 file checks, including the current JavaScript and versioned ZIP, then timed out after HTTP 200 while downloading the stable ZIP. Browser cases had not started. Both owned process members closed, with no input changes. A separate HTTP continuation also timed out on a partial ZIP transfer. These attempts remain failed and preserved.

Root also used the actual in-app browser against the live app. The financial proposal began unchecked. Explicit selection and Apply unchecked the source membership and changed its own monthly total to $0.00. Keyboard Restore returned the captured source-panel HTML exactly and the identified monthly total to $29.99. Both versioned and stable ZIP links completed native downloads; both saved files matched the verified 465,703-byte package and SHA256. The installation guide remains open. These are bounded native observations, separate from the strict all-files/all-routes/current-and-predecessor gate. An intervening strict retry stopped at RAM admission before children. All three earlier strict failures and both partial HTTP attempts remain preserved separately from the final public PASS.

## Status and limits

The extension remains **cv-656fb647b9b3d0cd**. Its public package remains 465,703 bytes, SHA-256 `103a39fc516a623932d2e7d2e46da933e5ce5b16404670100735d9c01eb9d9de`. See [verified candidate evidence](evidence/goal-cycle-95/verified-candidate.json) for the earlier candidate checkpoint.

The failures were controlled API exceptions in a fictional sample. They do not establish naturally occurring export or scan failures. The baseline served preserved C93 built bytes while the bound source context already contained the unbuilt candidate; the receipts distinguish these inputs.

The same Google AI conversation reviewed the supplied verification results and found no concrete blocker. Two new image uploads failed, so no Google inspection of those images is claimed. Review feedback is not independent execution. These checks do not establish owner-browser behavior, physical OS-picker ordering, assistive-technology speech, arbitrary-site reliability or whole-WCAG conformance. C94's encoded A/B proof passed technical checks. Both actual clips subsequently loaded, played and reached ended in the in-app browser. Listening and continuous visual comfort remain UNKNOWN. C90 remains the current private film. This work makes no full-film acceptance claim.
