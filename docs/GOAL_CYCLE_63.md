# Cycle63 — match the review cursor to its disabled state

**Locally verified candidate; not publicly deployed.** Build `cv-0cb53bc30e1db86c` gives disabled review labels and checkboxes the same unavailable cursor as disabled buttons. The underlying stale-review protection already worked. This is a small interface consistency correction, not a security or financial-consent fix. [Sanitized evidence](evidence/cycle63/verification.json)

## Baseline and change

The installed baseline correctly rejected a deliberately stale nonfinancial Apply. Its disabled labels then retained `cursor: pointer` on the label, title and body, while the input used `default`. Twelve actual clicks across two proposals and two widths changed no selection and sent no command. The enabled and disabled labels therefore used the same cursor cue despite different behavior.

The only production edit adds `cursor: not-allowed` to labels and inputs inside disabled review fieldsets. It changes no event handler, selection rule, font, color, spacing or geometry. It does not add `pointer-events: none` or use cursor styling as a safety boundary. Native disabled fieldsets remain responsible for preventing interaction.

The [HTML fieldset definition](https://html.spec.whatwg.org/multipage/form-elements.html#attr-fieldset-disabled) explains disabled propagation to controls, with a first-legend exception. ClearView's legends contain no controls. The [CSS UI Level4 working draft](https://www.w3.org/TR/css-ui-4/#propdef-cursor) describes the unavailable cursor's meaning. This is an interface choice consistent with the app's buttons, not a new WCAG cursor requirement.

## Actual installed candidate

The fictional source began with a selected membership and a $12 monthly fee. Review kept the financial removal proposal unchecked and selected only the nonfinancial fee-highlighting proposal. The harness deliberately changed the fee text to $13, then used actual Apply with the original report and source binding. The extension returned `STALE_REPORT`. Complete source snapshots show no further change after the deliberate fixture edit.

At 320 and 420 CSS px, height 900 and device scale 1, actual title, explanation and blank-padding clicks tested disabled financial and nonfinancial labels. All **12 clicks** preserved every selection and command count. Labels, text, inputs and actual hit targets now computed `not-allowed`. Ancestor fieldsets were disabled and their inputs matched `:disabled`; the inputs' own `.disabled` property was false because the ancestor supplied the state.

Actual Close Review, Scan again and reopening produced a fresh source-bound report with the $13 fee. The financial proposal remained unchecked. Enabled labels/text returned to `pointer`, and the input returned to its baseline `default`. One enabled nonfinancial click-and-restore pair worked. No Apply followed recovery.

The command sequence was exactly **Scan → rejected nonfinancial Apply → Scan**. No financial Apply, Locate, Restore or export occurred. The source membership remained selected, the email remained empty, and source actions/input/change/submit events remained zero. The deliberate fee edit is kept distinct from extension changes.

Complete initial and recovery reports match baseline after removing timestamp only. IDs are unchanged. All measured geometry and selection fields match. Both settled screenshots are byte-identical to baseline; screenshots do not capture the physical mouse cursor, so computed-style observations establish the cursor change. Candidate color values were newly recorded, not presented as missing baseline measurements.

![Actual scrolled 320 px stale review, with disabled Apply and enabled Close Review](evidence/cycle63/stale-review-settled-320.png)

## Verification and limits

Full verification passed **883 tests**, lint, types and builds with exit0. The five focused web checks passed: four metadata/recovery cases and one actual download whose complete ZIP payload matches the installed candidate. The full 102-test web suite was not rerun: all **36 non-download web files** have identical bytes and inventory. The earlier 13/35 native suites were not relabeled as new runs; the current actual stale-state and recovery audit provides this change's native verification.

All three extension JavaScript payloads have unchanged byte hashes. The entry filename changed during the build, which caused an initial path-based check to stop; a complete before/after hash inventory established equality. The compiled entry CSS differs by only the approved cursor rule. The separate font CSS is identical. An initial CSS check assumed one file and stopped before comparison; its corrected inventory distinguishes those two files. Both method failures remain recorded.

All 25 candidate extension files stayed unchanged during native verification. Owned contexts and servers closed. The web preview was intentionally stopped after the successful tests. No new test that merely mirrors this CSS rule was added.

The public app/download remain Cycle49 pending the existing Vercel sign-in refresh approval. Google review awaits the Chrome connector update in the same conversation. Exact-source CI is not yet observed. Busy timing was not separately exercised; a shared selector does not prove every state transition. No whole-WCAG, physical-touch, owner-installed, human motor-usability or comprehension claim follows. Liam and the accepted 1080p60 film were not edited. See [current release evidence](CURRENT_RELEASE.md).
