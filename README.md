# ChromaFix

> Filters show you what a page looks like. ChromaFix fixes what you can't tell apart.

**Accessibility & inclusive tech** · v1.0.0

ChromaFix is a Chrome extension with two modes:

- **For colour-blind people:** it finds information carried by colour alone on live web pages (chart series, legends, status dots, form errors, links), recolours only the colours that *you* can't tell apart, and adds the shapes, icons and labels that colour was standing in for.
- **For developers (Dev Mode and CLI):** it audits a page against WCAG colour rules for protan, deutan and tritan vision and hands back a CSS patch that has already been verified on the live page.

| What a deutan viewer sees: before | After ChromaFix |
| --- | --- |
| ![Before: Library and Labs lines look the same, Online and Offline chips look the same](docs/assets/deutan-before.png) | ![After: every line and chip is distinct](docs/assets/deutan-after.png) |

*Both screenshots use the deutan simulation, so they show the page the way a person with deuteranopia sees it.*

---

## 1. The problem

- About **1 in 20 people** have a colour vision deficiency (CVD). Red-green CVD affects roughly **8% of men** and **0.4% of women** of European descent. <!-- verify each figure against sources before final -->
- Dashboards, charts and web apps routinely encode meaning **only in hue**: a red vs green status chip, five chart series in five colours, a link that's only a different colour from the text.
- Existing tools either **simulate** CVD (useful for designers, no help to the user) or apply **one global colour filter**. A global filter doesn't know *which* colours must stay different, so it often fixes one pair and merges another.

**Who is affected:** people with CVD who need to read charts, status indicators and interfaces at work and in study, without asking someone else what the colours mean.

**Why this is a need, not a nice-to-have.** When a chart or a status chip carries meaning only in colour, a colour-blind reader doesn't get a worse version of the information; they get none of it. That's why WCAG 2.x success criterion 1.4.1 *Use of Color* sits at **Level A**, the minimum conformance level, and why laws such as the European Accessibility Act (in force since June 2025) point to WCAG. Many sites still fail it, and users can't wait for every site to be fixed. The same fix also helps in situations that affect everyone: washed-out projectors, screens in sunlight, greyscale printouts and ageing eyes.

## 2. The solution and its architecture

ChromaFix reads the page, works out which colours have to stay distinguishable from each other, scores how confusable they are for the user's type and severity of CVD, and rewrites **only the sets that fail**.

```mermaid
flowchart LR
  A[Page DOM] --> B[Collect coloured elements]
  B --> C[Group must-differ sets]
  C --> D[Simulate CVD<br/>Machado 2009]
  D --> E[Score pairs<br/>CIEDE2000]
  E -- below threshold --> F[Optimise palette<br/>simulated annealing]
  F --> G[Inject overrides<br/>fully revertible]
  F -- no palette works --> H[Redundant cues<br/>patterns / dashes / underline]
```

| Part | Location | Role |
| --- | --- | --- |
| Colour-science core | `src/core/` | Pure TypeScript: conversions, simulation, scoring, optimiser. Shared by the extension, tests and benchmark |
| Content script | `src/extension/content/` | Scans the DOM, groups must-differ sets, injects and reverts overrides, circle-to-fix overlay, tuning, auto-fix on load |
| Popup | `src/extension/popup/` | Vision profile, page theme, presets, Simulate, Fix, before/after, score card, colour locking, Dev Mode |
| Service worker | `src/extension/background/` | Keyboard shortcuts, default profile |
| Shared | `src/extension/shared/` | Message types, storage (profile, presets, per-site memory), share codes |
| Benchmark | `benchmark/` | Runs the same core on a fixed corpus against two baselines |

Everything runs locally in the browser. No backend, no accounts, no API keys, and no page content leaves the machine. The one exception is optional: in Dev Mode, a developer can connect their own model to generate code patches (see section 3).

### Features

**Mode 1: for colour-blind people**

