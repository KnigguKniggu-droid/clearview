# Current release — readable long report text

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`85f8ade`](https://github.com/KnigguKniggu-droid/clearview/commit/85f8ade69f78d4110c01820635455398dec658e4). Deployment `dpl_2ANqW9NUyQaEdpH6pauPSAmDXvVn` is Ready in production and passed its public release check. The extension remains **cv-29ce13864e48e391**. This release changes the web inspector.

Long unbroken text in a saved report now wraps within the finding card. Previously, a valid maximum-length explanation could expand the inner inspector to about 66,062 pixels. Show more could then move the focused heading off screen. The fix keeps the start of that heading visible at narrow widths and actual 400% browser zoom. Full text and complete exports remain intact.

Reports still show ten findings per batch. Background scans preserve expanded controls. Successful replacement imports reset the list; pending and rejected imports preserve it. Financial changes remain explicitly opt-in. Source checks and conflict-aware Restore remain unchanged.

## Chrome extension

This web fix does not require a new extension installation. For an older installation, use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Replace the unpacked files, reload the extension in Chrome, then refresh the inspected page. Confirm **Installed build cv-29ce13864e48e391**. A website deployment does not update an unpacked installation.

The public ZIP is 466,265 bytes. SHA-256: `3771d6a6d59c1f1683c8f7d1b491957d056e5d163b303304c5dbeac6b5737119`.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47093886131) passed all 24 steps. Local verification passed 1,119 tests, lint, type checks and builds. Ten focused browser cases passed locally and again on the public site. These include two new maximum-length cases and eight batching, import, focus and passive-scan regressions. The cases cover 320/768/1440-pixel layouts and actual 400% browser zoom.

The two valid pre-fix cases each reproduced five geometry failures. After the fix, the inner inspector has no horizontal overflow or scroll. Show more exposes the beginning of the first new heading. Tab reaches its technical disclosure and returns to report tools. Complete export equality passes. Independent review inspected all four relevant CI screenshots and verified their evidence hashes. Root also inspected the public zoomed disclosure image.

The loopback and public release checks passed 41 files, eight routes, three expected missing-file 404s and two document workflows. Both the current and C128 predecessor documents passed review, explicit financial opt-in, Apply, captured-state Restore and installation checks. Four existing unversioned resources retain their predecessor bytes after strict UTF-8 LF/CRLF equivalence checks. All other delivery files are CI-identical. The extension package remains byte-identical to the preceding release.

See [cycle notes](GOAL_CYCLE_129.md), [local verification](evidence/goal-cycle-129/local-verification.json), and [release evidence](evidence/goal-cycle-129/release.json).

## Limits

These tests do not establish arbitrary-site reliability in the owner's installed Chrome, screen-reader speech, representative-user comprehension or full WCAG/AAA conformance. The new receipts recorded no page runtime errors; general console warnings and network failures were not collected by those cases. The original Google AI conversation remains preserved. Reconnection still returns `Transport closed`; no replacement conversation or new critique is claimed.

The separate private master remains C125, at 124.333 seconds and 1080p60 with Liam narration. C140 is the latest technically verified complete private candidate. It integrates the medical comparison and Apply/Restore framing changes, preserves the full narration, and passed full decode and a muted browser playback check. That playback does not establish listening or viewing comfort. C142 separately verified the short Find alignment preview. Its full-film integration attempt in C143 stopped at the memory guard and did not produce a verified complete movie. No partial output replaces C140 or the master.

Listening, continuous human motion acceptance and the strict house motion target remain open. Public video hosting and final Devpost submission remain separately pending authorization and eligibility confirmation. These private media changes do not change the public app or extension release above.
