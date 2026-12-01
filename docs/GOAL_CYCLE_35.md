# Cycle 35 — identify prices split across inline elements

ClearView omitted a visible `$29.99/mo` price when its currency, digits, decimal and billing period occupied separate elements. The receipt incorrectly showed no identified current charges. The bounded collector now joins supported inline fragments and cites their original common source. It does not equate identified amounts with a verified bill.

![Actual extension receipt before and after](evidence/cycle35/fragmented-price-before-after.jpg)

## Approach

The collector tracks consumed text ranges. It suppresses an overlapping partial token, such as `$29` inside `$29.99/mo`, without suppressing another charge with the same value. Separate private classification text retains current, previous and future-price positions. Source quotes and displayed amounts retain their own evidence. Controls, labels, blocks, hidden or editable content, and unrelated prose interrupt a join. The collector does not invent decimal punctuation or join digit-to-digit fragments. Runs stop at 64 fragments or 256 characters.

A real browser reproduction also found a source-location defect: the previous build recognized only a fully clipped accessibility copy and highlighted that invisible node. A narrow price-only guard excludes proven zero-area positioned `clip:rect()` and fully clipped percentage `inset()` shapes. It retains the visible price. This does not change generic visibility or accessibility exposure. In particular, [`aria-hidden`](https://www.w3.org/TR/wai-aria-1.2/#aria-hidden) alone does not make a visible amount disappear. [HTML phrasing content](https://html.spec.whatwg.org/multipage/dom.html#phrasing-content) is not sufficient authority to join tokens because it includes interactive and embedded elements.

Independent review found a further editable-content leak in `contenteditable="plaintext-only"`. Three failing regressions now pass. Both plain and split editable amounts are omitted, and entered text no longer contaminates an adjacent real price's classification.

The exported scope warning now says: **“These checks do not enter shadow roots or embedded frames. Pseudo-elements, background images, and unavailable content also require manual review.”** The prior warning mentioned only closed roots and cross-origin frames. This correction changes the disclosure; it does not add traversal or permissions.

## Verification

- **680 unit/deployment tests** pass with lint, types and production builds. All **362 analyzer tests** pass, including 42 new fragment tests and a separate scope test. Coverage is **98.25% lines** and **95.14% branches**.
- All **100 local and 100 production web tests** pass. The current-build reference-price, choice-association and changing-page suites pass **37**, **30** and **35** checks respectively.
- The actual unpacked extension and docked panel pass **70/70 checks across 12 journeys** in isolated Chromium. The unchanged baseline passed 47 and failed 12 checks. A separate clipped-copy baseline passed six and failed one; it established an incorrect source, not observed double-counting.
- Split and nested amounts identify `$29.99/month`; two separate charges total `$49.98`. Current/future and previous/current exclusions stay separate. Four hard-boundary negative fixtures remain empty. Locate uses the visible original node.
- Changing the source digits from 29 to 39 causes old Locate to return `STALE_REPORT`. Historical controls disable. Explicit Rescan yields `$39.99` with the stable original source. Save report preserves the new scope warning. Financial removal remains unchecked, and scanning, locating and opening review do not dispatch source choice or submission events.

The [browser receipt](evidence/cycle35/receipt.json) binds the exact tested build, before/after image and completed cases. Run `npm run test:fragmented-prices` after building. CI runs this regression and retains compact receipts, logs and images without private profiles or downloads. The verified deployment and production results are recorded in [the current release](CURRENT_RELEASE.md) and [publication receipt](evidence/cycle35/publication.json).

## Review and limits

A separate [controlled performance review](evidence/cycle35/performance-review.json) found a remaining responsiveness concern: the current core scan took a median843.6ms on1,000 split-price rows, with492.6ms in extraction. The previous scanner omitted those prices, so its lower timing is not an equal-functionality alternative. Plain1,000-row medians210.7→230.8ms have overlapping ranges. The experiment used a synthetic corpus and uncontrolled background load; it does not measure INP or participant latency. [Google's main-thread guidance](https://web.dev/articles/optimize-long-tasks/) supports profiling this work before changing the scan's consistency model. The next cycle will locate the dominant work while preserving all evidence and consent checks.

The same Google AI Mode conversation, **Audit Clearview Accessibility Copy**, `etcMa4HAC72mmtkPnLLmiAQ`, reviewed the design and actual comparison. Its initial advice incorrectly grouped `aria-hidden` with visual hiding and relied too broadly on phrasing content. Those suggestions were rejected and corrected with primary sources. Its final screenshot review found no concrete visible blocker. Neither model review nor an image establishes user comprehension or owner-installed behavior.

Arbitrary container text, complex clipping, CSS reordering, generated content, implied decimals and unsupported layouts remain outside this bounded collector. Shadow roots and frames remain unscanned. Financial opt-in, source binding and conflict-aware Restore remain intact. Warm Civic Daylight and the accepted Liam 1080p60 film are unchanged. Human listening, comprehension, AT speech and whole-WCAG conformance remain UNKNOWN. Public film hosting and final submission await separate authorization and eligibility confirmation.
