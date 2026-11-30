# Project context

ClearView is a local-first browser inspector for visible financial disclosures, selected add-ons, and selected accessibility problems. See PRODUCT.md for product facts and DESIGN.md for the current visual system.

Stack: TypeScript strict mode, npm workspaces, framework-free DOM analyzer, React19, Vite6, Tailwind3, Vitest2, JSDOM25, Chrome ManifestV3.

## Latest visible refresh — November 29, 2026

Runtime `ce9bfdb7005248035d00f9680d72de68f19111e4` is live. The assistant now has visibly separate sections, compact count panels, and distinct identified-charge panels. The existing in-app tab was reloaded and verified on the new bundle. Final local web tests pass 29/29; production tests pass 29/29; all 34 deployed files match; the final six-width review passes56/56. See [the complete current evidence](VISIBLE_UI_REFRESH_2026-11-29.md). Native extension and human accessibility limits still apply.

## Preceding published release — November 29, 2026

The current direction is Warm Civic Daylight. The published release passed 226 unit/integration tests (84 analyzer, 52 reporting, 90 extension), lint, types, and builds. The updated extension passed 33 side-panel checks and 39 fallback/popup checks in isolated Chromium. The final local web suite passed 29 tests in 37.5 seconds. A separate UI review passed 56 checks across six widths. Three Google AI critique rounds informed the final copy and hierarchy; they are model-generated advice, not independent validation. See [release verification](VERIFICATION.md) and [the Google AI audit and limits](GOOGLE_AI_UI_AUDIT_2026-11-29.md).

A separate native app attempt opened the installed inspector and scanned the medical sample. Native Review / Apply / Restore and repeatable host compatibility remain unverified. That observation used an earlier traced build; it does not verify the current release candidate. See [the exact native scope](NATIVE_OPENING_FOLLOWUP_2026-11-29.md).

Runtime `11daa20c6759df3123d40883e49e47297517528d` is published on [GitHub main](https://github.com/KnigguKniggu-droid/clearview/commit/11daa20c6759df3123d40883e49e47297517528d) and the [Vercel sandbox](https://clearview-brown.vercel.app). Vercel deployment `dpl_7PoqcKvtUVGF4AfnyQ2fp8pDZ36t` is READY. All 34 deployed files match the final build; five route/security-header checks pass. The production browser suite passed 29/29 in 45.1 seconds. GitHub Actions run `46338617805` completed successfully for this runtime. See [deployment evidence](evidence/ui-release-deployment-2026-11-29.json) and [the CI receipt](evidence/ui-release-ci-2026-11-29.json). The previous `112c798` runtime and its `8eeeeb9` evidence commit are superseded for the current release.

The demo video is a separate deliverable. Earlier footage does not establish current runtime behavior. No final video approval, video upload, or Devpost submission is established by this release report.

## Historical refinement — superseded runtime

Runtime `86676fa7176cdeec8f03d8505e1c1f2f929f4b6a` passed 39 unit/integration tests, lint, types, builds, 13 browser tests locally and on Vercel, and extension repair/rollback checks. Its deployment matched 17 static files, and its brand/intro checks passed 16/16. That revision was frozen for video production. The freeze and measurements apply only to that historical revision.
