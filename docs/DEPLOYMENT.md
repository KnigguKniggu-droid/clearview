# Verified static releases

Use the complete monorepo and the existing GitHub/Vercel authorization. Run `npm run verify` before staging. The root build regenerates the extension ZIP from `apps/extension/dist` and writes identical archives into both the web public directory and compiled web output. Do not upload environment files or copy an entire previous staging folder.

## Why retain assets

A document can arrive just before the production alias changes. Its entry module can arrive just after. During cycle03, an old module URL received the new SPA document, leaving the page empty. A 404 response alone does not restore the missing module. The release therefore retains the explicitly selected predecessor's resources while serving the new HTML.

`scripts/stage-vercel.mjs` takes an exact predecessor manifest and verifies its files. It retains missing hashed assets, including chunks and CSS imports, and checks shared files for byte identity. Missing fonts or the favicon can also be retained. A same-path resource with different bytes stops staging. Version that resource or review compatibility before proceeding. HTML stays current. The extension download is the one explicit mutable resource: old pages link to the latest download.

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

Run the deployment tests with `npm run test:deployment`. Before publishing, verify the staged hashes and exercise both the predecessor document and the current document against the staged files. Verify that a missing asset returns404, while an application route still returns the SPA document. Security headers remain intact. HTML uses `Cache-Control: no-cache`; this allows revalidation but cannot revoke a document already received during a switch.

## Publish and verify

```powershell
vercel deploy --prebuilt --prod --scope kartikeya-lathi --archive=tgz --no-wait --yes --cwd <fresh-stage-directory>
```

The CLI's friendly message is not a readiness check. Wait for `vercel inspect` to report Ready. Then compare every staged current and retained file against its public response. Check old and current JS/CSS MIME types, missing-asset404, security/cache headers, current scenarios, review, explicit opt-in, Apply, Restore, and narrow layouts. Retain failed attempts and trace files. Do not treat a passing settled-deployment test as proof of universal zero downtime.

Direct Vercel builds use the same missing-resource routing rules, but do not automatically retain predecessor files. Use the staging workflow for the production alias. Platform Skew Protection plan/settings are UNKNOWN; this workflow does not change them.

Primary references: [Vercel Build Output routes](https://vercel.com/docs/build-output-api/configuration#routes) and [Vite load-error handling](https://vite.dev/guide/build.html#load-error-handling). A `vite:preloadError` listener inside an entry module cannot recover an entry module that never loaded.
