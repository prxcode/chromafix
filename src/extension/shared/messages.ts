import type { SimMode } from '../../core/types';

export interface Profile {
  type: SimMode;
  severity: number;
  // manual tuning: hue rotation in degrees, saturation multiplier
  hue: number;
  saturation: number;
  // add shapes, icons and labels on top of the colour fix
  cues: boolean;
  // web page theme: keep as is, or force dark / light
  pageTheme: PageTheme;
}

export type PageTheme = 'original' | 'dark' | 'light';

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
  cues: number;
  ms: number;
  detail: SetReport[];
}

export interface PageState {
  simulating: SimMode | null;
  fixed: boolean;
  showingOriginal: boolean;
  report: Report | null;
  rules: number;
  naming: boolean;
  audit: Audit | null;
  preview: PreviewResult | null;
}

export type Msg =
  | { kind: 'SIMULATE'; mode: SimMode | null; severity: number }
  | { kind: 'TUNE'; hue: number; saturation: number }
  | { kind: 'PAGE_THEME'; mode: PageTheme }
  | { kind: 'ANALYSE'; profile: Profile }
  | { kind: 'FIX'; profile: Profile }
  | { kind: 'TOGGLE_ORIGINAL'; showOriginal: boolean }
  | { kind: 'SET_RULE'; from: string; to: string | null; profile: Profile }
  | { kind: 'CLEAR_RULES'; profile: Profile }
  | { kind: 'START_CIRCLE'; profile: Profile }
  | { kind: 'NAME_MODE'; on: boolean }
  | { kind: 'AUDIT' }
  | { kind: 'HIGHLIGHT'; on: boolean }
  | { kind: 'PREVIEW_CSS'; css: string | null; issueId: string }
  | { kind: 'RESET' }
  | { kind: 'GET_STATE' };

export const DEFAULT_PROFILE: Profile = { type: 'deutan', severity: 1, hue: 0, saturation: 1, cues: true, pageTheme: 'original' };

export const BUILT_IN_PRESETS: Preset[] = [
  { name: 'Deuteranopia (strong)', type: 'deutan', severity: 1, hue: 0, saturation: 1, cues: true, pageTheme: 'original' },
  { name: 'Deuteranomaly (mild)', type: 'deutan', severity: 0.5, hue: 0, saturation: 1, cues: true, pageTheme: 'original' },
  { name: 'Protanopia (strong)', type: 'protan', severity: 1, hue: 0, saturation: 1, cues: true, pageTheme: 'original' },
  { name: 'Protanomaly (mild)', type: 'protan', severity: 0.5, hue: 0, saturation: 1, cues: true, pageTheme: 'original' },
  { name: 'Tritanopia', type: 'tritan', severity: 1, hue: 0, saturation: 1, cues: true, pageTheme: 'original' },
  { name: 'Monochrome', type: 'achroma', severity: 1, hue: 0, saturation: 1, cues: true, pageTheme: 'original' },
];

export interface Issue {
  id: string;
  // wcag success criterion, e.g. 1.4.1
  sc: string;
  title: string;
  detail: string;
  elements: number;
  colours: string[];
  suggested: string[];
  css: string;
  snippet: string;
}

export interface Audit {
  issues: Issue[];
  counts: Record<string, number>;
  css: string;
  markdown: string;
  ms: number;
}

export interface PreviewResult {
  issueId: string;
  pass: boolean;
  worstBefore: number;
  worstAfter: number;
  contrastOk: boolean;
  notes: string[];
}
