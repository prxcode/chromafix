// update check for people who installed the zip from github instead of the chrome web store.
// store installs update themselves, so the check is skipped for them.

export const REPO = 'prxcode/chromafix';
export const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;

export interface UpdateInfo {
  version: string;
  url: string;
}

// chrome adds update_url to the manifest only for store installs
export function isStoreInstall(): boolean {
  return 'update_url' in chrome.runtime.getManifest();
}

// true when a is a newer dotted version than b ("1.2.0" > "1.1.9")
export function isNewer(a: string, b: string): boolean {
  const pa = a.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

// asks github for the latest release; returns it only when it is newer than what is installed
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  if (isStoreInstall()) return null;
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) return null;
  const rel = (await res.json()) as { tag_name?: string; html_url?: string };
  if (!rel.tag_name) return null;
  const current = chrome.runtime.getManifest().version;
  return isNewer(rel.tag_name, current) ? { version: rel.tag_name.replace(/^v/, ''), url: rel.html_url ?? RELEASES_URL } : null;
}

export async function getStoredUpdate(): Promise<UpdateInfo | null> {
  const { update } = await chrome.storage.local.get('update');
  const info = update as UpdateInfo | undefined;
  // drop it once the user has installed that version (or newer)
  if (!info || !isNewer(info.version, chrome.runtime.getManifest().version)) return null;
  return info;
}
