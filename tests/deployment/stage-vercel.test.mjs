import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, access, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { snapshot, stage, outputConfig } from '../../scripts/stage-vercel.mjs';
import { packageExtension } from '../../scripts/package-extension.mjs';
import { stampExtensionBuild } from '../../scripts/extension-identity.mjs';

const oldRevision = '1'.repeat(40), currentRevision = '2'.repeat(40);
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'clearview-stage-test-'));
  const previous = join(root, 'previous'), current = join(root, 'current'), output = join(root, 'output');
  const write = async (base, path, value) => { const target = join(base, path); await mkdir(dirname(target), { recursive: true }); await writeFile(target, value); };
  for (const dir of [previous, current]) {
    await write(dir, 'index.html', `<script type="module" src="/assets/entry-${dir === previous ? 'old12345' : 'new12345'}.js"></script>`);
    await write(dir, 'fonts/font.woff2', 'same-font');
    await write(dir, 'favicon.svg', '<svg/>');
    await write(dir, 'downloads/clearview-extension.zip', dir === previous ? 'old-download' : 'new-download');
  }
  await write(previous, 'assets/entry-old12345.js', 'import "./chunk-old12345.js";');
  await write(previous, 'assets/chunk-old12345.js', 'export const old = true;');
  await write(previous, 'assets/style-old12345.css', '@import "./more-old12345.css";');
  await write(previous, 'assets/more-old12345.css', 'body { color: black }');
  await write(current, 'assets/entry-new12345.js', 'globalThis.currentRelease = true;');
  const previousManifest = join(root, 'previous.json'), project = join(root, 'project.json');
  await writeFile(previousManifest, JSON.stringify(await snapshot(previous, oldRevision)));
  await writeFile(project, JSON.stringify({ projectId: 'prj_test', orgId: 'team_test', projectName: 'clearview', privateUnusedField: 'must-not-be-copied' }));
  const f = { root, previous, current, output, previousManifest, project, write,
    run: (extra = {}) => stage({ current, previousStatic: previous, previousManifest, output, project, sourceRevision: currentRevision, ...extra }) };
  f.extensionDist = await extensionFixture(f);
  return f;
}

test('retains the predecessor dependency files, preserves current HTML/download, and excludes project extras', async () => {
  const f = await fixture(), result = await f.run();
  assert.equal(Object.keys(result.manifest.retainedFiles).length, 4);
  const dir = join(f.output, '.vercel/output/static');
  assert.deepEqual(await readFile(join(dir, 'index.html')), await readFile(join(f.current, 'index.html')));
  assert.deepEqual(await readFile(join(dir, 'downloads/clearview-extension.zip')), await readFile(join(f.current, 'downloads/clearview-extension.zip')));
  assert.equal(await readFile(join(dir, 'assets/chunk-old12345.js'), 'utf8'), 'export const old = true;');
  assert(!('assets/chunk-old12345.js' in result.manifest.currentFiles));
  assert.equal(JSON.parse(await readFile(join(f.output, '.vercel/project.json'), 'utf8')).privateUnusedField, undefined);
});

async function extensionFixture(f) {
  const extensionDist = join(f.root, 'extension');
  const files = {
    'manifest.json': JSON.stringify({ manifest_version: 3, version: '1.0.0', background: { service_worker: 'background.js' }, side_panel: { default_path: 'index.html' } }),
    'index.html': '<!doctype html><title>ClearView fixture</title>',
    'background.js': 'const currentBuild = true;',
    'contentScript.js': 'const localInspection = true;',
    'THIRD_PARTY_NOTICES.txt': 'Test fixture notices',
  };
  for (const [name, value] of Object.entries(files)) await f.write(extensionDist, name, value);
  await stampExtensionBuild(extensionDist);
  await packageExtension({ extensionDist, publicDownloads: join(f.current, 'downloads'), webDownloads: join(f.current, 'downloads') });
  return extensionDist;
}

