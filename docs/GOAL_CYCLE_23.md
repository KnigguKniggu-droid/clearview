# Cycle 23 — preserve Restore, user attention and page ownership

The app and extension update is deployed. Four reliability fixes preserve the existing Warm Civic Daylight interface and explicit financial choices.

- Activating a tab in another browser window no longer clears the inspected report and Restore control. A different source in the same window invalidates pending operations synchronously. Unknown window identity fails closed.
- A delayed Apply response preserves deliberate focus or pointer movement. If attention stays with Apply, completion still returns focus to Restore.
- Locate restores only the exact outline values and priorities it still owns. Newer page focus or validation styling survives cleanup. Expected locator values are calculated before writes; a callback-modified later property is skipped.
- Keyboard repairs retire when their inspected ownership, scope or eligibility is lost. An event already canceled before the listener runs does not receive another synthetic click.

## Evidence

The initial controlled analyzer baseline reproduced 14 failures. Side-panel regressions reproduced nine failures. Independent review found an old-source dispatch race in the first activation fix; two deferred-query regressions reproduced it before correction. Further review found synchronous locator callback conflicts. Native Chromium tests confirmed both the incorrect ownership readback and a later offset write replacing the host's 10px value with 4px.

The final browser regressions verify newer host styling, native custom-element callbacks, and one activation after a host keyboard takeover. Financial selection remains unchanged in these cases. Independent code re-review found no remaining blocker within the tested corrections.

| Check | Verified result |
| --- | --- |
| Full verification | 494 tests, lint, types and build; exit 0 |
| Full local browser suite | 84 passed; exit 0 |
| Full production browser suite | 84 passed; exit 0 |
| Unpacked extension runtime | 53 check groups; includes actual unrelated-window activation and retained Restore |
| Fallback inspector | 39 checks; exit 0 |
| Contrast integration | 13 groups; exit 0 |
| Local and public release checks | 38 files, eight HTML routes, three missing-resource 404s and two old/current opt-in, Apply and exact captured-source Restore flows |
| Native app preview | Default Apply retained membership; Restore returned tested style, field-label and keyboard-role values; monthly amount stayed $29.99 |

Runtime: `08690aa46ff4d46753276763c61c0a5e93ba9d88`. [Exact runtime CI](https://github.com/KnigguKniggu-droid/clearview/actions/runs/46616792067) completed successfully. Vercel deployment `dpl_2QNkSB1e35NmxBnjdjL3HHwSWqvS` is Ready. See the [compact evidence record](evidence/cycle23.json) and [extension runtime receipt](evidence/extension-browser-receipt.json).

## Interface review and research

Root reviewed the actual rebuilt native preview and a 320px extension capture. The same Google AI Mode conversation reviewed actual scanned and applied 320px captures. It identified no specific visible blocker. This is a limited static review. Its broad statement about no cut text is not adopted for offscreen content or other viewports.

![Scanned extension at 320px](evidence/extension-runtime-2026-12-01T09-26-21.677Z/extension-panel-320.png)

[Chrome's activation documentation](https://developer.chrome.com/docs/extensions/reference/api/tabs#event-onActivated) identifies the window associated with an activation. [W3C keyboard guidance](https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/) supports persistent, predictable focus. The [DOM Standard](https://dom.spec.whatwg.org/#dom-event-defaultprevented) defines the event's canceled flag. None of these sources certifies ClearView or establishes its custom ownership policy.

Google suggested testing a scanned or repaired tab dragged between windows next. The exact native event sequence and outcome remain unmeasured; its assertion about which event will fire is not accepted as evidence.

## Update and limits

The new download and installed-build identifier is `cv-6676b5259f88b1d5`. The public ZIP contains 25 files and is 456151 bytes, SHA-256 `791dc91a09e0ec36686e2594d75ae38d36d6b3f0a1fda3e49e8d9e8ea7c06377`. Replace files in an existing unpacked installation, reload the extension, then refresh the inspected page. Website deployment does not update an installed extension automatically. No permission expansion was added.

Value-based ownership cannot detect a same-value host rewrite. A keyboard handler cannot predict a later host listener when all inspected semantics remain unchanged. Controlled Chromium checks do not establish behavior in the owner's installed Chrome. Tab detachment, docked-panel zoom, assistive-technology speech, unassisted installation, comprehension and full accessibility conformance remain UNKNOWN.

The accepted cycle 22 Liam/1080p60 movie is unchanged. Its measured levels, captions, full decode, sampled visual review and native played-range check remain recorded; human listening and continuous perceptual review remain UNKNOWN. Public movie hosting and final Devpost submission still require separate authorization and eligibility confirmation. The overall improvement goal remains active.
