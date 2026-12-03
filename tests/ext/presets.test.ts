import { describe, expect, it } from 'vitest';
import { decodePreset, encodePreset } from '../../src/extension/shared/storage';
import type { Preset } from '../../src/extension/shared/messages';

const P: Preset = { name: 'Dad’s laptop – mild deutan', type: 'deutan', severity: 0.55, hue: -20, saturation: 1.3, cues: false, pageTheme: 'dark' };

describe('preset share codes', () => {
  it('round-trips a preset, including unicode names', () => {
    const code = encodePreset(P);
    expect(code.startsWith('CHROMAFIX-')).toBe(true);
    expect(code).not.toMatch(/[+/=]/);
    expect(decodePreset(code)).toEqual(P);
  });

  it('tolerates surrounding whitespace', () => {
    expect(decodePreset(`  ${encodePreset(P)}\n`)).toEqual(P);
  });

  it('rejects codes that are not ours', () => {
    expect(() => decodePreset('hello')).toThrow();
    expect(() => decodePreset('CHROMAFIX-!!!')).toThrow();
  });

  it('clamps out-of-range values from hand-edited codes', () => {
    const json = JSON.stringify({ v: 1, n: 'x', t: 'protan', s: 9, h: 999, a: -3 });
    const code = 'CHROMAFIX-' + btoa(json).replace(/=+$/, '');
    expect(decodePreset(code)).toEqual({ name: 'x', type: 'protan', severity: 1, hue: 180, saturation: 0, cues: true, pageTheme: 'original' });
  });

  it('keeps the auto (system) page theme', () => {
    expect(decodePreset(encodePreset({ ...P, pageTheme: 'system' })).pageTheme).toBe('system');
  });

  it('rejects unknown vision types', () => {
    const code = 'CHROMAFIX-' + btoa(JSON.stringify({ v: 1, n: 'x', t: 'purple', s: 1, h: 0, a: 1 }));
    expect(() => decodePreset(code)).toThrow();
  });
});
