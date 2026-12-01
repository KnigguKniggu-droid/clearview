import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { zipSync, unzipSync } from 'fflate';
import { createExtensionZip, packageExtension, verifyExtensionZip } from '../../scripts/package-extension.mjs';

const script = fileURLToPath(new URL('../../scripts/package-extension.mjs', import.meta.url));
const files = {
  'manifest.json': JSON.stringify({ manifest_version: 3, background: { service_worker: 'background.js' }, side_panel: { default_path: 'index.html' }, icons: { 16: 'icons/16.png' } }),
  'index.html': '<script src="./assets/current.js"></script><link href="./assets/current.css" rel="stylesheet">',
  'background.js': 'background', 'contentScript.js': 'content', 'THIRD_PARTY_NOTICES.txt': 'notice',
  'assets/current.js': 'current application', 'assets/current.css': 'body {}', 'icons/16.png': 'icon',
};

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
