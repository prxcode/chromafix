import type { Lab, LCh, RGB } from '../types';

// d65 reference white
const WHITE = [0.95047, 1.0, 1.08883];
const EPS = 216 / 24389;
const KAPPA = 24389 / 27;

export function hexToRgb(hex: string): RGB {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: RGB): string {
  return '#' + rgb.map((c) => clamp255(c).toString(16).padStart(2, '0')).join('');
}

export function clamp255(c: number): number {
  return Math.max(0, Math.min(255, Math.round(c)));
}

// parses rgb()/rgba() strings from getComputedStyle, returns null for transparent
export function parseCssColor(s: string): RGB | null {
  if (s.startsWith('#')) return hexToRgb(s);
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  if (parts.length >= 4 && parts[3] < 0.5) return null;
  return [parts[0], parts[1], parts[2]];
}

export function toLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function fromLinear(v: number): number {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return c * 255;
}

export function rgbToLinear(rgb: RGB): [number, number, number] {
  return [toLinear(rgb[0]), toLinear(rgb[1]), toLinear(rgb[2])];
}

export function linearToRgb(lin: [number, number, number]): RGB {
  return [fromLinear(lin[0]), fromLinear(lin[1]), fromLinear(lin[2])];
}

function linearToXyz([r, g, b]: [number, number, number]): [number, number, number] {
  return [
    0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    0.0193339 * r + 0.119192 * g + 0.9503041 * b,
  ];
}

function xyzToLinear([x, y, z]: [number, number, number]): [number, number, number] {
  return [
    3.2404542 * x - 1.5371385 * y - 0.4985314 * z,
    -0.969266 * x + 1.8760108 * y + 0.041556 * z,
    0.0556434 * x - 0.2040259 * y + 1.0572252 * z,
  ];
}

export function rgbToLab(rgb: RGB): Lab {
  const xyz = linearToXyz(rgbToLinear(rgb));
  const f = xyz.map((v, i) => {
    const t = v / WHITE[i];
    return t > EPS ? Math.cbrt(t) : (KAPPA * t + 16) / 116;
  });
  return [116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])];
}

export function labToRgb([L, a, b]: Lab): RGB {
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inv = (f: number) => (f ** 3 > EPS ? f ** 3 : (116 * f - 16) / KAPPA);
  const yr = L > KAPPA * EPS ? fy ** 3 : L / KAPPA;
  const xyz: [number, number, number] = [inv(fx) * WHITE[0], yr * WHITE[1], inv(fz) * WHITE[2]];
  return linearToRgb(xyzToLinear(xyz));
}

export function labToLch([L, a, b]: Lab): LCh {
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return [L, Math.hypot(a, b), h < 0 ? h + 360 : h];
}

export function lchToLab([L, C, h]: LCh): Lab {
  const r = (h * Math.PI) / 180;
  return [L, C * Math.cos(r), C * Math.sin(r)];
}

// true if every channel is inside 0..255 before clamping
export function inGamut(rgb: RGB, tol = 0.5): boolean {
  return rgb.every((c) => c >= -tol && c <= 255 + tol);
}

// lab chroma, used to skip greys/black/white
export function chroma(rgb: RGB): number {
  const [, a, b] = rgbToLab(rgb);
  return Math.hypot(a, b);
}
