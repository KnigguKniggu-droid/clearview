import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { zipSync, unzipSync } from 'fflate';
import { createExtensionZip, packageExtension, verifyExtensionRelease, verifyExtensionZip } from '../../scripts/package-extension.mjs';
import { extensionIdentity, readExtensionFiles, stampExtensionBuild } from '../../scripts/extension-identity.mjs';

const script = fileURLToPath(new URL('../../scripts/package-extension.mjs', import.meta.url));
const files = {
  'manifest.json': JSON.stringify({ manifest_version: 3, version: '1.0.0', background: { service_worker: 'background.js' }, side_panel: { default_path: 'index.html' }, icons: { 16: 'icons/16.png' } }),
  'index.html': '<script src="./assets/current.js"></script><link href="./assets/current.css" rel="stylesheet">',
  'background.js': 'background', 'contentScript.js': 'content', 'THIRD_PARTY_NOTICES.txt': 'notice',
  'assets/current.js': 'current application', 'assets/current.css': 'body {}', 'icons/16.png': 'icon',
};
files['manifest.json'] = JSON.stringify({ ...JSON.parse(files['manifest.json']), version_name: extensionIdentity(files).versionName });

async function fixture(entries = files) {
  const root = await mkdtemp(join(tmpdir(), 'clearview-extension-package-'));
  const dist = join(root, 'extension-dist');
  for (const [name, content] of Object.entries(entries)) {
    const path = join(dist, name); await mkdir(dirname(path), { recursive: true }); await writeFile(path, content);
  }
  return { root, dist, publicDownloads: join(root, 'public/downloads'), webDownloads: join(root, 'web-dist/downloads') };
}

test('creates a root-level installable archive containing exactly the current build bytes', async () => {
  const f = await fixture(), bytes = await createExtensionZip(f.dist), entries = unzipSync(bytes);
  const result = await verifyExtensionZip(bytes, f.dist);
  assert.deepEqual(result.files, Object.keys(files).sort());
  assert.equal(result.bytes, bytes.length);
  assert.match(result.sha256, /^[a-f0-9]{64}$/);
  for (const [name, content] of Object.entries(files)) assert.equal(Buffer.from(entries[name]).toString(), content);
});

test('rejects stale, missing, and extra archive entries against the current build', async () => {
  const f = await fixture(), original = unzipSync(await createExtensionZip(f.dist));
  await assert.rejects(verifyExtensionZip(zipSync({ ...original, 'assets/current.js': Buffer.from('old application') }), f.dist), /bytes differ: assets\/current.js/);
  const { 'contentScript.js': omitted, ...missing } = original;
  assert(omitted);
  await assert.rejects(verifyExtensionZip(zipSync(missing), f.dist), /missing entries: contentScript.js/);
  await assert.rejects(verifyExtensionZip(zipSync({ ...original, 'assets/old.js': Buffer.from('old') }), f.dist), /extra entries: assets\/old.js/);
});

test('fails when a core file, manifest reference, or HTML asset is missing from the build', async () => {
  for (const missing of ['manifest.json', 'index.html', 'background.js', 'contentScript.js', 'THIRD_PARTY_NOTICES.txt', 'icons/16.png', 'assets/current.js']) {
    const entries = { ...files }; delete entries[missing];
    const f = await fixture(entries);
    await assert.rejects(createExtensionZip(f.dist), /Missing extension (core file|resource)/, missing);
  }
  const f = await fixture({ ...files, 'manifest.json': '{broken' });
  await assert.rejects(createExtensionZip(f.dist), /Invalid extension manifest/);
});

