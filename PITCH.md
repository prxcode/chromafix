# ChromaFix: Pitch

5:00 talk + 3:00 judge Q&A. Deck PDF goes in `pitch/`.

Judging weights: Innovation & problem fit 25 · **AI/data 25** · Technical execution 20 · Impact & feasibility 15 · Pitch & demo 15.

## The one thing judges must remember

> "A filter changes every colour. ChromaFix knows which colours have to stay different, and moves only those. And we measured it."

## Script

### 0:00 to 1:00 · Problem
- Open on a slide with one chart, two versions side by side: normal, and deutan-simulated, where two lines have merged into one. Don't explain yet; let it land for 2 seconds.
- "One in twenty people see this. Around 8% of men." *(only quote figures you have checked)*
- "This isn't rare websites. It's every dashboard with red/green status, every chart legend, every link that's only a different colour."
- "Existing tools either *show* designers the problem, or slap one filter on the whole page. A filter can't know that *these two* lines must look different, so it fixes one pair and breaks another."

### 1:00 to 3:00 · Live demo (local pages, no wifi needed)
1. **0:00** Dashboard with a 5-series chart + status chips. Turn on deutan simulation: series merge, red/green chips look identical.
2. **0:30** Press **Fix**. Series separate, chips become readable. The score card reads "confusable pairs 6 → 0, worst-case distance 3.1 → 18.4". *(use real numbers)*
3. **0:55** Toggle **before/after** twice. Point out that the greys, brand colours and layout are untouched.
4. **1:15** Drag the **severity slider**: the fix adapts to the person.
5. **1:35** *(if built)* **Circle** a leftover broken element: fixed and remembered for this site.
6. **1:50** Turn simulation off: the fixed page still looks like the original design to normal vision.

### 3:00 to 4:00 · AI / data component
- One slide, three boxes: **Simulate** (Machado 2009, the model inside Chrome DevTools) → **Score** (CIEDE2000 on every must-differ pair) → **Optimise** (search that maximises the worst-case distance while staying close to the original).
- **Benchmark slide:** a bar chart of confusable pairs for no change vs global filter vs ChromaFix, across N colour sets. Plus fidelity: "we changed X% of colours, the filter changed 100%."
- "Every step is tested: the colour-distance code passes the published CIEDE2000 reference data, and the whole benchmark runs with one command."

### 4:00 to 5:00 · Impact and next
- **Who benefits:** colour-blind students and employees reading dashboards, grades portals, transit maps and status pages, today, with no change needed from the site.
- **Feasible:** no server, no data leaves the browser, installs in seconds.
- **Next:** developer mode that exports a CSS patch so site owners fix it at the source; canvas charts; a study with colour-blind users.
- Close: "Filters show you what a page looks like. ChromaFix fixes what you can't tell apart."

## Slides (≤ 8)

1. Title + one-liner + track
2. Problem: the merged-chart image + one statistic
3. Why filters fail: one pair fixed, another broken
4. *(live demo, no slide; keep a backup video ready)*
5. How it works: Simulate → Score → Optimise (+ fallback cues)
6. Benchmark results chart + fidelity number
7. Impact + next steps
8. Team + repo link

## Likely judge questions

| Question | Answer |
| --- | --- |
| "Is this really AI?" | "It's a data-driven perceptual model plus an optimiser, which the briefing lists. We chose not to train a model: there's no labelled dataset, and for accessibility we want every decision explainable. Each number on the card traces back to a formula, and we benchmarked it." |
| "How is this different from Colorblindly / daltonization extensions?" | "They simulate or filter the whole page. We detect which colours must differ *from each other*, and change only those. Here's the benchmark against a global filter." |
| "How do you know it works for real users?" | "Simulation is the standard (it's in Chrome DevTools), and we verified our code against reference data. We *(did / plan)* a small check with colour-blind classmates. A proper user study is next." |
| "What about canvas charts / images?" | "Page-level filter fallback today. Per-element canvas is next on the list; we chose to do DOM charts properly first." |
| "Does it break sites?" | "It only touches colour properties, stores every original, and reverts with one click. We only demo on pages we've tested, and we're upfront about that." |
| "Privacy?" | "No server, no network calls. It runs only when you click, using the `activeTab` permission." |
| "Business / adoption?" | "Free extension for users; the developer audit (CSS patch, CI check) is the paid or B2B path, helping companies meet WCAG 1.4.1 'use of colour'." |
| "Why not just ask sites to fix their colours?" | "They should, and our dev audit helps. But users can't wait for every site." |

## Demo safety checklist
- [ ] All demo pages served from `demo/pages/` locally
- [ ] Extension pre-loaded, profile pre-set, popup pinned
- [ ] Browser zoom set so the chart is readable from the back of the auditorium
- [ ] Backup video on the presenter's desktop, tested on the venue display
- [ ] Notifications off, other tabs closed
