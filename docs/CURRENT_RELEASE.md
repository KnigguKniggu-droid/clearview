# Current release — correct Review and Restore command semantics

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`341c026`](https://github.com/KnigguKniggu-droid/clearview/commit/341c02608b1e5cb14c3a25521688f3d79a2a3c9c), now on `main`. Deployment `dpl_Emj8nthYuYDH1vQfNwddZHSEByZh` is READY in production at [the deployment URL](https://clearview-f3al060pa-kartikeya-lathi.vercel.app/). This C182 record covers the December 4, 2026 UTC release. The extension build remains **cv-e263d1b70e0844de**.

The web assistant now exposes **Review Suggested Changes** as a command that opens a dialog (`aria-haspopup="dialog"`). **Restore Original Page** is a plain command. Neither command has `aria-pressed`. The filter buttons retain their real toggle state, and the extension's inline review retains its disclosure semantics. This release corrects accessible control semantics and preserves the existing layout, labels, visual states, focus handling and financial choices. It does not claim measured screen-reader speech or a visible redesign.

Both interfaces retain the prior action-first layout. Opening review applies no change, and optional financial removal starts unchecked. The source-bound inspector, explicit review and conflict-aware Restore remain. The immediately preceding app assets and addressed extension package remain available for a page already open during deployment.

## Chrome extension package

**No reinstall is needed for this web-only fix if Installed build already shows `cv-e263d1b70e0844de`.** The public ZIP and extension payload are unchanged from C177.

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) for a new or older installation. For an older build, restore page changes where possible, replace the unpacked files, reload ClearView in Chrome, refresh the inspected page and rescan. Confirm **Installed build cv-e263d1b70e0844de**. A website deployment does not update an unpacked installation.

The public ZIP is **467,309 bytes**. SHA-256: `f1a1b558e915e4bec8721f5bf61c7113b56c08ea24cc55240e4f7dab9fe25c6f`. The extension payload SHA-256 is `e263d1b70e0844de8f1c6bb3f070a7dffa2f88feeec274dd15b18604e366719e`.

## Verification

[Exact-source feature CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47279367044), job `144860889031`, completed all **25 steps** successfully: **1,187 workspace tests, 29 deployment tests and 173 browser tests**, plus lint, type checks and builds. The new component regression checks command attributes before review, while open, after cancellation, after Apply and after Restore. Browser checks retain keyboard, focus, financial-choice and contrast assertions. The separate [main-branch CI run](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47280659687) was still running at this documentation checkpoint; its result is not represented by the feature-run success.

The retained contrast timelines contain **145 frames** across Review-to-Restore and Restore-to-Review transitions. Both actual visual states and command labels occur in each direction. Every sampled text contrast ratio is at least **7.68:1**. Independent recomputation from the saved foreground and background colors matches every recorded ratio. These samples do not establish full WCAG conformance. The retained 390×844 layout has a 52px Review button and explanation within y=686.21875–801.40625 at scrollY=0; its center hit test passes.

The staged and public HTTP checks each verified **40 files, eight routes and three expected missing-file 404 responses**, including headers and exact package bytes. Four unchanged text resources retain predecessor newline bytes after strict UTF-8 CRLF/LF equivalence checks. Other delivery files are CI-identical. The candidate's web JavaScript matches the exact CI artifact. The immediate predecessor is C177 source `a4093e4207c30509610cf424e6f2274dc7d11a8c`.

**Built candidate, native Chrome:** At 390×844, Enter and Space opened review, Escape cancelled and returned focus, and financial removal remained unchecked. Applying the default nonfinancial choices produced six repair markers and preserved the selected membership and $334.00 one-time / $29.99 monthly amounts. Native keyboard Restore removed the markers, returned focus to Review and restored the original source-markup hash and recorded source state. Review exposed its dialog relationship; Restore had neither pressed nor popup state. Initial focus was programmatic; activation, cancellation, Apply and Restore used native key events. Recorded DOM state and markup hashes do not establish browser event-listener identity.

**Public app, native Chrome:** Enter opened review and Escape returned focus without changing the selected membership, source-markup hash or amounts. The financial-removal proposal remained unchecked. The already-open C177 installation page retained its document identity and old script while fetching the unchanged addressed extension ZIP with the exact bytes and SHA-256 above. This public pass did not repeat Apply/Restore. Those checks belong to the separately verified built candidate.

The [compact C182 evidence record](evidence/goal-cycle-182/release.json) keeps the CI, HTTP and native scopes separate. Installed-extension acceptance in the owner's Chrome remains pending.

## Historical C177 and C178 checks

C177 moved the review action and explanation before issue counts and selected extras. Its CI passed 1,186 workspace tests, 29 deployment tests and 173 browser tests. C178 retained the mobile-layout evidence and repeated the same test counts. Its public Chrome observations covered review, cancellation, default Apply/Restore and current and already-open predecessor downloads. Those dated observations do not replace the C182 public check scope above. See the [preceding release record](https://github.com/KnigguKniggu-droid/clearview/blob/341c02608b1e5cb14c3a25521688f3d79a2a3c9c/docs/CURRENT_RELEASE.md).

## Historical performance scope — C173

The preceding C173 release replaced repeated report-registration traversals with one temporary lookup of private element identities. In that release's connected-Chrome diagnostic with 1,000 owned missing-alt findings, registration changed from 1,000 full-root enumerations to one. Counted descendant visits changed from 1,000,000 to 1,000. The single measured registration samples were 152ms before and 15.2ms after. All findings and checked private source identities were preserved. Empty-report controls did not enumerate the root. These are historical results; C182 did not repeat or extend that performance measurement. See [historical C173 evidence](evidence/goal-cycle-173/release.json).

These fixed-order, instrumented samples measure registration only. They exclude detection and later live validation. They do not establish full-scan latency, statistical speed, installed-extension performance or all-site responsiveness.

## Private media and submission

The retained C125 full-film review master is 124.333 seconds at 1080p60 with Liam narration. The later C149 full-film candidate and C159 corrected opening are separate private artifacts. C159 is a **14.4-second** opening comparison; it does not replace the full film. Its SHA-256 is `fa4fadf90a8e118b146a85823b01e707edec11710eec3aeaa95fe0e1e9e0b475`.

The corrected opening preserves the approved Liam audio and genuine recorded interface. Its ledger identifies historical runtime `d98419b4d5a8cbe190e3542162cecbe07992ca85`; it is not footage of the current extension build. A source audit confirms a 2.05-second hold while the financial qualification remains visible. Shortening it would reduce reading time; no comprehension benefit has been verified. The next gate is normal-speed audiovisual review of that hold, the source transition and the review-before-Apply cues. Technical frame, source and audio-identity checks do not prove listening or small-player comfort. No further picture edit or new capture is claimed by this release.

Public video hosting and final Devpost submission remain separately pending authorization and eligibility confirmation. The published deadline has passed; late-submission permission remains unconfirmed. See [submission state](SUBMISSION.md).

## Limits

The website can react to a changed checkbox. Activating a repaired control still invokes the website's action. A page edit does not cancel a provider subscription or verify a bill. Imported reports remain read-only evidence.

Installed-extension acceptance in the owner's Chrome, arbitrary-site reliability, screen-reader speech, representative-user comprehension, Core Web Vitals and full WCAG/AAA conformance remain unverified. The current browser checks and diagnostic samples do not establish them.

A new review in the original Google AI audit conversation remains pending. The C182 recovery attempt found Google AI signed out, and the original conversation URL was requested. No replacement conversation or new critique is claimed. The private media review, installed-extension acceptance and full WCAG assessment remain separate gates.
