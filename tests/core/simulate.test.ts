import { describe, expect, it } from 'vitest';
import { MACHADO, machadoMatrix, simulate } from '../../src/core/simulate';
import { hexToRgb, rgbToLab } from '../../src/core/color/convert';
import { deltaE2000 } from '../../src/core/color/deltaE';
import { scoreSet } from '../../src/core/score';
import type { CvdType } from '../../src/core/types';

const TYPES: CvdType[] = ['protan', 'deutan', 'tritan'];

describe('machado table', () => {
  it('has 11 rows per type with rows summing to ~1', () => {
    // each matrix row sums to 1 so white stays white
    for (const t of TYPES) {
      expect(MACHADO[t]).toHaveLength(11);
      for (const m of MACHADO[t]) {
        for (let r = 0; r < 3; r++) expect(m[r * 3] + m[r * 3 + 1] + m[r * 3 + 2]).toBeCloseTo(1, 4);
      }
    }
  });

  it('returns exact table rows at 0.1 steps and interpolates between', () => {
    expect(machadoMatrix('deutan', 1)).toEqual(MACHADO.deutan[10]);
    expect(machadoMatrix('protan', 0.3)[0]).toBeCloseTo(0.630323, 6);
    expect(machadoMatrix('protan', 0.35)[0]).toBeCloseTo((0.630323 + 0.539009) / 2, 6);
  });
});

describe('simulate', () => {
  it('is identity at severity 0', () => {
    expect(simulate([214, 39, 40], 'deutan', 0).map(Math.round)).toEqual([214, 39, 40]);
  });

  it('keeps greys grey', () => {
    for (const t of TYPES) {
      const out = simulate([128, 128, 128], t, 1);
      for (const c of out) expect(c).toBeCloseTo(128, 0);
    }
  });

  it('collapses red-green for deutan and protan but not tritan', () => {
    // material red vs green, the classic pass/fail chip
    const red = hexToRgb('#f44336');
    const green = hexToRgb('#4caf50');
    const d = (t: CvdType) => deltaE2000(rgbToLab(simulate(red, t, 1)), rgbToLab(simulate(green, t, 1)));
    const normal = deltaE2000(rgbToLab(red), rgbToLab(green));
    expect(d('deutan')).toBeLessThan(normal / 2);
    expect(d('protan')).toBeLessThan(normal / 2);
    expect(d('tritan')).toBeGreaterThan(d('deutan'));
  });

  it('achromatopsia maps colours of equal luminance together', () => {
    const a = simulate([255, 0, 0], 'achroma', 1);
    expect(Math.abs(a[0] - a[1])).toBeLessThan(1);
    expect(Math.abs(a[1] - a[2])).toBeLessThan(1);
  });
});

describe('scoreSet', () => {
  it('flags the red/green pair under deutan only', () => {
    const set = [hexToRgb('#4caf50'), hexToRgb('#f44336')];
    expect(scoreSet(set, { types: ['deutan'], severity: 1 }).confusable).toHaveLength(1);
    expect(scoreSet(set, { types: ['deutan'], severity: 0 }).confusable).toHaveLength(0);
  });

  it('uses the worst case across types', () => {
    const set = [hexToRgb('#4caf50'), hexToRgb('#f44336')];
    const all = scoreSet(set, { types: ['protan', 'deutan', 'tritan'], severity: 1 }).worst;
    const deu = scoreSet(set, { types: ['deutan'], severity: 1 }).worst;
    expect(all).toBeLessThanOrEqual(deu);
  });
});

describe('daltonize baseline', () => {
  it('leaves greys unchanged and moves saturated colours', async () => {
    const { daltonize } = await import('../../src/core/simulate');
    for (const c of daltonize([128, 128, 128], 'deutan', 1)) expect(c).toBeCloseTo(128, 0);
    const red = daltonize([244, 67, 54], 'deutan', 1);
    expect(red.map(Math.round)).not.toEqual([244, 67, 54]);
  });
});
