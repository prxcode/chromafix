import type { Msg, PageState, Profile, Report, SetReport } from '../shared/messages';
import { getProfile, getSite, setSite } from '../shared/storage';
import { hexToRgb, rgbToHex } from '../../core/color/convert';
import { contrastRatio } from '../../core/color/contrast';
import { optimiseSet } from '../../core/optimise';
import { scoreSet } from '../../core/score';
import type { RGB, Vision } from '../../core/types';
import { setPageTheme, setSimulation, setTuning, setTuningVisible } from './filter';
import { backgroundOf, collect, scanFormTraps, scanPage } from './scan';
import { planFix } from './fix';
import { clearPlan, resume, suspend } from './inject';
import { inRegion, startCircle, toast } from './circle';
import { isNaming, setNaming } from './namer';
import { nameColour } from '../../core/color/names';
import { previewCss, runAudit, setHighlights } from './audit';

declare global {
  interface Window {
    __chromafix?: boolean;
  }
}

const state: PageState = { simulating: null, fixed: false, showingOriginal: false, report: null, rules: 0, naming: false, audit: null, preview: null };
const origin = location.origin;

const NAMES: Record<string, string> = { protan: 'protan', deutan: 'deutan', tritan: 'tritan', achroma: 'monochrome' };

export function visionOf(p: Profile): Vision {
  return { types: [p.type], severity: p.severity };
}

function analyse(profile: Profile): Report {
  const t0 = performance.now();
  const vision = visionOf(profile);
  const detail: SetReport[] = scanPage().map((s) => {
    const sc = scoreSet(s.colours.map((c) => c.rgb), vision);
    const hexes = s.colours.map((c) => c.hex);
    return {
      kind: s.kind,
      before: hexes,
      after: hexes,
      locked: hexes.map(() => false),
      worstBefore: sc.worst,
      worstAfter: sc.worst,
      pairsBefore: sc.confusable.length,
      pairsAfter: sc.confusable.length,
    };
  });
  return summarise(detail, 0, 0, performance.now() - t0);
}

export function summarise(detail: SetReport[], changed: number, cues: number, ms: number): Report {
  const min = (xs: number[]) => (xs.length ? Math.min(...xs) : 0);
  const sets = detail.filter((d) => d.kind !== 'form');
  return {
    sets: detail.length,
    colours: detail.reduce((n, d) => n + d.before.length, 0),
    pairsBefore: detail.reduce((n, d) => n + d.pairsBefore, 0),
    pairsAfter: detail.reduce((n, d) => n + d.pairsAfter, 0),
    worstBefore: min(sets.map((d) => d.worstBefore)),
    worstAfter: min(sets.map((d) => d.worstAfter)),
    changed,
    cues,
    ms: Math.round(ms),
    detail,
  };
}

async function runFix(profile: Profile): Promise<void> {
  // scan the original page, not a previously fixed one
  clearPlan();
  const site = await getSite(origin);
  const t0 = performance.now();
  const { detail, changed, cues } = planFix(scanPage(), visionOf(profile), {
    rules: site.rules,
    cues: profile.cues,
    formTraps: profile.cues ? scanFormTraps() : [],
  });
  state.report = summarise(detail, changed, cues, performance.now() - t0);
  state.rules = Object.keys(site.rules).length;
  state.fixed = true;
  state.showingOriginal = false;
  setTuningVisible(true);
}

