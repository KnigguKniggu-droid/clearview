# Verified static releases

Use the complete monorepo and the existing GitHub/Vercel authorization. Run `npm run verify` before staging. The root build regenerates the extension ZIP from `apps/extension/dist` and writes identical archives and release metadata into both the web public directory and compiled web output. Do not upload environment files or copy an entire previous staging folder.

## Extension build identity

The extension build stamps `manifest.version_name` after all extension outputs exist: `<version> (cv-<first 16 lowercase SHA-256 digits>)`. The inspector reads that installed manifest locally. Older or malformed manifests show `Installed build unavailable`. The extension does not fetch release metadata or request another permission.

The identity hashes every emitted file, sorted by its relative slash-separated path. The hash begins with `clearview-extension-payload-v1` followed by a zero byte. Each file contributes UTF-8 `JSON.stringify([path, byteLength])`, a newline, then its bytes. The manifest contributes canonical JSON with recursively sorted object keys, preserved array order, and only its top-level generated `version_name` omitted. File timestamps, source documentation, and Git state do not participate. The full digest is `payloadSha256`; the shortened display value is `buildId`. The digest identifies payload content. It is not a signature or a publisher-authentication guarantee.

The build also writes the stamped manifest in canonical key order, so equivalent source manifests produce the same archive bytes. The packager recomputes the identity and rejects a missing or mismatched stamp. It writes `clearview-extension.zip` for existing links, `clearview-extension-<payloadSha256>.zip` for metadata-bound links, and `clearview-extension-release.json`. The JSON has exactly seven fields: `schemaVersion: 1`, `version`, `buildId`, `payloadSha256`, `sha256` (the complete ZIP digest), `bytes` (the ZIP byte count), and `file` (the addressed ZIP filename). Both ZIP names contain the same deterministic bytes. Existing addressed archives on disk remain unchanged. An existing addressed filename with different bytes stops packaging before either alias is changed.

## Why retain assets

A document can arrive just before the production alias changes. Its entry module can arrive just after. During cycle03, an old module URL received the new SPA document, leaving the page empty. A 404 response alone does not restore the missing module. The release therefore retains the explicitly selected predecessor's resources while serving the new HTML.

`scripts/stage-vercel.mjs` takes an exact predecessor manifest and verifies its files. It retains missing hashed assets, including chunks and CSS imports, and checks shared files for byte identity. Missing fonts or the favicon can also be retained. A same-path resource with different bytes stops staging. Version that resource or review compatibility before proceeding. HTML stays current. Only the fixed extension ZIP alias and its release JSON are mutable download resources. Old guides continue to use the alias. Current guides use the addressed ZIP from their validated metadata.

Staging verifies agreement between the current alias, addressed ZIP, metadata, and tested extension build. A selected predecessor with release metadata must also have a consistent download pair. Its addressed ZIP can be retained under the exact `downloads/clearview-extension-<64 lowercase hex digits>.zip` filename rule. A legacy predecessor can contain only the old fixed alias. Other historical addressed archives in the current input are validated against their contents and excluded from the stage; their paths appear in `excludedHistoricalDownloads`. Their source files are not deleted. These rules do not permit unrelated download collisions or arbitrary ZIP retention.

The manifest separates the current build's files from retained files. A subsequent stage uses only the predecessor's own files. It does not accumulate the predecessor's retained history. This covers one selected predecessor, not every stale browser session. The dependency graph and actual old-page startup must still be checked for each release. Computed URLs and backend compatibility are not proven by file retention.

## First predecessor snapshot

Use a verified static directory and its exact source revision. The snapshot command writes a new manifest and refuses to overwrite an existing file. Compare its hashes with the prior release receipt before staging.

```powershell
node scripts/stage-vercel.mjs snapshot --static <previous-static-directory> --revision <previous-40-character-revision> --manifest <new-manifest-path>
```

For a later release, reuse the prior stage's `.vercel/output/release-manifest.json`. Do not create a new snapshot from a stage that already contains retained assets, because that would incorrectly treat retained history as its own build.

## Stage a release

Use the clean web build as `--current`. Use a fresh output directory whose parent exists. Pass only the exact existing `.vercel/project.json` file for project identity. The script copies its project and organization identifiers, not arbitrary extra fields.

```powershell
node scripts/stage-vercel.mjs stage --current apps/web-sandbox/dist --extension-dist apps/extension/dist --previous-static <previous-static-directory> --previous-manifest <previous-release-manifest> --output <fresh-stage-directory> --project <existing-project.json> --revision <current-40-character-revision>
```

The script reads and verifies inputs before creating the output. It requires the predecessor directory to match the complete union of its own and retained file records. It checks physical paths to catch output-parent junctions into an input. It rejects hidden files, symbolic links, path escapes, conflicting bytes, and an existing output directory. It never changes source files or previous releases. The manifest lives beside `config.json`, outside the public `static` directory.

The staging CLI requires the tested extension build. It rejects a downloadable ZIP with missing, extra or changed files before creating a stage. The browser download test independently compares every archive entry against that build. A valid Manifest V3 archive or a match against staged bytes alone does not prove that users receive the tested extension.

New HTML contains a static loading message and a native same-page reload link. It remains readable if application scripts and styles fail, or if JavaScript is disabled. React replaces it when the app mounts. It does not automatically reload, replay changes, or retrofit recovery into previously cached HTML. Test this shell separately from successful startup.

Run the deployment tests with `npm run test:deployment`. Before publishing, verify the staged hashes and exercise both the predecessor document and the current document against the staged files. Verify that a missing asset returns404, while an application route still returns the SPA document. Security headers remain intact. HTML, the fixed ZIP alias, and the fixed release JSON use `Cache-Control: no-cache`; this allows revalidation but cannot revoke a document already received during a switch. The install page also requests metadata with `cache: 'no-store'`.

## Publish and verify

```powershell
vercel deploy --prebuilt --prod --scope kartikeya-lathi --archive=tgz --no-wait --yes --cwd <fresh-stage-directory>
```

The CLI's friendly message is not a readiness check. Wait for `vercel inspect` to report Ready. Then compare every staged current and retained file against its public response. Check old and current JS/CSS MIME types, missing-asset404, security/cache headers, current scenarios, review, explicit opt-in, Apply, Restore, and narrow layouts. Retain failed attempts and trace files. Do not treat a passing settled-deployment test as proof of universal zero downtime.

Direct Vercel builds run the complete root build so clean checkouts produce the extension stamp, ZIPs, and release JSON. They use the same missing-resource and cache routing rules, but do not automatically retain predecessor files. Use the staging workflow for the production alias. Platform Skew Protection plan/settings are UNKNOWN; this workflow does not change them.

Primary references: [Vercel Build Output routes](https://vercel.com/docs/build-output-api/configuration#routes) and [Vite load-error handling](https://vite.dev/guide/build.html#load-error-handling). A `vite:preloadError` listener inside an entry module cannot recover an entry module that never loaded.
