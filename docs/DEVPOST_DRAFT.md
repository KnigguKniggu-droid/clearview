# ClearView — revised Devpost draft

**Editorial status:** Not submitted. The app and source are live; [current release evidence](CURRENT_RELEASE.md) records the exact runtime and verification. The owner supplied Kartikeya Lathi as the participant name. Eligibility and the final video still require review. Test counts are linked to dated evidence rather than frozen into marketing copy.

## Tagline

Understand page charges and possible accessibility barriers before you agree.

## Inspiration

A bill can place a recurring membership in a selected checkbox or put a fee in faint text. Missing labels and controls that do not work with a keyboard can make the same decision harder. We built ClearView for Code for Change to explore a practical response: help people inspect the page evidence and choose supported changes themselves.

We want to make difficult online decisions easier for people with low vision, people who use a keyboard, older adults, and people under time pressure. This is an intended audience, not a claim of validation with those groups.

## What it does

ClearView is a prototype with a live sandbox and a Chrome extension. It looks for selected recurring options, low-visibility price disclosures, pressure language, and selected accessibility issues. Each finding links to its source element. Findings identify possible issues; they do not prove deceptive intent or certify a website.

The charge summary separates identifiable current one-time and fixed monthly USD amounts. Future, annual, usage-based, other-currency, and uncertain amounts retain separate context. The summary may be incomplete. Users still need to check the provider's final total and recurring terms.

The action sequence is explicit: scan, find the source, review suggested changes, then apply selected changes. Opening a review or selecting its checkboxes does not apply changes. Optional actions that uncheck extras start unselected. Supported changes can make disclosures readable, add inferred input labels, or enable keyboard use for supported controls. Restore reverts recorded properties that still match ClearView's changes and preserves conflicting later website edits.

The new installation guide explains extracting the ZIP, loading its folder in Chrome, pinning the icon, and trying a fictional medical sample. The inspector has a first-use explanation and a collapsible How to use ClearView guide that remains available after scanning. A source-bound inspector keeps checking the page where it opened. Cancel Review returns to the overview without applying choices. Page-access retry recovers a failed lookup without automatically scanning.

Three fictional sandbox scenarios cover medical billing, internet checkout, and a senior tax form. They use simulated data and process no payment. Choosing to uncheck the medical membership changes the identified monthly amount from $29.99 to $0 while the $334 one-time amount remains. This demonstrates a page selection change, not a refund, subscription cancellation, or proven real-world savings.

Reports can be downloaded for later review. A saved report describes the captured page state; it is not a live connection to the website.

## How we built it

A strict TypeScript monorepo shares one framework-independent analyzer between the React web app and Manifest V3 extension. Deterministic DOM rules identify evidence. Contrast calculations use sRGB luminance and supported background compositing. Repair snapshots record the properties needed for controlled restoration.

The extension uses Chrome's sidePanel, activeTab, and scripting capabilities. It binds reports and actions to their source and rejects stale evidence before applying changes. Browser-host fallbacks and bounded waits recover opening or messaging failures without automatically repeating a change.

Vitest and JSDOM cover analysis, reporting, state, and failures. Separate real Chromium checks cover keyboard interaction, controlled forms, source binding, extension runtime, and responsive layouts. Dated verification reports document the tested build and remaining limits.

## Privacy and limits

Page analysis runs locally without an account, paid LLM API, or remote scraping service. ClearView does not upload page content, submit forms, or make payments. The visited website still has its own network behavior and privacy policy. Reports may contain visible page text and source information; review them before sharing.

This is a developer preview, not a Chrome Web Store release or an accessibility certification. Protected browser pages and some embedded content are outside its supported inspection scope. Inferred labels, detected prices, and suggested changes can be wrong or incomplete. Changing a page checkbox does not cancel a real subscription. Full WCAG conformance, broad false-positive rates, and usability with intended participants remain unestablished.

## Challenges and learning

A visible price is not necessarily due today. We had to separate current commitments from later renewals, usage rates, duplicate totals, and unselected options. Browser integration also required preserving source identity, rejecting stale reports, and handling timeouts without replaying an operation.

Large websites exposed false positives. Text inside an existing control can inherit a pointer cursor without being a separate inaccessible control. A page's last-edited timestamp can resemble a numeric countdown. Conservative evidence checks and regression cases reduced these failure modes. Countdown excerpts now retain their triggering phrase, with a source action for the full context. We learned to explain uncertainty and keep review separate from action instead of treating every detector output as a command to repair the page.

## What's next

Test comprehension and keyboard/screen-reader workflows with intended participants. Measure false positives across more supported page structures. Expand pricing and accessible-name coverage with explicit limits. Validate the final installed extension across native browser environments. Use observed task success to guide improvements.

## Built with and assistance

TypeScript, React, Vite, Tailwind CSS, Lucide, npm workspaces, Vitest, JSDOM, Chrome Manifest V3, and ECC-assisted development. Codex assisted implementation, research, tests, and review. Model critique is not expert endorsement or a participant study. Video preparation used Figma, Blender, and VoiceStudio Liam narration; the [cycle22 evidence record](evidence/cycle22.json) identifies the accepted movie and technical evidence. Teaching-page content does not imply W3C endorsement. Review artwork and third-party provenance before publication.

## Submission fields

| Field | Value |
| --- | --- |
| Project name | ClearView |
| Live demo | https://clearview-brown.vercel.app/ |
| Code/setup | https://github.com/KnigguKniggu-droid/clearview |
| Context/screenshots | https://clearview-brown.vercel.app/review/ |
| Extension preview | https://clearview-brown.vercel.app/downloads/clearview-extension.zip |
| Video | The [cycle22 local review candidate](GOAL_CYCLE_22.md) passes technical and bounded sampled-frame review: 121.4 seconds at 1080p60 with unchanged Liam audio and 37 caption cues. Its opening keeps Review complete and retains the accepted closing improvement. Historical captures remain labeled. Human listening and continuous perceptual playback UNKNOWN. Public video hosting remains pending authorization; no public upload. The private cycle25 caption comparison is separate. |
| Team members | Kartikeya Lathi — supplied by the owner |
| Eligibility | PENDING — each participant must confirm against current event rules |
| Verification | https://github.com/KnigguKniggu-droid/clearview/blob/main/docs/VERIFICATION.md |

**Pre-copy gate:** confirm eligibility. Review the final video before any upload. Do not present this internal status table or pending labels as completed facts.
