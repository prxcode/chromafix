# TODO

**Deadline: Dec 1, 08:00. Last push by 07:45.** Feature freeze at 03:00.

Owners: **FE** = extension front end · **PA** = page analysis · **CS** = colour science + benchmark · **PP** = pitch + polish

## Phase 0: Setup (now → 21:30)
- [ ] Invite organisers to `prxcode/hah26-disqualified` (PP)
- [x] `git init`, first commit, push (PP)
- [x] `package.json`, TypeScript, esbuild, Vitest scripts: `build`, `test`, `bench` (CS)
- [x] `public/manifest.json` (MV3: `activeTab`, `scripting`, `storage`) + placeholder icons; loads unpacked (FE)
- [x] Build 3 or 4 demo pages in `demo/pages/`: multi-series SVG chart, red/amber/green status chips, colour-only links, legend (PP)
- [x] Start corpus: `benchmark/corpus/palettes/*.json` (library defaults + real dashboards, source URL per entry) (PP)

## Phase 1: Core + detection (21:30 → 00:30)
- [x] `core/color`: sRGB ⇄ linear ⇄ XYZ ⇄ Lab/LCh, contrast ratio (CS)
- [x] `core/color`: ΔE00 + tests against Sharma pairs (CS)
- [x] `core/simulate`: Machado table + interpolation + tests (CS)
- [x] `core/score`: `scoreSet` → confusable pairs + worst (CS)
- [x] `content/filter`: simulation preset via `feColorMatrix`, severity slider live (FE)
- [x] Popup UI: type, severity, Simulate, Fix buttons (FE)
- [x] `content/scan`: collect chromatic SVG fills/strokes, backgrounds, colour-only links (PA)
- [x] `content/scan`: group into must-differ sets (PA)

**Gate 1 (00:30):** on every demo page, the popup lists the confusable pairs correctly. If not, cut chips/links and keep SVG charts only.

## Phase 2: Fix + benchmark (00:30 → 03:00)
- [x] `core/optimise`: seeded annealing, budget + contrast + gamut penalties, property tests (CS)
- [x] `content/inject`: apply + full revert (WeakMap originals) (PA)
- [x] Before/after toggle + score card (pairs, worst ΔE00, changed, ms) (FE)
- [x] `benchmark/run.ts`: palettes × {none, daltonize, ChromaFix} → `results.csv` + `summary.md` (CS)
- [x] Pick `T` and `δ` from the first run → record in DECISIONS (CS)
- [x] _Stretch:_ circle to fix (FE + PA)
- [x] _Stretch:_ fallback patterns/dashes for 9+ series (PA)
- [x] _Stretch:_ per-site memory (PA)

**Gate 2 (03:00): FEATURE FREEZE.** Whatever works now is the product.

## Phase 2b: Extra features (done)
- [x] Light, dark and system theme for the popup
- [x] Manual hue and saturation tuning
- [x] Lock a colour by hand; optimiser re-solves the rest
- [x] Saved presets, six built-ins, share codes (export and import)
- [x] Always fix this site (per-site permission, auto-run on load)
- [x] Keyboard shortcuts: Alt+Shift+F fix/undo, Alt+Shift+C circle

## Phase 3: Evidence + story (03:00 → 06:00)
- [x] Final benchmark run; paste numbers into README (CS)
- [x] Page-level benchmark via Playwright on demo pages (CS, if time)
- [x] Screenshots + before/after GIF → `docs/assets/` (FE)
- [ ] Deck → `pitch/chromafix-deck.pdf` (PP)
- [ ] Record a full backup demo video, kept on the presenter's laptop (not committed if large) (PP)
- [ ] Optional: 2 or 3 colour-blind classmates do the legend-matching check (PP)

## Phase 4: Submit (06:00 → 07:45)
- [ ] README: fill every _TBD_ (team, libraries + licences, results, licence)
- [ ] Grep the repo for secrets, `.env`, stray personal notes
- [ ] Clean clone on another laptop → install → build → load unpacked → works (**by 07:30**)
- [ ] Final push **by 07:45**; confirm organisers can see the repo
- [ ] Rehearse the pitch twice with a timer (5:00 hard)
