import type { RGB, SimMode } from '../types';
import { linearToRgb, rgbToLinear } from '../color/convert';
import { machadoMatrix, type Mat3 } from './machado';

export { machadoMatrix, MACHADO } from './machado';
export type { Mat3 } from './machado';

// achromatopsia: keep luminance only
const ACHROMA: Mat3 = [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722];

export function simMatrix(mode: SimMode, severity: number): Mat3 {
  if (mode === 'achroma') {
    const s = Math.max(0, Math.min(1, severity));
    const I: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    return I.map((v, i) => v + (ACHROMA[i] - v) * s) as Mat3;
  }
  return machadoMatrix(mode, severity);
}

// matrices act on linear rgb, matching chrome devtools
export function simulate(rgb: RGB, mode: SimMode, severity: number): RGB {
  const m = simMatrix(mode, severity);
  const [r, g, b] = rgbToLinear(rgb);
  const out: [number, number, number] = [
    clamp01(m[0] * r + m[1] * g + m[2] * b),
    clamp01(m[3] * r + m[4] * g + m[5] * b),
    clamp01(m[6] * r + m[7] * g + m[8] * b),
  ];
  return linearToRgb(out);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export { daltonize } from './daltonize';
