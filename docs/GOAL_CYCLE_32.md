# Cycle 32 — actual zoom and readable amounts

## Objective

Measure actual browser zoom across the web app, extension inspector tab and private caption player. Earlier narrow-viewport and enlarged-text checks did not establish actual browser zoom. Preserve financial consent, source binding, exact amounts, reversible repairs and the existing film.

## Observed defects and changes

Very large web totals split their cents across lines. An unchanged deployed-artifact baseline failed 12 checks: 11 split amounts and one split `/mo` suffix. The extension also split the cents of the maximum accepted report magnitude, `$1,000,000,000,000.00`, at 400%.

Totals now use fixed typography tiers based on formatted amount length: ordinary web amounts remain 32px; long amounts use 22px and extreme amounts use 18px. These sizes do not decrease as browser zoom increases. Exact digits remain visible. If user text spacing requires wrapping, comma groups wrap together and the final group retains its cents. The monthly suffix stays together. No rounded, abbreviated or ellipsized amount replaces the original value.

A second extension check found a source amount with `/mo` extending to x328.30 in a 316px viewport under increased text spacing. The receipt row now constrains that text to its available width and allows wrapping. Its exact quote and accessible source-action name remain unchanged.

![Actual 400% web zoom, before and after](evidence/cycle32/web-400-before-after.jpg)

## Verification and method

The web regression passes **152/152 checks** across 15 states and 30 direct browser captures. It includes ordinary, large and maximum accepted totals at 100%, 200% and 400%, plus increased text spacing. It checks individual character geometry, exact text, whole suffixes, amount/card containment and actual zoom. See [the compact web evidence](evidence/cycle32/web-zoom.json).

The final extension build passes **49/49 checks**. Its quoted source amount now preserves its final cents and cadence as one group under increased spacing, and measured amount characters remain at least 18px in the maximum case. See [the extension evidence](evidence/cycle32/extension-zoom.json). The first row-width correction passed the original 41 checks but still split the final cent visually. That intermediate result is superseded by the stronger 49-check regression and inspected final frame; it is not treated as an accepted visual pass.

Run `npm run test:receipt-zoom` after building. The runner starts its own local static server by default, uses a fresh isolated profile, and retains a fresh evidence folder. `E2E_BASE_URL` selects an existing served build. `npm run test:extension-receipt-zoom` tests the real extension against owned static price fixtures. Both commands are part of CI.

The baseline web workflow completed review, keyboard opt-in, Apply, exact source Locate, Restore, read-only saved reports and setup at all three zoom factors. The extension completed 67 medical and Internet Checkout workflow checks at 200%/400% on the initial typography build. The final extension receipt-specific result and publication identity are recorded in [the current release](CURRENT_RELEASE.md); the earlier workflow run is not relabeled as a run of the later row-only CSS correction.

Tests use `viewport:null`, a real browser window size and Chrome `tabs.setZoom` with automatic/per-tab settings reapplied after navigation. Every state records the actual factor, effective CSS viewport, DPR and scope. Web geometry was 1264×952 → 632×476 → 316×238. Extension inspector geometry was 1264×905 → 632×452 → 316×226; the inspected source stayed at 100%. This does not measure zoom in a docked panel.

Playwright's ordinary screenshot path produced clipped/blank images at actual zoom. Those images were rejected and preserved privately. Direct `Page.captureScreenshot` without a clip captured the actual browser surface. Screenshots were inspected before any visual conclusion. An early extension probe used an invalid `standalone=telecom` route; the final workflow used and asserted the actual `standalone=subscription` portal. The invalid probe is excluded from product claims.

## Media interface and limits

The unchanged private caption player was tested at real 200% and 400%. Caption selection, seek/error recovery, transcript navigation, native playback, mute and volume passed the stated interactions. Fullscreen failed at 100%, 200% and 400% with trusted browser error events; the cause is UNKNOWN. At 400%, part of the native browser menu's first row was clipped. These are explicit unresolved limits, not a whole-player pass. See [the media audit and actual frames](evidence/cycle32/player-zoom/README.md).

The Liam film remains 121.4 seconds at 1920×1080, 60fps. This cycle does not claim human listening, comprehension, assistive-technology speech, owner-installed Chrome validation or full WCAG conformance. Docked-panel and popup zoom remain UNKNOWN. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation.

## Research and external critique

The same Google AI Mode conversation, **Audit Clearview Accessibility Copy**, `etcMa4HAC72mmtkPnLLmiAQ`, reviewed the method and actual comparison/player images. Its per-origin contamination warning and emergency-wrapping concern were checked locally. Its estimated text widths and character counts are not measurements. Model review is untrusted advice, not proof of correctness or evidence of listening.

The image review recognized the repaired amount. It also proposed a partially visible stacked card as a concern. Ordinary vertical scrolling was already exercised; a static viewport crop alone does not establish inaccessible content. The native menu clipping remains a real, bounded observation. This distinction was sent back to the same conversation.

Primary references: [Chrome Tabs zoom API](https://developer.chrome.com/docs/extensions/reference/api/tabs), [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [W3C Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html), and [W3C Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html). These distinguish actual enlargement, reflow and user spacing overrides. They do not turn scoped automated checks into complete accessibility certification.
