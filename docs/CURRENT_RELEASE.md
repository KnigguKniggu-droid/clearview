# Current release — extension recovery during page changes

The [live ClearView app](https://clearview-brown.vercel.app/) now distributes the extension built from verified source [`9b8a70c`](https://github.com/KnigguKniggu-droid/clearview/commit/9b8a70c558eec97363a6ebacbfa584a0e59a9a86). Production deployment `dpl_DbAcanZbw8JF8NUjSG2gREc4aeUv` is Ready and passed its public release checks. The extension build is **cv-be7f9dc557da3f0a**.

Repeated page changes could previously allow an older lookup to enable Scan for a closed page or display an obsolete source title. The inspector now invalidates older results for every later event from its bound source. Keyboard-focus recovery follows the latest Scan or Retry control only while that same source and uninterrupted user attention still own the recovery. Moving focus or leaving the window cancels it.

Help and privacy text also explain that a website can react to a changed checkbox. Activating a repaired button still invokes that website's action. Financial changes require explicit selection. Restore preserves conflicting later edits. This release changes extension recovery and its download; the web layout retains the C129 long-report reflow fix.

## Update the Chrome extension

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Replace the unpacked files, reload ClearView in Chrome, then refresh the inspected page. Confirm **Installed build cv-be7f9dc557da3f0a**. A website deployment does not update an unpacked installation.

The public ZIP is 466,376 bytes. SHA-256: `a3d687a7181269057848df5e47b0fe7c9bcbbe6887ac58eeb69635a6f2581700`.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47160649045) passed all 24 steps. Local verification passed 1,129 tests, lint, type checks, builds and packaging. The ten focused recovery cases and all 300 side-panel tests passed. Two source-event cases reproduced the first defect before its fix. Two retained-attention focus cases reproduced the second defect before its fix; four focus-cancellation cases already passed.

The loopback and public HTTP checks verified all 40 current or retained files, eight routes, three expected missing-file 404s, headers, exact extension package identity and final input hashes. The local server exited cleanly. Four existing unversioned text resources retain their predecessor bytes after strict UTF-8 CRLF/LF equivalence checks. All other delivery files are CI-identical.

Native-browser checks passed on the staged app, a new public tab, and a public tab kept open across deployment. Financial opt-in started off. Selecting the proposal left the source unchanged. Apply unchecked the selected monthly add-on, changed the identified monthly amount from $29.99 to $0.00, and reported zero skipped actions or conflicts. Restore returned the complete captured source state exactly. The current and selected predecessor have identical HTML and JS/CSS entry bytes; no document substitution was used.

Both public tabs showed the new build and addressed download link. Their observed requests were GETs with status 200 or 304. No console messages were recorded. The installation page was visually inspected at emulated widths of 375, 768 and 1440 pixels. Tab reached its 52px download link with a visible 3px focus outline. Screenshot file saving was denied by the browser tool, so no persisted screenshot comparison is claimed.

See [implementation notes](GOAL_CYCLE_144.md), [release notes](GOAL_CYCLE_145.md), [local verification](evidence/goal-cycle-144/local-verification.json), and [release evidence](evidence/goal-cycle-145/release.json).

## Limits

The repeated-event regressions use controlled Chrome API responses in JSDOM. The native web checks do not establish the owner's installed-extension recovery behavior, arbitrary-site reliability, screen-reader speech, representative-user comprehension, Core Web Vitals or full WCAG/AAA conformance. The selected predecessor check does not cover arbitrary historical cached documents. The original Google AI connection still returns `Transport closed`; no replacement conversation or new critique is claimed.

The private master remains C125, at 124.333 seconds and 1080p60 with Liam narration. C140 is the latest technically verified complete private candidate. Its full decode and muted browser playback checks do not establish listening or viewing comfort. C142 separately verified the short Find alignment preview. Its full-film integration attempt in C143 stopped at the memory guard and did not produce a verified complete movie. No partial output replaces C140 or the master.

Listening, continuous human motion acceptance and the strict house motion target remain open. Public video hosting and final Devpost submission remain separately pending authorization and eligibility confirmation.
