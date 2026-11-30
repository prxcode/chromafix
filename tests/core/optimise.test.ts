import { describe, expect, it } from 'vitest';
import { optimiseSet, DEFAULT_BUDGET } from '../../src/core/optimise';
import { hexToRgb, rgbToLab } from '../../src/core/color/convert';
import { contrastRatio } from '../../src/core/color/contrast';
import { deltaE2000 } from '../../src/core/color/deltaE';
import type { RGB, Vision } from '../../src/core/types';

const hex = (xs: string[]) => xs.map(hexToRgb);
const DEUTAN: Vision = { types: ['deutan'], severity: 1 };
const CAT10_4 = hex(['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728']);
const RED_GREEN = hex(['#4caf50', '#f44336']);
const OKABE = hex(['#e69f00', '#56b4e9', '#009e73', '#f0e442', '#0072b2', '#d55e00', '#cc79a7']);

describe('optimiseSet', () => {
  it('fixes the red/green pair for deutan', () => {
    const r = optimiseSet({ colours: RED_GREEN }, DEUTAN);
    expect(r.pairsBefore).toBe(1);
    expect(r.pairsAfter).toBe(0);
    expect(r.worstAfter).toBeGreaterThan(r.worstBefore);
  });

  it('removes confusable pairs from d3 category10 (first 4)', () => {
    const r = optimiseSet({ colours: CAT10_4 }, DEUTAN);
    expect(r.pairsBefore).toBeGreaterThan(0);
    expect(r.pairsAfter).toBe(0);
  });

  it('keeps every colour within the fidelity budget', () => {
    for (const set of [RED_GREEN, CAT10_4]) {
      const r = optimiseSet({ colours: set }, DEUTAN);
      r.colours.forEach((c, i) => expect(deltaE2000(rgbToLab(set[i]), rgbToLab(c))).toBeLessThanOrEqual(DEFAULT_BUDGET + 1e-6));
    }
  });

  it('never makes the worst case worse', () => {
    for (const types of [['protan'], ['deutan'], ['tritan'], ['achroma']] as Vision['types'][]) {
      const r = optimiseSet({ colours: CAT10_4 }, { types, severity: 1 });
      expect(r.worstAfter).toBeGreaterThanOrEqual(r.worstBefore);
    }
  });

  it('is deterministic for the same input', () => {
    const a = optimiseSet({ colours: CAT10_4 }, DEUTAN);
    const b = optimiseSet({ colours: CAT10_4 }, DEUTAN);
    expect(a.colours).toEqual(b.colours);
  });

  it('does not move pinned colours', () => {
    const link = hex(['#1c1f24', '#c0392b']);
    const r = optimiseSet({ colours: link, pinned: [true, false] }, { types: ['protan'], severity: 1 });
    expect(r.colours[0]).toEqual(link[0]);
  });

  it('leaves the cvd-safe okabe-ito palette alone', () => {
    for (const types of [['protan'], ['deutan'], ['tritan']] as Vision['types'][]) {
      const r = optimiseSet({ colours: OKABE }, { types, severity: 1 });
      expect(r.pairsBefore).toBe(0);
      expect(r.changed).toBe(0);
      expect(r.colours).toEqual(OKABE);
    }
  });

  it('respects contrast constraints', () => {
    const white: RGB = [255, 255, 255];
    const against = RED_GREEN.map((c) => [{ rgb: white, min: Math.min(3, contrastRatio(c, white)) }]);
    const r = optimiseSet({ colours: RED_GREEN, against }, DEUTAN);
    r.colours.forEach((c, i) => expect(contrastRatio(c, white)).toBeGreaterThanOrEqual(against[i][0].min - 1e-6));
  });
});

describe('locked colours', () => {
  it('keeps a user-locked colour and re-solves the others around it', () => {
    // user locks green to a blue; red must still differ from it
    const set = hex(['#0072b2', '#f44336', '#ff9800']);
    const r = optimiseSet({ colours: set, pinned: [true, false, false] }, DEUTAN);
    expect(r.colours[0]).toEqual(set[0]);
    expect(r.pairsAfter).toBe(0);
  });
});
