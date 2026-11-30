# ChromaFix

> Filters show you what a page looks like. ChromaFix fixes what you can't tell apart.

**Hack After Hours 2026** · ACM-W, BITS Pilani Dubai Campus · **Track: Accessibility & Inclusive Tech**

ChromaFix is a Chrome extension that finds information carried by colour alone on live web pages (chart series, legends, status chips, links) and recolours only the colours that a colour-blind viewer can't tell apart, keeping the rest of the page's design unchanged.

<!-- TODO: hero GIF of before/after → docs/assets/demo.gif -->

---

## 1. The problem

- About **1 in 20 people** have a colour vision deficiency (CVD). Red-green CVD affects roughly **8% of men** and **0.4% of women** of European descent. <!-- verify each figure against sources before final -->
- Dashboards, charts and web apps routinely encode meaning **only in hue**: a red vs green status chip, five chart series in five colours, a link that's only a different colour from the text.
- Existing tools either **simulate** CVD (useful for designers, no help to the user) or apply **one global colour filter**. A global filter doesn't know *which* colours must stay different, so it often fixes one pair and merges another.

**Who is affected:** people with CVD who need to read charts, status indicators and interfaces at work and in study, without asking someone else what the colours mean.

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
| Content script | `src/extension/content/` | Scans the DOM, groups must-differ sets, injects and reverts overrides |
| Popup | `src/extension/popup/` | Type and severity, Simulate, Fix, before/after, score card |
| Service worker | `src/extension/background/` | Seeds the saved vision profile |
| Benchmark | `benchmark/` | Runs the same core on a fixed corpus against two baselines |

Everything runs locally in the browser. No backend, no accounts, no API keys, and no page content leaves the machine.

## 3. AI / data component

### What it does
1. **Simulate.** Each colour is passed through the Machado, Oliveira & Fernandes (2009) CVD model for protan, deutan or tritan at a severity from 0 to 1. This is the same model Chrome DevTools uses.
2. **Detect.** Colours shown together in one chart, legend or component form a *must-differ set*. Every pair is converted to CIELAB and scored with **CIEDE2000**. Pairs below threshold `T` are flagged as confusable.
3. **Recommend.** For flagged sets only, a seeded **simulated-annealing** search finds replacement colours that **maximise the worst-case perceived distance**, subject to a fidelity budget `δ` (stay close to the original design) and a minimum contrast against the background:

   max over c′ of  min over i<j  ΔE00( S(c′ᵢ), S(c′ⱼ) )   subject to   ΔE00(cᵢ, c′ᵢ) ≤ δ

   Separation stops being rewarded at 1.5 × `T`, so the search moves colours only as far as needed. Only colours that are part of a confusable pair are allowed to move; everything else on the page is pinned.

4. **Fall back.** If no palette clears `T`, it adds redundant cues: hatch patterns on fills, dash styles on lines, and matching patterns on legend swatches. Links that differ from body text by colour alone are always underlined (WCAG 1.4.1).

### Why this approach
- A page-wide filter has no notion of which colours must differ. The decision of *what* to change and *to what* is the product, and this component makes it.
- No model is trained, on purpose: there is no labelled dataset for this task, and a perceptual model + optimiser is **inspectable, deterministic and testable**. Every number on the score card can be traced back to a formula.

### How we tested it
| Test | Method | Result |
| --- | --- | --- |
| CIEDE2000 correctness | 11 reference pairs from Sharma, Wu & Dalal (2005), incl. the hue-wrap and low-chroma edge cases | All match to 4 decimals |
| Simulation correctness | Machado Table 1 transcribed and checked (rows sum to 1, greys stay grey, exact rows at 0.1 steps, interpolation between) | Pass |
| Optimiser properties | Fixes red/green; stays within `δ`; never lowers the worst case (all 4 vision types); deterministic; pinned colours never move; contrast floor kept; leaves the CVD-safe Okabe-Ito palette untouched | Pass |
| Extension end-to-end | Real extension loaded in Chromium via Playwright: analyse → simulate → fix → show original → fix again on a demo page | Pass, 49 ms per page |
| Benchmark | 42 must-differ sets (34 from published chart-library and UI-kit palettes, 8 scanned live from the demo pages), 193 colours, 3 CVD types; **no change** vs **global daltonization** vs **ChromaFix** | below |

`npm test` runs 34 unit tests.

**Benchmark results**, full severity (`npm run bench` → [benchmark/results/summary.md](benchmark/results/summary.md)):

