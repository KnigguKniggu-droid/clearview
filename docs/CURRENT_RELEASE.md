# Current release — clearer extension feedback at high zoom

The [live ClearView app](https://clearview-brown.vercel.app/) serves verified source [`93ba679`](https://github.com/KnigguKniggu-droid/clearview/commit/93ba679f15ffd32e0123ad21a757b9316dcb198a). The current extension build is **cv-35b61ff90841b334**. Production deployment `dpl_8agcxCoZ4dbWZi5CBKGk4Mu8P7gL` is Ready and passed its public browser check.

The extension now places the full charge description above a compact **Find on Page** button. This leaves room for an actionable error when a source is hidden. In the controlled 400% zoom and increased-spacing case, all 73 error-text fragments and the complete focus ring were visible on their first observation. The button remains 52 CSS pixels tall. The full source-specific accessible name remains intact.

Source identity, newer-focus safeguards, explicit financial opt-in and conflict-aware Restore remain unchanged. A rejected Locate does not change a charge. The web sandbox keeps its existing Warm Civic Daylight layout; this release primarily improves the extension.

## Update the Chrome extension

Use the [installation guide](https://clearview-brown.vercel.app/?view=install) or [verified extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip). Replace the unpacked extension files, reload the extension in Chrome, then refresh the inspected page. Confirm **Installed build cv-35b61ff90841b334**. Deploying the website does not update an unpacked installation.

The ZIP is 466,034 bytes. SHA-256: `9035523c0478783ba7101940681d0abf6a5faa1321397a7f8e642afd6e5e355f`.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47049989861) passed all 24 steps. Inspected results include 43 extension feedback checks, 91 extension zoom checks, 241 web zoom checks and 44 receipt readability checks. Independent review verified the artifact and all 484 extracted browser files, then viewed the original feedback and quote images.

The [loopback gate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47051471786) and [public gate](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47051764706) each passed 12 steps. Both inspected receipts verify 40 files, eight routes, three expected 404s, and current/C117-document Apply, exact Restore and installation. Financial removal remains off by default. Public ZIP and release metadata bytes match the verified package.

See [cycle notes](GOAL_CYCLE_118.md) and [machine-readable evidence](evidence/goal-cycle-118/release.json). These checks do not establish full WCAG/AAA conformance, assistive-technology speech, representative-user comprehension or arbitrary-site reliability in the owner's installed Chrome.

## Retained limits

Two earlier candidates failed obsolete quote selectors. A third failed the keyboard filechooser check. The corrected test acknowledges Chromium interception before the same Enter action; both zoom journeys now pass. The exact earlier cancellation cause remains UNKNOWN. Raw CDP chooser-event arrays are empty; Playwright's actual chooser receipt and DOM events provide the passing-path evidence.

The original Google conversation remains preserved. No new critique was obtained because browser access failed and the native alternative stopped on URL verification.

The private film remains the separate 121.4-second, 1080p60 C116 candidate with unchanged Liam audio. The first capture rehearsal stopped on floating-point zoom equality. The corrected second rehearsal reached real Scan and Find on Page, then failed target visibility. The source and inspector were sharing a window, so one resize invalidated the other intended size. Separate capture windows are planned. A passing rehearsal, native capture and full-film review are still pending. Public video hosting and final submission remain separate decisions.
