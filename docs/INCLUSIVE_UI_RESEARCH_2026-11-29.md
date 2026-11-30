# ClearView: calmer reports without hiding important choices

Research date: 29 November 2026. Scope: a focused follow-up to [the existing inclusive-design research](INCLUSIVE_DESIGN_RESEARCH.md). This report covers report overload, visual hierarchy, source orientation, and concrete implementation priorities. It is not a systematic review, a conformance audit, or a completed user study.

**Recommendation:** make the next iteration a legible review tool. Use a quiet overview, visible sections, specific evidence, and predictable actions. Keep the warm daylight palette. Do not add another decorative theme, score dashboard, or animation sequence.

**Project observation supplied by the parent agent:** the live Best Buy scan produced 87 accessibility findings and many repeated control warnings. The parent also observed an app-browser failure to visibly switch back to the source after the activation API resolved. This researcher did not independently reproduce those observations. Detector accuracy and navigation behavior need runtime verification. Grouping cannot make an inaccurate report accurate.

## Evidence and its limits

| Source | Relevant evidence or guidance | ClearView implication and limit |
| --- | --- | --- |
| [W3C COGA: Avoid Too Much Content](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o5p03-manageable-quantity/) | Reduce unnecessary content and choices. Preserve enough cues and instructions to understand the task. This is supplemental guidance, not a WCAG conformance requirement. | Replace repeated boilerplate with one relevant explanation. Use a few meaningful categories. The suggested category count is a design hypothesis, not a universal cognitive limit. |
| [GOV.UK: Accordion](https://design-system.service.gov.uk/components/accordion/) | Hidden content can be missed. Simplify content first. Headings and anchor links can work better. Do not hide information that everyone needs. Nested disclosure patterns increase complexity. | Keep amounts, consequences, current selection, and required actions visible. Place technical references in optional details. Do not wrap the complete report in nested accordions. |
| [NHS: Warning callout](https://service-manual.nhs.uk/design-system/components/warning-callout) | Reserve callouts for important information. Use specific headings and concise content. Avoid repeated warning callouts. The component has not been tested in transactional journeys. | Avoid dozens of yellow or red cards. Reserve a tinted panel for an immediate decision or failure. This is a transfer from health-content guidance, not evidence that one precise alert count is optimal for an audit tool. |
| [NHS: How we write](https://service-manual.nhs.uk/content/how-we-write) | Use factual, neutral, unambiguous language. Explain unfamiliar terms. Use short sentences, useful subheadings, and active voice. | Prefer “A selected option adds $29.99 each month” to “Dangerous trap detected.” Use “Items to review” when findings are heuristic. Reading-age scores alone cannot establish comprehension. |
| [NHS: Typography](https://service-manual.nhs.uk/design-system/styles/typography) | The design system uses 19px default paragraphs on larger screens and 16px on smaller screens. It uses semantic headings and warns about long text overflowing narrow spaces. | Test a modestly larger reading size in a full-width inspector. Preserve 16px body text in a narrow panel. Keep the existing font; NHS typography does not authorize reuse of its licensed brand font or prove one font suits every user. |
| [GOV.UK: Summary list](https://design-system.service.gov.uk/components/summary-list/) | The component summarizes information as related labels and values. | Use a semantic description list for charge, amount, billing period, and source. The choice to apply it to extracted prices is a ClearView design inference. |
| [WCAG 2.2: Contrast Enhanced](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html) | The AAA criterion requires 7:1 for ordinary text and 4.5:1 for large text, with defined exceptions. Ratios must not be rounded up to pass. | Verify every actual foreground/background state. A palette specification or one passing combination does not establish product-wide AAA conformance. |
| [WCAG 2.2: Target Size Enhanced](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) | The AAA criterion requires 44 by 44 CSS pixel pointer targets, subject to exceptions. | Adopt 44px minimum standalone targets and a 52px primary action as product policy. Use minimum height, not fixed height, so translated or enlarged text can wrap. |
| [WCAG 2.2: Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) | The AA criterion requires content to reflow without loss of information or functionality at the specified narrow dimensions, with exceptions for content requiring two-dimensional layout. | Verify the inspector at 320 CSS pixels. Wrap filters, domains, and amounts. Do not create a horizontally scrolling row of essential filters. |
| [WCAG 2.2: Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) | Relevant status messages must be programmatically determinable without requiring focus. | Announce one concise scan or filter result. Do not announce every finding in a live region. Error treatment and focus movement need separate testing. |
| [Engelsma et al., JMIR Human Factors, 2024](https://humanfactors.jmir.org/2024/1/e54032) | A mixed-methods evaluation compared expert review with think-aloud sessions involving seven memory-clinic participants. It identified navigation, feedback, and content problems. The clinic cohort included subjective cognitive decline, mild cognitive impairment, and dementia. | Test ClearView with users as well as experts. This small Dutch mobile health-site study does not establish outcomes for a browser extension, all older adults, or all cognitive disabilities. |
| [W3C WAI: Involving Users in Evaluating Web Accessibility](https://www.w3.org/WAI/test-evaluate/involving-users/) | User evaluation can reveal problems missed by conformance checks. Include a range of users and avoid generalizing one person's experience. | Combine standards checks with observed tasks. Ask about access needs and preferred tools. Do not infer needs from age or use one participant as a representative of a disability group. |

## Proposed layout specification

The following values and arrangements are **design recommendations to test**. They are not measured usability results or additional WCAG requirements.

### 1. Keep the current page visible in the inspector's identity

Use one compact header: ClearView, the inspected domain, and a plain status such as “Checked at 10:42 AM.” Keep the full source title available. Do not use a giant brand banner or duplicate navigation bars.

When the inspector occupies a separate tab, show “Report for bestbuy.com” near the top. Give “Return to bestbuy.com” a stable position. Report which tab will receive a change. Never silently retarget the report when another tab becomes active.

The return action must be verified in each browser host. If a host cannot switch tabs, show an honest instruction such as “Select the bestbuy.com tab to see the highlighted item.” Do not show “Returned to page” after only an API acknowledgment. Preserve the report filter, expanded details, selected changes, and scroll position during the round trip.

### 2. Lead with a quiet, useful summary

Use the title “Review this page.” Follow it with one factual sentence, such as “We found 3 selected options and 12 possible accessibility issues.” Counts must describe the actual result model. Keep uncertain findings explicitly uncertain.

Use three plain categories where supported by the detector: “Charges and choices,” “Reading,” and “Using controls.” Show counts and a short explanation. Zero findings mean “No matching issues found by this check,” not “This page is safe.” A scan without usable prices must not render a $0 bill.

For a large result set, start with visible section headings and a short set of fully explained findings. A clearly labeled “Show 12 more items” can reveal the rest of that section. State both shown and total counts. Preserve all items in an accessible complete-report route and export. Avoid infinite scrolling and never require a hidden disclosure to discover a financial consequence.

Reduce duplicates only when they identify the same problem and target. If one rule affects multiple distinct controls, show an honest group count and retain each target. Do not merge independent fees or imply that one control repair fixes every related control.

### 3. Make findings rows understandable without opening technical details

Each visible finding contains:

1. A specific plain-language title.
2. The relevant page wording or control label.
3. One or two sentences explaining the consequence and uncertainty.
4. A 44px minimum “Show on page” action with a specific accessible name.
5. An optional “Technical rule details” disclosure for the rule ID, selector, and technical rationale.

Use ordinary white rows with separators. Use a small icon and a written status. Reserve a tinted alert panel for a current error, a consequential choice, or a confirmed operation result. Put shared explanations above the list once. Repeat a warning only when it is necessary to understand that particular action.

Avoid generic repeated headings such as “Click target is not keyboard accessible” without the control's name. When the detector cannot establish a control's semantics, say what it observed and request review. Do not assert a proven violation from a weak heuristic.

### 4. Separate amounts found from verified commitments

Use the heading “Amounts found on this page.” Present an amount with its currency, billing period, and source wording together. Use tabular figures. Keep future pricing and current pricing in separate labeled rows. Use “Billing period not clear” when the page does not establish it.

Keep a selected recurring option visible during review: “Priority Telehealth Membership — $29.99 each month — selected on the page.” Explain the effect before the control: “Uncheck this option on this page.” Do not rename it “Cancel membership.” Removal remains an explicit, initially unselected choice.

After a change, show the observed local outcome. Do not calculate guaranteed savings from an unverified contract. A strikethrough amount needs a written status because styling alone is ambiguous. Preserve the original evidence and the option to restore the page when restoration is available.

### 5. Refine the visual hierarchy without adding visual noise

| Element | Proposed specification |
| --- | --- |
| Canvas and surfaces | Retain `#F6F5F1` canvas and white surfaces. Use neutral separators. Avoid translucent layers, glowing borders, background animation, and nested card stacks. |
| Text and action color | Retain `#111827` primary ink, `#374151` secondary ink, and `#0F4C81` action blue. Test actual combinations and interaction states. Color never supplies the only status cue. |
| Typography | Keep Inter or the current supported sans serif. Use 16px minimum body and button text; test 18px body in the wider inspector. Use 14px only for secondary metadata. Set a comfortable line height near 1.5. |
| Heading scale | Use a 24px page title, 20px section titles, and 18px finding titles. Use sentence case. Keep technical codes out of primary headings. |
| Layout | Use a single reading column in the extension. In a full-tab report, start with a maximum reading width near 720px. Let long source text wrap. Do not apply that width cap to the web sandbox's full preview workspace. |
| Spacing | Start with an 8px spacing scale: 16px row padding, 24px section separation, 32px between major stages. Reduce redundant empty space before shrinking text. |
| Controls | Minimum 44 by 44px standalone targets. Primary review/apply control minimum 52px high. Visible 3px focus ring. Preserve an outline offset on white and tinted surfaces. |
| Motion | Use brief state transitions only where useful. Respect reduced motion. Keep the locating highlight finite. Do not animate totals or progress in a way that implies unmeasured work. |

Keep review, application, and restoration in a predictable location. Use a stable result message such as “2 selected changes applied.” Keep remaining problems separate from changes applied. Avoid a success panel that implies the whole website is now accessible.

## Top five implementation priorities

| Priority | Change | Acceptance evidence required |
| --- | --- | --- |
| 1 | Reduce unsupported control warnings and true duplicates before polishing totals. | Inspect real targets from noisy reports. Add focused positive and negative fixtures for corrected rules. Keep a trace from every retained finding to its evidence. |
| 2 | Replace repeated alert cards with an overview and visible grouped sections. | A 100-finding fixture preserves every target. Users can reveal the complete result. Counts remain accurate after filtering. Financial consequences remain visible. |
| 3 | Preserve source orientation through inspector-tab and source-tab transitions. | Verify real navigation in Chrome and the app browser. A failed focus change produces a truthful fallback. Returning preserves position and selections. |
| 4 | Apply one restrained reading hierarchy across the extension and sandbox assistant. | Verify 320px reflow, 200% text enlargement, user text spacing, keyboard focus, target dimensions, and actual text contrast. Keep the intentionally flawed sample portal outside claims about ClearView's own UI. |
| 5 | Run task-based evaluation before calling the redesign easier. | Observe users interpreting a recurring fee, finding its source, selecting one change, checking the result, and restoring it. Record errors and assistance. Do not report simulated reviews as participant evidence. |

## Verification and remaining uncertainty

Engineering fixtures should include zero results, one result, 100 results, repeated rule families, long domains, missing labels, missing prices, ambiguous billing periods, stale pages, denied permissions, partial repairs, and restoration failure. Keyboard testing must cover filters, disclosure controls, locating, review, application, and restoration. Screen-reader testing must check actual announcements and reading order. Automated rule results alone cannot verify these tasks.

For formative evaluation, recruit people with varied access strategies, including magnification, screen readers, keyboard use, limited literacy, and cognitive support needs. Include older people without treating age as a disability. Let participants use familiar tools and take breaks. Compare the current long list with the proposed grouped list using equivalent tasks. Measure incorrect choices, explanation comprehension, source-return completion, and requested assistance. Completion time is secondary to accurate understanding and control.

The optimal group count, default number of visible findings, wider-panel font size, and perceived reassurance of the palette are **UNKNOWN**. These need evaluation. No reviewed evidence establishes that a warm light theme is universally preferable. Preserve browser and operating-system accessibility settings.

This report changes no application code. It makes no claim that ClearView, its detector, or a third-party page passes WCAG AAA. The next release should report specific verified checks and remaining limitations.
