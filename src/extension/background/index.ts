import { DEFAULT_PROFILE } from '../shared/messages';

// seed a default profile on first install
chrome.runtime.onInstalled.addListener(async () => {
  const { profile } = await chrome.storage.sync.get('profile');
  if (!profile) await chrome.storage.sync.set({ profile: DEFAULT_PROFILE });
});
