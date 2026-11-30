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
  F -- no palette works --> H[Redundant cues<br/>patterns / labels]
  I[Circle to fix] --> C
```

| Part | Location | Role |
| --- | --- | --- |
| Colour-science core | `src/core/` | Pure TypeScript: conversions, simulation, scoring, optimiser. Shared by the extension, tests and benchmark |
| Content script | `src/extension/content/` | Scans the DOM, groups must-differ sets, injects and reverts overrides |
| Popup | `src/extension/popup/` | Type and severity, Simulate, Fix, before/after, score card |
| Service worker | `src/extension/background/` | Per-tab state, saved profile, per-site fixes |
| Benchmark | `benchmark/` | Runs the same core on a fixed corpus against two baselines |

Everything runs locally in the browser. No backend, no accounts, no API keys, and no page content leaves the machine.

## 3. AI / data component

### What it does
1. **Simulate.** Each colour is passed through the Machado, Oliveira & Fernandes (2009) CVD model for protan, deutan or tritan at a severity from 0 to 1. This is the same model Chrome DevTools uses.
2. **Detect.** Colours shown together in one chart, legend or component form a *must-differ set*. Every pair is converted to CIELAB and scored with **CIEDE2000**. Pairs below threshold `T` are flagged as confusable.
3. **Recommend.** For flagged sets only, a seeded **simulated-annealing** search finds replacement colours that **maximise the worst-case perceived distance**, subject to a fidelity budget `δ` (stay close to the original design) and a minimum contrast against the background:

   max over c′ of  min over i<j  ΔE00( S(c′ᵢ), S(c′ⱼ) )   subject to   ΔE00(cᵢ, c′ᵢ) ≤ δ

4. **Fall back.** If no palette clears `T` (e.g. 9+ series), it adds redundant cues: patterns, dash styles or direct labels.

### Why this approach
- A page-wide filter has no notion of which colours must differ. The decision of *what* to change and *to what* is the product, and this component makes it.
- No model is trained, on purpose: there is no labelled dataset for this task, and a perceptual model + optimiser is **inspectable, deterministic and testable**. Every number on the score card can be traced back to a formula.

### How we tested it
| Test | Method | Result |
| --- | --- | --- |
| CIEDE2000 correctness | Sharma, Wu & Dalal (2005) reference pairs | _TBD_ |
| Simulation correctness | Machado published values; cross-check against DevTools emulation | _TBD_ |
| Optimiser properties | Output within `δ`; worst-case distance never decreases; same seed → same output | _TBD_ |
| End-to-end benchmark | Corpus of _N_ colour sets + _M_ pages; **no change** vs **global daltonization** vs **ChromaFix** | see below |

**Benchmark results** (`npm run bench` → `benchmark/results/summary.md`)

| Method | Confusable pairs (deutan) | Worst-case ΔE00 (median) | Colours unchanged | ms / page |
| --- | --- | --- | --- | --- |
| No change | _TBD_ | _TBD_ | 100% | – |
| Global daltonization | _TBD_ | _TBD_ | _TBD_ | _TBD_ |
| **ChromaFix** | _TBD_ | _TBD_ | _TBD_ | _TBD_ |

Threshold `T` = _TBD_, budget `δ` = _TBD_. Chosen from the benchmark; reasoning in the commit history.

## Run it

**Prerequisites:** Node.js 20+, Google Chrome (or any Chromium browser).

```bash
git clone https://github.com/prxcode/hah26-disqualified.git
cd hah26-disqualified
npm install
npm run build        # bundles the extension into dist/
```

1. Open `chrome://extensions`, switch on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. Open any page in `demo/pages/` (or a real dashboard), click the ChromaFix icon, choose your CVD type and severity, then press **Fix**.

```bash
npm test             # unit tests (core)
npm run bench        # benchmark → benchmark/results/summary.md
```

<!-- TODO: confirm every command above on a clean clone before 07:30 -->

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
| _library TBD_ | _purpose_ | _licence_ |
| Benchmark corpus | Colour sets extracted from public chart libraries and sites; our own reproduction pages | Source URL recorded per entry in `benchmark/corpus/` |

No third-party APIs are called at runtime.

## 5. Team

| Name | Role |
| --- | --- |
| _TBD_ | Extension front end: popup, presets, overlay, toggle |
| _TBD_ | Page analysis: scan, grouping, injection, storage |
| _TBD_ | Colour science: simulation, ΔE00, optimiser, benchmark |
| _TBD_ | Pitch and polish: demo pages, corpus, deck, README |

## Limitations

- Simulation approximates real colour vision; severity varies from person to person.
- Canvas-rendered charts get a page-level filter only, not per-series fixes.
- Unusual sites (closed shadow DOM, cross-origin iframes, strict CSP) may be partly handled.
- Not clinically validated. Any user feedback reported is a small, directional sample.

## What's next

Canvas chart support, Firefox, a developer audit with CSS patch export, and a study with colour-blind users.

## Licence

_TBD_ (e.g. MIT)
