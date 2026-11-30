import { describe, expect, it } from 'vitest';
import { nameColour } from '../../src/core/color/names';
import { statusOf } from '../../src/core/color/semantic';
import { contrastRatio, suggestContrast } from '../../src/core/color/contrast';
import { hexToRgb } from '../../src/core/color/convert';
import type { RGB } from '../../src/core/types';

describe('nameColour', () => {
  it('returns exact css names for css colours', () => {
    expect(nameColour(hexToRgb('#556b2f')).name).toBe('Dark Olive Green');
    expect(nameColour(hexToRgb('#ff6347')).name).toBe('Tomato');
    expect(nameColour(hexToRgb('#ffffff')).name).toBe('White');
  });

  it('names chart colours sensibly with a hue family', () => {
    const red = nameColour(hexToRgb('#d62728'));
    expect(red.family).toMatch(/red/);
    const green = nameColour(hexToRgb('#2ca02c'));
    expect(green.family).toMatch(/green/);
    expect(green.name).toMatch(/Green/);
    expect(nameColour(hexToRgb('#808080')).family).toBe('grey');
  });
});

describe('statusOf', () => {
  it.each([
    ['#2e9e44', 'success'], ['#34a853', 'success'], ['#d93a2b', 'error'], ['#ea4335', 'error'],
    ['#e0a100', 'warning'], ['#fbbc05', 'warning'], ['#0d6efd', 'info'], ['#777777', null],
  ])('%s is %s', (hex, expected) => {
    expect(statusOf(hexToRgb(hex))).toBe(expected);
  });
});

describe('suggestContrast', () => {
  const white: RGB = [255, 255, 255];
  it('darkens light text on white until it passes, keeping the hue', () => {
    const fg = hexToRgb('#e0a100');
    const out = suggestContrast(fg, white, 4.5);
    expect(contrastRatio(out, white)).toBeGreaterThanOrEqual(4.5);
    expect(out[0]).toBeGreaterThan(out[2]);
  });
  it('lightens dark text on a dark background', () => {
    const bg: RGB = [20, 20, 24];
    const out = suggestContrast(hexToRgb('#2e5aa8'), bg, 4.5);
    expect(contrastRatio(out, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('leaves passing colours alone', () => {
    expect(suggestContrast([0, 0, 0], white, 4.5)).toEqual([0, 0, 0]);
  });
});

describe('suggestContrast direction', () => {
  it('flips white text to dark when lightening cannot pass', () => {
    const green: RGB = [46, 158, 68];
    const out = suggestContrast([255, 255, 255], green, 4.5);
    expect(contrastRatio(out, green)).toBeGreaterThanOrEqual(4.5);
  });
});
