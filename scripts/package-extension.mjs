import { createHash } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { zipSync, unzipSync } from 'fflate';

const repository = fileURLToPath(new URL('../', import.meta.url));
const filename = 'clearview-extension.zip';
const coreFiles = ['manifest.json', 'index.html', 'background.js', 'contentScript.js', 'THIRD_PARTY_NOTICES.txt'];

function safePath(name) {
  if (typeof name !== 'string' || !name || name.includes('\\') || name.includes(':') || name.includes('\0') || name.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe extension path: ${name}`);
  }
  return name;
}

async function buildFiles(extensionDist) {
  let root;
  try { root = await lstat(extensionDist); }
  catch (error) {
    if (error.code === 'ENOENT') throw new Error(`Extension build is missing: ${extensionDist}. Build the extension first.`);
    throw error;
  }
  if (!root.isDirectory() || root.isSymbolicLink()) throw new Error(`Extension build must be a real directory: ${extensionDist}`);
  const files = Object.create(null);
  async function walk(directory, prefix = '') {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      const name = safePath(prefix + entry.name), path = join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in the extension build: ${name}`);
      if (entry.isDirectory()) await walk(path, `${name}/`);
      else if (entry.isFile()) files[name] = await readFile(path);
      else throw new Error(`Unsupported extension build entry: ${name}`);
    }
  }
  await walk(extensionDist);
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
  return files;
}

function verifyBytes(zipBytes, files) {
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
  const expected = Object.keys(files).sort(), actual = Object.keys(entries).sort();
  const missing = expected.filter(name => !Object.hasOwn(entries, name));
  const extra = actual.filter(name => !Object.hasOwn(files, name));
  if (missing.length) throw new Error(`Extension ZIP missing entries: ${missing.join(', ')}`);
  if (extra.length) throw new Error(`Extension ZIP extra entries: ${extra.join(', ')}`);
  for (const name of expected) {
    if (!files[name].equals(Buffer.from(entries[name]))) throw new Error(`Extension ZIP bytes differ: ${name}`);
  }
  return { files: expected, bytes: zipBytes.byteLength, sha256: createHash('sha256').update(zipBytes).digest('hex') };
}

export async function verifyExtensionZip(zipBytes, extensionDist) {
  return verifyBytes(zipBytes, await buildFiles(extensionDist));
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
  for (const path of outputs) {
    await mkdir(resolve(path, '..'), { recursive: true });
    await writeFile(path, bytes);
  }
  return { ...verified, outputs };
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