| Feature | What it does |
| --- | --- |
| **Fix colours** | Finds every group of colours that must stay different and recolours only the ones that clash for *your* vision. Everything else stays as designed. |
| **Shapes, icons and labels** | On by default. Charts get dash styles, hatching and **direct labels** at the end of each line; status dots and chips get ✓ ✕ ! icons; form fields whose error or success is shown only by border colour get "✕ Error" / "✓ OK" and a dashed border; colour-only links are underlined. |
| **Your vision profile** | Protan, deutan, tritan or monochrome, with a severity slider (mild to strong). |
| **Name colours** | Hover anything to read its colour in plain English ("Crimson · vivid red"). Photos, video and heatmaps are read from the real pixel under the pointer (a screenshot of the visible tab, taken only while naming is on); click for the system eyedropper (`Alt+Shift+N`). |
| **Page theme** | Make any site dark or light, or pick **Auto** (the default) to match your system setting and switch live when it changes. Hues are kept, photos and video are left as they are, and it combines with the fix. |
| **Simulate / Show original** | See the page as your profile sees it; flip between original and fixed. |
| **Circle to fix** | Draw around anything still confusing, including coloured text, icons and borders (`Alt+Shift+C`). Those colours become one group, get re-solved and are saved for the site. |
| **Lock a colour** | Click any fixed colour in the score card and pick your own. It is pinned and the optimiser re-solves the rest around it. |
| **Tune colours** | Manual hue shift and saturation sliders. |
| **Presets and sharing** | Six built-in presets; save your own; copy a `CHROMAFIX-…` share code that someone else imports in one paste. |
| **Remember this site** | Locked and circled colours are stored per site. **Always fix** asks permission for that one site and fixes it on every load. |
| **Shortcuts** | `Alt+Shift+F` fix or undo, `Alt+Shift+C` circle, `Alt+Shift+N` name colours. The popup follows the page theme (Original and Auto follow your system setting). |

**Mode 2: for developers**

| Feature | What it does |
| --- | --- |
| **Dev Mode audit** | One toggle in the popup. Checks the page as shipped against WCAG 1.4.1 *Use of Color* (confusable chart and status colours, colour-only form states and links), 1.4.3 text contrast and 1.4.11 graphics contrast, for all three vision types at once. Issues are numbered on the page. |
| **Verified CSS patch** | Every issue comes with a patch (colours from the optimiser, contrast fixes, underlines). **Preview fix** applies it to the live page and re-measures before you copy it. Copy one fix, the whole patch, or a Markdown report for a ticket. |
| **AI code patches (optional)** | Bring your own model, with one-click presets for Google Gemini, NVIDIA build (Nemotron), Groq, OpenRouter, a local Ollama model (works offline) or any OpenAI-compatible server. Press **Connect** and ChromaFix asks the provider which models your key can use and picks one (for Gemini, the newest stable Flash). The model writes the patch; ChromaFix applies it to the live page and re-measures. A failing patch is sent back once with the reasons, and is labelled "do not ship" if it still fails. |
| **CLI for CI** | `npm run audit -- <url>` runs the same audit headless on any URL or PR preview, writes the report and CSS patch, and exits non-zero when issues are found. |

| Charts and forms, as a deutan viewer sees them after Fix | Developer audit |
| --- | --- |
| ![Metro map with dashed green line and direct labels](docs/assets/metro-cues.png) | ![Audit outlines numbered by WCAG criterion](docs/assets/dev-audit.png) |
| ![Form fields with Error and OK labels](docs/assets/form-cues.png) | ![Popup in Dev Mode](docs/assets/popup-dev.png) |

| Name colours | Page theme: dark | Popup |
| --- | --- | --- |
| ![Tooltip reading Crimson, vivid red](docs/assets/name-colours.png) | ![Dashboard in dark theme with fix](docs/assets/page-dark.png) | ![Popup with vision, cues and page theme](docs/assets/popup-light.png) |

**Privacy.** ChromaFix runs only when you click it or press a shortcut (`activeTab`). Always-fix asks for one site at a time. Settings sync through your browser account. AI patches are off unless a developer sets up a model; then only the HTML of the one component they click is sent, and keys are stored in that browser only.

## 3. AI / data component

