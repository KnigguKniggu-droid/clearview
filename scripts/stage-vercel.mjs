import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { verifyAddressedExtensionZip, verifyExtensionRelease } from './package-extension.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const revisionPattern = /^[a-f0-9]{40}$/;
const hashedAsset = /^assets\/(?:[^/]+\/)*[^/]+-[A-Za-z0-9_-]{6,}\.[A-Za-z0-9.]+$/;
const mutableDownload = 'downloads/clearview-extension.zip';
const mutableMetadata = 'downloads/clearview-extension-release.json';
const addressedDownload = /^downloads\/clearview-extension-[a-f0-9]{64}\.zip$/;
const inside = (parent, child) => { const path = relative(parent, child); return path === '' || (!path.startsWith(`..${sep}`) && path !== '..' && !isAbsolute(path)); };

export const outputConfig = {
  version: 3,
  routes: [
    { src: '/(.*)', headers: { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }, continue: true },
    { src: '/(?:index\\.html)?$', headers: { 'Cache-Control': 'no-cache' }, continue: true },
    { src: '/review(?:/|/index\\.html)?$', headers: { 'Cache-Control': 'no-cache' }, continue: true },
    { src: '/downloads/clearview-extension(?:-release\\.json|\\.zip)$', headers: { 'Cache-Control': 'no-cache' }, continue: true },
    { src: '^/downloads/clearview-extension(?:-[a-f0-9]{64})?\\.zip$', headers: { 'Content-Disposition': 'attachment; filename="clearview-extension.zip"' }, continue: true },
    { handle: 'filesystem' },
    { src: '/(?:assets|fonts|downloads)/(.*)', status: 404 },
    { src: '/(.*)', dest: '/index.html', headers: { 'Cache-Control': 'no-cache' } },
  ],
};

async function inventory(root) {
  const files = new Map();
  assert((await lstat(root)).isDirectory(), 'Static root must be a real directory');
  async function visit(directory) {
    for (const name of (await readdir(directory)).sort()) {
      assert(!name.startsWith('.'), `Hidden file or directory is not publishable: ${name}`);
      const path = resolve(directory, name), stat = await lstat(path);
      assert(!stat.isSymbolicLink(), `Symbolic links are not publishable: ${path}`);
      if (stat.isDirectory()) await visit(path);
      else {
        assert(stat.isFile(), `Unsupported file type: ${path}`);
        const bytes = await readFile(path);
        files.set(relative(root, path).split(sep).join('/'), { bytes, sha256: hash(bytes) });
      }
    }
  }
  await visit(root);
  assert(files.has('index.html'), 'Static root must contain index.html');
  return files;
}

function fileRecords(files) {
  return Object.fromEntries([...files].map(([name, item]) => [name, { bytes: item.bytes.length, sha256: item.sha256 }]));
}

function verifyPredecessor(previous, files) {
  assert(previous.version === 1 && revisionPattern.test(previous.sourceRevision), 'Invalid predecessor manifest');
  assert(previous.currentFiles && Object.hasOwn(previous.currentFiles, 'index.html'), 'Predecessor manifest lacks its own document');
  const names = new Set();
  for (const records of [previous.currentFiles, previous.retainedFiles ?? {}]) {
    assert(records && typeof records === 'object' && !Array.isArray(records), 'Invalid predecessor file records');
    for (const [name, record] of Object.entries(records)) {
      assert(name && !name.includes('\\') && !name.includes(':') && !name.split('/').some(part => part === '.' || part === '..' || part === ''), 'Unsafe manifest path');
      assert(!names.has(name), `Duplicate predecessor file record: ${name}`);
      names.add(name);
      assert(record && Number.isSafeInteger(record.bytes) && record.bytes >= 0 && /^[a-f0-9]{64}$/.test(record.sha256), `Invalid predecessor file record: ${name}`);
      const old = files.get(name);
      assert(old && record.bytes === old.bytes.length && record.sha256 === old.sha256, `Predecessor bytes do not match manifest: ${name}`);
    }
  }
  assert(names.size === files.size && [...files.keys()].every(name => names.has(name)), 'Predecessor inventory is incomplete');
}

async function verifyDownloads(files, extensionDist) {
  assert(files.has(mutableDownload), 'The current extension download is missing');
  assert(files.has(mutableMetadata), 'The current extension release metadata is missing');
  const release = await verifyExtensionRelease(files.get(mutableDownload).bytes, files.get(mutableMetadata).bytes, extensionDist);
  const path = `downloads/${release.file}`;
  assert(files.has(path) && files.get(path).bytes.equals(files.get(mutableDownload).bytes), 'The addressed extension download must match the current alias');
  return path;
}

export async function snapshot(staticRoot, sourceRevision) {
  assert(revisionPattern.test(sourceRevision), 'A full source revision is required');
  return { version: 1, sourceRevision, currentFiles: fileRecords(await inventory(resolve(staticRoot))) };
}

