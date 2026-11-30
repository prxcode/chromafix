# ChromaFix: Pitch

5:00 talk + 3:00 judge Q&A. Deck PDF goes in `pitch/`.

Judging weights: Innovation & problem fit 25 · **AI/data 25** · Technical execution 20 · Impact & feasibility 15 · Pitch & demo 15.

## The one thing judges must remember

> "A filter changes every colour. ChromaFix knows which colours have to stay different, and moves only those. And we measured it."

## Script

### 0:00 to 1:00 · Problem
- Open on `docs/assets/deutan-before.png` full screen: the dashboard as a deutan viewer sees it. Say nothing for 2 seconds.
- "Which line is the Library and which is the Labs? Which building is offline? For about 1 in 12 men, this *is* the dashboard." *(only quote figures you have checked)*
- "This isn't a rare website. It's every dashboard with red/green status, every chart legend, every link that's only a different colour."
- "Today's tools either *show* designers the problem, or put one filter over the whole page. A filter can't know that *these two* lines must look different, so it fixes one pair and breaks another."

### 1:00 to 3:00 · Live demo (`npm run demo`, local pages, no wifi needed)
1. **0:00** Dashboard. Tick **Simulate**: Library and Labs merge; Online and Offline chips look the same.
2. **0:20** Press **Fix colours**. Lines separate, chips readable, links underlined. Read the card aloud: confusable pairs before → after, worst-case distance before → after, how many colours changed (4 of 9). *(read the real numbers off the card)*
3. **0:45** Tick **Show original** twice: "Greys, layout, text: untouched. We only moved the colours that clashed."
4. **1:00** Switch to the **Sales** page and press Fix: five regions that were indistinguishable (worst-case 0.7) are now all distinct.
5. **1:15** **Circle to fix** (`Alt+Shift+C`): draw around the status chips: "Fixed 2 colours · saved for this site".
6. **1:30** Click a fixed swatch in the card and **pick your own colour**: "You stay in control. Lock one colour and the AI re-solves the rest around it."
7. **1:45** **Copy share code** → "A parent sets this up once and sends one code to their kid." Untick Simulate: to normal vision the page still looks like the original design.

### 3:00 to 4:00 · AI / data component
- One slide, three boxes: **Simulate** (Machado 2009, the model inside Chrome DevTools) → **Score** (CIEDE2000 on every must-differ pair) → **Optimise** (seeded simulated annealing that maximises the worst-case distance while staying close to the original and keeping contrast).
- **Benchmark slide** (42 colour sets from d3, Tableau, Plotly, Bootstrap, Material… and our demo pages):
  - Deutan: **72 → 0** confusable pairs. Global daltonization filter: still **30**, and it changed **93%** of colours. We left **44%** untouched.
  - Tritan: the global filter made it **worse** (18 → 25). ChromaFix: 0.
- "The colour-distance code passes the published CIEDE2000 reference data, there are 42 unit tests, and the whole benchmark reruns with one command."

### 4:00 to 5:00 · Impact and next
- **Who benefits:** colour-blind students and employees reading dashboards, grade portals, transit maps and status pages: today, on any site, with no change needed from the site.
- **Feasible:** no server, no account, no data leaves the browser; installs in seconds; runs in about 50 ms.
- **Next:** a developer audit that exports a CSS patch so site owners fix it at the source; canvas charts; a study with colour-blind users.
- Close: "Filters show you what a page looks like. ChromaFix fixes what you can't tell apart."

## "Without this the world was working. Isn't it a want, not a need?"

This question will come. Answer calmly, in this order, in under 40 seconds:

