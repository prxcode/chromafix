import { DEFAULT_PROFILE, type Preset, type Profile } from './messages';

export type Theme = 'system' | 'light' | 'dark';

// per-site memory: locked colours (original hex -> chosen hex) and auto-fix flag
export interface SiteData {
  auto: boolean;
  rules: Record<string, string>;
}


export async function getProfile(): Promise<Profile> {
  const { profile } = await chrome.storage.sync.get('profile');
  return { ...DEFAULT_PROFILE, ...(profile ?? {}) };
}

export async function setProfile(profile: Profile): Promise<void> {
  await chrome.storage.sync.set({ profile });
}

export async function getPresets(): Promise<Preset[]> {
  const { presets } = await chrome.storage.sync.get('presets');
  return Array.isArray(presets) ? presets : [];
}

export async function setPresets(presets: Preset[]): Promise<void> {
  await chrome.storage.sync.set({ presets });
}

export async function getTheme(): Promise<Theme> {
  const { theme } = await chrome.storage.sync.get('theme');
  return theme === 'light' || theme === 'dark' ? theme : 'system';
}

export async function setTheme(theme: Theme): Promise<void> {
  await chrome.storage.sync.set({ theme });
}

export async function getSite(origin: string): Promise<SiteData> {
  const sites = ((await chrome.storage.local.get('sites')).sites ?? {}) as Record<string, SiteData>;
  // always a fresh copy, callers mutate rules
  const s = sites[origin];
  return { auto: !!s?.auto, rules: { ...(s?.rules ?? {}) } };
}

export async function setSite(origin: string, data: SiteData): Promise<void> {
  const sites = ((await chrome.storage.local.get('sites')).sites ?? {}) as Record<string, SiteData>;
  const next = { ...sites };
  if (!data.auto && !Object.keys(data.rules).length) delete next[origin];
  else next[origin] = data;
  await chrome.storage.local.set({ sites: next });
}

// share codes: CHROMAFIX-<base64url json>
const PREFIX = 'CHROMAFIX-';

export function encodePreset(p: Preset): string {
  const json = JSON.stringify({ v: 1, n: p.name, t: p.type, s: p.severity, h: p.hue, a: p.saturation, c: p.cues, p: p.pageTheme });
  return PREFIX + btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePreset(code: string): Preset {
  const raw = code.trim();
  if (!raw.startsWith(PREFIX)) throw new Error('Not a ChromaFix preset code');
  const b64 = raw.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
  const d = JSON.parse(decodeURIComponent(escape(atob(b64))));
  const types = ['protan', 'deutan', 'tritan', 'achroma'];
  if (d.v !== 1 || !types.includes(d.t)) throw new Error('Unsupported preset code');
  const num = (x: unknown, lo: number, hi: number, def: number) =>
    typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : def;
  return {
    name: String(d.n ?? 'Shared preset').slice(0, 40),
    type: d.t,
    severity: num(d.s, 0, 1, 1),
    hue: num(d.h, -180, 180, 0),
    saturation: num(d.a, 0, 2, 1),
    cues: d.c !== false,
    pageTheme: d.p === 'dark' || d.p === 'light' ? d.p : 'original',
  };
}