### What it does
1. **Simulate.** Each colour is passed through the Machado, Oliveira & Fernandes (2009) CVD model for protan, deutan or tritan at a severity from 0 to 1. This is the same model Chrome DevTools uses.
2. **Detect.** Colours shown together in one chart, legend or component form a *must-differ set*. Every pair is converted to CIELAB and scored with **CIEDE2000**. Pairs below threshold `T` are flagged as confusable.
3. **Recommend.** For flagged sets only, a seeded **simulated-annealing** search finds replacement colours that **maximise the worst-case perceived distance**, subject to a fidelity budget `δ` (stay close to the original design) and a minimum contrast against the background:

   max over c′ of  min over i<j  ΔE00( S(c′ᵢ), S(c′ⱼ) )   subject to   ΔE00(cᵢ, c′ᵢ) ≤ δ

   Separation stops being rewarded at 1.5 × `T`, so the search moves colours only as far as needed. Only colours that are part of a confusable pair are allowed to move; everything else on the page is pinned.

4. **Add what colour was standing in for.** Charts get dashes, hatching and direct labels taken from their own legend; status colours are mapped to meaning by hue (green → ✓, red → ✕, amber → !) and get icons; form fields whose state is only a border colour get an icon and a word. With cues switched off, patterns are still added wherever no palette clears `T`.
5. **Audit and verify (Dev Mode).** The same detector checks all three vision types plus WCAG contrast, and every suggested patch, deterministic or AI-written, is applied to the live page and re-scored before it is shown. The AI never gets the last word: the colour maths does.

