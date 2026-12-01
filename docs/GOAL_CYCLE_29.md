# Cycle 29 — keep reviewed choices and page results current

The audit found two reliability gaps. A financial checkbox could retain old repair permission after its form or surrounding controls changed. Find on Page could return an old receipt after the website changed a price, selection or repair. A later keyboard check also found that stale Locate results left focus on the document body, ten forward Tab presses from the recovery action.

## Changes and evidence

Reviewed checkbox evidence now includes actual form ownership, ancestor and related-control identities, relevant attributes, row text and the resolved form action. Apply checks that evidence at admission and immediately before each selected change. ClearView-owned writes predict only their intended deltas. Restore uses the same context comparison. A changed base URL invalidates a redirected relative form action; an unchanged absolute action remains valid.

The initial analyzer baseline had 13 failing and two passing cases. Independent review found the additional resolved-action gap: three negative cases failed and the absolute-action compatibility case passed. The final focused analyzer suite passed 96 tests. These are controlled fixtures, not a guarantee about all websites or server-side transactions.

Find on Page now checks current URL, report evidence and repair ownership before highlighting and after a microtask checkpoint. Highlight style changes can trigger host custom-element reactions. The operation stays locked during the checkpoint. A changed page returns STALE_REPORT without silently replacing the reviewed report or discarding the Restore snapshot. Unchanged Locate preserves the report identity and financial consent. An explicit Rescan refreshes evidence and retains Restore for still-owned repairs.

The old unpacked extension failed nine behavioral assertions in the isolated browser harness. A separate first-panel setup timeout was a harness issue and is not counted as a product defect. After the fixes, all 32 initial browser checks passed, including actual host reactions, historical receipt labels, Rescan and conflict-aware Restore. The additional keyboard test then reproduced focus loss.

Stale Locate now transfers the originating action's existing cancellable focus intent to Rescan. Deliberate Help, filter, Tab, pointer, blur and navigation actions cancel that transfer. Successful Locate behavior stays unchanged. Two unit baselines failed before this fix. The final focused extension suite passed 167 tests; independent review found no blocking defect. In the final real unpacked browser, all 35 checks passed. Stale Locate focused the enabled 52px Rescan button immediately, with a 3px outline and its full bounds visible. Tab moved to the next disclosure; Shift+Tab returned; Enter rescanned. The later Restore preserved the website's choice and removed the remaining owned label.

The web confirmation now uses singular wording for one changed page element. Native final-build inspection showed the corrected text, Restore focus and both optional Internet Checkout extras still checked. The first broad browser run had 98 passes and one outdated plural-only test expectation. After correcting that assertion, all 99 browser tests passed.

Final integrated verification passed 569 tests, lint, types and builds. Analyzer coverage measured 98.22% lines and 95.23% branches. The final extension build passed 53 runtime and 39 fallback checks, plus the 35 checks above. The 99 local web tests cover the final web code; after the extension-only focus rebuild, the changed download passed its exact-build browser check again. See [bound evidence](evidence/cycle29.json) and [current release](CURRENT_RELEASE.md) for deployment results.

## Research and review

The existing Google AI conversation received measured failures, final receipt pixels and scoped verification. Its proposed keyboard recovery test produced the additional real failure. Its asynchronous-preflight explanation was not adopted: scanning is synchronous; the demonstrated callback happened during highlighting. Its screenshot claims about disabled controls and whole-layout clipping are not independent behavioral measurements.

[HTML form ownership](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#association-of-controls-and-forms) informed the context audit. [W3C focus-order guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) supports preserving meaningful keyboard operation. [W3C status-message guidance](https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html) distinguishes announcements from unnecessary focus interruption. These sources do not prescribe ClearView's exact repair policy or establish conformance.

The permanent isolated regression is `npm run test:extension-stale`. It uses a fictional local page and a fresh Chromium profile. CI runs it after the extension build and preserves receipts and screenshots. It does not use the owner's profile or expand extension permissions.

Liam, the accepted 1080p60 film and the separate private caption comparison remain unchanged. Human listening, comprehension, AT speech, owner-installed final behavior and full WCAG conformance remain UNKNOWN. Public movie hosting and final submission remain pending separate authorization and eligibility confirmation. The continuous goal remains active. See [current release](CURRENT_RELEASE.md) for published identities and final verification.
