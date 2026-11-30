import type { Msg, PageState, Profile, Report, SetReport } from '../shared/messages';
import { scoreSet } from '../../core/score';
import type { Vision } from '../../core/types';
import { setSimulation } from './filter';
import { scanPage } from './scan';

declare global {
  interface Window {
    __chromafix?: boolean;
  }
}

const state: PageState = { simulating: null, fixed: false, showingOriginal: false, report: null };

export function visionOf(p: Profile): Vision {
  return { types: [p.type], severity: p.severity };
}

function analyse(profile: Profile): Report {
  const t0 = performance.now();
  const sets = scanPage();
  const vision = visionOf(profile);
  const detail: SetReport[] = sets.map((s) => {
    const sc = scoreSet(s.colours.map((c) => c.rgb), vision);
    const hexes = s.colours.map((c) => c.hex);
    return {
      kind: s.kind,
      before: hexes,
      after: hexes,
      worstBefore: sc.worst,
      worstAfter: sc.worst,
      pairsBefore: sc.confusable.length,
      pairsAfter: sc.confusable.length,
    };
  });
  return summarise(detail, 0, performance.now() - t0);
}

export function summarise(detail: SetReport[], changed: number, ms: number): Report {
  const min = (xs: number[]) => (xs.length ? Math.min(...xs) : 0);
  return {
    sets: detail.length,
    colours: detail.reduce((n, d) => n + d.before.length, 0),
    pairsBefore: detail.reduce((n, d) => n + d.pairsBefore, 0),
    pairsAfter: detail.reduce((n, d) => n + d.pairsAfter, 0),
    worstBefore: min(detail.map((d) => d.worstBefore)),
    worstAfter: min(detail.map((d) => d.worstAfter)),
    changed,
    ms: Math.round(ms),
    detail,
  };
}

function handle(msg: Msg): PageState {
  switch (msg.kind) {
    case 'SIMULATE':
      setSimulation(msg.mode, msg.severity);
      state.simulating = msg.mode;
      break;
    case 'ANALYSE':
      state.report = analyse(msg.profile);
      break;
    case 'GET_STATE':
      break;
  }
  return state;
}

// guard against double injection from repeated popup opens
if (!window.__chromafix) {
  window.__chromafix = true;
  chrome.runtime.onMessage.addListener((msg: Msg, _sender, reply) => {
    try {
      reply({ ok: true, state: handle(msg) });
    } catch (e) {
      reply({ ok: false, error: String(e) });
    }
  });
}
