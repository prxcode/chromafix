import { DEFAULT_PROFILE, type Msg, type PageState } from '../shared/messages';
import { getProfile } from '../shared/storage';
import { checkForUpdate, getStoredUpdate } from '../shared/update';

// seed a default profile on first install
chrome.runtime.onInstalled.addListener(async () => {
  const { profile } = await chrome.storage.sync.get('profile');
  if (!profile) await chrome.storage.sync.set({ profile: DEFAULT_PROFILE });
  await chrome.alarms.create(UPDATE_ALARM, { delayInMinutes: 1, periodInMinutes: 24 * 60 });
  await refreshUpdate();
});

// github installs: look for a newer release once a day and badge the icon when there is one
const UPDATE_ALARM = 'chromafix-update-check';

async function refreshUpdate(): Promise<void> {
  try {
    const info = await checkForUpdate();
    if (info) await chrome.storage.local.set({ update: info });
    else await chrome.storage.local.remove('update');
  } catch {
    // offline or rate-limited: keep whatever we knew before
  }
  const pending = await getStoredUpdate();
  await chrome.action.setBadgeText({ text: pending ? 'NEW' : '' });
  if (pending) await chrome.action.setBadgeBackgroundColor({ color: '#0068a6' });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === UPDATE_ALARM) void refreshUpdate();
});
chrome.runtime.onStartup.addListener(() => void refreshUpdate());

async function send(tabId: number, msg: Msg): Promise<PageState | null> {
  const res = await chrome.tabs.sendMessage(tabId, msg);
  return res?.ok ? (res.state as PageState) : null;
}

// name colours: a screenshot of the visible tab lets us read photo and video pixels
chrome.runtime.onMessage.addListener((msg: { kind?: string }, sender, reply) => {
  if (msg?.kind !== 'CAPTURE' || !sender.tab) return false;
  chrome.tabs
    .captureVisibleTab(sender.tab.windowId, { format: 'png' })
    .then((dataUrl) => reply({ ok: true, dataUrl }))
    .catch((e) => reply({ ok: false, error: String(e) }));
  return true;
});

// keyboard shortcuts grant activeTab, so we can inject on demand
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
  } catch {
    return;
  }
  const profile = await getProfile();
  if (command === 'circle-to-fix') {
    await send(tab.id, { kind: 'START_CIRCLE', profile });
  } else if (command === 'name-colours') {
    const state = await send(tab.id, { kind: 'GET_STATE' });
    await send(tab.id, { kind: 'NAME_MODE', on: !state?.naming });
  } else if (command === 'toggle-fix') {
    const state = await send(tab.id, { kind: 'GET_STATE' });
    if (state?.fixed) await send(tab.id, { kind: 'RESET' });
    else {
      await send(tab.id, { kind: 'TUNE', hue: profile.hue, saturation: profile.saturation });
      await send(tab.id, { kind: 'PAGE_THEME', mode: profile.pageTheme });
      await send(tab.id, { kind: 'FIX', profile });
    }
  }
});
