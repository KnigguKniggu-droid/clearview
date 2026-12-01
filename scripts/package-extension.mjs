import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { zipSync, unzipSync } from 'fflate';
import { extensionIdentity, readExtensionFiles, safeExtensionPath as safePath, validExtensionVersion } from './extension-identity.mjs';

const repository = fileURLToPath(new URL('../', import.meta.url));
const filename = 'clearview-extension.zip';
export const releaseFilename = 'clearview-extension-release.json';
const coreFiles = ['manifest.json', 'index.html', 'background.js', 'contentScript.js', 'THIRD_PARTY_NOTICES.txt'];

function validateBuildFiles(files) {
  for (const name of coreFiles) {
    if (!files[name]?.length) throw new Error(`Missing extension core file: ${name}`);
  }
  let manifest;
  try { manifest = JSON.parse(files['manifest.json'].toString('utf8')); }
  catch { throw new Error('Invalid extension manifest JSON'); }
  if (manifest?.manifest_version !== 3 || !manifest.background?.service_worker || !manifest.side_panel?.default_path) {
    throw new Error('Invalid extension manifest: MV3 background and side-panel entry points are required');
  }
  const resource = name => {
    safePath(name);
    if (!files[name]?.length) throw new Error(`Missing extension resource: ${name}`);
  };
  for (const name of [manifest.background.service_worker, manifest.side_panel.default_path, ...Object.values(manifest.icons ?? {}), ...Object.values(manifest.action?.default_icon ?? {})]) resource(name);
  const htmlPath = manifest.side_panel.default_path;
  for (const match of files[htmlPath].toString('utf8').matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const ref = match[1].split(/[?#]/)[0];
    if (!ref || /^(?:https?:|data:)/i.test(ref)) continue;
    resource(posix.normalize(ref.startsWith('/') ? ref.slice(1) : posix.join(posix.dirname(htmlPath), ref)));
  }
  extensionIdentity(files, { requireStamp: true });
  return files;
}

async function buildFiles(extensionDist) {
  return validateBuildFiles(await readExtensionFiles(extensionDist));
}

function archiveFiles(zipBytes) {
  const seen = new Set();
  let entries;
  try {
    entries = unzipSync(zipBytes, { filter: entry => {
      safePath(entry.name);
      if (seen.has(entry.name)) throw new Error(`Duplicate extension ZIP entry: ${entry.name}`);
      seen.add(entry.name);
      return true;
    } });
  } catch (error) { throw new Error(`Invalid extension ZIP: ${error.message}`); }
  return Object.fromEntries(Object.entries(entries).map(([name, bytes]) => [name, Buffer.from(bytes)]));
}

function verifyBytes(zipBytes, files) {
  const entries = archiveFiles(zipBytes);
  const expected = Object.keys(files).sort(), actual = Object.keys(entries).sort();
  const missing = expected.filter(name => !Object.hasOwn(entries, name));
  const extra = actual.filter(name => !Object.hasOwn(files, name));
  if (missing.length) throw new Error(`Extension ZIP missing entries: ${missing.join(', ')}`);
  if (extra.length) throw new Error(`Extension ZIP extra entries: ${extra.join(', ')}`);
  for (const name of expected) {
    if (!files[name].equals(Buffer.from(entries[name]))) throw new Error(`Extension ZIP bytes differ: ${name}`);
  }
  const { version, buildId, payloadSha256 } = extensionIdentity(files, { requireStamp: true });
  return { files: expected, version, buildId, payloadSha256, bytes: zipBytes.byteLength, sha256: createHash('sha256').update(zipBytes).digest('hex') };
}

export async function verifyExtensionZip(zipBytes, extensionDist) {
  return verifyBytes(zipBytes, await buildFiles(extensionDist));
}

export function verifyAddressedExtensionZip(zipBytes, filename) {
  const verified = verifyBytes(zipBytes, validateBuildFiles(archiveFiles(zipBytes)));
  if (filename !== `clearview-extension-${verified.payloadSha256}.zip`) throw new Error('Addressed extension filename differs from its payload');
  return verified;
}

export async function verifyExtensionRelease(zipBytes, metadataBytes, extensionDist) {
  let release;
  try { release = JSON.parse(Buffer.from(metadataBytes).toString('utf8')); }
  catch { throw new Error('Invalid extension release metadata JSON'); }
  const keys = ['schemaVersion', 'version', 'buildId', 'payloadSha256', 'sha256', 'bytes', 'file'];
  if (!release || Array.isArray(release) || Object.keys(release).length !== keys.length || !keys.every(key => Object.hasOwn(release, key))
    || release.schemaVersion !== 1 || !validExtensionVersion(release.version) || typeof release.payloadSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(release.payloadSha256)
    || release.buildId !== `cv-${release.payloadSha256.slice(0, 16)}` || typeof release.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(release.sha256)
    || !Number.isSafeInteger(release.bytes) || release.bytes <= 0 || release.file !== `clearview-extension-${release.payloadSha256}.zip`) {
    throw new Error('Invalid extension release metadata');
  }
  const files = extensionDist ? await buildFiles(extensionDist) : validateBuildFiles(archiveFiles(zipBytes));
  const verified = verifyBytes(zipBytes, files);
  for (const key of ['version', 'buildId', 'payloadSha256', 'sha256', 'bytes']) {
    if (release[key] !== verified[key]) throw new Error(`Extension release metadata differs: ${key}`);
  }
  return release;
}

export async function createExtensionZip(extensionDist) {
  const files = await buildFiles(extensionDist);
  const ordered = Object.fromEntries(Object.keys(files).sort().map(name => [name, files[name]]));
  // ZIP stores local wall-clock fields. A local constructor keeps these fixed in every time zone.
  const bytes = zipSync(ordered, { level: 9, mtime: new Date(1980, 0, 1, 0, 0, 0), os: 0, attrs: 0 });
  verifyBytes(bytes, files);
  return bytes;
}

export async function packageExtension({ extensionDist, publicDownloads, webDownloads }) {
  const bytes = await createExtensionZip(extensionDist);
  const verified = await verifyExtensionZip(bytes, extensionDist);
  const outputs = [...new Set([publicDownloads, webDownloads].map(directory => resolve(directory, filename)))];
  const release = { schemaVersion: 1, version: verified.version, buildId: verified.buildId, payloadSha256: verified.payloadSha256, sha256: verified.sha256, bytes: verified.bytes, file: `clearview-extension-${verified.payloadSha256}.zip` };
  const metadata = JSON.stringify(release, null, 2) + '\n';
  await verifyExtensionRelease(bytes, metadata, extensionDist);
  const addressedOutputs = new Map();
  for (const path of outputs) {
    const addressed = resolve(path, '..', release.file);
    let exists = false;
    try {
      const stat = await lstat(addressed);
      if (!stat.isFile() || stat.isSymbolicLink() || !(await readFile(addressed)).equals(Buffer.from(bytes))) throw new Error(`Existing addressed extension ZIP differs: ${addressed}`);
      exists = true;
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    addressedOutputs.set(addressed, exists);
  }
  // Check every destination before replacing aliases. Existing addressed archives are immutable.
  for (const [path, exists] of addressedOutputs) {
    if (exists) continue;
    await mkdir(resolve(path, '..'), { recursive: true });
    await writeFile(path, bytes, { flag: 'wx' });
  }
  for (const path of outputs) {
    await mkdir(resolve(path, '..'), { recursive: true });
    await writeFile(path, bytes);
    await writeFile(resolve(path, '..', releaseFilename), metadata);
  }
  return { ...verified, release, outputs };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { values } = parseArgs({ options: {
      'extension-dist': { type: 'string', default: join(repository, 'apps/extension/dist') },
      'public-downloads': { type: 'string', default: join(repository, 'apps/web-sandbox/public/downloads') },
      'web-downloads': { type: 'string', default: join(repository, 'apps/web-sandbox/dist/downloads') },
    } });
    const result = await packageExtension({ extensionDist: values['extension-dist'], publicDownloads: values['public-downloads'], webDownloads: values['web-downloads'] });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