test('is deterministic across file creation order, filesystem timestamps, and process time zones', async () => {
  const first = await fixture(), second = await fixture(Object.fromEntries(Object.entries(files).reverse()));
  for (const name of Object.keys(files)) await utimes(join(second.dist, name), new Date('2020-06-01'), new Date('2030-07-01'));
  const before = await createExtensionZip(first.dist);
  assert.deepEqual(await createExtensionZip(second.dist), before);
  for (const TZ of ['UTC', 'America/Chicago', 'Asia/Tokyo']) {
    const result = spawnSync(process.execPath, [script, '--extension-dist', first.dist, '--public-downloads', first.publicDownloads, '--web-downloads', first.webDownloads], { env: { ...process.env, TZ }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(await readFile(join(first.publicDownloads, 'clearview-extension.zip')), Buffer.from(before));
  }
});

test('overwrites both stale download copies with the current archive', async () => {
  const f = await fixture();
  for (const directory of [f.publicDownloads, f.webDownloads]) {
    await mkdir(directory, { recursive: true }); await writeFile(join(directory, 'clearview-extension.zip'), 'stale zip');
  }
  const result = await packageExtension({ extensionDist: f.dist, publicDownloads: f.publicDownloads, webDownloads: f.webDownloads });
  assert.equal(result.outputs.length, 2);
  const copies = await Promise.all(result.outputs.map(path => readFile(path)));
  assert.deepEqual(copies[0], copies[1]);
  await verifyExtensionZip(copies[0], f.dist);
});

test('publishes release metadata with an addressed archive beside both download copies', async () => {
  const f = await fixture();
  const result = await packageExtension({ extensionDist: f.dist, publicDownloads: f.publicDownloads, webDownloads: f.webDownloads });
  for (const directory of [f.publicDownloads, f.webDownloads]) {
    const metadata = JSON.parse(await readFile(join(directory, 'clearview-extension-release.json'), 'utf8'));
    assert.equal(metadata.schemaVersion, 1);
    assert.equal(metadata.buildId, `cv-${metadata.payloadSha256.slice(0, 16)}`);
    assert.equal(metadata.file, `clearview-extension-${metadata.payloadSha256}.zip`);
    assert.equal(metadata.sha256, result.sha256);
    assert.equal(metadata.bytes, result.bytes);
    assert.deepEqual(await verifyExtensionRelease(await readFile(join(directory, metadata.file)), JSON.stringify(metadata), f.dist), metadata);
    assert.deepEqual(await readFile(join(directory, metadata.file)), await readFile(join(directory, 'clearview-extension.zip')));
  }
});

test('identity ignores filesystem times, source docs and Git state but changes with emitted content or paths', async () => {
  const f = await fixture();
  const first = extensionIdentity(await readExtensionFiles(f.dist), { requireStamp: true });
  await writeFile(join(f.root, 'README.md'), 'source documentation changed');
  await mkdir(join(f.root, '.git')); await writeFile(join(f.root, '.git/HEAD'), 'different revision');
  for (const name of Object.keys(files)) await utimes(join(f.dist, name), new Date('2020-01-01'), new Date('2030-01-01'));
  assert.deepEqual(extensionIdentity(await readExtensionFiles(f.dist)), first);
  await writeFile(join(f.dist, 'background.js'), 'changed emitted code');
  assert.notEqual(extensionIdentity(await readExtensionFiles(f.dist)).buildId, first.buildId);
  await assert.rejects(createExtensionZip(f.dist), /identity stamp is missing or mismatched/);
  await stampExtensionBuild(f.dist);
  await createExtensionZip(f.dist);
  const renamed = { ...files, 'renamed.js': files['background.js'] }; delete renamed['background.js'];
  assert.notEqual(extensionIdentity(renamed).buildId, first.buildId);
});

test('canonical manifest identity excludes only version_name and avoids stamp feedback', async () => {
  const f = await fixture();
  const first = await stampExtensionBuild(f.dist), second = await stampExtensionBuild(f.dist);
  assert.deepEqual(second, first);
  const manifest = JSON.parse(files['manifest.json']);
  const reordered = Object.fromEntries(Object.entries(manifest).reverse());
  reordered.version_name = 'arbitrary generated label';
  assert.deepEqual(extensionIdentity({ ...files, 'manifest.json': JSON.stringify(reordered, null, 4) }), first);
  reordered.version = '1.0.1';
  assert.notEqual(extensionIdentity({ ...files, 'manifest.json': JSON.stringify(reordered) }).buildId, first.buildId);
});

test('canonical stamping gives equivalent source manifests identical archive bytes', async () => {
  const first = await fixture(), second = await fixture();
  const manifest = JSON.parse(files['manifest.json']);
  await writeFile(join(second.dist, 'manifest.json'), JSON.stringify(Object.fromEntries(Object.entries(manifest).reverse()), null, 4));
  await stampExtensionBuild(first.dist); await stampExtensionBuild(second.dist);
  assert(Buffer.from(await createExtensionZip(first.dist)).equals(Buffer.from(await createExtensionZip(second.dist))), 'Canonical manifests must produce identical ZIP bytes');
});

test('refuses to overwrite an existing addressed ZIP with different bytes before changing release aliases', async () => {
  const f = await fixture();
  const { release } = await packageExtension({ extensionDist: f.dist, publicDownloads: f.publicDownloads, webDownloads: f.webDownloads });
  await writeFile(join(f.webDownloads, release.file), 'existing different bytes');
  await writeFile(join(f.publicDownloads, 'clearview-extension.zip'), 'preserve alias until all addressed destinations are checked');
  await assert.rejects(packageExtension({ extensionDist: f.dist, publicDownloads: f.publicDownloads, webDownloads: f.webDownloads }), /Existing addressed extension ZIP differs/);
  assert.equal(await readFile(join(f.webDownloads, release.file), 'utf8'), 'existing different bytes');
  assert.equal(await readFile(join(f.publicDownloads, 'clearview-extension.zip'), 'utf8'), 'preserve alias until all addressed destinations are checked');
});

test('rejects missing, malformed, stale and mismatched manifest stamps', async () => {
  for (const version_name of [undefined, 'cv-1234', '1.0.0 (cv-0000000000000000)', '2.0.0 (cv-0123456789abcdef)']) {
    const f = await fixture({ ...files, 'manifest.json': JSON.stringify({ ...JSON.parse(files['manifest.json']), version_name }) });
    await assert.rejects(createExtensionZip(f.dist), /identity stamp is missing or mismatched/);
  }
});

test('rejects malformed and mismatched release metadata', async () => {
  const f = await fixture();
  const { release } = await packageExtension({ extensionDist: f.dist, publicDownloads: f.publicDownloads, webDownloads: f.webDownloads });
  const zip = await readFile(join(f.publicDownloads, release.file));
  for (const bad of [null, [], {}, { ...release, schemaVersion: 2 }, { ...release, extra: true }, { ...release, bytes: -1 }, { ...release, bytes: release.bytes + 1 }, { ...release, sha256: '0'.repeat(64) }, { ...release, buildId: 'cv-0000000000000000' }, { ...release, file: 'clearview-extension.zip' }, { ...release, file: '../escape.zip' }, { ...release, version: '1.0.1' }]) {
    await assert.rejects(verifyExtensionRelease(zip, JSON.stringify(bad), f.dist), /extension release metadata/i);
  }
  await assert.rejects(verifyExtensionRelease(zip, '{broken', f.dist), /Invalid extension release metadata JSON/);
});

test('CLI fails if the build is missing instead of reporting a stale ZIP as current', async () => {
  const f = await fixture(); await mkdir(f.publicDownloads, { recursive: true });
  const oldPath = join(f.publicDownloads, 'clearview-extension.zip'); await writeFile(oldPath, 'stale zip');
  const result = spawnSync(process.execPath, [script, '--extension-dist', join(f.root, 'missing'), '--public-downloads', f.publicDownloads, '--web-downloads', f.webDownloads], { encoding: 'utf8' });
  assert.equal(result.status, 1); assert.match(result.stderr, /Extension build is missing/);
  assert.equal(await readFile(oldPath, 'utf8'), 'stale zip');
});

test('rejects malformed archives and unsafe archive paths', async () => {
  const f = await fixture();
  await assert.rejects(verifyExtensionZip(Buffer.from('not a zip'), f.dist), /Invalid extension ZIP/);
  await assert.rejects(verifyExtensionZip(zipSync({ '../escape': Buffer.from('bad') }), f.dist), /Unsafe extension path/);
});