export async function stage({ current, previousStatic, previousManifest, output, project, sourceRevision, extensionDist }) {
  assert(revisionPattern.test(sourceRevision), 'A full source revision is required');
  const currentRoot = resolve(current), previousRoot = resolve(previousStatic), stageRoot = resolve(output);
  assert(!inside(currentRoot, stageRoot) && !inside(previousRoot, stageRoot), 'Output must be outside both input directories');
  try { await lstat(stageRoot); throw new Error('Output already exists; choose a fresh directory'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  // Resolve the existing parent as well as the inputs. A Windows junction can otherwise bypass lexical containment.
  const physicalOutput = resolve(await realpath(dirname(stageRoot)), basename(stageRoot));
  assert(!inside(await realpath(currentRoot), physicalOutput) && !inside(await realpath(previousRoot), physicalOutput), 'Output must be outside both input directories');
  const currentFiles = await inventory(currentRoot);
  const currentDownload = await verifyDownloads(currentFiles, extensionDist);
  const excludedHistoricalDownloads = [];
  for (const [name, file] of currentFiles) {
    if (addressedDownload.test(name) && name !== currentDownload) {
      verifyAddressedExtensionZip(file.bytes, name.slice('downloads/'.length));
      excludedHistoricalDownloads.push(name);
      currentFiles.delete(name);
    }
  }
  const previousFiles = await inventory(previousRoot);
  const previous = JSON.parse(await readFile(previousManifest, 'utf8'));
  verifyPredecessor(previous, previousFiles);
  // Legacy predecessors have only the alias. New predecessors must keep their ZIP/metadata pair intact.
  const previousDownload = previous.currentFiles[mutableMetadata] ? await verifyDownloads(previousFiles) : undefined;
  const retained = new Map(), shared = [];
  for (const name of Object.keys(previous.currentFiles)) {
    // Only the previous release's own files are eligible. Its retained files are not inherited.
    const old = previousFiles.get(name);
    if (name.endsWith('.html')) continue;
    if (name === mutableDownload || name === mutableMetadata) {
      assert(currentFiles.has(name), 'The current extension download and release metadata must remain available');
      continue;
    }
    const present = currentFiles.get(name);
    if (present) {
      assert(present.sha256 === old.sha256, `Same-path resource changed: ${name}. Version the resource or review compatibility before staging.`);
      shared.push(name);
    } else {
      assert(hashedAsset.test(name) || name.startsWith('fonts/') || name === 'favicon.svg' || (addressedDownload.test(name) && name === previousDownload), `Missing unversioned resource needs a compatibility review: ${name}`);
      retained.set(name, old);
    }
  }
  const rawProject = JSON.parse((await readFile(project, 'utf8')).replace(/^\uFEFF/, ''));
  assert(/^prj_[\w]+$/.test(rawProject.projectId) && /^(team|user)_[\w]+$/.test(rawProject.orgId), 'Invalid Vercel project identity');
  const identity = { projectId: rawProject.projectId, orgId: rawProject.orgId };
  if (typeof rawProject.projectName === 'string') identity.projectName = rawProject.projectName;
  const combined = new Map([...currentFiles, ...retained]);
  // Validate everything before creating the new output. Input bytes are read once and never overwritten.
  await mkdir(stageRoot);
  const staticRoot = resolve(stageRoot, '.vercel/output/static');
  for (const [name, item] of combined) {
    const destination = resolve(staticRoot, name);
    assert(inside(staticRoot, destination), 'Output path escaped the static root');
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, item.bytes, { flag: 'wx' });
  }
  const manifest = {
    version: 1, sourceRevision, predecessorRevision: previous.sourceRevision,
    currentFiles: fileRecords(currentFiles), retainedFiles: fileRecords(retained),
    sharedFilesVerified: shared, mutablePaths: [mutableDownload, mutableMetadata],
    excludedHistoricalDownloads,
    limits: ['One explicit predecessor; older sessions are not covered.', 'Old documents execute their previous code.', 'HTML documents stay current; extension download intentionally stays current.', 'No claim about backend/API compatibility or arbitrary computed resource URLs.'],
  };
  for (const [name, value] of [
    ['.vercel/project.json', identity], ['.vercel/output/config.json', outputConfig],
    ['.vercel/output/release-manifest.json', manifest],
  ]) await writeFile(resolve(stageRoot, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
  return { stageRoot, manifest };
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: Object.fromEntries(
    ['static', 'revision', 'manifest', 'current', 'previous-static', 'previous-manifest', 'output', 'project', 'extension-dist'].map(name => [name, { type: 'string' }]),
  ) });
  if (positionals[0] === 'snapshot') {
    assert(values.static && values.revision && values.manifest, 'snapshot requires --static --revision --manifest');
    const result = await snapshot(values.static, values.revision);
    await writeFile(values.manifest, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    console.log(JSON.stringify({ status: 'PASS', files: Object.keys(result.currentFiles).length, manifest: values.manifest }));
  } else {
    assert(positionals[0] === 'stage', 'Use snapshot or stage');
    for (const name of ['current', 'previous-static', 'previous-manifest', 'output', 'project', 'revision', 'extension-dist']) assert(values[name], `Missing --${name}`);
    const result = await stage({ current: values.current, previousStatic: values['previous-static'], previousManifest: values['previous-manifest'], output: values.output, project: values.project, sourceRevision: values.revision, extensionDist: values['extension-dist'] });
    console.log(JSON.stringify({ status: 'PASS', stageRoot: result.stageRoot, currentFiles: Object.keys(result.manifest.currentFiles).length, retainedFiles: Object.keys(result.manifest.retainedFiles).length }));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
