# Cycle 17 â€” identifiable extension updates

Users can now compare **Download build** in the installation guide with **Installed build** near the top of the inspector. The previous version number stayed at 1.0.0 across changes and could not identify the installed payload. The new identifier derives from the packaged files. It does not authenticate the publisher or let the website detect an installation.

The guide uses validated release metadata to link to the corresponding addressed ZIP. A missing or malformed metadata response leaves an explicit explanation and the existing download link. The release process verifies the metadata, both ZIP names and the tested extension files together. It refuses to overwrite an addressed archive with different bytes. The alias and metadata use revalidation headers. Staging retains the selected predecessor's resources; it does not promise compatibility with every historical session.

The guide also distinguishes a simulated no-payment sample from real sites, whose own event handlers may act on a changed choice. It explains that a changed checkbox does not prove a subscription was cancelled. Financial opt-in, source binding and conflict-aware Restore remain unchanged.

## Verification

- Final local verification passed: 219 analyzer, 52 reporting, 151 extension and 29 deployment tests; lint, type checks and build.
- All 69 local browser tests passed. New cases cover matching metadata, missing/malformed/mismatched metadata and 305 pixels of available content width.
- The controlled unpacked extension passed 52 runtime checks and 39 fallback checks. Three runtime checks confirm the visible identifier matches the running manifest, is at least 14 pixels and occupies one line at 320, 420 and 620 pixels.
- Native browser review found a defect that headless overlay-scrollbar tests missed: a 320-pixel body minimum overflowed the 305-pixel content area of a Windows window. Removing that minimum fixed the measured 305/305 scroll/client width. The 768-pixel check measured 753/753; the reviewed desktop layout also fits.
- Both identifier tokens now prefer a single line while permitting reflow when space is insufficient. Root viewed the final guide and extension screenshots. The guide retained a 3-pixel keyboard focus outline and a download target above 44 pixels.
- The same Google AI conversation reviewed three initial screenshots and two revised screenshots. It reported no visible blocker. Its proposed `nowrap` rule was not adopted: bounded inline blocks preserve emergency wrapping. Root corrected its character-count error. Its opinion is not conformance evidence.

[Narrow guide](evidence/onboarding-build-320-cycle17.png) Â· [Desktop guide](evidence/onboarding-build-1440-cycle17.png) Â· [Controlled extension evidence](evidence/extension-browser-receipt.json).

The early metadata regression failed as expected before implementation. A later attempt accidentally targeted the old compiled preview; it was corrected to the development server, then rerun against the final build. Those failed logs remain in private cycle evidence. Independent review also caught noncanonical manifest serialization that could give equivalent manifests the same identifier but different ZIP bytes; canonical stamping and collision checks address that defect.

The first production browser run passed 68 tests and failed the download filename assertion: expected `clearview-extension.zip`, received the full content-addressed name. Vercel supplied an `inline` Content-Disposition filename that overrode the anchor's requested name. A narrowly matched attachment header now sets the friendly filename for the alias and valid addressed ZIPs. A new deployment regression covers allowed and rejected paths. The initial failure trace is retained. Archive byte identity alone did not detect this usability defect.

## Limits and next research

The browser tool denied access to the owner's `chrome://extensions` page. No alternate surface or browser-control workaround was used. The controlled extension tests do not establish the state of that owner-installed copy. Human assistive-technology use, unassisted installation, docked-panel zoom and full WCAG conformance remain UNKNOWN.

The next practical research question is whether a person with limited digital confidence can extract the ZIP, load its folder, reopen the inspector and compare identifiers without assistance. Static screenshots and an agent's execution cannot answer it. The manual installation remains a prototype limitation; a future store distribution path needs its own approval and requirements review.

The [planned usability protocol](ONBOARDING_USABILITY_PROTOCOL.md) turns that question into five observable tasks. Primary W3C and Chrome documentation was checked. An incorrect Google citation and an ambiguous proposed Restore test were rejected. No participant session has occurred.

The unchanged R15 film retains Liam narration and native 1080p60. The prior visual walkthrough and measured media evidence remain applicable. This cycle adds no listening, continuous-playback, perceptual synchronization or full-film conformance claim. Public video hosting and final Devpost submission remain pending separate authorization and eligibility confirmation. The improvement goal remains active.

## Public release

Runtime `249538b970f6a1edf7c45671dacfa1475f1b1530` is published. Vercel `dpl_AV6S2EsTRkDHeXV3U8tB2yctZLBa` is Ready. Exact runtime CI 46584128978 succeeded. Production verification passed 38 files, eight routes, three missing-resource checks, both old/current document flows and all 69 browser tests. The native in-app browser displays the matching build identifier and addressed download link. [Release evidence](evidence/production-cycle17.json).