| Vision | Method | Confusable pairs | Sets still failing | Colours unchanged | Mean shift of changed colours (ΔE00) |
| --- | --- | --- | --- | --- | --- |
| Deutan | No change | 72 | 31 / 42 | 100% | – |
| | Global daltonization | 30 | 12 / 42 | 7% | 13.3 |
| | **ChromaFix** | **0** | **0 / 42** | **44%** | **9.8** |
| Protan | No change | 49 | 24 / 42 | 100% | – |
| | Global daltonization | 24 | 10 / 42 | 6% | 17.1 |
| | **ChromaFix** | **0** | **0 / 42** | **60%** | **10.1** |
| Tritan | No change | 18 | 9 / 42 | 100% | – |
| | Global daltonization | 25 *(worse)* | 14 / 42 | 4% | 10.7 |
| | **ChromaFix** | **0** | **0 / 42** | **85%** | 12.8 |

What this shows: a global filter changes almost every colour and still leaves sets broken (for tritan it creates new collisions). ChromaFix clears every set while leaving roughly half or more of all colours untouched. Optimising takes 10 to 18 ms per set on a laptop.

**Parameters.** Confusable threshold `T` = ΔE00 10 and fidelity budget `δ` = ΔE00 30. With `T` = 10, the Okabe-Ito palette (designed to be CVD-safe) scores 0 confusable pairs for all three types, while common defaults such as d3 Category10 and Tableau 10 fail, which matches published guidance on those palettes.

**Honest caveats.** On 9 to 10 colour palettes ChromaFix has to move most colours (mean shift 12 to 19 ΔE00), and some only just clear the threshold (Plotly default: worst case 10.3). The benchmark corpus is small and was built by the team (see section 4). It measures separation under a simulation model; it is not a study with colour-blind people.

## Run it

**Prerequisites:** Node.js 20+, Google Chrome (or any Chromium browser).

```bash
git clone https://github.com/prxcode/hah26-disqualified.git
cd hah26-disqualified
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
npx playwright install chromium  # once, for the page benchmark
npm run bench                    # writes benchmark/results/summary.md and results.csv
```

## Repository structure

```
src/core/          colour science: color/, simulate/, score/, optimise/
src/extension/     background/, content/, popup/, shared/
public/            manifest.json, icons/
tests/core/        unit and property tests
benchmark/         corpus/, results/, runner
demo/pages/        offline pages used in the live demo
docs/assets/       screenshots and diagrams
pitch/             pitch deck (PDF)
```

## 4. Datasets, models, libraries and APIs

| Name | Used for | Licence / credit |
| --- | --- | --- |
| Machado, Oliveira & Fernandes (2009), *A Physiologically-based Model for Simulation of Color Vision Deficiency*, IEEE TVCG | CVD simulation matrices | Academic publication, cited |
| Sharma, Wu & Dalal (2005), *The CIEDE2000 Color-Difference Formula* | ΔE00 test data | Academic publication, cited |
| Fidaner, Lin & Ozguven, *Analysis of Color Blindness* (daltonization) | Global baseline in the benchmark | Cited |
| Benchmark palettes | Default palettes of d3, Tableau, Chart.js, Google Charts, Excel, Plotly, ggplot2, ColorBrewer, seaborn; status colours of Bootstrap, Material, GitHub Primer; Okabe-Ito and viridis as CVD-safe controls | Hex values only, with source URL and licence per entry in [benchmark/corpus/palettes/](benchmark/corpus/palettes/) |
| Demo pages | Written by the team for this project | Same as repo |

**Libraries (development only, nothing is bundled from third parties):** TypeScript (Apache-2.0), esbuild (MIT), Vitest (MIT), tsx (MIT), Playwright (Apache-2.0). All colour maths (conversions, CIEDE2000, simulation, optimiser) is written from the papers above.

No datasets with personal data, no pretrained models, and no third-party APIs are used. The extension makes no network requests.

## 5. Team

| Name | Role |
| --- | --- |
| _TBD_ | Extension front end: popup, presets, simulation, before/after toggle |
| _TBD_ | Page analysis: scan, grouping, injection and revert |
| _TBD_ | Colour science: simulation, ΔE00, optimiser, benchmark |
| _TBD_ | Pitch and polish: demo pages, corpus, deck, README |

## Limitations

- Simulation approximates real colour vision; severity varies from person to person.
- Canvas-rendered charts (and images) are not recoloured: their pixels have no per-series elements to change.
- Content inside shadow DOM or cross-origin iframes is not scanned yet.
- Charts that redraw after Fix (live data, hover redraws) need Fix pressed again.
- Grouping which colours "belong together" is heuristic (nearest shared container, plus merging groups that share a palette, such as a chart and its legend).
- Not clinically validated. Any user feedback reported is a small, directional sample.

## What's next

Canvas chart support, Firefox, a developer audit with CSS patch export, and a study with colour-blind users.

## Licence

_TBD_ (e.g. MIT)
