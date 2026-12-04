# ClearView — revised Devpost draft

**Editorial status — December 4, 2026 UTC:** Not submitted. C215 runtime `1740c4b4f56be0ce97252e9a3244005066ac956e` and extension **cv-65dc1d0c7b5e3b39** are READY in production, with source published on main. Exact-source feature CI passed 27 steps, and public HTTP/package checks passed 40 files, eight routes and three expected 404s. The feature public diagnostic failed at Best Buy readiness before Scan; five Scans and two Locates succeeded without repairs. No stale category occurred in that feature run; the earlier C210 Wikipedia refusal remains unexplained. At 22:12:22 UTC, main Verify `47435474170` remained in progress. Main public diagnostic `47435474159` failed overall with five PASS sites and Wikipedia NOT_VERIFIED. Its source-bound Locate was refused before highlighting at `price-evidence`; Best Buy passed. The changed field and cause remain UNKNOWN. C214's main width failure remains historical with unknown cause. C216's proposed header simplification is unpublished. [Current release evidence](CURRENT_RELEASE.md) separates measured results and remaining limits. Older unpacked installations require updated files, Reload, a refreshed page and rescan. Owner-installed Chrome, speech and the original Google AI human check remain pending. The participant name is Kartikeya Lathi. Eligibility and late-entry permission are UNKNOWN. Final audiovisual review, public video hosting and submission authorization remain pending. Test counts belong in dated evidence rather than marketing claims.

## Tagline

Understand page charges and possible accessibility barriers before you agree.

## Inspiration

A bill can place a recurring membership in a selected checkbox or put a fee in faint text. Missing labels and controls that do not work with a keyboard can make the same decision harder. We built ClearView for Code for Change to explore a practical response: help people inspect the page evidence and choose supported changes themselves.

We want to make difficult online decisions easier for people with low vision, people who use a keyboard, older adults, and people under time pressure. This is an intended audience, not a claim of validation with those groups.

## What it does

ClearView is a prototype with a live sandbox and a Chrome extension. It looks for selected recurring options, low-visibility price disclosures, pressure language, and selected accessibility issues. Each finding links to its source element. Findings identify possible issues; they do not prove deceptive intent or certify a website.

The charge summary separates identifiable current one-time and fixed monthly USD amounts. Future, annual, usage-based, other-currency, and uncertain amounts retain separate context. The summary may be incomplete. Users still need to check the provider's final total and recurring terms.

The action sequence is explicit: scan, find the source, review suggested changes, then apply selected changes. Both interfaces place the review action and its explanation before the issue counts and selected extras. Opening a review or selecting its checkboxes does not apply changes. The web Review button identifies the dialog it opens, and Restore is a separate command; neither uses a pressed toggle state. Optional actions that uncheck extras start unselected. Supported changes can make disclosures readable, add inferred input labels, or enable keyboard use for supported controls. Restore reverts recorded properties that still match ClearView's changes and preserves conflicting later website edits.

The new installation guide explains extracting the ZIP, loading its folder in Chrome, pinning the icon, and trying a fictional medical sample. The inspector has a first-use explanation and a collapsible How to use ClearView guide that remains available after scanning. A source-bound inspector keeps checking the page where it opened. Cancel Review returns to the overview without applying choices. Page-access retry recovers a failed lookup without automatically scanning. After a move to another origin, the inspector clears the old report and explains how to reopen ClearView on the current page and scan again.

Three fictional sandbox scenarios cover medical billing, internet checkout, and a senior tax form. They use simulated data and process no payment. Choosing to uncheck the medical membership changes the identified monthly amount from $29.99 to $0 while the $334 one-time amount remains. This demonstrates a page selection change, not a refund, subscription cancellation, or proven real-world savings.

Control-name findings distinguish an unconfirmed name from a proven absence. ClearView can miss a name supplied by native browser semantics, so the card asks the site owner to check with a screen reader rather than inventing a replacement. Supported role lists are evaluated in order, and rescanning follows the current source role. These manual findings do not appear as automatic repair choices.

Image findings ask for human review when ClearView cannot find a supported name. An image marked decorative can still be exposed by focus or accessibility settings, and a description does not necessarily provide its name. ClearView does not invent image descriptions. It also leaves nested actions inside recognized button owners for manual review, because adding another button role or tab stop can interfere with the page. These are bounded checks, not proof that every reported item violates WCAG or every unreported item is accessible.

Reports can be downloaded for later review. A saved report describes the captured page state; it is not a live connection to the website. If a file cannot open, ClearView explains how to try again without exposing parser or native file diagnostics. A rejected replacement leaves the current report and filter available. Saved evidence never authorizes a live page change.

