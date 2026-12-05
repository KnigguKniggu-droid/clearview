import { useEffect, useRef, useState } from 'react';
import { Copy, Download, ExternalLink, ShieldCheck } from 'lucide-react';

interface ExtensionRelease { version: string; buildId: string; file: string }

function readExtensionRelease(value: unknown): ExtensionRelease | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record.schemaVersion !== 1 || typeof record.version !== 'string' || !/^\d+(?:\.\d+){0,3}$/.test(record.version)
    || typeof record.payloadSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(record.payloadSha256)
    || typeof record.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(record.sha256)
    || !Number.isSafeInteger(record.bytes) || (record.bytes as number) <= 0
    || record.buildId !== `cv-${record.payloadSha256.slice(0, 16)}`
    || record.file !== `clearview-extension-${record.payloadSha256}.zip`) return null;
  return { version: record.version, buildId: record.buildId as string, file: record.file as string };
}

export function InstallExtension() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [copyBusy, setCopyBusy] = useState(false);
  const pendingCopy = useRef<{ timer: number } | null>(null);
  const [release, setRelease] = useState<ExtensionRelease | null>(null);
  const [releaseStatus, setReleaseStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => () => {
    if (pendingCopy.current) window.clearTimeout(pendingCopy.current.timer);
    pendingCopy.current = null;
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let current = true;
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    void fetch('/downloads/clearview-extension-release.json', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Build details unavailable');
        const next = readExtensionRelease(await response.json());
        if (!next) throw new Error('Build details invalid');
        if (current) { setRelease(next); setReleaseStatus('ready'); }
      })
      .catch(() => { if (current) setReleaseStatus('unavailable'); })
      .finally(() => window.clearTimeout(timeout));
    return () => { current = false; controller.abort(); window.clearTimeout(timeout); };
  }, []);

  const copyChromeAddress = async () => {
    if (pendingCopy.current) return;
    const attempt = { timer: 0 };
    pendingCopy.current = attempt;
    setCopyBusy(true);
    setCopyStatus('Copying Chrome address…');
    const finish = (message: string) => {
      if (pendingCopy.current !== attempt) return;
      window.clearTimeout(attempt.timer);
      pendingCopy.current = null;
      setCopyBusy(false);
      setCopyStatus(message);
    };
    // This bounds feedback, not the browser's clipboard operation. A late result
    // must not replace the instructions or a newer copy attempt's confirmation.
    attempt.timer = window.setTimeout(() => finish('Copy was not confirmed. Type chrome://extensions into Chrome’s address bar and press Enter, or try copying again.'), 5000);
    try {
      await navigator.clipboard.writeText('chrome://extensions');
      finish('Address copied. Paste it into Chrome’s address bar and press Enter.');
    } catch {
      finish('Copy is unavailable. Type chrome://extensions into Chrome’s address bar and press Enter.');
    }
  };

  return <section className="install-page" aria-labelledby="install-title">
    <div className="install-copy"><span className="eyebrow">ClearView for Chrome</span><h1 ref={heading} id="install-title" tabIndex={-1}>Bring the inspector<br />to your own pages.</h1><p>Check visible charges and possible reading or control issues. Review the evidence, then choose which supported changes to apply.</p>
      <a className="primary-button download-extension" href={release ? `/downloads/${release.file}` : '/downloads/clearview-extension.zip'} download="clearview-extension.zip"><Download size={19} aria-hidden="true" />Download extension ZIP</a><small>Manual prototype install · Desktop Google Chrome · No account</small>
      <div className="extension-build" role="status" aria-live="polite">
        {releaseStatus === 'loading' && <p>Loading download build details…</p>}
        {releaseStatus === 'unavailable' && <p>Build details are unavailable. You can still download the ZIP, but this page cannot compare build identifiers right now.</p>}
        {release && <><p>Download build <strong><code data-testid="download-build">{release.buildId}</code></strong></p><p>Version {release.version}. In the inspector, open <strong>How to use ClearView</strong>. Find <strong>Installed build</strong> at the end of that section and compare it with <strong>Download build</strong> here.</p></>}
      </div>
      <p className="install-note">This preview is loaded unpacked; it is not a Chrome Web Store listing. Follow the steps to install it yourself. This website cannot confirm whether it is installed.</p>
      <div className="local-guarantee"><ShieldCheck size={20} aria-hidden="true" /><div><strong>Your page stays in your browser.</strong><p>Choose the tab to inspect with its ClearView toolbar icon. Page analysis stays on your device; it does not upload the page or contact a remote analysis service.</p></div></div>
      <a className="text-link install-source" href="https://github.com/KnigguKniggu-droid/clearview" target="_blank" rel="noreferrer">Review the source <span className="visually-hidden">(opens in a new tab)</span><ExternalLink size={16} aria-hidden="true" /></a>
    </div>
    <div className="install-steps"><h2>From download to your first scan</h2><ol>
      <li><span aria-hidden="true">1</span><div><h3>Download and extract the ZIP</h3><p>Use <strong>Download extension ZIP</strong>, then extract or unzip it. Keep the extracted folder in a permanent location. Chrome cannot load the ZIP directly.</p><p>The folder you select must contain <code>manifest.json</code>. Do not move or delete it after installation; Chrome keeps using those files.</p></div></li>
      <li><span aria-hidden="true">2</span><div><h3>Load the folder in Chrome</h3><p>Enter <code>chrome://extensions</code> in Chrome’s address bar. Turn on <strong>Developer mode</strong>, choose <strong>Load unpacked</strong>, and select the extracted folder.</p><button className="secondary-button copy-chrome-address" aria-disabled={copyBusy || undefined} aria-busy={copyBusy || undefined} onClick={() => { void copyChromeAddress(); }}><Copy size={16} aria-hidden="true" />{copyBusy ? 'Copying address…' : 'Copy Chrome address'}</button><p className="copy-address-status" role="status" aria-live="polite">{copyStatus}</p><p>Look for <strong>ClearView — Page Guard</strong> in the extension list and check that its switch is on.</p></div></li>
      <li><span aria-hidden="true">3</span><div><h3>Pin ClearView to the toolbar</h3><p>Open Chrome’s <strong>Extensions</strong> menu (the puzzle-piece icon). Select the pin beside <strong>ClearView — Page Guard</strong> so its icon stays visible.</p></div></li>
      <li><span aria-hidden="true">4</span><div><h3>Try the medical sample</h3><p>Open this fictional billing page in a new tab. It uses simulated data and processes no payment. Keep these instructions open here.</p><a className="secondary-button install-sample" href="/?standalone=medical" target="_blank" rel="noreferrer">Open medical sample <span className="visually-hidden">(opens in a new tab)</span><ExternalLink size={16} aria-hidden="true" /></a></div></li>
      <li><span aria-hidden="true">5</span><div><h3>Click ClearView, then scan</h3><p>On the sample tab, click the ClearView toolbar icon. In the inspector, select <strong>Scan active tab</strong> or <strong>Scan this page</strong>, whichever is shown. Scanning does not apply suggested changes.</p><p>If page access is unavailable, wait for the webpage to finish loading. Click ClearView’s toolbar icon on that page again, then scan.</p><p>Read the charges and use <strong>Find on Page</strong> to check their source. To inspect another webpage, open ClearView from that page’s toolbar.</p></div></li>
      <li><span aria-hidden="true">6</span><div><h3>Review, apply, and restore</h3><p>Select <strong>Review Suggested Changes</strong> when supported changes are available. Read each choice. Options to uncheck extras start unselected.</p><p>Only <strong>Apply Selected Changes</strong> applies the choices in that review. Check the result. <strong>Restore Original Page</strong> reverts recorded changes that still match; later website edits may be kept.</p><p>This simulated sample processes no payment. On real sites, changing a choice can trigger the site’s own behavior. Check the provider’s final total and account status. A changed checkbox is not proof that a subscription was cancelled.</p></div></li>
    </ol>
      <div className="install-help">
        <details><summary>Already installed? Update ClearView</summary><div><p>Refresh these instructions. In the inspector, open <strong>How to use ClearView</strong>. Find <strong>Installed build</strong> at the end of that section and compare it with <strong>Download build</strong> above. If the identifiers match, open the sample and start at step 5. If they differ, or your older inspector shows no identifier, follow these update steps.</p><ol><li>Restore changes on any open page before updating, where possible.</li><li>Download and extract the new ZIP. Replace the files in the same permanent extension folder. Keep <code>manifest.json</code> at that folder’s top level.</li><li>Open <code>chrome://extensions</code>. Find <strong>ClearView — Page Guard</strong> and select its <strong>Reload</strong> circular-arrow button.</li><li>Reopen the inspector and compare its build identifier. Refresh the webpage you want to inspect and run a fresh scan.</li></ol><p>Reloading the extension can end its current repair session. Do not rely on a previous report or Restore after an update.</p></div></details>
        <details><summary>Help with installation and scanning</summary><div>
          <h3>Chrome cannot load the extension</h3><p>Extract the ZIP first. Select the folder that directly contains <code>manifest.json</code>, not its parent folder or the ZIP. If your organization blocks Developer mode, ask its administrator; this website cannot enable it.</p>
          <h3>The icon does not open an inspector</h3><p>Check that ClearView is enabled in <code>chrome://extensions</code>. Return to an ordinary webpage and click its toolbar icon again. If the toolbar asks you to click again, do so to open the popup. After an update, refresh the webpage first.</p>
          <h3>The page cannot be scanned</h3><p>Use desktop Google Chrome on a regular <code>https://</code> or <code>http://</code> webpage. Chrome blocks internal pages such as <code>chrome://</code> and protected pages such as the Chrome Web Store. Start with the medical sample above. Mobile browsers and other browsers are not the supported installation path.</p>
          <h3>The inspector opened in a tab or popup</h3><p>Some browser environments cannot show the side panel. A separate inspector stays linked to the page where you clicked ClearView. <strong>Find on Page</strong> tries to bring that source tab and its window forward. If it does not open automatically, select that source tab to see the highlight. A popup closes when you return to the page; reopen ClearView and scan again to continue or restore changes.</p>
          <h3>A report has no suggested changes</h3><p>Some findings require a manual check. A scan covers selected automated checks, not every possible issue. Use the source evidence and confirm the final terms with the provider.</p>
        </div></details>
      </div>
    </div>
  </section>;
}
