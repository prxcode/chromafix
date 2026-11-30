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

## Phase 2c: Two modes (done)
- [x] Chart cues: dashes, hatching, direct end-of-line labels from the legend
- [x] Status icons on dots and chips (✓ ✕ ! i by hue meaning)
- [x] Form fields with colour-only error/success states: icon, word, dashed border
- [x] Name colours on hover + eyedropper for any pixel
- [x] Page theme: dark / light for web pages
- [x] Dev Mode: WCAG 1.4.1 / 1.4.3 / 1.4.11 audit, numbered highlights, CSS patch, Markdown report
- [x] Live patch verifier (rejects weak patches)
- [x] AI patches: bring your own model (Ollama / OpenAI-compatible / Gemini), verify-and-retry loop
- [x] CLI audit for CI and PR previews
- [x] Metro, trading and sign-up demo pages; labelled trap benchmark (precision/recall)

## Phase 2d: Polish (done)
- [x] Popup redesign: cards, switches, one primary action, focus rings
- [x] Popup theme follows the page theme (manual toggle removed)
- [x] Circle to fix works on large real pages and coloured text, icons, borders
- [x] Name colours reads real pixels in photos and video
- [x] AI provider presets; Connect lists models for the key and picks one
- [x] Version 1.0.0

## Phase 3: Evidence + story (03:00 → 06:00)
- [x] Final benchmark run; paste numbers into README (CS)
- [x] Page-level benchmark via Playwright on demo pages (CS, if time)
- [x] Screenshots + before/after GIF → `docs/assets/` (FE)
- [ ] Deck → `pitch/chromafix-deck.pdf` (PP)
- [ ] Record a full backup demo video, kept on the presenter's laptop (not committed if large) (PP)
- [ ] Optional: 2 or 3 colour-blind classmates do the legend-matching check (PP)

## Phase 4: Submit (06:00 → 07:45)
- [ ] README: fill every _TBD_ (team, libraries + licences, results, licence)
- [x] Grep the repo for secrets, `.env`, stray personal notes
- [ ] Clean clone on another laptop → install → build → load unpacked → works (**by 07:30**)
- [ ] Final push **by 07:45**; confirm organisers can see the repo
- [ ] Rehearse the pitch twice with a timer (5:00 hard)
