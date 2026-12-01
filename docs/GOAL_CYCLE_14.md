# Cycle 14 — workspace order and responsive repair continuity

## Objective

Make keyboard navigation follow the stacked workspace. Preserve source elements, choices and repair ownership when the viewport changes.

## Findings and changes

The baseline recorded 48 keyboard destinations across six traversals at 320, 768 and 1440 pixels. At narrow widths, the assistant appeared first visually but the sample appeared first in DOM order. Tab after Export jumped into the lower sample and then returned upward to the assistant. Reverse traversal reached a clipped one-pixel file input. Desktop panes were side by side; that baseline did not show the same vertical jump.

The assistant now comes first in stable DOM order. Named grid areas retain the desktop source-left 55% / assistant-right 45% layout. Narrow screens retain assistant above source. Native skip links provide direct keyboard access to either region. Installation and empty-report views use the existing main-content target. The file input leaves sequential Tab order; visible import buttons still support Enter, Space and same-file retry. No positive tabindex, Tab interception, responsive remount or duplicated portal was added.

The independent resize audit found another problem in the controlled medical sample. Its CSS hid “Recommended” below 1200 pixels. That changed the checkbox's visible financial label, so the analyzer correctly refused to restore the original selection. The sample now keeps that label visible and wraps its row. The analyzer and its strict financial source checks are unchanged.

The first grid revision compressed the repair badge. Root's image review prompted measurement: its text Range extended 4.5 pixels beyond the border. Content-sized alignment fixes this. The final badge measures 22.5 pixels wide, has equal client/scroll widths of 21 pixels, and leaves 4.5 pixels before “Recommended.” A regression checks containment and separation after four viewport changes.

## Verification

- Final release gate: 434 tests, lint, type checking and builds pass.
- Browser suite: 64 tests pass locally in 1.1 minutes and on production in 1.5 minutes.
- Extension runtime: 49 checks pass against the final sample build. All 25 extension files are byte-identical to cycle 13. Its 39 fallback checks are retained evidence, not a new cycle 14 run.
- Keyboard regression baseline: six failures and one pass. Seven new order/import tests and six existing focus tests pass after the fix. The existing resized-consent test also passes.
- Actual final three-width captures preserve source HTML and input state. Root inspected the narrow focus view, desktop split and corrected option crop. [Order evidence](evidence/workspace-order-cycle14.json), [narrow view](evidence/workspace-order-320-cycle14.png), [desktop](evidence/workspace-order-1440-cycle14.png), [corrected marker](evidence/workspace-order-320-applied-cycle14.png).
- Two permanent resize flows retain all 77 original source nodes, input values, focus, financial choice and repair state across 14 observations. Both restore exact source attributes and input state. Six isolated resize scenarios also restore exactly. Existing changed-price and disabled-option protections pass. [Responsive source evidence](evidence/responsive-source-cycle14.json).
- Production: 36 current/retained files, eight routes/headers and three missing-resource responses pass. The download matches all 25 tested extension files. Previous/current documents pass opt-in, Apply and exact Restore. [Public identity](evidence/production-cycle14.json).
- [Runtime CI 46577961489](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46577961489) completed successfully for the exact runtime, including the independent contrast fixture.

Runtime `4d0c15a8a23e03a474f77003a54e32d0fb6ff19a` is live at [ClearView](https://clearview-brown.vercel.app/). Vercel `dpl_2JGSNQ5WtdUrjXbTrEuDVg7UJM3M` is Ready. Refresh the web page to use the new assets. The extension download remains 455501 bytes, SHA-256 `39d29359067d5813f120f49cefa488770d8609807ac19c584513dab27f2b3013`. The next staging predecessor is `parentwork/vercel-goal-cycle-14`.

## Google review and design judgment

The same **Audit Clearview Accessibility Copy** conversation received the measured keyboard order, actual captures, badge defect and corrected crop. No replacement conversation was created. Root corrected an unsupported inference that scroll offsets measured portal height, and limited screenshot claims to visible content. Google reported no remaining marker/label clipping in the corrected crop. This is review input; independent keyboard, geometry and source-state checks establish the bounded results above.

[W3C focus-order guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) requires meaningful, operable ordering rather than one universal layout. [W3C keyboard-interface guidance](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) supports predictable section traversal and aligned DOM/reading order. Assistant-first navigation is a design judgment for the primary review task. On desktop it enters the right pane first; native skip links provide direct source access. Human evaluation of that choice remains unverified.

## Limits and next work

The permanent resize matrix uses the medical sample. Broader browser tests cover the other scenarios but do not establish every possible page or responsive condition. Native OS file-picker interaction, human screen-reader use, comprehension and full WCAG AAA conformance remain UNKNOWN.

The R15 movie, Liam narration and 1080p60 output are unchanged. Prior technical audio/decode evidence remains applicable; this cycle makes no new listening or perceptual-sync claim. See [video verification](VIDEO_VERIFICATION.md). A useful next bounded pass is to compare the current-release demonstration with the film's script and visual timing, then address concrete discrepancies through the installed demo workflow.

Public film hosting and final Devpost submission still require separate authorization and eligibility confirmation. The improvement goal remains active.
