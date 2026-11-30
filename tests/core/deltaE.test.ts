import { describe, expect, it } from 'vitest';
import { deltaE2000 } from '../../src/core/color/deltaE';
import { hexToRgb, labToRgb, rgbToHex, rgbToLab } from '../../src/core/color/convert';
import { contrastRatio } from '../../src/core/color/contrast';
import type { Lab } from '../../src/core/types';

// subset of the sharma, wu & dalal (2005) reference pairs
const SHARMA: [Lab, Lab, number][] = [
  [[50.0, 2.6772, -79.7751], [50.0, 0.0, -82.7485], 2.0425],
  [[50.0, 3.1571, -77.2803], [50.0, 0.0, -82.7485], 2.8615],
  [[50.0, 2.8361, -74.02], [50.0, 0.0, -82.7485], 3.4412],
  [[50.0, 0.0, 0.0], [50.0, -1.0, 2.0], 2.3669],
  [[50.0, 2.5, 0.0], [73.0, 25.0, -18.0], 27.1492],
  [[50.0, 2.5, 0.0], [61.0, -5.0, 29.0], 22.8977],
  [[50.0, 2.5, 0.0], [56.0, -27.0, -3.0], 31.903],
  [[50.0, 2.5, 0.0], [58.0, 24.0, 15.0], 19.4535],
  [[50.0, 2.5, 0.0], [50.0, 3.1736, 0.5854], 1.0],
  [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
  [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
];

describe('deltaE2000', () => {
  it.each(SHARMA)('matches sharma reference %#', (a, b, expected) => {
    expect(deltaE2000(a, b)).toBeCloseTo(expected, 4);
  });

  it('is symmetric', () => {
    for (const [a, b] of SHARMA) expect(deltaE2000(a, b)).toBeCloseTo(deltaE2000(b, a), 10);
  });

  it('is zero for identical colours', () => {
    expect(deltaE2000([40, 20, -10], [40, 20, -10])).toBe(0);
  });
});

describe('conversions', () => {
  it('maps white and black to L=100 and L=0', () => {
    expect(rgbToLab([255, 255, 255])[0]).toBeCloseTo(100, 2);
    expect(rgbToLab([0, 0, 0])[0]).toBeCloseTo(0, 5);
  });

  it('round-trips rgb through lab', () => {
    for (const hex of ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#000000', '#ffffff', '#808080']) {
      expect(rgbToHex(labToRgb(rgbToLab(hexToRgb(hex))))).toBe(hex);
    }
  });

  it('matches a known lab value for srgb red', () => {
    const [L, a, b] = rgbToLab([255, 0, 0]);
    expect(L).toBeCloseTo(53.24, 1);
    expect(a).toBeCloseTo(80.09, 1);
    expect(b).toBeCloseTo(67.2, 1);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for equal colours', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrastRatio([10, 20, 30], [10, 20, 30])).toBeCloseTo(1, 10);
  });
});
