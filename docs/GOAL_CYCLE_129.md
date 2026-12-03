# Cycle 129: long report text stays within the inspector

A valid saved finding with an unbroken4096-character explanation expanded its grid item to about66,062pixels inside a288-pixel inspector. The outer document stayed narrow, but the inspector scrolled horizontally. Show more then moved the beginning of its focused heading thousands of pixels outside the viewport. The failure also reproduced at actual400% browser zoom.

The finding container now allows long text to wrap anywhere. No text is truncated. Parser limits, report contents, exports, source checks and financial authority are unchanged. This follows [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) and its [long-string technique](https://www.w3.org/WAI/WCAG22/Techniques/css/C33).

Two new browser cases use the exact admitted field boundaries: title512characters, rule/reference160, and explanation/recommendation/evidence4096. They check narrow-width layout, actual browser zoom, Show more focus, technical disclosures, keyboard return to tools, and complete export equality. Both reproduced five geometry failures before the fix. Two harness issues were corrected separately and are not counted as product failures.

After the fix, findings measure254pixels at320px and249pixels at actual400% zoom. The inspector has no horizontal overflow or horizontal scroll. The first new heading starts inside the viewport. Its full text remains tall and readable through vertical scrolling; Tab reaches the technical disclosure directly. Complete exports remain unchanged.

Local verification passed10browser cases: the two new cases and eight existing batching/import/focus regressions. Root verification passed1119tests plus lint, type checks, build and package checks. Root inspected the actual narrow heading and zoomed disclosure screenshots. Exact-source CI and public release verification remain pending at this source commit.

These are controlled Chromium checks. They do not establish owner-Chrome behavior, spoken assistive-technology output, representative-user comprehension or full WCAG conformance. The separate private video is unchanged; a source-context composition study is being evaluated without changing narration, warnings or product timing.
