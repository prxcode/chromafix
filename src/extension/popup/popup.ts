import type { SimMode } from '../../core/types';
import { BUILT_IN_PRESETS, DEFAULT_PROFILE, type Msg, type PageTheme, type PageState, type Preset, type Profile, type Report } from '../shared/messages';
import {
  decodePreset, encodePreset, getPresets, getProfile, getSite,
  setPresets, setProfile, setSite,
} from '../shared/storage';
import { disableAuto, enableAuto } from '../shared/auto';
import { initDev } from './dev';
import { getStoredUpdate } from '../shared/update';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let profile: Profile = DEFAULT_PROFILE;
let saved: Preset[] = [];
let tabId = -1;
let origin = '';
let page: PageState | null = null;
let pickingFrom = '';


async function send(msg: Msg): Promise<PageState> {
  const res = await chrome.tabs.sendMessage(tabId, msg);
  if (!res?.ok) throw new Error(res?.error ?? 'No response from page');
  return res.state as PageState;
}

async function connect(): Promise<PageState> {
  // ?tab=<id> lets automated ui tests drive the popup against a chosen tab
  const forced = Number(new URLSearchParams(location.search).get('tab'));
  const [tab] = forced ? [await chrome.tabs.get(forced)] : await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('No active tab');
  tabId = tab.id;
  try {
    origin = new URL(tab.url ?? '').origin;
  } catch {
    origin = '';
  }
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  return send({ kind: 'GET_STATE' });
}

async function run(fn: () => Promise<PageState>): Promise<void> {
  try {
    $('error').hidden = true;
    page = await fn();
    renderState();
  } catch (e) {
    showError(e);
  }
}

// re-run whatever is active so the page tracks the profile
async function refresh(): Promise<PageState> {
  await send({ kind: 'TUNE', hue: profile.hue, saturation: profile.saturation });
  await send({ kind: 'PAGE_THEME', mode: profile.pageTheme });
  let s = await send({ kind: 'GET_STATE' });
  if (s.simulating) s = await send({ kind: 'SIMULATE', mode: profile.type, severity: profile.severity });
  if (s.fixed) s = await send({ kind: 'FIX', profile });
  else if (s.report) s = await send({ kind: 'ANALYSE', profile });
  return s;
}


function renderProfile(): void {
  document.querySelectorAll<HTMLButtonElement>('#types button').forEach((b) => b.classList.toggle('on', b.dataset.type === profile.type));
  $<HTMLInputElement>('severity').value = String(Math.round(profile.severity * 100));
  $('sev-val').textContent = `${Math.round(profile.severity * 100)}%`;
  $<HTMLInputElement>('hue').value = String(profile.hue);
  $('hue-val').textContent = `${profile.hue > 0 ? '+' : ''}${profile.hue}°`;
  $<HTMLInputElement>('sat').value = String(Math.round(profile.saturation * 100));
  $('sat-val').textContent = `${Math.round(profile.saturation * 100)}%`;
  $<HTMLInputElement>('cues').checked = profile.cues;
  renderTheme();
  document.querySelectorAll<HTMLButtonElement>('#page-theme button').forEach((b) => b.classList.toggle('on', b.dataset.theme === profile.pageTheme));
  renderPresetSelect();
}

const same = (a: Profile, b: Profile) =>
  a.type === b.type && Math.abs(a.severity - b.severity) < 0.001 && a.hue === b.hue && Math.abs(a.saturation - b.saturation) < 0.001;

