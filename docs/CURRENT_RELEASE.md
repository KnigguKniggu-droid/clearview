# Current release — safer recovery and reopenable reports

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`7427d32`](https://github.com/KnigguKniggu-droid/clearview/commit/7427d32410c0f921bbf04c07d5f612e531970b9a). The public extension build is **cv-29ce13864e48e391**. Deployment `dpl_HNMsxoxNGAK6vz6euS6WNd26mSbG` is Ready in production and passed its public release check.

If Apply or Restore loses its response, ClearView now marks the previous report as historical and requires a new scan before another change. Restore recovers keyboard focus while preserving later user attention. The full focus ring stays visible. Large saved reports can now export and reopen without losing their evidence or original timestamps.

## Update the Chrome extension

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Replace the unpacked files, reload the extension in Chrome, then refresh the inspected page. Confirm **Installed build cv-29ce13864e48e391**. A website deployment does not update an unpacked installation.

The public ZIP is 466,265 bytes. SHA-256: `3771d6a6d59c1f1683c8f7d1b491957d056e5d163b303304c5dbeac6b5737119`.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47086866081) passed all 24 steps. The final local release gate passed 1,119 tests, lint, type checks and builds. Independent review found all 11 inspected CI receipts marked PASS and all 666 named checks explicitly passed. Representative actual-zoom screenshots were inspected. No total Playwright case count is inferred from the artifact.

Real unpacked Chromium tests used a fictional page and deliberately lost two replies after successful content operations. They verified historical amounts, blocked repeated mutations, fresh Scan, exact Restore and later Help focus. Recovery outlines fit at 320, 420 and 768 CSS pixels. The exact CI-built extension passed the same focused behavior and outline check at 420 pixels.

Both the loopback and public release gates verified 41 files, eight routes and three expected missing-file 404s. Current and C118 predecessor documents passed review, explicit financial opt-in, Apply, captured-state Restore and installation checks. Public bytes match the verified staged package. Four existing unversioned resources retain their predecessor bytes after strict UTF-8 LF/CRLF equivalence checks. All other delivery files remain CI-identical.

See [cycle notes](GOAL_CYCLE_127.md), [local verification](evidence/goal-cycle-127/local-verification.json), and [release evidence](evidence/goal-cycle-127/release.json).

## Limits

These tests do not establish arbitrary-site reliability in the owner's installed Chrome, screen-reader speech, representative-user comprehension or full WCAG/AAA conformance. Original Google AI conversation access still returns `Transport closed`; it remains preserved without a replacement conversation or new critique.

The separate private film is 124.333 seconds at 1080p60 with Liam narration. A full muted browser playback completed with five reported dropped frames. Listening, continuous human motion acceptance and the strict house motion target remain open. Public video hosting and final Devpost submission remain separately pending authorization and eligibility confirmation.
