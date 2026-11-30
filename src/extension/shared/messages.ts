import type { SimMode } from '../../core/types';

export interface Profile {
  type: SimMode;
  severity: number;
}

export interface SetReport {
  kind: string;
  before: string[];
  after: string[];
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
}

export type Msg =
  | { kind: 'SIMULATE'; mode: SimMode | null; severity: number }
  | { kind: 'ANALYSE'; profile: Profile }
  | { kind: 'FIX'; profile: Profile }
  | { kind: 'TOGGLE_ORIGINAL'; showOriginal: boolean }
  | { kind: 'RESET' }
  | { kind: 'GET_STATE' };

export const DEFAULT_PROFILE: Profile = { type: 'deutan', severity: 1 };
