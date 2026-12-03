# Current release — manageable findings lists

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`4ae4e6c`](https://github.com/KnigguKniggu-droid/clearview/commit/4ae4e6c9a7e7a90872075d5541793d55186309e1). Deployment `dpl_FPGquGBqSJSqsKBM6qb8whs3GYHK` is Ready in production and passed its public release check. The extension build remains **cv-29ce13864e48e391**; this cycle changes the web inspector.

Long reports now show ten findings at a time. Show more appends a batch and focuses its first heading. Background scans preserve the expanded list and the exact Find on Page control. Successful replacement imports reset the list; pending and rejected imports preserve it. Exports still contain every finding. The previous release's safer Apply/Restore recovery and reopenable reports remain included.

## Update the Chrome extension

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Replace the unpacked files, reload the extension in Chrome, then refresh the inspected page. Confirm **Installed build cv-29ce13864e48e391**. A website deployment does not update an unpacked installation.

The public ZIP is 466,265 bytes. SHA-256: `3771d6a6d59c1f1683c8f7d1b491957d056e5d163b303304c5dbeac6b5737119`.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47090728866) passed all 24 steps. Local verification passed 1,119 tests, lint, type checks and builds. Eight new browser cases and 38 adjacent import/Locate/preference cases passed locally. All eight new cases passed again on the public site. They cover 320/768/1440-pixel layouts, first/final batch focus, complete exports, replacement-import focus and passive-scan continuity. Independent review inspected six actual CI focus screenshots and found all 11 inspected status receipts marked PASS.

The extension package has the same bytes as the preceding release. Its recorded recovery and focus checks remain in the C127 evidence; they were not relabeled as new C128 tests. The current CI also passed the required extension regression checks.

Both the loopback and public release gates verified 41 files, eight routes and three expected missing-file 404s. Current and C127 predecessor documents passed review, explicit financial opt-in, Apply, captured-state Restore and installation checks. Public bytes match the verified staged package. Four existing unversioned resources retain their predecessor bytes after strict UTF-8 LF/CRLF equivalence checks. All other delivery files remain CI-identical.

See [cycle notes](GOAL_CYCLE_128.md), [local verification](evidence/goal-cycle-128/local-verification.json), and [release evidence](evidence/goal-cycle-128/release.json).

## Limits

These tests do not establish arbitrary-site reliability in the owner's installed Chrome, screen-reader speech, representative-user comprehension or full WCAG/AAA conformance. Original Google AI conversation access still returns `Transport closed`; it remains preserved without a replacement conversation or new critique.

The separate private film is 124.333 seconds at 1080p60 with Liam narration. A full muted browser playback completed with five reported dropped frames. Listening, continuous human motion acceptance and the strict house motion target remain open. Public video hosting and final Devpost submission remain separately pending authorization and eligibility confirmation.
