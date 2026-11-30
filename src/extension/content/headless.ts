import { scanPage } from './scan';

declare global {
  interface Window {
    chromafixHeadless?: { scan: () => unknown };
  }
}

// same scanner as the extension, exposed for playwright (benchmark + tests)
window.chromafixHeadless = {
  scan: () =>
    scanPage().map((s) => ({
      id: s.id,
      kind: s.kind,
      colours: s.colours.map((c) => ({ hex: c.hex, uses: c.uses.length, pinned: c.pinned, against: c.against })),
    })),
};