function renderPresetSelect(): void {
  const sel = $<HTMLSelectElement>('preset');
  const opt = (v: string, label: string) => `<option value="${v}">${escapeHtml(label)}</option>`;
  sel.innerHTML =
    opt('', 'Custom') +
    `<optgroup label="Built-in">${BUILT_IN_PRESETS.map((p, i) => opt(`b${i}`, p.name)).join('')}</optgroup>` +
    (saved.length ? `<optgroup label="Saved">${saved.map((p, i) => opt(`u${i}`, p.name)).join('')}</optgroup>` : '');
  const bi = BUILT_IN_PRESETS.findIndex((p) => same(p, profile));
  const ui = saved.findIndex((p) => same(p, profile));
  sel.value = ui >= 0 ? `u${ui}` : bi >= 0 ? `b${bi}` : '';

  $('preset-list').innerHTML = saved
    .map((p, i) => `<li><span>${escapeHtml(p.name)}</span>` +
      `<button class="icon-btn" data-copy="${i}" title="Copy share code" aria-label="Copy share code for ${escapeHtml(p.name)}"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.5A1 1 0 0 1 4 2.5h6.5"/></svg></button>` +
      `<button class="icon-btn" data-del="${i}" title="Delete" aria-label="Delete ${escapeHtml(p.name)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5"/></svg></button></li>`)
    .join('');
}