1. **Reframe "working".** "The world worked for the 95%. For colour-blind people it 'worked' by asking a colleague, guessing, or getting it wrong. A wheelchair user can also get into a building without a ramp, if someone carries them."
2. **It's information, not decoration.** "When a status is only red or green, a colour-blind reader doesn't get a worse version of the information. They get none. Missing an 'Offline' alert or misreading a grade chart isn't an inconvenience; it's an error."
3. **The standards already call it a need.** "WCAG 1.4.1 *Use of Color* is **Level A**, the bare minimum of accessibility, and laws like the European Accessibility Act point to WCAG. Sites are *required* not to rely on colour alone. Most still do, and users can't wait for every site to be fixed."
4. **Today's alternatives are poor.** "Correction glasses cost hundreds of dollars and only help some types. Phone filters change every colour and break others. We fix the one thing that's broken, for free."
5. **Curb-cut effect.** "Subtitles were built for deaf viewers and now everyone uses them. This also helps washed-out projectors, phones in sunlight, greyscale printouts, and ageing eyes that lose blue-yellow contrast."

One-line version if time is short: *"For 95% of people colour is decoration. For the other 5% it's missing information, and the accessibility standards already treat that as a requirement, not a preference."*

## Society: talking points

- **Education:** coloured diagrams in exams and slides; lab results; coding error highlights (red/green diffs).
- **Work:** dashboards, trading screens, CI pipelines (pass/fail), maps, project trackers.
- **Daily life:** transit maps, weather maps, charging indicators, shopping colour pickers.
- **Dignity:** "What colour is this?" is a question people get tired of asking. ChromaFix lets them read the page alone.
- **Career:** people often hide CVD at work; a private, one-click tool helps without disclosure.

## Slides (≤ 8)

1. Title + one-liner + track
2. Problem: `deutan-before.png` + one statistic
3. Why filters fail: one pair fixed, another broken (tritan: filter makes it worse)
4. *(live demo, no slide; keep a backup video ready)*
5. How it works: Simulate → Score → Optimise (+ fallback cues, locked colours)
6. Benchmark results chart + fidelity number
7. Impact, the "need" argument, next steps
8. Team + repo link

## Likely judge questions

| Question | Answer |
| --- | --- |
| "Is this really AI?" | "It's a data-driven perceptual model plus an optimiser, which the briefing lists. We chose not to train a model: there's no labelled dataset, and for accessibility every decision should be explainable. Each number on the card traces back to a formula, and we benchmarked it against a baseline." |
| "Isn't this a want, not a need?" | See the section above. |
| "How is this different from Colorblindly or daltonization extensions?" | "They simulate or filter the whole page. We detect which colours must differ *from each other* and change only those. Here's the benchmark against a global filter." |
| "How do you know it works for real users?" | "Simulation is the standard (it's in Chrome DevTools), and we verified our code against reference data. We *(did / plan)* a small check with colour-blind classmates. A proper user study is next. Users can also circle or lock colours themselves when the model is wrong for them." |
| "What about canvas charts or images?" | "No per-series fix yet, because canvas has no elements to recolour. The hue and saturation tuning does apply page-wide, canvas included. Per-element canvas support is next." |
| "Does it break sites?" | "It only touches colour properties, stores every original and reverts with one click. We demo on pages we've tested and we're upfront about that." |
| "Privacy?" | "No server, no network calls. It runs only when you click (`activeTab`). Always-fix asks for one site at a time." |
| "Why the presets and share codes?" | "Many colour-blind people set things up once with help from someone else. A share code moves that setup to another device or person in one paste, with no account." |
| "Business or adoption?" | "Free for users. The developer audit (CSS patch, CI check) is the paid or B2B path, helping companies meet WCAG 1.4.1." |
| "Why not ask sites to fix their colours?" | "They should, and the dev audit helps. But users can't wait for every site." |

## Demo safety checklist
- [ ] `npm run demo` running; pages open at `http://localhost:5173`
- [ ] Extension loaded from `dist/`, profile set to Deutan 100%, popup pinned to the toolbar
- [ ] Site memory cleared before the demo (so circle-to-fix shows a real change)
- [ ] Browser zoom set so the chart is readable from the back of the auditorium
- [ ] Backup video on the presenter's desktop, tested on the venue display
- [ ] Notifications off, other tabs closed
