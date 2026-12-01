# Cycle 33 — recover from a failed fullscreen attempt

The private review player now returns from the transcript to the actual video. Its fullscreen failure message appears beside the native control without taking keyboard focus. The original players, movie, Liam narration and caption sidecars remain unchanged. This correction is available in the separate local candidate on port 4203; it is not a public film release or final editorial acceptance.

## Evidence and correction

The original keyboard path preserved playback state but sent **Back to video** to the introduction. A focus assertion alone missed that mismatch. At actual 100% and 400%, the newly displayed fullscreen failure message was also entirely outside the viewport. Eight focused baseline assertions failed.

The return link now targets `#demo-video`. The existing polite status message follows the video. When a rejection arrives while the video still owns focus in the active document, the player scrolls the nearby message into view. It does not move focus, start playback or override native fullscreen. A delayed error after attention moves elsewhere does not scroll the page.

![Actual 400% return path before and after](evidence/cycle33/return-400-before-after.jpg)

The candidate passes **28 focused browser assertions** at actual 100% and 400%, plus **49 existing controller/server tests**. The failed native fullscreen control stays visible, four Tab presses reach the transcript link, and the return link reaches the video. One further Tab reaches native Play. Both links remain at least 44 CSS pixels high. Paused 65.2 seconds, volume 0.6, Original captions, mute state and playback rate are preserved. A separate synthetic delayed-error check verifies the attention guard; it is not a second native fullscreen test.

At 400%, the error and triggering control fit together. The entire video and caption strip do not fit in that same short viewport. This is a measured trade-off, not a claim that all content fits simultaneously. Geometry checks use the measured fractional visual viewport and one physical pixel of rounding tolerance. Root also verified the native keyboard return path and readable feedback in the in-app browser at its normal viewport.

![Visible failure feedback and retained native focus at 400%](evidence/cycle33/failure-400.jpg)

The [compact receipt](evidence/cycle33/receipt.json) and [runtime patch](evidence/cycle33/runtime.diff) bind the result. Nineteen original player files remain unchanged. Sixteen prepared candidate file hashes match. Served HTML, controller and movie hashes match; private preparation and evidence paths return 404.

## Unresolved fullscreen cause

The unchanged player, a mirror with 14 matched response routes, and a minimal native-video fixture all rejected fullscreen. A separate trusted diagnostic button recorded active user activation immediately before `requestFullscreen()`, then rejected with `TypeError: not granted`. This implicates a shared condition. It does not establish a host restriction or player defect.

A native-window investigation stopped when Computer Use could not verify the current browser URL. That denial was not retried or bypassed. No security setting or permission changed. Fullscreen remains unresolved.

## Review and limits

The same Google AI Mode conversation, **Audit Clearview Accessibility Copy**, `etcMa4HAC72mmtkPnLLmiAQ`, reviewed measured findings. Its useful proposal was to test meaningful return focus and viewport placement. Its claim that an unimplemented proposal already resolved the defects was rejected. Model advice is not verification.

[W3C Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) supports testing meaningful navigation. [W3C Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) describes exposing updates without taking focus. These references do not establish actual screen-reader speech or whole-product conformance.

The accepted 121.4-second, 1920×1080, 60 fps movie and Liam audio are unchanged. Human listening, continuous perceptual review, comprehension and assistive-technology speech remain UNKNOWN. Public video hosting and final submission remain pending separate authorization and eligibility confirmation.
