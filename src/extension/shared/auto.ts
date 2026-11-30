// "always fix this site": ask for that one origin only, then register the content script for it
function scriptId(origin: string): string {
  return 'auto-' + origin.replace(/[^a-z0-9]/gi, '-');
}

export async function enableAuto(origin: string): Promise<boolean> {
  const granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
  if (!granted) return false;
  const id = scriptId(origin);
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  if (!existing.length) {
    await chrome.scripting.registerContentScripts([
      { id, matches: [`${origin}/*`], js: ['content.js'], runAt: 'document_idle', persistAcrossSessions: true },
    ]);
  }
  return true;
}

export async function disableAuto(origin: string): Promise<void> {
  const id = scriptId(origin);
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [id] });
  await chrome.permissions.remove({ origins: [`${origin}/*`] });
}
