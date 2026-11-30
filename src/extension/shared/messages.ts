import type { SimMode } from '../../core/types';

export interface Profile {
  type: SimMode;
  severity: number;
  // manual tuning: hue rotation in degrees, saturation multiplier
  hue: number;
  saturation: number;
}

export interface Preset extends Profile {
  name: string;
}

export interface SetReport {
  kind: string;
  before: string[];
  after: string[];
  locked: boolean[];
  worstBefore: number;
  worstAfter: number;
  pairsBefore: number;
  pairsAfter: number;
  fallback?: string;
}

export interface Report {
  sets: number;
  colours: number;
  pairsBefore: number;
  pairsAfter: number;
  worstBefore: number;
  worstAfter: number;
  changed: number;
  ms: number;
  detail: SetReport[];
}

export interface PageState {
  simulating: SimMode | null;
  fixed: boolean;
  showingOriginal: boolean;
  report: Report | null;
  rules: number;
}

export type Msg =
  | { kind: 'SIMULATE'; mode: SimMode | null; severity: number }
  | { kind: 'TUNE'; hue: number; saturation: number }
  | { kind: 'ANALYSE'; profile: Profile }
  | { kind: 'FIX'; profile: Profile }
  | { kind: 'TOGGLE_ORIGINAL'; showOriginal: boolean }
  | { kind: 'SET_RULE'; from: string; to: string | null; profile: Profile }
  | { kind: 'CLEAR_RULES'; profile: Profile }
  | { kind: 'START_CIRCLE'; profile: Profile }
  | { kind: 'RESET' }
  | { kind: 'GET_STATE' };

export const DEFAULT_PROFILE: Profile = { type: 'deutan', severity: 1, hue: 0, saturation: 1 };

export const BUILT_IN_PRESETS: Preset[] = [
  { name: 'Deuteranopia (strong)', type: 'deutan', severity: 1, hue: 0, saturation: 1 },
  { name: 'Deuteranomaly (mild)', type: 'deutan', severity: 0.5, hue: 0, saturation: 1 },
  { name: 'Protanopia (strong)', type: 'protan', severity: 1, hue: 0, saturation: 1 },
  { name: 'Protanomaly (mild)', type: 'protan', severity: 0.5, hue: 0, saturation: 1 },
  { name: 'Tritanopia', type: 'tritan', severity: 1, hue: 0, saturation: 1 },
  { name: 'Monochrome', type: 'achroma', severity: 1, hue: 0, saturation: 1 },
];