test('stages a download only when it matches the supplied tested extension build', async () => {
  const f = await fixture();
  const extensionDist = await extensionFixture(f);
  await f.run({ extensionDist });
  assert.deepEqual(await readFile(join(f.output, '.vercel/output/static/downloads/clearview-extension.zip')), await readFile(join(f.current, 'downloads/clearview-extension.zip')));
});

test('rejects a valid but stale extension download before creating output', async () => {
  const f = await fixture();
  const extensionDist = await extensionFixture(f);
  await f.write(extensionDist, 'background.js', 'const newerBuild = true;');
  await stampExtensionBuild(extensionDist);
  await assert.rejects(f.run({ extensionDist }), /background\.js/);
  await assert.rejects(access(f.output));
});

test('retention stops after the explicitly selected predecessor instead of inheriting older retained assets', async () => {
  const f = await fixture(); await f.run();
  const next = join(f.root, 'next');
  await f.write(next, 'index.html', '<script src="/assets/entry-third123.js"></script>');
  await f.write(next, 'assets/entry-third123.js', 'third');
  await f.write(next, 'fonts/font.woff2', 'same-font');
  await f.write(next, 'favicon.svg', '<svg/>');
  await packageExtension({ extensionDist: f.extensionDist, publicDownloads: join(next, 'downloads'), webDownloads: join(next, 'downloads') });
  const result = await f.run({ current: next, previousStatic: join(f.output, '.vercel/output/static'), previousManifest: join(f.output, '.vercel/output/release-manifest.json'), output: join(f.root, 'next-output') });
  assert.deepEqual(Object.keys(result.manifest.retainedFiles), ['assets/entry-new12345.js']);
});

test('rejects a predecessor file modified after its manifest was recorded', async () => {
  const f = await fixture(); await f.write(f.previous, 'assets/entry-old12345.js', 'tampered');
  await assert.rejects(f.run(), /Predecessor bytes do not match/);
  await assert.rejects(access(f.output));
});

test('rejects same-name different-byte hashed assets and unversioned font changes', async () => {
  const first = await fixture(); await first.write(first.current, 'assets/entry-old12345.js', 'collision');
  await assert.rejects(first.run(), /Same-path resource changed: assets\/entry-old12345.js/);
  const second = await fixture(); await second.write(second.current, 'fonts/font.woff2', 'different-font');
  await assert.rejects(second.run(), /Same-path resource changed: fonts\/font.woff2/);
});

test('refuses path escapes, hidden files, and an existing output without overwriting it', async () => {
  const f = await fixture(); const manifest = JSON.parse(await readFile(f.previousManifest, 'utf8'));
  manifest.currentFiles['../secret'] = { bytes: 0, sha256: '' };
  await writeFile(f.previousManifest, JSON.stringify(manifest));
  await assert.rejects(f.run(), /Unsafe manifest path/);
  const hidden = await fixture(); await hidden.write(hidden.current, '.env.local', 'private');
  await assert.rejects(hidden.run(), /Hidden file/);
  const existing = await fixture(); await existing.write(existing.output, 'keep.txt', 'keep');
  await assert.rejects(existing.run(), /Output already exists/);
  assert.equal(await readFile(join(existing.output, 'keep.txt'), 'utf8'), 'keep');
});

