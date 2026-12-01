# Cycle 19 — report export recovery

ClearView now replaces old export feedback on each attempt. A failed save no longer retains the previous download notice. A successful retry clears the old error and re-enables Restore Original Page.

Runtime [bc06b88](https://github.com/KnigguKniggu-droid/clearview/commit/bc06b889c90692d8f3b340cf524e892c21604c63) is live at [ClearView](https://clearview-brown.vercel.app/). Vercel `dpl_DcCJqa2HpXCV5ASe84Sgmgxxwi7s` is Ready. [Runtime CI 46589014038](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46589014038) passed for that exact commit. The full improvement goal remains active.

## Evidence and execution

An isolated Chromium regression first exported JSON successfully, injected one synchronous local-save exception, and retried with the keyboard. The confirmed baseline failed three assertions: the success notice remained during failure, the error remained after retry, and Restore remained disabled after retry. This is a controlled failure test. Actual production occurrence and frequency are UNKNOWN.

The shared JSON/Markdown handler now clears its previous error and notice before attempting an export. Report data, source binding, financial opt-in and repair logic are unchanged.

![Baseline: contradictory error and success after retry](evidence/export-cycle19/baseline-retry-1440.png)

![Fixed: successful retry clears the error](evidence/export-cycle19/fixed-retry-1440.png)

The final 320px [failure](evidence/export-cycle19/fixed-failure-320.png) and [retry](evidence/export-cycle19/fixed-retry-320.png) captures show the error and success states separately. A screenshot does not establish whether a control is enabled. Runtime assertions check that separately.

## Verification

- `npm run verify`: 451 tests, lint, types and build passed, exit 0.
- Local compiled browser suite: 71 passed. After the reviewer requested stronger Restore coverage, the final eight report tests passed again. Product code did not change during that test improvement.
- Production browser suite: all 71 final tests passed, including the stronger Restore assertions.
- At 320px and 1440px, the failure produces no download. The two successful attempts produce readable JSON downloads with no browser download failure. Exported evidence remains equal, excluding only the intentionally fresh export-envelope timestamp.
- Source markup and live checkbox state survive failure and retry. Keyboard focus returns to Export. Keyboard Restore after retry restores the selected membership, the $29.99 monthly receipt and removes repair badges.
- Production checks verified 37 current/retained files, eight HTML routes and three missing-resource 404s. The current and selected previous document both pass explicit opt-in, Apply and exact captured source Restore.
- The native in-app browser showed the menu close, success text and returned focus after export. This observation does not prove an OS disk write.

The extension remains build `cv-573256c1b903a6a5`. Its public ZIP is byte-identical: 455709 bytes, SHA-256 `e58bc63a6a58866fd72176075428f35c89d09e2123229542b9afd78877c5440e`. This web-only fix does not require reinstalling the extension. Prior controlled extension runtime evidence is retained; those suites were not rerun locally for unchanged extension code.

## Review and research

The independent review accepted the narrow fix. Its requested live-checkbox and post-retry Restore checks were added and passed. The same Google AI conversation reviewed three actual screenshots. The lead corrected two unsupported statements: the success message is plain text, and a screenshot cannot prove Restore is enabled during a failure. Restore still stays disabled while an error is active; the fixed behavior is recovery after a successful retry.

[W3C Understanding 4.1.3](https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html) explains how status changes should be available to assistive technology without taking focus. [ARIA22](https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA22) includes checking that the status container exists before its content changes. This research supports a separate next test for repeated identical messages and conditional live-region mounting. This release does not establish spoken announcements or full conformance. Google advice remains review input, not verification.

## Limits and next cycle

The fault occurs before a Blob URL reaches the browser. Cancellation, disk-full errors after initiation and native save dialogs were not simulated. The app's existing “downloaded” copy does not prove OS save completion. The regression enters no form values; it makes no claim about every live input value. Markdown and imported-report failures share the handler but were not independently fault-injected.

R15, Liam narration and 1080p60 remain unchanged. No new listening, continuous playback or comprehension result is claimed. Owner-installed Chrome, human assistive technology and unassisted installation remain UNKNOWN. Public video hosting and final Devpost submission still need separate authorization and eligibility confirmation.

Next bounded candidate: reproduce repeated-identical status-message behavior and check the initial live-region container against primary guidance before choosing any fix. See [machine-readable evidence](evidence/export-cycle19.json). Use workspace `work/vercel-goal-cycle-19` as the next deployment predecessor; it retains the selected cycle 17 resources, not every historical version.
