# Current release — steadier reading while scans finish

Source [`d5bb1e14`](https://github.com/KnigguKniggu-droid/clearview/commit/d5bb1e14e441cb6f4d82ce84222a241955b0a281) is deployed at [ClearView](https://clearview-brown.vercel.app/). Vercel deployment `dpl_6ASRzYsm5uV6cgXrgtEFyomz5Qh4` is READY production. Public checks matched **40 files, eight routes and three expected 404s** at **12:20:04 UTC on December 5, 2026**. See [C235 release evidence](evidence/goal-cycle-235/release.json).

## What changed

When a reader scrolls through the summary while a Scan or Rescan is pending, the completed report can now preserve the same visible text. ClearView captures an existing summary text element and makes one residual position adjustment after the report layout changes. It leaves keyboard focus alone. It requires the same source page, document, request, text and viewport. A later change of input, focus or visibility cancels the adjustment.

The native baseline exposed two visible wheel shifts of **86.39 px** and **49.58 px**. The candidate reduced them to **+0.39 px** and **−0.42 px**. PageDown controls remained within half a pixel, with no settled double adjustment observed. The source page’s choices, totals and repair state stayed unchanged.

The test also needed correction. Raw scroll offset alone rejected a stable PageDown result and missed both wheel shifts. The new check follows the original visible text elements. Missing, disconnected, replaced, changed or invalid elements cannot silently pass. Source and focus assertions run before the reading-position assertion.

Warm Civic Daylight, explicit opt-in for financial changes, exact source binding and conflict-aware Restore remain in place.

## Verification

[Exact-source CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/47517478339), job `145666133580`, passed **all 29 steps**:

- **1,665 workspace tests:** 945 analyzer, 68 reporting, 547 extension and 105 web tests.
- **250 deployment tests** and **196 browser E2E tests**.
- **24 native focus cases**, recorded separately from the E2E count.

Repeated analyzer coverage execution is not added to those totals. The new application unit cases reproduced five intended failures before the fix. Afterward, the full extension suite passed. The earlier unsupported-matcher attempt is preserved separately from the accepted failing baseline.

The 24 native cases use the actual unpacked extension in controlled Chromium. They cover Scan/Rescan with retained attention, zero wheel, wheel and PageDown; plus Apply/Restore with active-tab and bound-tab lookups, retained attention, Tab, wheel and source changes. The lookup failures are injected once before dispatch. They do not reproduce a real Chrome outage or a timeout. All 24 cases and cleanup checks passed. An independent review viewed the before/after frames and checked all ten unchanged reading anchors.

Local and public HTTP gates verified the package and all staged files. The release uses the successful CI artifact. Four stable text assets retain explicitly checked newline-equivalent predecessor bytes; compiled runtime and extension files are CI-exact. The addressed C234 package remains available. The HTTP gates do not establish native current/predecessor-document interaction on the public site.

## Install or update the extension

Build **cv-875b116e684e3a40** is available from the [installation guide](https://clearview-brown.vercel.app/?view=install) and [extension ZIP](https://clearview-brown.vercel.app/downloads/clearview-extension.zip).

The ZIP is **471,984 bytes**, SHA-256 `d008953dec3836eab3ea1b96b7e2aa931d910e0037cc3ee41360bef299380be2`. Payload SHA-256: `875b116e684e3a400a87a1614d0aae533054fc7434f1f34a4cb38f56e6630168`.

Restore page changes where possible. Replace the files in the permanent unpacked-extension folder. Select **Reload** in Chrome and reopen ClearView. Under **How to use ClearView**, confirm **Installed build cv-875b116e684e3a40**. Refresh the webpage and scan again. Reload can end the previous repair session. Downloading a ZIP or deploying the website does not update an unpacked extension automatically.

## Remaining limits

This correction captures visible summary labels and text. Reading continuity farther down the receipt or findings list remains unmeasured. The user’s installed Chrome copy, docked-panel zoom, screen-reader speech and participant comprehension remain unverified. The earlier [C233 public Chrome spot check](evidence/goal-cycle-233/release.json) retains its original scope. Controlled CI zoom checks are separate from owner-Chrome checks. No full WCAG AAA or arbitrary-site reliability claim follows.

There is no fresh Google AI critique. The original conversation remains the review source. ClearView does not confirm actual financial liability or cancel server-side subscriptions. Imported reports remain read-only. Earlier public-site loading limits remain documented in [C217](evidence/goal-cycle-217/release.json) and [C218](evidence/goal-cycle-218/diagnostic.json).

The private Liam film remains 124.333333 seconds, 7,460 frames, 1920×1080 at 60fps, with 84 captions. Technical checks and sampled picture joins passed their recorded scope. Full-speed playback and perceptual listening remain unperformed. Its C224/C232 captures do not show the later fixes. It remains 25.666667 seconds shorter than the master specification’s approximate 2:30 target. Public video hosting, final Devpost submission, eligibility and late-entry acceptance remain pending separate authorization or confirmation.
