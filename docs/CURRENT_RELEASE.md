# Current release — persistent feedback and keyboard recovery

The [ClearView app](https://clearview-brown.vercel.app/) serves runtime source [`3444f8c`](https://github.com/KnigguKniggu-droid/clearview/commit/3444f8c71d4594aa01f45b1217a76601a1a4d41d). Vercel deployment `dpl_HKwSihzTkKTsNuVbvYueKb1T7o37` is Ready in production. The extension remains **cv-0b57f5dc1970432c**.

Find on Page now keeps a connected error message through background scans. If the page replaces a source and removes the focused receipt button, ClearView moves focus once to Rescan and exposes the recovery message. The recovery respects newer focus, scrolling and document departure. It does not take focus if the removed button did not hold focus.

Exact source identity remains enforced. A rejected request cannot highlight an equal-text replacement or change a financial choice. Explicit Rescan updates the status. A fresh Find on Page request can then locate the current source. Financial removal still starts unchecked and requires Apply. Warm Civic Daylight and the extension payload are unchanged.

## Verification

- [Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47035070868) passed all 23 steps, including verification, analyzer coverage, browser tests and web/extension receipt-zoom checks.
- Independent evidence review checked all ten recovery records, 32 related file hashes and ten screenshots. At 320×640, the removed-opener case shows Rescan focus and the complete status before test-side framing. The connected-error case retains the same message node after a real background scan. Five suppression cases preserve the expected receipt position within 0.219 px. These use controlled callback ordering; wheel and departure are synthetic events.
- The unchanged release verifier passed on the [hosted loopback stage](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47036283991) and [public site](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47036763137). Each checked 40 files, eight routes, three expected 404s and current/C114-document Apply, Restore and installation journeys. Financial removal remained off by default. Restore returned the exact captured source. Current download labels and bytes matched.
- Public index bytes match the verified stage. Original CI artifacts remain unchanged. A separate delivery tree preserves four exact predecessor resources with CRLF/LF-only differences. The other 35 web files and all 25 extension files are CI-byte-identical.

See [C115 evidence](evidence/goal-cycle-115/release.json) and [cycle notes](GOAL_CYCLE_115.md). The source archive contains 1,535 runtime-commit files: 102,656,112 bytes, SHA-256 `353f34d1d5712232d96349a996fbb941b9be4a40e5cab4ee61c2fefc9bfa5960`. Later documentation is outside these frozen bytes. The auxiliary release-test branch is separate from the product branch. C115 is the next predecessor.

### Additional recovery verification

[C116 exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47039114522) passed all 23 steps at `f327ca0abff12721b73c0bb520e82f927b116e1b`. All eight new recovery journeys at actual 200% and 400% Chrome zoom passed, including increased text spacing. The receipt-zoom runner passed 236 checks. Independent review verified 41 retained file hashes and inspected 12 screenshots. The app and extension source remain identical to runtime `3444f8c`; no new deployment or extension update was needed. See [C116 notes](GOAL_CYCLE_116.md) and [verification evidence](evidence/goal-cycle-116/verification.json).

At 400% zoom with increased text spacing, the connected source-change error remains a usability limit. Its message persists and is reachable after scrolling, but none of its 71 text fragments is initially visible. The removed-button recovery cases show their complete message and focus ring initially. These are distinct results.

## Limits and retained failures

The first candidate CI remains failed: 136 browser tests passed and five absolute-scroll assertions failed. The final test-only correction measures visible receipt position while retaining source and focus checks. The mechanism behind the 84 px document-scroll change remains UNKNOWN. Local fixed attempts retain admission and owned-memory failures. Hosted checks do not establish a Windows resource-monitor pass. No guard was weakened or unrelated process stopped.

Native physical-wheel and window-switch behavior, actual assistive-technology speech, this recovery behavior at every zoom setting, human comprehension and full WCAG/AAA conformance remain unverified. Existing receipt-zoom measurements are geometric checks. They are not a certification. Hosted gates use isolated Chromium and one predecessor document; they do not establish arbitrary-site reliability in the owner's installed Chrome.

The original Google AI conversation remains preserved. The latest native-control attempt stopped at a mandatory URL-verification check before Tab Search or prompt entry. Earlier focus-emulation timeouts remain recorded. No new critique, replacement conversation or image review is claimed.

## Extension and media

The [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip) remains 466,016 bytes, SHA-256 `cecc9a0351acac7c39f40d59cf4989deabec01aa8336ac542122558a11996843`. If Installed build already reads `cv-0b57f5dc1970432c`, this release requires no extension update. Otherwise, use the [installation guide](https://clearview-brown.vercel.app/?view=install). A website deployment does not update an unpacked extension.

The private C106 film remains unchanged: 121.4 seconds, 1920×1080 at 60fps, with Liam narration. A 230-frame opening proof has rendered and passed technical checks and two bounded visual reviews. It shows Review choices during the matching narration and preserves the exact original Liam PCM slice. Full-film integration is prepared but has not launched because recent resource readings were below the unchanged admission thresholds. Continuous playback, human listening and full workflow acceptance remain open. The later extension Locate result also needs more readable screen time. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation.