// the popup follows the page theme; original and auto follow the system setting
function renderTheme(): void {
  const root = document.documentElement;
  if (profile.pageTheme === 'original' || profile.pageTheme === 'system') delete root.dataset.theme;
  else root.dataset.theme = profile.pageTheme;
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

// fixed colours are buttons: click to lock your own choice
function pickable(before: string[], after: string[], locked: boolean[]): string {
  return `<span class="sw">${after
    .map((h, i) => `<button style="background:${h}" class="${locked[i] ? 'locked' : ''}" data-from="${before[i]}" data-cur="${h}" title="${locked[i] ? 'Locked by you · ' : ''}Click to choose this colour"></button>`)
    .join('')}</span>`;
}

function renderState(): void {
  const s = page;
  if (!s) return;
  $<HTMLInputElement>('simulate').checked = !!s.simulating;
  const original = $<HTMLInputElement>('original');
  original.disabled = !s.fixed;
  original.checked = s.showingOriginal;
  const clear = $('clear-rules');
  clear.hidden = !s.rules;
  clear.textContent = `Clear ${s.rules} locked colour${s.rules === 1 ? '' : 's'}`;
  $('namer').setAttribute('aria-pressed', String(s.naming));
  $('namer-label').textContent = s.naming ? 'Stop' : 'Name';
  $('card').hidden = !s.report;
  if (s.report) renderReport(s.report, s.fixed);
}

const KIND_NAMES: Record<string, string> = { 'svg-chart': 'Chart', chips: 'Status', legend: 'Legend', link: 'Links', form: 'Form', circled: 'Circled' };

function renderReport(r: Report, fixed: boolean): void {
  $('pairs').innerHTML = beforeAfter(String(r.pairsBefore), String(r.pairsAfter), fixed);
  $('worst').innerHTML = beforeAfter(fmt(r.worstBefore), fmt(r.worstAfter), fixed);
  $('changed').textContent = fixed ? `${r.changed}/${r.colours}` : '0';
  const cues = fixed && r.cues ? ` · ${r.cues} cues added` : '';
  $('meta').textContent = `${r.sets} group${r.sets === 1 ? '' : 's'} found${cues} · ${r.ms} ms`;
  $('lock-hint').hidden = !fixed || !r.sets;
  // show broken groups first
  const rows = [...r.detail].sort((a, b) => b.pairsBefore - a.pairsBefore);
  $('detail').innerHTML = rows
    .map((d) => {
      const after = fixed ? `<span class="arrow">→</span>${pickable(d.before, d.after, d.locked)}` : '';
      const score = fixed ? `${d.pairsBefore}→${d.pairsAfter} pairs` : `${d.pairsBefore} pairs`;
      const cue = fixed && d.fallback ? `<span class="cue">Added ${d.fallback}</span>` : '';
      return `<div class="set"><span class="kind">${KIND_NAMES[d.kind] ?? d.kind}</span><span class="swatches">${swatches(d.before)}${after}</span><span class="score">${score}</span>${cue}</div>`;
    })
    .join('');
}

function showError(e: unknown): void {
  const msg = String(e instanceof Error ? e.message : e);
  const el = $('error');
  el.hidden = false;
  el.textContent = /Cannot access|cannot be scripted|chrome:\/\//i.test(msg) ? 'ChromaFix cannot run on this page (browser or store page).' : msg;
}

function note(text: string): void {
  const el = $('note');
  el.hidden = false;
  el.textContent = text;
  setTimeout(() => (el.hidden = true), 2500);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}


async function applyProfile(next: Profile): Promise<void> {
  profile = next;
  renderProfile();
  await setProfile(profile);
  if (tabId >= 0) await run(refresh);
}

async function savePreset(p: Preset): Promise<void> {
  saved = [...saved.filter((x) => x.name !== p.name), p];
  await setPresets(saved);
  renderPresetSelect();
}

function bind(): void {

  document.querySelectorAll<HTMLButtonElement>('#types button').forEach((b) =>
    b.addEventListener('click', () => applyProfile({ ...profile, type: b.dataset.type as SimMode })),
  );

  $<HTMLSelectElement>('preset').addEventListener('change', (e) => {
    const v = (e.target as HTMLSelectElement).value;
    const p = v.startsWith('b') ? BUILT_IN_PRESETS[+v.slice(1)] : v.startsWith('u') ? saved[+v.slice(1)] : null;
    if (p) applyProfile({ type: p.type, severity: p.severity, hue: p.hue, saturation: p.saturation, cues: p.cues, pageTheme: p.pageTheme });
  });

  const slider = $<HTMLInputElement>('severity');
  slider.addEventListener('input', () => {
    profile = { ...profile, severity: Number(slider.value) / 100 };
    renderProfile();
    if (page?.simulating) run(() => send({ kind: 'SIMULATE', mode: profile.type, severity: profile.severity }));
  });
  slider.addEventListener('change', () => applyProfile(profile));

  const tune = () => {
    profile = { ...profile, hue: Number($<HTMLInputElement>('hue').value), saturation: Number($<HTMLInputElement>('sat').value) / 100 };
    renderProfile();
    run(() => send({ kind: 'TUNE', hue: profile.hue, saturation: profile.saturation }));
  };
  $('hue').addEventListener('input', tune);
  $('sat').addEventListener('input', tune);
  $('hue').addEventListener('change', () => setProfile(profile));
  $('sat').addEventListener('change', () => setProfile(profile));
  $('tune-reset').addEventListener('click', () => applyProfile({ ...profile, hue: 0, saturation: 1 }));

  $<HTMLInputElement>('simulate').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    run(() => send({ kind: 'SIMULATE', mode: on ? profile.type : null, severity: profile.severity }));
  });
  $<HTMLInputElement>('original').addEventListener('change', (e) => {
    run(() => send({ kind: 'TOGGLE_ORIGINAL', showOriginal: (e.target as HTMLInputElement).checked }));
  });
  $('analyse').addEventListener('click', () => run(() => send({ kind: 'ANALYSE', profile })));
  $('fix').addEventListener('click', () =>
    run(async () => {
      await send({ kind: 'TUNE', hue: profile.hue, saturation: profile.saturation });
      await send({ kind: 'PAGE_THEME', mode: profile.pageTheme });
      return send({ kind: 'FIX', profile });
    }),
  );
  // the popup closes when the page gets focus, so hand over and close
  $('circle').addEventListener('click', async () => {
    try {
      await send({ kind: 'START_CIRCLE', profile });
      window.close();
    } catch (e) {
      showError(e);
    }
  });

  document.querySelectorAll<HTMLButtonElement>('#page-theme button').forEach((b) =>
    b.addEventListener('click', () => applyProfile({ ...profile, pageTheme: b.dataset.theme as PageTheme })),
  );
  $<HTMLInputElement>('cues').addEventListener('change', (e) => applyProfile({ ...profile, cues: (e.target as HTMLInputElement).checked }));
  // naming mode works on the page, so hand over and close
  $('namer').addEventListener('click', async () => {
    try {
      const on = $('namer').getAttribute('aria-pressed') !== 'true';
      await send({ kind: 'NAME_MODE', on });
      if (on) window.close();
      else run(() => send({ kind: 'GET_STATE' }));
    } catch (e) {
      showError(e);
    }
  });

  $('detail').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-from]');
    if (!b) return;
    pickingFrom = b.dataset.from!;
    const picker = $<HTMLInputElement>('picker');
    picker.value = b.dataset.cur!;
    picker.click();
  });
  $('picker').addEventListener('change', (e) => {
    const to = (e.target as HTMLInputElement).value;
    if (pickingFrom) run(() => send({ kind: 'SET_RULE', from: pickingFrom, to, profile }));
  });
  $('clear-rules').addEventListener('click', () => run(() => send({ kind: 'CLEAR_RULES', profile })));

  $<HTMLInputElement>('auto').addEventListener('change', async (e) => {
    const box = e.target as HTMLInputElement;
    try {
      const site = await getSite(origin);
      if (box.checked) {
        box.checked = await enableAuto(origin);
        if (!box.checked) return note('Permission not granted');
      } else {
        await disableAuto(origin);
      }
      await setSite(origin, { ...site, auto: box.checked });
      note(box.checked ? 'This site will be fixed every time it loads' : 'Auto-fix off for this site');
    } catch (err) {
      box.checked = false;
      showError(err);
    }
  });

  $('preset-save').addEventListener('click', async () => {
    const name = $<HTMLInputElement>('preset-name').value.trim();
    if (!name) return note('Give the preset a name first');
    await savePreset({ name, ...profile });
    $<HTMLInputElement>('preset-name').value = '';
    note(`Saved "${name}"`);
  });
  $('preset-list').addEventListener('click', async (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!t) return;
    if (t.dataset.del) {
      saved = saved.filter((_, i) => i !== +t.dataset.del!);
      await setPresets(saved);
      renderPresetSelect();
    } else if (t.dataset.copy) {
      await navigator.clipboard.writeText(encodePreset(saved[+t.dataset.copy]));
      note('Share code copied');
    }
  });
  $('share').addEventListener('click', async () => {
    const name = $<HTMLInputElement>('preset-name').value.trim() || 'My ChromaFix setup';
    await navigator.clipboard.writeText(encodePreset({ name, ...profile }));
    note('Share code copied. Paste it to a friend.');
  });
  $('import').addEventListener('click', async () => {
    try {
      const p = decodePreset($<HTMLInputElement>('import-code').value);
      await savePreset(p);
      $<HTMLInputElement>('import-code').value = '';
      await applyProfile({ type: p.type, severity: p.severity, hue: p.hue, saturation: p.saturation, cues: p.cues, pageTheme: p.pageTheme });
      note(`Imported "${p.name}"`);
    } catch (e) {
      note(e instanceof Error ? e.message : 'Invalid code');
    }
  });
}

async function showUpdate(): Promise<void> {
  const info = await getStoredUpdate();
  if (!info) return;
  const a = $<HTMLAnchorElement>('update-banner');
  a.href = info.url;
  a.innerHTML = `<strong>Update available: v${info.version}</strong> · download it, then replace your ChromaFix folder and press Reload in chrome://extensions`;
  a.hidden = false;
}

async function init(): Promise<void> {
  [profile, saved] = await Promise.all([getProfile(), getPresets()]);
  void showUpdate();
  renderProfile();
  bind();
  await run(connect);
  await initDev({ send, note, showError });
  const web = /^https?:/.test(origin);
  $('origin').textContent = web ? `Fix ${new URL(origin).host} every time it loads` : 'Not available on this page';
  $<HTMLInputElement>('auto').disabled = !web;
  if (web) $<HTMLInputElement>('auto').checked = (await getSite(origin)).auto;
}

init();
