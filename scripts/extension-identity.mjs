import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function safeExtensionPath(name) {
  if (typeof name !== 'string' || !name || name.includes('\\') || name.includes(':') || name.includes('\0') || name.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe extension path: ${name}`);
  }
  return name;
}

export async function readExtensionFiles(extensionDist) {
  let root;
  try { root = await lstat(extensionDist); }
  catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Extension build is missing: ${extensionDist}. Build the extension first.`);
    throw error;
  }
  if (!root.isDirectory() || root.isSymbolicLink()) throw new Error(`Extension build must be a real directory: ${extensionDist}`);
  const files = Object.create(null);
  async function walk(directory, prefix = '') {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const name = safeExtensionPath(prefix + entry.name), path = join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in the extension build: ${name}`);
      if (entry.isDirectory()) await walk(path, `${name}/`);
      else if (entry.isFile()) files[name] = await readFile(path);
      else throw new Error(`Unsupported extension build entry: ${name}`);
    }
  }
  await walk(extensionDist);
  return files;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

export function validExtensionVersion(version) {
  return typeof version === 'string' && /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/.test(version)
    && version.split('.').every(part => Number(part) <= 65535) && version.split('.').some(part => Number(part) > 0);
}

export function extensionIdentity(files, { requireStamp = false } = {}) {
  let manifest;
  try { manifest = JSON.parse(Buffer.from(files['manifest.json']).toString('utf8')); }
  catch { throw new Error('Invalid extension manifest JSON'); }
  if (!manifest || Array.isArray(manifest) || !validExtensionVersion(manifest.version)) throw new Error('Invalid extension manifest version');
  const payloadManifest = { ...manifest };
  delete payloadManifest.version_name;
  // Length-framed paths and contents prevent boundary ambiguity. Only version_name is generated.
  const hash = createHash('sha256').update('clearview-extension-payload-v1\0');
  for (const name of Object.keys(files).sort()) {
    safeExtensionPath(name);
    const content = name === 'manifest.json' ? Buffer.from(canonicalJson(payloadManifest)) : Buffer.from(files[name]);
    hash.update(JSON.stringify([name, content.length]) + '\n').update(content);
  }
  const payloadSha256 = hash.digest('hex');
  const buildId = `cv-${payloadSha256.slice(0, 16)}`;
  const versionName = `${manifest.version} (${buildId})`;
  if (requireStamp && manifest.version_name !== versionName) throw new Error(`Extension build identity stamp is missing or mismatched: expected ${versionName}`);
  return { version: manifest.version, buildId, payloadSha256, versionName };
}

export async function stampExtensionBuild(extensionDist) {
  const files = await readExtensionFiles(extensionDist);
  const identity = extensionIdentity(files);
  const manifest = JSON.parse(files['manifest.json'].toString('utf8'));
  await writeFile(join(extensionDist, 'manifest.json'), canonicalJson({ ...manifest, version_name: identity.versionName }) + '\n');
  return identity;
}
