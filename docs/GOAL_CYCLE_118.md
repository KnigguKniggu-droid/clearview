# Cycle 118 — readable extension errors and verified delivery

C118 separates the complete receipt quote from its Find on Page action. The earlier long-label button was 230 CSS pixels tall in a 320×240 viewport. Its full focus ring was clipped, and none of the 73 error fragments was initially visible. Later scrolling made the message reachable but did not solve the initial presentation.

The new button is 52 CSS pixels tall. The static quote remains complete and wraps normally. The button retains its exact source-specific accessible name, trigger reference and described error. No analyzer rule, financial consent or attention logic changed.

## Measured browser result

Source [`93ba679f15ffd32e0123ad21a757b9316dcb198a`](https://github.com/KnigguKniggu-droid/clearview/commit/93ba679f15ffd32e0123ad21a757b9316dcb198a) passed [CI 47049989861](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47049989861), all 24 steps. The genuine SOURCE_CLIPPED regression passed both cases and all 43 checks at actual 400% Chrome zoom with increased text spacing.

Before helper scrolling, all 73 error fragments, all 10 action-label fragments and the full solid 3px focus ring are visible. The button spans y=31–83; its ring spans y=25–89; the error spans y=93–240. The newer-Help case preserves focus and the existing viewport. Exact source and financial snapshots, refusal behavior and the same-authority keyboard retry pass.

![Controlled initial error at actual 400% zoom with increased text spacing](evidence/goal-cycle-118/extension-error-400-spacing.png)

This screenshot is a controlled 320×240 CSS-pixel viewport, recorded at device scale 4. It is evidence for that case, not a full accessibility or owner-Chrome certification. Independent review checked the retained archive and all 484 extracted file hashes, and viewed both initial cases and full-quote captures.

Receipt readability passed 44 checks, web zoom passed 241 and extension receipt zoom passed 91. The full charge quote remains separate from the compact action in their assertions.

## Retained failures and chooser correction

Runs 47047212457 and 47047513395 failed six old quote-selector assertions. The test still read the button text after that button became Find on Page. The correction measures the static quote separately while retaining amount, reason, full accessible-name, target-size and overflow checks.

Run 47048401529 passed readability but failed receipt zoom at the 200% filechooser: 65/66 checks. Diagnostics show trusted Enter, button and file-input clicks followed by immediate cancel. Installed Playwright 1.65.1 starts the first filechooser subscription asynchronously. The old test had no acknowledged interception step before Enter.

The correction awaits public Chromium interception, then uses the same waiter, ten-second timeout, Enter and actual chooser upload. It restores interception in finally. Both 200% and 400% journeys pass with acknowledgement/restoration timestamps, trusted activation and Playwright chooser receipt. No retry, direct-upload fallback or app change was added. Raw CDP chooser-event arrays are empty. The exact old cancellation cause remains UNKNOWN.

## Delivered build

The authoritative CI extension is `cv-35b61ff90841b334`. Its ZIP is 466,034 bytes with SHA-256 `9035523c0478783ba7101940681d0abf6a5faa1321397a7f8e642afd6e5e355f`. The local Windows candidate had a different package identity; it is not substituted for the verified CI bytes.

The exact source archive contains 1,544 files, 102,692,939 bytes, SHA-256 `2ed95b82d8b7bd0572020a51b72cf52133aac1927d704785af4099fb1dc0ab81`. Later release documentation is outside that frozen archive.

The loopback and public gates each passed 12 steps: 40 files, eight routes, three expected 404s, and current/C117-document Apply, Restore and installation journeys. Both retain financial opt-in off by default and restore the exact captured source. Four reviewed CRLF/LF-equivalent resources retain predecessor bytes; the other web files and all 25 extension payload files remain CI-byte-identical. The public ZIP and metadata match the verified delivery. Production deployment `dpl_8agcxCoZ4dbWZi5CBKGk4Mu8P7gL` is Ready.

## Video and external review

The existing private C116 film remains unchanged: 121.4 seconds, 1920×1080 at 60fps, with the original Liam track. Capture preparation uses the shipped fallback tab. It must be described accurately; the extension does not create a separate fallback window. Its eligible extension interval is [4524,5688), 19.4 seconds; workspace export [5688,5964) must remain intact. Natural timing fit and native stream behavior remain unverified.

Independent review found and fixed a record eligibility gap: recording now requires the same rehearsal's successful adapter, launcher, memory and final cleanup evidence. The first actual rehearsal stopped before actions or recording because Chrome returned 1.7499999999999998 for requested 1.75 zoom. A narrow 1e-9 tolerance now accepts numerical representation error while preserving raw values and all geometry checks. The second rehearsal passed the zoom check and performed real Scan and Find on Page actions, then timed out waiting for the complete highlighted target envelope. Source review confirmed a capture setup defect: both tabs shared one window, so resizing the inspector invalidated the intended source size. The last failed target bounds were not retained; the precise failed edge remains UNKNOWN. Moving the existing source-bound inspector tab into a separate real capture window is planned. All product timing and visibility checks must remain. No new footage or audio is presented as complete.

The original Google audit conversation was preserved. Its normal tab read failed; the native route then stopped because current URL allowability could not be verified. No prompt, critique, replacement conversation or bypass occurred. Public video hosting, final submission, eligibility, human listening, full-film acceptance, AT speech and representative-user testing remain pending.