test('refuses a symbolic link to files outside the static root', async t => {
  const f = await fixture(); const outside = join(f.root, 'outside'); await mkdir(outside);
  try { await symlink(outside, join(f.current, 'linked'), process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) { if (error.code === 'EPERM') { t.skip('Host does not permit test symlinks'); return; } throw error; }
  await assert.rejects(f.run(), /Symbolic links/);
});

test('refuses an output parent junction that points into either input', async t => {
  for (const input of ['current', 'previous']) {
    const f = await fixture(), alias = join(f.root, 'alias');
    try { await symlink(f[input], alias, process.platform === 'win32' ? 'junction' : 'dir'); }
    catch (error) { if (error.code === 'EPERM') { t.skip('Host does not permit test symlinks'); return; } throw error; }
    await assert.rejects(f.run({ output: join(alias, 'nested-output') }), /Output must be outside/);
    await assert.rejects(access(join(f[input], 'nested-output')));
  }
});

test('rejects omitted predecessor files and invalid retained records before creating output', async () => {
  const f = await fixture(), manifest = JSON.parse(await readFile(f.previousManifest, 'utf8'));
  delete manifest.currentFiles['assets/chunk-old12345.js'];
  await writeFile(f.previousManifest, JSON.stringify(manifest));
  await assert.rejects(f.run(), /Predecessor inventory is incomplete/);
  await assert.rejects(access(f.output));
  const g = await fixture(); await g.run();
  const manifestPath = join(g.output, '.vercel/output/release-manifest.json');
  const retainedManifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  retainedManifest.retainedFiles['assets/chunk-old12345.js'].sha256 = '0'.repeat(64);
  await writeFile(manifestPath, JSON.stringify(retainedManifest));
  await assert.rejects(g.run({ previousStatic: join(g.output, '.vercel/output/static'), previousManifest: manifestPath, output: join(g.root, 'next-output') }), /Predecessor bytes do not match/);
});

test('routes existing assets before missing-resource 404 and document fallback in both deployment paths', async () => {
  const routes = outputConfig.routes;
  const fs = routes.findIndex(route => route.handle === 'filesystem');
  const missing = routes.findIndex(route => route.status === 404);
  const fallback = routes.findIndex(route => route.dest === '/index.html');
  assert(fs < missing && missing < fallback);
  assert(new RegExp(routes[missing].src).test('/assets/chunks/not-found.js'));
  assert(!new RegExp(routes[missing].src).test('/review/'));
  assert.equal(routes[fallback].headers['Cache-Control'], 'no-cache');
  const directConfig = JSON.parse(await readFile(new URL('../../apps/web-sandbox/vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(directConfig.routes, routes);
  assert.equal(directConfig.buildCommand, 'cd ../.. && npm run build');
  const mutable = routes.find(route => route.src?.includes('clearview-extension'));
  assert.equal(mutable.headers['Cache-Control'], 'no-cache');
  assert(new RegExp(mutable.src).test('/downloads/clearview-extension-release.json'));
  assert(new RegExp(mutable.src).test('/downloads/clearview-extension.zip'));
  assert(!new RegExp(mutable.src).test(`/downloads/clearview-extension-${'a'.repeat(64)}.zip`));
});

test('rejects metadata, alias and addressed ZIP inconsistencies before creating output', async () => {
  for (const fault of ['metadata', 'alias', 'addressed', 'missing']) {
    const f = await fixture();
    const metadataPath = 'downloads/clearview-extension-release.json';
    const release = JSON.parse(await readFile(join(f.current, metadataPath), 'utf8'));
    if (fault === 'metadata') await f.write(f.current, metadataPath, JSON.stringify({ ...release, bytes: release.bytes + 1 }));
    if (fault === 'alias') await f.write(f.current, 'downloads/clearview-extension.zip', 'stale alias');
    if (fault === 'addressed') await f.write(f.current, `downloads/${release.file}`, 'wrong archive');
    if (fault === 'missing') await f.write(f.current, metadataPath, JSON.stringify({ ...release, payloadSha256: '0'.repeat(64), buildId: `cv-${'0'.repeat(16)}`, file: `clearview-extension-${'0'.repeat(64)}.zip` }));
    await assert.rejects(f.run(), /extension|ZIP/i);
    await assert.rejects(access(f.output));
  }
});

test('sets a friendly attachment filename only for the fixed and addressed extension ZIP routes', () => {
  const routes = outputConfig.routes;
  const index = routes.findIndex(route => route.headers?.['Content-Disposition']);
  assert(index >= 0, 'Extension ZIP downloads require a Content-Disposition route');
  assert(index < routes.findIndex(route => route.handle === 'filesystem'));
  const route = routes[index], pattern = new RegExp(route.src);
  assert.equal(route.headers['Content-Disposition'], 'attachment; filename="clearview-extension.zip"');
  assert.equal(route.continue, true);
  for (const path of ['/downloads/clearview-extension.zip', `/downloads/clearview-extension-${'a1'.repeat(32)}.zip`]) assert(pattern.test(path), path);
  for (const path of [
    '/downloads/other.zip', '/downloads/clearview-extension-release.json',
    '/downloads/clearview-extension.zip/extra', '/downloads/clearview-extension.zip.bak',
    '/other/downloads/clearview-extension.zip', '/downloads/nested/clearview-extension.zip',
    `/downloads/clearview-extension-${'A'.repeat(64)}.zip`, `/downloads/clearview-extension-${'a'.repeat(63)}.zip`,
    `/downloads/clearview-extension-${'a'.repeat(65)}.zip`, `/downloads/clearview-extension-${'g'.repeat(64)}.zip`,
    `/downloads/clearview-extension-${'a'.repeat(64)}.json`, `/downloads/clearview-extension-${'a'.repeat(64)}.zip/extra`,
  ]) assert(!pattern.test(path), path);
});

test('retains only the selected predecessor addressed ZIP and preserves historical source archives', async () => {
  const f = await fixture();
  const initial = JSON.parse(await readFile(join(f.current, 'downloads/clearview-extension-release.json'), 'utf8'));
  await f.run();
  await f.write(f.extensionDist, 'background.js', 'const nextBuild = true;');
  await stampExtensionBuild(f.extensionDist);
  const nextRelease = await packageExtension({ extensionDist: f.extensionDist, publicDownloads: join(f.current, 'downloads'), webDownloads: join(f.current, 'downloads') });
  const nextOutput = join(f.root, 'next-output');
  const next = await f.run({ previousStatic: join(f.output, '.vercel/output/static'), previousManifest: join(f.output, '.vercel/output/release-manifest.json'), output: nextOutput });
  const oldPath = `downloads/${initial.file}`;
  assert.deepEqual(next.manifest.excludedHistoricalDownloads, [oldPath]);
  assert(Object.hasOwn(next.manifest.retainedFiles, oldPath));
  assert(!Object.hasOwn(next.manifest.currentFiles, oldPath));
  assert(Object.hasOwn(next.manifest.currentFiles, `downloads/${nextRelease.release.file}`));
  assert.deepEqual(await readFile(join(nextOutput, '.vercel/output/static', oldPath)), await readFile(join(f.current, oldPath)));
  await f.write(f.extensionDist, 'background.js', 'const thirdBuild = true;');
  await stampExtensionBuild(f.extensionDist);
  await packageExtension({ extensionDist: f.extensionDist, publicDownloads: join(f.current, 'downloads'), webDownloads: join(f.current, 'downloads') });
  const third = await f.run({ previousStatic: join(nextOutput, '.vercel/output/static'), previousManifest: join(nextOutput, '.vercel/output/release-manifest.json'), output: join(f.root, 'third-output') });
  assert(!Object.hasOwn(third.manifest.retainedFiles, oldPath));
  assert(Object.hasOwn(third.manifest.retainedFiles, `downloads/${nextRelease.release.file}`));
  await access(join(f.current, oldPath));
});

test('does not hide a malformed historical addressed archive or broaden download collision exemptions', async () => {
  const f = await fixture();
  await f.write(f.current, `downloads/clearview-extension-${'0'.repeat(64)}.zip`, 'not an archive');
  await assert.rejects(f.run(), /Invalid extension ZIP/);
  const g = await fixture();
  await g.write(g.previous, 'downloads/other-release.json', 'old metadata');
  await writeFile(g.previousManifest, JSON.stringify(await snapshot(g.previous, oldRevision)));
  await g.write(g.current, 'downloads/other-release.json', 'new metadata');
  await assert.rejects(g.run(), /Same-path resource changed: downloads\/other-release.json/);
});