### Why this approach
- A page-wide filter has no notion of which colours must differ. The decision of *what* to change and *to what* is the product, and this component makes it.
- No model is trained, on purpose: there is no labelled dataset for this task, and a perceptual model + optimiser is **inspectable, deterministic and testable**. Every number on the score card can be traced back to a formula.
- The optional language model is used only where it is good (writing code in a developer's style) and is never trusted unchecked: ChromaFix's own scorer has the final say.

### How we tested it
| Test | Method | Result |
| --- | --- | --- |
| CIEDE2000 correctness | 11 reference pairs from Sharma, Wu & Dalal (2005), incl. the hue-wrap and low-chroma edge cases | All match to 4 decimals |
| Simulation correctness | Machado Table 1 transcribed and checked (rows sum to 1, greys stay grey, exact rows at 0.1 steps, interpolation between) | Pass |
| Optimiser properties | Fixes red/green; stays within `δ`; never lowers the worst case (all 4 vision types); deterministic; pinned colours never move; contrast floor kept; leaves the CVD-safe Okabe-Ito palette untouched | Pass |
| Extension end-to-end | Real extension in Chromium via Playwright on all 6 demo pages, driven through the real popup buttons: fix with cues, lock a colour, mouse-drawn circle, tuning, page theme, hover naming (including photo pixels), auto-fix on reload, Dev Mode audit with highlights | Pass, 17–50 ms per fix |
| Real website | Circle to fix on apple.com (2,000+ elements): finds the circled colours and correctly reports they are already distinct | Pass |
| Patch verifier | All 6 deterministic patches on the dashboard verify on the live page; a deliberately weak patch is rejected | Pass |
| AI patch loop | Mock model returns a weak patch, then a good one: the first is rejected on the page, reasons are sent back, the second is verified | Pass |
| Trap detection | 19 hand-labelled components (14 traps, 5 accessible controls) on the demo pages | **14/14 found, 0 false positives** ([detection.md](benchmark/results/detection.md)) |
| Palette benchmark | 47 must-differ sets (34 from published chart-library and UI-kit palettes, 13 scanned live from the demo pages), 203 colours, 3 CVD types; **no change** vs **global daltonization** vs **ChromaFix** | below |

`npm test` runs 64 unit tests (colour maths, optimiser, colour names, status meaning, contrast suggestions, share codes, per-site memory, AI response parsing, model picking).

**Benchmark results**, full severity (`npm run bench` → [benchmark/results/summary.md](benchmark/results/summary.md)):

| Vision | Method | Confusable pairs | Sets still failing | Colours unchanged | Mean shift of changed colours (ΔE00) |
| --- | --- | --- | --- | --- | --- |
| Deutan | No change | 75 | 34 / 47 | 100% | – |
| | Global daltonization | 30 | 12 / 47 | 6% | 13.3 |
| | **ChromaFix** | **0** | **0 / 47** | **44%** | **9.4** |
| Protan | No change | 49 | 24 / 47 | 100% | – |
| | Global daltonization | 24 | 10 / 47 | 6% | 17.2 |
| | **ChromaFix** | **0** | **0 / 47** | **62%** | **10.1** |
| Tritan | No change | 18 | 9 / 47 | 100% | – |
| | Global daltonization | 25 *(worse)* | 14 / 47 | 3% | 10.8 |
| | **ChromaFix** | **0** | **0 / 47** | **86%** | 12.8 |

What this shows: a global filter changes almost every colour and still leaves sets broken (for tritan it creates new collisions). ChromaFix clears every set while leaving roughly half or more of all colours untouched. Optimising takes 7 to 14 ms per set on a laptop.

**Parameters.** Confusable threshold `T` = ΔE00 10 and fidelity budget `δ` = ΔE00 30. With `T` = 10, the Okabe-Ito palette (designed to be CVD-safe) scores 0 confusable pairs for all three types, while common defaults such as d3 Category10 and Tableau 10 fail, which matches published guidance on those palettes.

**Honest caveats.** On 9 to 10 colour palettes ChromaFix has to move most colours (mean shift 12 to 19 ΔE00), and some only just clear the threshold (Plotly default: worst case 10.3). The benchmark corpus is small and was built by me (see section 4). The detection pages and labels were made by me too, so 100% there means "catches the patterns we designed for", not "catches everything on the web". It measures separation under a simulation model; it is not a study with colour-blind people.

## Install

No build step needed. Works in Chrome, Edge, Brave and other Chromium browsers.

1. Download `chromafix-vX.Y.Z.zip` from the [latest release](https://github.com/prxcode/chromafix/releases/latest) and unzip it into a folder you will keep (for example `Documents/chromafix`).
2. Open `chrome://extensions` and switch on **Developer mode** (top right).
3. Click **Load unpacked** and select the unzipped folder.

**Updating.** ChromaFix checks GitHub once a day. When a new version is out, its icon shows a **NEW** badge and the popup links to the release. Unzip the new version over the same folder, then press **Reload** on ChromaFix in `chrome://extensions`. Your settings are kept.

> Chrome only auto-updates extensions installed from the Chrome Web Store; it blocks other `.crx` installs. Once ChromaFix is on the store, installing from there gives silent automatic updates.

## Releasing (maintainers)

1. Bump `version` in `package.json` (the manifest version is stamped from it at build time).
2. Commit, then tag and push: `git tag v1.1.0 && git push origin main v1.1.0`.
3. The `release` workflow tests, builds `chromafix-v1.1.0.zip` and attaches it to a GitHub Release.
4. If the repository secrets `CWS_EXTENSION_ID`, `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET` and `CWS_REFRESH_TOKEN` are set, it also uploads and publishes the zip to the Chrome Web Store.

`npm run package` builds the same zip locally into `release/`.

## Run it from source

**Prerequisites:** Node.js 22+, Google Chrome (or any Chromium browser).

```bash
git clone https://github.com/prxcode/chromafix.git
cd chromafix
npm install
npm run build        # bundles the extension into dist/
npm run demo         # serves the demo pages at http://localhost:5173
```

1. Open `chrome://extensions` and switch on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open `http://localhost:5173` (or any real dashboard), click the ChromaFix icon, choose your colour vision type and severity, then press **Fix colours**.
4. Tick **Simulate** to see the page as that vision type sees it, and **Show original** to compare.

```bash
npm test                         # unit tests
npx playwright install chromium  # once, for benchmarks and the CLI
npm run bench                    # palette benchmark + trap detection → benchmark/results/
npm run audit -- http://localhost:5173/trading.html --out report.md --css patch.css
```

**Dev Mode:** click **Dev** in the popup header, then **Run audit**. For AI patches, open *AI code patches*, pick a provider, paste your key (none for Ollama) and press **Connect**: ChromaFix lists the models your key can use and picks one. Then press **AI patch** on any issue. A Google AI Studio key works for every Gemini model; for a local model, install Ollama and run `ollama pull qwen2.5-coder:7b`.

**Troubleshooting**

- After `npm run build`, click **Reload** on ChromaFix in `chrome://extensions`, or Chrome keeps the old version.
- Pages opened as `file://` need *Allow access to file URLs* in the extension's details; `npm run demo` avoids this.
- Name colours reads photo pixels only when started from the popup or `Alt+Shift+N` (Chrome grants screenshot access on that click).
- Browser pages (`chrome://`, the Web Store) cannot be changed by any extension.

## Repository structure

```
src/core/          colour science: color/, simulate/, score/, optimise/
src/extension/     background/, content/ (scan, fix, cues, audit, namer, circle), popup/ (incl. dev mode), shared/
cli/               audit command for CI and PR previews
public/            manifest.json, icons/
tests/             core/ and ext/ unit tests
benchmark/         corpus/, results/, palette and detection runners
demo/pages/        offline demo pages
docs/assets/       screenshots and diagrams
```

## 4. Datasets, models, libraries and APIs

| Name | Used for | Licence / credit |
| --- | --- | --- |
| Machado, Oliveira & Fernandes (2009), *A Physiologically-based Model for Simulation of Color Vision Deficiency*, IEEE TVCG | CVD simulation matrices | Academic publication, cited |
| Sharma, Wu & Dalal (2005), *The CIEDE2000 Color-Difference Formula* | ΔE00 test data | Academic publication, cited |
| Fidaner, Lin & Ozguven, *Analysis of Color Blindness* (daltonization) | Global baseline in the benchmark | Cited |
| Benchmark palettes | Default palettes of d3, Tableau, Chart.js, Google Charts, Excel, Plotly, ggplot2, ColorBrewer, seaborn; status colours of Bootstrap, Material, GitHub Primer; Okabe-Ito and viridis as CVD-safe controls | Hex values only, with source URL and licence per entry in [benchmark/corpus/palettes/](benchmark/corpus/palettes/) |
| CSS named colours | Colour names in the hover tool (nearest by CIEDE2000) | W3C CSS Color Module Level 4 |
| Demo pages | Written for this project, including a made-up metro map and market chart | Same as repo |
| Optional model APIs | Dev Mode AI patches only, with the developer's own key or local model: Google Gemini API, or any OpenAI-compatible server (e.g. Ollama) | Provider's terms; off by default |

**Libraries (development only, nothing is bundled from third parties):** TypeScript (Apache-2.0), esbuild (MIT), Vitest (MIT), tsx (MIT), Playwright (Apache-2.0). All colour maths (conversions, CIEDE2000, simulation, optimiser) is written from the papers above.

No datasets with personal data are used. The user-facing extension makes no network requests; the only optional network use is the developer-configured model in Dev Mode.

## Author

Built and maintained by [@prxcode](https://github.com/prxcode).

## Limitations

- Simulation approximates real colour vision; severity varies from person to person.
- Canvas-rendered charts (and images) are not recoloured: their pixels have no per-series elements to change.
- Content inside shadow DOM or cross-origin iframes is not scanned yet.
- Page theme flips brightness with a CSS filter (like other dark-mode tools); sites with their own dark mode look better using that.
- AI patches need a developer-provided model; quality depends on it, which is why every patch is verified and failing ones are labelled.
- Charts that redraw after Fix (live data, hover redraws) need Fix pressed again; always-fix sites re-run once 1.5 s after load to catch late-drawn charts.
- Grouping which colours "belong together" is heuristic (nearest shared container, plus merging groups that share a palette, such as a chart and its legend).
- Not clinically validated. Any user feedback reported is a small, directional sample.

## What's next

Canvas chart support, a GitHub Action around the CLI, Firefox, and a study with colour-blind users.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE) © 2026 prxcode.

The source is public: you can use, study, modify and share ChromaFix for personal, educational, research and non-profit purposes. **Commercial use, including selling it or bundling it into a paid product, is not allowed** without written permission. For a commercial licence, open an issue or contact [@prxcode](https://github.com/prxcode).
