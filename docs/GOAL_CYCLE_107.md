# C107 — readable imported report references

A valid saved report could widen the page when one limitation contained a long reference without spaces. At 320px, the measured page scroll width reached 5,524px. At 1440px, it reached 5,525px. The reference extended outside the report card.

The source card can now shrink within its grid, and its limitation text can wrap between characters. The change preserves all text. It does not truncate the report, reduce the font, alter financial totals, or enable live-page actions on saved evidence.

## Verification

Two real Chromium cases start with an exported medical sample and add a valid 512-character reference. They check exact imported text, unchanged $334/$29.99 totals, absent live-source and repair controls, exact JSON roundtrip, actual text-line bounds and horizontal overflow. Both cases reached geometry failures before the fix. The same tests passed after the two CSS rules changed.

The complete `npm run verify` gate then passed with one Vitest worker: 594 analyzer tests, 59 reporting tests, 381 extension tests and 29 deployment checks, plus lint, TypeScript, builds and extension packaging. All 221 bound inputs remained unchanged. The retained Windows Job closed all 119 members under the unchanged resource guard. The earlier default-worker attempt exceeded the owned-memory cap and remains a failed attempt; it is not counted as a passing run.

The extension payload remains `cv-f260b345e2f79733`. This change is in the web report viewer. Source CI and public deployment are separate gates; consult [the current release record](CURRENT_RELEASE.md) for the public runtime.

## Evidence and limits

- Focused test file SHA256: `9bf762a25449ee44dbfe49ae47822e2ed436252ea016d361b0d36ae46fb4f52b`.
- Baseline command log SHA256: `122dda386960e8f62b9d67103bd86ffa09f9d0eb7cda35f3a358c34567f54fe2`.
- Candidate command log SHA256: `d41293cbf9d946d0cb273c92da54e944163aba459899ac399ffb2cac29abdd43`.
- Full verification manifest SHA256: `4c3aedcd199713bacddf6c9907108addc71ac79df32a5c4dadf0342eb5a06dbb`.

These results cover the stated fixture and viewport widths. They do not establish all-language, all-zoom, screen-reader speech or full accessibility conformance. The candidate focused test command passed and all descendants closed, but one retained descendant reported exit1; an all-descendants-zero-exit claim is not made. The complete release gate is separately recorded above.

The submission documents now identify C106 as the latest private full-film review candidate. They preserve its unknown listening, continuous playback and reading-comfort status. C107 has not replaced that film or published a video. The original Google review conversation remains reserved while its user-controlled upload-permission step is pending; no C107 Google critique is claimed.
