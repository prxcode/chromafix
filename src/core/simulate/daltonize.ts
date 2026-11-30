import type { CvdType, RGB } from '../types';
import { linearToRgb, rgbToLinear } from '../color/convert';
import { machadoMatrix } from './machado';

// error-shift matrices from the classic fidaner et al. daltonization
const SHIFT_RG = [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1];
const SHIFT_T = [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0];

// global baseline: same correction for every colour, no idea what must differ
export function daltonize(rgb: RGB, type: CvdType, severity: number): RGB {
  const s = machadoMatrix(type, severity);
  const m = type === 'tritan' ? SHIFT_T : SHIFT_RG;
  const lin = rgbToLinear(rgb);
  const sim = [0, 1, 2].map((r) => s[r * 3] * lin[0] + s[r * 3 + 1] * lin[1] + s[r * 3 + 2] * lin[2]);
  const err = lin.map((v, i) => v - sim[i]);
  const out = [0, 1, 2].map((r) => {
    const v = lin[r] + m[r * 3] * err[0] + m[r * 3 + 1] * err[1] + m[r * 3 + 2] * err[2];
    return Math.max(0, Math.min(1, v));
  }) as [number, number, number];
  return linearToRgb(out);
}
