# Project context

ClearView is a local-first browser inspector for visible financial disclosures, selected add-ons, and selected accessibility problems. See PRODUCT.md for product facts and DESIGN.md for the current visual system.

Stack: TypeScript strict mode, npm workspaces, framework-free DOM analyzer, React19, Vite6, Tailwind3, Vitest2, JSDOM25, Chrome ManifestV3.

## Current release preparation — November 29, 2026

The current direction is Warm Civic Daylight. The release source is frozen after verification: 226 unit/integration tests (84 analyzer, 52 reporting, 90 extension), lint, types, and builds pass. The updated extension passed 33 side-panel checks and 39 fallback/popup checks in isolated Chromium. The final web suite passed 29 tests in 37.5 seconds. A separate UI review passed 56 checks across six widths. Three Google AI critique rounds informed the final copy and hierarchy; they are model-generated advice, not independent validation. Publication remains pending. See [release verification](VERIFICATION.md) and [the Google AI audit and limits](GOOGLE_AI_UI_AUDIT_2026-11-29.md).

A separate native app attempt opened the installed inspector and scanned the medical sample. Native Review / Apply / Restore and repeatable host compatibility remain unverified. That observation used an earlier traced build; it does not verify the current release candidate. See [the exact native scope](NATIVE_OPENING_FOLLOWUP_2026-11-29.md).

The owner approved publication of the accumulated changes to the existing [GitHub repository](https://github.com/KnigguKniggu-droid/clearview) and [Vercel sandbox](https://clearview-brown.vercel.app). The release candidate has not yet passed its final publication checks. The last recorded public runtime is `112c7982164afeae5e91f5733dd5a8269509fb93`; `8eeeeb9` records its release evidence. Do not present the pending local changes as deployed.

The demo video is a separate deliverable. Earlier footage does not establish current runtime behavior. No final video approval, video upload, or Devpost submission is established by this release report.

## Historical refinement — superseded runtime

Runtime `86676fa7176cdeec8f03d8505e1c1f2f929f4b6a` passed 39 unit/integration tests, lint, types, builds, 13 browser tests locally and on Vercel, and extension repair/rollback checks. Its deployment matched 17 static files, and its brand/intro checks passed 16/16. That revision was frozen for video production. The freeze and measurements apply only to that historical revision.
