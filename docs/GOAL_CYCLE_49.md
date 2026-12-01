# Cycle 49 — scanning visible content while a page loads

ClearView now scans an already visible page without waiting for unrelated loading work to finish. A page with no body, or a still-loading page with no findings and no identified commitments, receives a clear readiness message instead of a completed empty report. The user must select Scan again after content appears. Valid loading reports identify their limits visibly, in the status message, and in exported JSON.

Published runtime [f9b09c7](https://github.com/KnigguKniggu-droid/clearview/commit/f9b09c7b3666870456aa8d191dbc974d058de1f5) serves extension **`cv-f6e5e8fcae4099ef`** at [the live app](https://clearview-brown.vercel.app/). The [immutable deployment](https://clearview-ct162rfha-kartikeya-lathi.vercel.app) is READY. [Sanitized evidence and hashes](evidence/cycle49/verification.json)

## Controlled finding and correction

The baseline fixture displayed content while a deferred script remained pending. The real extension's injection waited **17,562 ms**, and its panel showed the existing 15-second timeout. A completed control scanned successfully. Releasing the resource and explicitly rescanning also succeeded. This located the delay in that controlled fixture; it did not establish the earlier Best Buy cause.

The explicit Scan now uses `injectImmediately: true`. The main-frame target, temporary page access, source identity checks, review controls, and 15-second deadline remain. Chrome documents the default `document_idle` behavior and the immediate-injection option in its [scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting#method-executeScript).

The first candidate displayed the loading caveat but omitted it from its live status text. The final candidate includes the same qualification inside the existing polite, atomic `role="status"` region. A clipped `sr-only` suffix avoids duplicating the visible paragraph. This addresses the observed markup gap; actual speech remains unmeasured. [W3C status-message guidance](https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html) explains the need for programmatically determinable status updates without moving focus.

## Final native evidence

| Local fixture | Observed result |
|---|---|
| Completed page | Scan returned the expected synthetic finding and exact source identity. |
| Visible page with a deferred script held beyond 17.5 seconds | Scan completed before release. The loading qualification appeared visibly, in the status region, and in the downloaded JSON. |
| Missing body | `PAGE_NOT_READY`; no report, scores, or totals. Explicit keyboard rescan succeeded after content appeared. |
| Empty loading shell | Same bounded rejection and explicit recovery. |

The installed extension sent **seven Scan requests**: five successful responses and two readiness failures. It sent no Locate, Apply, or Restore requests in this matrix. A completed Tab/Enter rescan retained the same document token, created a new report ID, and removed the loading qualification even when the issue count stayed **1 → 1**. The downloaded JSON bytes matched the actual export Blob. All **25 extension files** remained unchanged during the run. The owned browser and server closed.

At both **320px and 420px** panel layout viewports, body and caveat text measured **16px**, rendered controls measured at least **44px** high, and document horizontal overflow was absent. Tab reached Scan with a **3px** visible focus ring. The caveat stayed outside collapsed details. The hidden status suffix measured 1×1px with clipping and no `aria-hidden` attribute.

![Actual 320px extension panel with one visible loading qualification and focused Scan](evidence/cycle49/extension-loading-320.png)

This is an actual synthetic-fixture capture, copied without pixel modification. Root and the worker inspected the final captures. The same Google AI conversation reported no concrete new visible defect in this partial image. Model review did not establish dimensions, markup, test results, or speech behavior.

## Verification and release scope

The readiness tests first recorded **13 failures and 6 passes**; all **19** then passed. Separate status and visible-duplication regressions also failed before their corrections. Final full local verification passed **764 unit/deployment tests**, lint, types, and build.

Local and public release verification each passed **40 byte-matched files**, eight routes, three expected missing-resource 404s, and two selected previous/current explicit-review Apply/Restore flows on simulated portals. The focused public exact-extension-download test passed. **36 non-download web files** match Cycle 47; this is not a fresh full web-suite claim.

The earlier **35 stale-source and 30 association checks** passed on first candidate `cv-378f8bbfa009ec06`. Those 65 checks are not relabeled as final-build runs. [Runtime CI 46694181977](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46694181977) completed **SUCCESS** on the exact runtime above.

## Limits

A clean page still loading may receive the conservative readiness message. The system does not infer when an SPA is complete. The native matrix used owned loopback fixtures, not the owner's browser profile. Full WCAG/AAA conformance, human assistive-technology speech, listening, and comprehension remain unmeasured.

No public-site rerun occurred. The [earlier public-site matrix](GOAL_CYCLE_45.md) remains historical and incomplete; Best Buy's specific cause remains **UNKNOWN**. Accepted demo media is unchanged. The separate private-player blank-picture cause also remains **UNKNOWN**. Raw reports, local source identifiers, browser history, profiles, and traces are excluded from the public evidence.
