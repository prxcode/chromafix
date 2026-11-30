import type { Vision } from '../../core/types';
import { scanPage } from './scan';
import { planFix } from './fix';
import { clearPlan } from './inject';
import { setSimulation } from './filter';

declare global {
  interface Window {
    chromafixHeadless?: {
      scan: () => unknown;
      fix: (vision: Vision) => unknown;
      reset: () => void;
      simulate: (mode: Vision['types'][number] | null, severity: number) => void;
    };
  }
}

// same code paths as the extension, exposed for playwright (benchmark + tests)
window.chromafixHeadless = {
  scan: () =>
    scanPage().map((s) => ({
      id: s.id,
      kind: s.kind,
      colours: s.colours.map((c) => ({ hex: c.hex, rgb: c.rgb, uses: c.uses.length, pinned: c.pinned, against: c.against })),
    })),
  fix: (vision) => {
    clearPlan();
    const t0 = performance.now();
    const out = planFix(scanPage(), vision);
    return { ...out, ms: performance.now() - t0 };
  },
  reset: () => clearPlan(),
  simulate: (mode, severity) => setSimulation(mode, severity),
};
