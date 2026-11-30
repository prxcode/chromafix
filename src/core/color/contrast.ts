import type { RGB } from '../types';
import { clamp255, labToLch, labToRgb, lchToLab, rgbToLab, toLinear } from './convert';

// wcag 2.x relative luminance
export function luminance(rgb: RGB): number {
  return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// smallest lightness change to fg (keeping hue and chroma) that reaches the target ratio
export function suggestContrast(fg: RGB, bg: RGB, target: number): RGB {
  if (contrastRatio(fg, bg) >= target) return fg;
  const [L, C, h] = labToLch(rgbToLab(fg));
  const darker = luminance(fg) <= luminance(bg);
  const at = (l: number) => labToRgb(lchToLab([l, C, h])).map(clamp255) as RGB;
  let lo = darker ? 0 : L;
  let hi = darker ? L : 100;
  if (contrastRatio(at(darker ? 0 : 100), bg) < target) return darker ? [0, 0, 0] : [255, 255, 255];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const ok = contrastRatio(at(mid), bg) >= target;
    if (darker) ok ? (lo = mid) : (hi = mid);
    else ok ? (hi = mid) : (lo = mid);
  }
  const out = at(darker ? lo : hi);
  // clamping can land just short of the target
  return contrastRatio(out, bg) >= target ? out : darker ? [0, 0, 0] : [255, 255, 255];
}