The contrast check keeps partially visible and multiline text under review. It cautiously excludes only supported far-offscreen clipped direct text; this is not a complete visibility model. A neutral hint explains when the source page is still loading. Completion does not automatically scan the page.

## How we built it

A strict TypeScript monorepo shares one framework-independent analyzer between the React web app and Manifest V3 extension. Deterministic DOM rules identify evidence. Contrast calculations use sRGB luminance and supported background compositing. Repair snapshots record the properties needed for controlled restoration.

The extension uses Chrome's sidePanel, activeTab, and scripting capabilities. It binds reports and actions to their source and rejects stale evidence before applying changes. Browser-host fallbacks and bounded waits recover opening or messaging failures without automatically repeating a change. Clicking the toolbar on ClearView's own inspector leaves it unchanged rather than treating that inspector as a new source page.

Vitest and JSDOM cover analysis, reporting, state, and failures. Separate real Chromium checks cover keyboard interaction, controlled forms, source binding, extension runtime, and responsive layouts. Dated verification reports document the tested build and remaining limits.

## Privacy and limits

Page analysis runs locally without an account, paid LLM API, or remote scraping service. ClearView does not upload page content or automatically activate a payment control. A website can react to a checkbox change, and activating a repaired control invokes the website's own action. The website retains its own network behavior and privacy policy. Reports may contain visible page text and source information; review them before sharing.

Manual image cards now keep the conditional site-author guidance. Their neutral ‘Image to review’ context is not a quotation from the page. A decorative image with conflicting focus settings may need a focus correction instead of a new description; the site author must decide. ClearView offers no automatic image repair.

This is a developer preview, not a Chrome Web Store release or an accessibility certification. Protected browser pages and some embedded content are outside its supported inspection scope. Inferred labels, detected prices, and suggested changes can be wrong or incomplete. Changing a page checkbox does not cancel a real subscription. Full WCAG conformance, broad false-positive rates, and usability with intended participants remain unestablished.

## Challenges and learning

A visible price is not necessarily due today. We had to separate current commitments from later renewals, usage rates, duplicate totals, and unselected options. Browser integration also required preserving source identity, rejecting stale reports, and handling timeouts without replaying an operation.

Large websites exposed false positives. Text inside an existing control can inherit a pointer cursor without being a separate inaccessible control. A page's last-edited timestamp can resemble a numeric countdown. Conservative evidence checks and regression cases reduced these failure modes. Countdown excerpts now retain their triggering phrase, with a source action for the full context. We learned to explain uncertainty and keep review separate from action instead of treating every detector output as a command to repair the page.

## What's next

Test comprehension and keyboard/screen-reader workflows with intended participants. Measure false positives across more supported page structures. Expand pricing and accessible-name coverage with explicit limits. Validate the final installed extension across native browser environments. Use observed task success to guide improvements.

## Built with and assistance

TypeScript, React, Vite, Tailwind CSS, Lucide, npm workspaces, Vitest, JSDOM, Chrome Manifest V3, and ECC-assisted development. Codex assisted implementation, research, tests, and review. Model critique is not expert endorsement or a participant study. Video preparation used Figma, Blender, and VoiceStudio Liam narration; the [current release record](CURRENT_RELEASE.md) identifies the latest private movie work, evidence and unresolved limits. Teaching-page content does not imply W3C endorsement. Review artwork and third-party provenance before publication.

## Submission fields

| Field | Value |
| --- | --- |
| Project name | ClearView |
| Live demo | https://clearview-brown.vercel.app/ |
| Code/setup | https://github.com/KnigguKniggu-droid/clearview |
| Context/screenshots | https://clearview-brown.vercel.app/review/ |
| Extension preview | https://clearview-brown.vercel.app/downloads/clearview-extension.zip |
| Video | Private 1080p60 films and a corrected 14.4-second opening comparison retain Liam narration. See [current media evidence and limits](CURRENT_RELEASE.md) for their exact identities and distinct scopes. The opening comparison does not replace the full film. Listening, continuous playback and small-player reading comfort remain unverified. No public upload. |
| Team members | Kartikeya Lathi — supplied by the owner |
| Eligibility | PENDING — each participant must confirm against current event rules |
| Verification | https://github.com/KnigguKniggu-droid/clearview/blob/main/docs/CURRENT_RELEASE.md |

**Pre-copy gate:** confirm eligibility and the event's submission availability before any authorized submission. Review the final video and obtain approval of its concrete public destination and contents before upload. Final Devpost submission also remains pending authorization. Do not present this internal status table or pending labels as completed facts.
