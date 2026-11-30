import type { Vision } from '../../core/types';
import { scanFormTraps, scanPage } from './scan';
import { planFix } from './fix';
import { clearPlan } from './inject';
import { setSimulation } from './filter';
import { issueElements, previewCss, runAudit } from './audit';

declare global {
  interface Window {
    chromafixHeadless?: {
      scan: () => unknown;
      fix: (vision: Vision) => unknown;
      reset: () => void;
      simulate: (mode: Vision['types'][number] | null, severity: number) => void;
      detect: () => unknown;
      audit: () => unknown;
      preview: (css: string | null, id: string) => unknown;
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
    const out = planFix(scanPage(), vision, { cues: true, formTraps: scanFormTraps() });
    return { ...out, ms: performance.now() - t0 };
  },
  reset: () => clearPlan(),
  simulate: (mode, severity) => setSimulation(mode, severity),
  // colour-only traps (wcag 1.4.1) mapped to the labelled component they sit in
  detect: () => {
    const audit = runAudit();
    return audit.issues
      .filter((i) => i.sc === '1.4.1')
      .map((i) => ({
        id: i.id,
        title: i.title,
        cases: [...new Set(issueElements(i.id).map((el) => el.closest('[data-case]')?.getAttribute('data-case')).filter(Boolean))],
      }));
  },
  audit: () => runAudit(),
  preview: (css, id) => previewCss(css, id),
};
