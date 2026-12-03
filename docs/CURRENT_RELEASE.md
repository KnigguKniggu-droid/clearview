# Current release — visible source feedback at high zoom

The [ClearView app](https://clearview-brown.vercel.app/) now serves runtime source [`6dfc6df`](https://github.com/KnigguKniggu-droid/clearview/commit/6dfc6dfcb6e1bb475591965188759b5043c2a80e). Deployment `dpl_74fr3QHVi3o2SGeneoWvBbZ7c5D7` is Ready in production and passed its public browser gate. The extension remains **cv-0b57f5dc1970432c**.

Receipt charges now place a compact **Find on Page** button below the charge information. At actual 400% Chrome zoom with increased text spacing, the connected-source error and the button's complete focus ring are initially visible. The button retains its source-specific accessible name and exact source binding. A rejected Locate does not change a charge or financial choice.

The existing attention and recovery safeguards remain. Background scans preserve feedback. Explicit Rescan replaces the recovery notice. A fresh Locate uses the current source. Newer focus or scrolling prevents an old request from pulling the user back. Financial removal starts unchecked and requires Apply.

## Verification

- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47043055896) passed all 23 steps. The web receipt-zoom runner passed **241 checks**, including eight recovery journeys.
- Independent artifact review verified the archive, results and six viewed screenshot hashes. The 400% text-spacing case shows **71/71 error fragments**, **10/10 action-label fragments**, a 52px action and its full 3px focus ring before helper scrolling. The padded error box extends 0.043 CSS pixels beyond the viewport; complete text visibility is the measured result.
- The [hosted loopback gate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47044757031) and [public gate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47045259620) each passed all 12 steps: 41 files, eight routes, three expected 404s, and current/C115-document Apply, Restore and installation journeys. Optional financial removal stayed off by default. Restore returned the exact captured source.
- Production index bytes match the verified delivery. Four reviewed CRLF/LF-equivalent resources preserve exact predecessor bytes. The other 35 web files and all 25 extension files remain CI-byte-identical.

See [C117 notes](GOAL_CYCLE_117.md) and [release evidence](evidence/goal-cycle-117/release.json). The exact runtime source archive contains 1,540 files: 102,675,565 bytes, SHA-256 `721d0538aa335cc90dee06e7e9b31eacc255566b28b560099e28ab80e69a7798`. Later documentation is outside those frozen bytes.

## Retained failures and limits

The [first candidate run](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47041632938) remains failed. It timed out waiting for the 400% keyboard file chooser before reaching the new Locate cases. Passive diagnostics were added without changing the keyboard path, timeout or assertions. Both chooser paths passed in the next run. The earlier timeout's cause remains **UNKNOWN**.

The first deployment attempt returned **Not authorized**. Deployment succeeded after explicitly selecting the existing authorized team. No account or permission change was made.

These are controlled isolated Chromium checks. They do not establish physical-wheel behavior, native window switching, actual assistive-technology speech, representative-user comprehension, full WCAG/AAA conformance, or arbitrary-site reliability in the owner's installed Chrome. The original Google AI conversation remains preserved. C117 sent no prompt and received no critique because the original-tab read timed out.

## Extension and private film

The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) is unchanged: 466,016 bytes, SHA-256 `cecc9a0351acac7c39f40d59cf4989deabec01aa8336ac542122558a11996843`. If Installed build already reads `cv-0b57f5dc1970432c`, no extension update is required. Otherwise, use the [installation guide](https://clearview-brown.vercel.app/?view=install). A website deployment does not update an unpacked extension.

A separate isolated extension check found a remaining high-zoom defect. At 400% plus text spacing, a long source label makes its button 230px tall. The clipped-source error is initially offscreen (0/73 text fragments visible), and the focus ring is clipped. All 32 safety and attention checks pass, including genuine refusal, financial invariance and newer Help focus. Later scrolling makes the error reachable; it does not establish initial visibility. A compact extension Find on Page button below plain source text is the next planned change. It is not included in this unchanged extension build.

A new private full-film candidate is 121.4 seconds at 1920×1080/60fps. It integrates the reviewed opening proposal detail and preserves the complete original Liam audio exactly. Technical checks and two bounded encoded-opening reviews passed. Continuous playback, human listening, complete reading time and the house motion gate remain open. The later extension Locate result still lasts only 0.7 seconds. Public video hosting and final submission remain pending separate authorization and eligibility confirmation.
