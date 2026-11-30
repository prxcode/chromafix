import type { CvdType, Lab, PairScore, RGB, SetScore, Vision } from '../types';
import { rgbToLab } from '../color/convert';
import { deltaE2000 } from '../color/deltaE';
import { simulate } from '../simulate';

// default threshold, tuned from the benchmark (see readme)
export const DEFAULT_THRESHOLD = 10;

export function simulatedLabs(colours: RGB[], type: CvdType, severity: number): Lab[] {
  return colours.map((c) => rgbToLab(simulate(c, type, severity)));
}

// worst-case distance per pair across all requested cvd types
export function scoreSet(colours: RGB[], vision: Vision, threshold = DEFAULT_THRESHOLD): SetScore {
  const labsByType = vision.types.map((t) => simulatedLabs(colours, t, vision.severity));
  const pairs: PairScore[] = [];
  for (let a = 0; a < colours.length; a++) {
    for (let b = a + 1; b < colours.length; b++) {
      let dE = Infinity;
      for (const labs of labsByType) dE = Math.min(dE, deltaE2000(labs[a], labs[b]));
      pairs.push({ a, b, dE });
    }
  }
  const confusable = pairs.filter((p) => p.dE < threshold);
  const worst = pairs.length ? Math.min(...pairs.map((p) => p.dE)) : Infinity;
  return { pairs, confusable, worst };
}

// indices of colours that appear in at least one confusable pair
export function flaggedIndices(score: SetScore): Set<number> {
  const s = new Set<number>();
  for (const p of score.confusable) {
    s.add(p.a);
    s.add(p.b);
  }
  return s;
}
