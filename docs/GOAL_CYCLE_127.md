# ClearView reliability cycle 127

Published source: `7427d32410c0f921bbf04c07d5f612e531970b9a`. The public extension is `cv-29ce13864e48e391`. [ClearView](https://clearview-brown.vercel.app/) passed its public release check.

## Changes

An interrupted Apply or Restore can finish on the page even if its reply never reaches the inspector. ClearView now labels its previous report as historical and requires a fresh scan before another change. This also covers a failed source lookup after the operation. A confirmed tab switch cancels focus recovery.

Restore now recovers keyboard focus when disabling its button sends focus to the document body. It preserves later keyboard, pointer, scrolling and window attention. A measured follow-up found that the recovery button could fit inside the viewport while its outline extended 5.64 pixels below it. The guarded reveal now includes the full outline.

A valid compact saved report could expand beyond the 1,048,576-byte import limit when exported with indentation. The regression produced a 1,106,341-byte download. JSON serialization now keeps normal reports indented and uses compact output when needed. It preserves the validated saved report, including its source and timestamps. Imported reports remain read-only.

## Local verification

- Final `npm run verify`: exit 0. All 1,119 tests passed: 612 analyzer, 62 reporting, 416 extension and 29 deployment checks. Lint, type checks, builds and extension packaging passed.
- The first extension regression baseline had 14 failures in 32 cases. Those cases pass after the fix. Three further tests cover a clipped ring, an already visible ring and cancelled focus intent.
- The saved-report boundary case failed before the fix. The corrected import → export → reopen browser case passes. It checks actual UTF-8 download bytes and exact normalized report equality. Thirty-eight adjacent report and onboarding browser cases also passed.
- Actual unpacked Chromium checks passed at 320, 420 and 768 CSS pixels wide. They deliver real Apply and Restore messages on a fictional page, then deliberately withhold two successful responses. They verify the changed source, historical amounts, disabled mutations, fresh Scan recovery, exact Restore and preservation of later Help focus.
- The full recovery outline fits at the first settled observation and after two animation frames in all three widths. All owned browser contexts and servers closed. Inputs and built files stayed unchanged.

The local extension build is `cv-2fcb10273d3c8984`. The final public build, `cv-29ce13864e48e391`, comes from the accepted Linux CI artifact. That exact artifact also passed the four focused unpacked-extension behavior cases and full-ring check at 420 pixels.

## Publication verification

[CI run 47086866081](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47086866081) passed all 24 steps. Both downloaded artifacts passed provenance, size, SHA-256 and safe-extraction checks: 64 built files and 484 browser evidence files. Independent review found all 11 inspected receipts marked PASS and all 666 named checks explicitly passed.

The loopback and public release checks each verified 41 files, eight routes, three expected 404s and two document workflows. C118's old document can load its retained assets, apply only reviewed changes, restore captured state and find the current extension download. Four unversioned text resources preserve exact predecessor bytes after strict newline-equivalence checks. The original CI artifact remains unchanged.

Vercel deployment `dpl_HNMsxoxNGAK6vz6euS6WNd26mSbG` is Ready in production. Its public ZIP is 466,265 bytes with SHA-256 `3771d6a6d59c1f1683c8f7d1b491957d056e5d163b303304c5dbeac6b5737119`. See [release evidence](evidence/goal-cycle-127/release.json).

## Evidence limits

The fault-injection checks use isolated automated Chromium and an owned fictional page. They do not establish behavior in the owner's installed Chrome, arbitrary-site reliability, screen-reader speech or full WCAG conformance. The emulated widths are not actual browser zoom.

An initial browser rerun used an older preview server and is retained as old-build evidence. A later current-source run reached the successful export but exceeded the test helper's forward Tab budget across 500 findings. Reverse Tab corrected that helper; no product behavior was changed to satisfy it.

The original Google AI audit conversation remains preserved. The supported native connection returned `Transport closed`; no replacement conversation or new critique was created.

The private 1080p60 film played fully at normal speed in a local browser. Chrome reported five dropped frames during 124.381 seconds. Audio was muted. This does not establish listening quality or continuous human visual acceptance. Public video hosting and final Devpost submission remain separately pending authorization.
