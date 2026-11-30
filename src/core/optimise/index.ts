import type { Lab, LCh, RGB, Vision } from '../types';
import { clamp255, labToLch, labToRgb, lchToLab, rgbToLab } from '../color/convert';
import { contrastRatio } from '../color/contrast';
import { deltaE2000 } from '../color/deltaE';
import { simulate } from '../simulate';
import { DEFAULT_THRESHOLD, flaggedIndices, scoreSet } from '../score';
import { gaussian, hashSeed, mulberry32 } from './rng';

export interface Constraint {
  rgb: RGB;
  min: number;
}

export interface OptimiseInput {
  colours: RGB[];
  pinned?: boolean[];
  against?: Constraint[][];
}

export interface OptimiseOptions {
  threshold?: number;
  budget?: number;
  iterations?: number;
  seed?: number;
}

export interface OptimiseResult {
  colours: RGB[];
  worstBefore: number;
  worstAfter: number;
  pairsBefore: number;
  pairsAfter: number;
  changed: number;
  fallback: boolean;
}

export const DEFAULT_BUDGET = 30;
const DEFAULT_ITERATIONS = 2500;
// stop rewarding separation past this, so we change as little as possible
const TARGET_MARGIN = 1.5;
const FIDELITY_WEIGHT = 0.08;
const PENALTY = 50;

export function optimiseSet(input: OptimiseInput, vision: Vision, opts: OptimiseOptions = {}): OptimiseResult {
  const threshold = opts.threshold ?? DEFAULT_THRESHOLD;
  const budget = opts.budget ?? DEFAULT_BUDGET;
  const iterations = opts.iterations ?? DEFAULT_ITERATIONS;
  const n = input.colours.length;
  const orig = input.colours.map((c) => c.map(clamp255) as RGB);
  const origLab = orig.map(rgbToLab);
  const against = input.against ?? orig.map(() => []);

  const before = scoreSet(orig, vision, threshold);
  const flagged = flaggedIndices(before);
  const movable = orig.map((_, i) => flagged.has(i) && !input.pinned?.[i]);
  const movIdx = movable.flatMap((m, i) => (m ? [i] : []));

  const unchanged = (): OptimiseResult => ({
    colours: orig,
    worstBefore: before.worst,
    worstAfter: before.worst,
    pairsBefore: before.confusable.length,
    pairsAfter: before.confusable.length,
    changed: 0,
    fallback: before.confusable.length > 0,
  });
  if (!movIdx.length) return unchanged();

  const target = threshold * TARGET_MARGIN;
  const types = vision.types;

  // cache simulated labs so a move only recomputes one colour
  const simOf = (rgb: RGB): Lab[] => types.map((t) => rgbToLab(simulate(rgb, t, vision.severity)));

  const state = {
    lch: origLab.map(labToLch),
    rgb: orig.map((c) => [...c] as RGB),
    sim: orig.map(simOf),
  };

  // per-colour cost: budget overrun + contrast shortfall
  const colourCost = (i: number, rgb: RGB): { shift: number; penalty: number } => {
    const shift = deltaE2000(origLab[i], rgbToLab(rgb));
    let penalty = Math.max(0, shift - budget);
    for (const c of against[i]) penalty += Math.max(0, c.min - contrastRatio(rgb, c.rgb)) * 10;
    return { shift, penalty };
  };

  const evaluate = (sim: Lab[][], rgb: RGB[]) => {
    let worst = Infinity;
    let soft = 0;
    let pairs = 0;
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        let d = Infinity;
        for (let t = 0; t < types.length; t++) d = Math.min(d, deltaE2000(sim[a][t], sim[b][t]));
        worst = Math.min(worst, d);
        soft += Math.min(d, target);
        pairs++;
      }
    }
    let shift = 0;
    let penalty = 0;
    for (const i of movIdx) {
      const c = colourCost(i, rgb[i]);
      shift += c.shift;
      penalty += c.penalty;
    }
    const value = Math.min(worst, target) + (0.25 * soft) / pairs - FIDELITY_WEIGHT * (shift / movIdx.length) - PENALTY * penalty;
    return { value, worst, penalty };
  };

  const rand = mulberry32(opts.seed ?? hashSeed(orig.flat()));
  let cur = evaluate(state.sim, state.rgb);
  let best = { ...cur, rgb: state.rgb.map((c) => [...c] as RGB) };

  for (let it = 0; it < iterations; it++) {
    const temp = 4 * Math.pow(0.002, it / iterations);
    const step = 0.3 + temp * 3;
    const i = movIdx[Math.floor(rand() * movIdx.length)];
    const [L, C, h] = state.lch[i];
    const next: LCh = [
      Math.max(5, Math.min(95, L + gaussian(rand) * 4 * step)),
      Math.max(0, Math.min(130, C + gaussian(rand) * 5 * step)),
      (h + gaussian(rand) * 8 * step + 360) % 360,
    ];
    const rgb = labToRgb(lchToLab(next)).map(clamp255) as RGB;

    const prev = { lch: state.lch[i], rgb: state.rgb[i], sim: state.sim[i] };
    state.lch[i] = next;
    state.rgb[i] = rgb;
    state.sim[i] = simOf(rgb);
    const cand = evaluate(state.sim, state.rgb);

    if (cand.value >= cur.value || rand() < Math.exp((cand.value - cur.value) / temp)) {
      cur = cand;
      if (cand.value > best.value) best = { ...cand, rgb: state.rgb.map((c) => [...c] as RGB) };
    } else {
      state.lch[i] = prev.lch;
      state.rgb[i] = prev.rgb;
      state.sim[i] = prev.sim;
    }
  }

  // never return something worse than we started with
  if (best.worst <= before.worst || best.penalty > 0) return unchanged();

  const after = scoreSet(best.rgb, vision, threshold);
  return {
    colours: best.rgb,
    worstBefore: before.worst,
    worstAfter: after.worst,
    pairsBefore: before.confusable.length,
    pairsAfter: after.confusable.length,
    changed: best.rgb.filter((c, i) => c.some((v, k) => v !== orig[i][k])).length,
    fallback: after.confusable.length > 0,
  };
}
