export function installedBuild(): string | null {
  try {
    const manifest = chrome.runtime.getManifest();
    const match = /^(.+) \((cv-[a-f0-9]{16})\)$/.exec(manifest.version_name ?? '');
    return match && match[1] === manifest.version ? match[2] : null;
  } catch { return null; }
}
