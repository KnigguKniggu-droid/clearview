# Cycle 38 — distinguish possible issues from identified charges

ClearView could say “0 items identified” and “No matching items found” while the same report contained identified charges. Both messages counted findings, not prices. The data and source links were correct; the category was unclear.

The extension and web assistant now use **possible issues** for findings. The zero-result heading says **“No issues found in these checks.”** Filters, list counts and saved-report sections use issue labels. Financial amounts and physical repair counts retain their separate meanings. The existing limitations still explain that other issues can exist and that ClearView cannot certify safety or accessibility.

The extension's no-supported-changes guidance also stops referring to unspecified “remaining issues”. It asks the user to check the page and final terms. No analyzer, scheduling, permission, financial-selection or repair behavior changed.

## Evidence and review

The preceding interface audit captured the actual docked panel rendering “Checking this page…” before both first-scan and rescan responses. It established no frozen-feedback defect. A frame-storage failure in the first recording was preserved and corrected in the capture method, not the application. The completed frames revealed the category ambiguity addressed here. These were sampled compositor frames, not measurements of physical display presentation or human perception.

A focused current-build baseline completed four native extension journeys: zero findings with a $55 monthly charge, a genuinely empty receipt, one issue and two issues. It passed 23 checks and failed 12 new wording expectations. Financial values, source identity, keyboard interaction and narrow-panel checks remained correct. This was not a financial-calculation failure.

Two extension regressions first failed on the old heading. They now pass while retaining actual analyzer output, $55 when present, source identity, no automatic Apply and the explanation that an empty receipt does not mean a free page. Two web regressions also reproduced the old wording after confirming zero findings with either $10 due and $55 monthly or no amounts. The corrected live and saved-report flows preserve amounts, source highlighting, read-only saved state and exact report round trips.

The same Google AI conversation reviewed the original four captured frames. Its proposed reading/control-only wording was rejected because findings also include financial-choice and fee-disclosure issues. Independent source review accepted the broad, qualified issue labels and confirmed that stale-state, operation and repair-count meanings stay intact. The same conversation then reviewed the actual before/after image and reported no visible contradiction or clipping. Root visual review confirmed the new wording, unchanged $55 monthly amount and readable layout. Model advice remains untrusted review input.

[W3C's headings and labels guidance](https://www.w3.org/WAI/WCAG21/Understanding/headings-and-labels) supports naming the subject of a section accurately. Its [clear-words guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o3p01-clear-words/) supports familiar terms and avoiding vague meanings. These sources inform the change; they do not establish user comprehension or whole-product conformance.

## Verification

Full verification passes 685 unit/deployment tests, lint, types and production builds. Focused web checks pass five tests. The complete local web suite passes 102 tests. Five actual extension suites pass 166 checks: issue counts 35, contrast 13, receipt readability 44, fallback 39 and stale recovery 35. All four native reports match the baseline after removing only their timestamps. The 360px panel has no horizontal overflow; measured source and filter controls meet the existing 44px target. All 102 production web tests pass. Local/public release checks pass 38 files, eight routes, three missing-resource 404s and two previous/current flows. Exact runtime CI passes. See [current release](CURRENT_RELEASE.md) and [publication evidence](evidence/cycle38/publication.json).

The first full verification found one existing assertion still expecting the old “items to review” wording. That assertion now expects “possible issues” without weakening its other checks. The failed log is preserved. A web test locator mistake and an initial native Enter-dispatch mistake are also retained as test-method failures, not relabeled as app defects.

Warm Civic Daylight, explicit financial opt-in, source binding and conflict-aware Restore remain intact. Liam and the accepted 1080p60 film are unchanged. Human listening, comprehension, assistive-technology speech, owner-installed final behavior and whole-WCAG conformance remain UNKNOWN. Public film hosting and final submission remain pending separate authorization and eligibility confirmation.

Actual [before/after panel image](evidence/cycle38/issue-counts-before-after.jpg), [five-suite evidence](evidence/cycle38/native-checks.json) and [issue-count journeys](evidence/cycle38/issue-counts.json).

