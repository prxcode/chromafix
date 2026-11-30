import type { SimMode } from '../../core/types';
import { DEFAULT_PROFILE, type Msg, type PageState, type Profile, type Report } from '../shared/messages';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let profile: Profile = DEFAULT_PROFILE;
let tabId = -1;

async function send(msg: Msg): Promise<PageState> {
  const res = await chrome.tabs.sendMessage(tabId, msg);
  if (!res?.ok) throw new Error(res?.error ?? 'No response from page');
  return res.state as PageState;
}

async function connect(): Promise<PageState> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('No active tab');
  tabId = tab.id;
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  return send({ kind: 'GET_STATE' });
}

function renderProfile(): void {
  document.querySelectorAll<HTMLButtonElement>('#types button').forEach((b) => {
    b.classList.toggle('on', b.dataset.type === profile.type);
  });
  $<HTMLInputElement>('severity').value = String(Math.round(profile.severity * 100));
  $('sev-val').textContent = `${Math.round(profile.severity * 100)}%`;
}

function fmt(n: number): string {
  return Number.isFinite(n) ? n.toFixed(1) : '–';
}

function beforeAfter(a: string, b: string, fixed: boolean): string {
  return fixed && a !== b ? `<span class="from">${a}</span> → <span class="to">${b}</span>` : a;
}

function swatches(hexes: string[]): string {
  return `<span class="sw">${hexes.map((h) => `<span style="background:${h}"></span>`).join('')}</span>`;
}

function renderState(s: PageState): void {
  $<HTMLInputElement>('simulate').checked = !!s.simulating;
  const original = $<HTMLInputElement>('original');
  original.disabled = !s.fixed;
  original.checked = s.showingOriginal;
  const r = s.report;
  $('card').hidden = !r;
  if (!r) return;
  renderReport(r, s.fixed);
}

function renderReport(r: Report, fixed: boolean): void {
  $('pairs').innerHTML = beforeAfter(String(r.pairsBefore), String(r.pairsAfter), fixed);
  $('worst').innerHTML = beforeAfter(fmt(r.worstBefore), fmt(r.worstAfter), fixed);
  $('changed').textContent = fixed ? `${r.changed}/${r.colours}` : '0';
  $('meta').textContent = `${r.sets} colour groups found · ${r.ms} ms`;
  // show broken groups first
  const rows = [...r.detail].sort((a, b) => b.pairsBefore - a.pairsBefore);
  $('detail').innerHTML = rows
    .map((d) => {
      const after = fixed && d.after.join() !== d.before.join() ? `<span class="arrow">→</span>${swatches(d.after)}` : '';
      const score = fixed ? `${d.pairsBefore}→${d.pairsAfter} pairs` : `${d.pairsBefore} pairs`;
      const cue = d.fallback ? ` · +${d.fallback}` : '';
      return `<div class="set"><span class="kind">${d.kind}</span>${swatches(d.before)}${after}<span class="score">${score}${cue}</span></div>`;
    })
    .join('');
}

function showError(e: unknown): void {
  const el = $('error');
  el.hidden = false;
  el.textContent = String(e instanceof Error ? e.message : e).includes('Cannot access')
    ? 'ChromaFix cannot run on this page (browser or store page).'
    : String(e);
}

async function saveProfile(): Promise<void> {
  renderProfile();
  await chrome.storage.sync.set({ profile });
}

async function run(fn: () => Promise<PageState>): Promise<void> {
  try {
    $('error').hidden = true;
    renderState(await fn());
  } catch (e) {
    showError(e);
  }
}

// re-run whatever is active so the page tracks the profile
async function refresh(): Promise<PageState> {
  let s = await send({ kind: 'GET_STATE' });
  if (s.simulating) s = await send({ kind: 'SIMULATE', mode: profile.type, severity: profile.severity });
  if (s.fixed) s = await send({ kind: 'FIX', profile });
  else if (s.report) s = await send({ kind: 'ANALYSE', profile });
  return s;
}

async function init(): Promise<void> {
  const stored = await chrome.storage.sync.get('profile');
  profile = { ...DEFAULT_PROFILE, ...(stored.profile ?? {}) };
  renderProfile();

  document.querySelectorAll<HTMLButtonElement>('#types button').forEach((b) =>
    b.addEventListener('click', async () => {
      profile = { ...profile, type: b.dataset.type as SimMode };
      await saveProfile();
      run(refresh);
    }),
  );

  const slider = $<HTMLInputElement>('severity');
  slider.addEventListener('input', () => {
    profile = { ...profile, severity: Number(slider.value) / 100 };
    renderProfile();
    run(async () => {
      const s = await send({ kind: 'GET_STATE' });
      return s.simulating ? send({ kind: 'SIMULATE', mode: profile.type, severity: profile.severity }) : s;
    });
  });
  slider.addEventListener('change', async () => {
    await saveProfile();
    run(refresh);
  });

  $<HTMLInputElement>('simulate').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    run(() => send({ kind: 'SIMULATE', mode: on ? profile.type : null, severity: profile.severity }));
  });
  $<HTMLInputElement>('original').addEventListener('change', (e) => {
    run(() => send({ kind: 'TOGGLE_ORIGINAL', showOriginal: (e.target as HTMLInputElement).checked }));
  });
  $('analyse').addEventListener('click', () => run(() => send({ kind: 'ANALYSE', profile })));
  $('fix').addEventListener('click', () => run(() => send({ kind: 'FIX', profile })));

  run(connect);
}

init();