// the circled colours become one must-differ set; results are saved as locked colours
async function circleFix(poly: [number, number][], profile: Profile): Promise<void> {
  suspend();
  const region = inRegion(poly);
  const cands = collect(document, region, { text: true });
  const photos = Array.from(document.querySelectorAll('img, picture, video, canvas')).some(region);
  if (state.fixed) resume();
  const byHex = new Map<string, RGB>();
  for (const c of cands) byHex.set(c.hex, c.rgb);
  if (byHex.size < 2) {
    const only = [...byHex.values()][0];
    const photoHint = photos ? ' Photos can’t be recoloured: use Name colours to identify them.' : '';
    toast(only
      ? `Only one colour here (${nameColour(only).name}). Circle two colours you mix up.${photoHint}`
      : `No colours to fix here.${photoHint || ' Try a chart, badge or coloured text.'}`);
    return;
  }

  const site = await getSite(origin);
  const hexes = [...byHex.keys()];
  const bg = backgroundOf(cands[0].use.el);
  const colours = hexes.map((h) => (site.rules[h] ? hexToRgb(site.rules[h]) : byHex.get(h)!));
  const r = optimiseSet(
    {
      colours,
      pinned: hexes.map((h) => h in site.rules),
      against: colours.map((c) => [{ rgb: bg, min: Math.min(3, contrastRatio(c, bg)) }]),
    },
    visionOf(profile),
  );
  if (r.pairsBefore === 0) {
    toast(`These colours are already distinct for ${NAMES[profile.type]} vision`);
    return;
  }

  let added = 0;
  r.colours.forEach((c, i) => {
    const to = rgbToHex(c);
    if (to !== rgbToHex(colours[i])) {
      site.rules[hexes[i]] = to;
      added++;
    }
  });
  await setSite(origin, site);
  await runFix(profile);
  toast(added ? `Fixed ${added} colour${added > 1 ? 's' : ''} · saved for this site` : 'Could not separate these colours further');
}


async function handle(msg: Msg): Promise<PageState> {
  switch (msg.kind) {
    case 'SIMULATE':
      setSimulation(msg.mode, msg.severity);
      state.simulating = msg.mode;
      break;
    case 'TUNE':
      setTuning(msg.hue, msg.saturation);
      break;
    case 'PAGE_THEME':
      setPageTheme(msg.mode);
      break;
    case 'ANALYSE':
      clearPlan();
      state.fixed = false;
      state.showingOriginal = false;
      state.report = analyse(msg.profile);
      break;
    case 'FIX':
      await runFix(msg.profile);
      break;
    case 'TOGGLE_ORIGINAL':
      if (!state.fixed) break;
      if (msg.showOriginal) suspend();
      else resume();
      setTuningVisible(!msg.showOriginal);
      state.showingOriginal = msg.showOriginal;
      break;
    case 'SET_RULE': {
      const site = await getSite(origin);
      if (msg.to) site.rules[msg.from] = msg.to;
      else delete site.rules[msg.from];
      await setSite(origin, site);
      await runFix(msg.profile);
      break;
    }
    case 'CLEAR_RULES': {
      const site = await getSite(origin);
      await setSite(origin, { ...site, rules: {} });
      if (state.fixed) await runFix(msg.profile);
      state.rules = 0;
      break;
    }
    case 'START_CIRCLE':
      startCircle((poly) => void circleFix(poly, msg.profile));
      break;
    case 'NAME_MODE':
      setNaming(msg.on);
      break;
    case 'AUDIT':
      // audit the page as shipped, not our fixed version
      clearPlan();
      state.fixed = false;
      state.report = null;
      setHighlights(false, []);
      state.audit = runAudit();
      state.preview = null;
      break;
    case 'HIGHLIGHT':
      setHighlights(msg.on, state.audit?.issues ?? []);
      break;
    case 'PREVIEW_CSS':
      state.preview = previewCss(msg.css, msg.issueId);
      break;
    case 'RESET':
      setNaming(false);
      setHighlights(false, []);
      previewCss(null, '');
      state.audit = null;
      state.preview = null;
      clearPlan();
      setSimulation(null, 0);
      setTuning(0, 1);
      setPageTheme('original');
      Object.assign(state, { simulating: null, fixed: false, showingOriginal: false, report: null });
      break;
    case 'GET_STATE':
      state.naming = isNaming();
      state.rules = Object.keys((await getSite(origin)).rules).length;
      break;
  }
  return state;
}

// sites the user marked "always fix" get fixed on load, then once more for late-drawn charts
async function autoFix(): Promise<void> {
  const site = await getSite(origin);
  if (!site.auto) return;
  const profile = await getProfile();
  setTuning(profile.hue, profile.saturation);
  setPageTheme(profile.pageTheme);
  await runFix(profile);
  setTimeout(() => void runFix(profile), 1500);
}

// guard against double injection from repeated popup opens
if (!window.__chromafix) {
  window.__chromafix = true;
  chrome.runtime.onMessage.addListener((msg: Msg, _sender, reply) => {
    handle(msg)
      .then((s) => reply({ ok: true, state: s }))
      .catch((e) => reply({ ok: false, error: String(e) }));
    return true;
  });
  void autoFix();
}
