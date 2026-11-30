// srgb channels 0..255
export type RGB = [number, number, number];
export type Lab = [number, number, number];
export type LCh = [number, number, number];

export type CvdType = 'protan' | 'deutan' | 'tritan';
export type SimMode = CvdType | 'achroma';

export type SetKind = 'svg-chart' | 'legend' | 'chips' | 'link' | 'circled';

export interface MustDifferSet {
  id: string;
  kind: SetKind;
  colours: RGB[];
  background?: RGB;
}

export interface PairScore {
  a: number;
  b: number;
  dE: number;
}

export interface SetScore {
  pairs: PairScore[];
  confusable: PairScore[];
  worst: number;
}

export interface Vision {
  types: SimMode[];
  severity: number;
}
