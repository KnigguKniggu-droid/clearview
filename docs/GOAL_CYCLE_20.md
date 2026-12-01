# Cycle 20 — clear feedback for repeated report exports

ClearView now distinguishes each export attempt. Success says **report prepared** and directs users to browser downloads. Failure retains its specific explanation and a retry instruction. The extension keeps page warnings separate from export errors, so retry cannot hide a changed-page warning.

Runtime [1db18fb](https://github.com/KnigguKniggu-droid/clearview/commit/1db18fbe169fcb7e84ff789487cdb9286345e863) is live at [ClearView](https://clearview-brown.vercel.app/). Vercel `dpl_DJ97hQQPXrdEiAETY2JdmJW1HK8t` is Ready. [Runtime CI 46592723310](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46592723310) passed for that exact commit. The full improvement goal remains active.

## Evidence and execution

Before this change, repeated identical success and failure messages produced no relevant DOM text mutation. The empty workspace status container already existed; its initial absence was not a defect. The web feedback measured 14px. Seven new extension tests also reproduced repeated-message gaps, stale export feedback and overwriting of unrelated page errors.

Each export now includes a visible **Export attempt N.** suffix after the outcome and action. The number counts attempts, including failures. Web Reset Demo and scenario changes restart it. Opening a saved report without resetting retains it. The extension restarts it on its existing tab-context reset and keeps it across ordinary rescans. Success means preparation and a browser download request, not confirmed OS save completion.

Status and alert regions explicitly use `aria-atomic="true"`. Export keeps focus on its control. Web session notices now use 16px text at all tested widths. The extension uses separate export-error state to retain page errors and operation history. Report serialization, source binding, financial opt-in and repair logic are unchanged.

![Web export failure at 320px](evidence/export-cycle20/web-failure-320.png)

![Prepared report feedback at 1440px](evidence/export-cycle20/web-prepared-1440.png)

## Verification

- `npm run verify`: 458 tests, lint, types and build passed, exit 0. This includes 219 analyzer, 52 reporting, 158 extension and 29 deployment tests.
- Local compiled browser suite: 79 passed. Production suite: 79 passed. The 16 focused report tests also passed before the broader runs.
- New web cases cover JSON and Markdown, live and saved reports, at 320px and 1440px. Each checks success, identical success, failure, identical failure and retry; actual downloads, changed feedback, persistent status node, keyboard focus and source/read-only preservation pass.
- The first fixed test run had four incorrect expectations: saved reports should retain their read-only notice after failure. The assertion was corrected; the application was not changed to remove that notice.
- Six web feedback states at 320px, 768px and 1440px measured 16px text, no horizontal overflow and contrast of 9.448:1 for status text and 7.597:1 for error text. Review caught an initial viewport-only overflow assertion. The corrected probe checks document scroll width against usable client width and passes. These controlled Chromium runs had no scrollbar-width reduction; they do not establish docked-panel or classic-scrollbar behavior. These are scoped text measurements, not a full conformance result.
- Fresh controlled extension suites passed 52 runtime checks, 39 fallback checks and 13 contrast groups. A separate integration passed 34 checks, seven attempts, four JSON downloads and five measured 320px feedback states.
- A real fixture edit made Apply reject stale evidence. Export failure and retry preserved that page error and stale guard. The injected long error wrapped without clipping. Focus and the status node remained stable.
- Public verification passed 39 current/retained files, eight HTML routes, three missing-resource 404s and two previous/current document opt-in, Apply and exact captured-source Restore flows.
- The native app tab showed attempts 1 and 2 after keyboard exports, a closed menu and focus returned to Export. This observation does not prove an OS disk write.

![Extension retry retains the changed-page warning](evidence/export-cycle20/extension-page-error-with-retry-320.png)

The [long-error capture](evidence/export-cycle20/extension-long-failure-320.png) deliberately uses injected test copy. The [saved-report Markdown capture](evidence/export-cycle20/saved-markdown-320.png) remains read-only. Images from separate cases are not a chronological sequence. [Machine-readable evidence](evidence/export-cycle20.json) records measurements and artifact bindings.

## Review and research

ECC frontend accessibility and browser QA guidance informed this cycle. [W3C ARIA22](https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA22) supports an existing status container and explicit atomic context. [MDN status guidance](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role) explains polite status updates without moving focus. Neither source prescribes an attempt counter or establishes its usability benefit.

The independent source review accepted the change. The same Google AI conversation reviewed the proposal, three actual web captures and two extension captures. It found no concrete clipping in those images. The lead corrected unsupported assumptions about scenario resets, chronological test order and source preservation inferred from pixels. Google raised comprehension of snapshot age as a possible participant-research question; it is not a confirmed defect or test result.

## Release and limits

The new extension is `cv-9b3334451a4cae16`. Its 25-file public ZIP is 455808 bytes, SHA-256 `a15d199f30e0cb2dce5b590ab3c22bf22ae93b744066b33b110dc00587604adc`. Payload digest: `9b3334451a4cae165c8771f55c30f345a37105afd5d9f6cf14f989e9704c2bac`. Compare **Download build** with **Installed build**. Existing unpacked installations need the new files, a Chrome extension reload and a refresh of the inspected page. A website deployment alone cannot update them.

Fault injection stops before a Blob URL reaches the browser. OS save cancellation and disk errors after initiation remain untested. DOM changes do not establish spoken announcements. User comprehension, owner-installed Chrome, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN. The earlier owner Chrome access denial was not bypassed.

R15, Liam narration and 1080p60 remain unchanged. No new listening or continuous-playback result is claimed. Public film hosting, final Devpost submission and eligibility remain separate gates. Use workspace `work/vercel-goal-cycle-20` as the next deployment predecessor. The next bounded candidate is report snapshot-age communication, after reproducing its actual behavior.
