# ChromaFix: Pitch

5:00 talk + 3:00 judge Q&A. Deck PDF goes in `pitch/`.

Judging weights: Innovation & problem fit 25 · **AI/data 25** · Technical execution 20 · Impact & feasibility 15 · Pitch & demo 15.

## The one thing judges must remember

> "A filter changes every colour. ChromaFix knows which colours have to stay different, moves only those, adds the icons and labels colour was standing in for, and gives developers the verified fix. And we measured it."

**Two modes, one engine.** Mode 1 helps colour-blind people on any site today. Mode 2 (Dev Mode + CLI) helps the people who build those sites stop shipping the problem. Same detector, same maths.

## Script

### 0:00 to 1:00 · Problem
- Open on `docs/assets/deutan-before.png` full screen: the dashboard as a deutan viewer sees it. Say nothing for 2 seconds.
- "Which line is the Library and which is the Labs? Which building is offline? For about 1 in 12 men, this *is* the dashboard." *(only quote figures you have checked)*
- "This isn't a rare website. It's every dashboard with red/green status, every chart legend, every link that's only a different colour."
- "Today's tools either *show* designers the problem, or put one filter over the whole page. A filter can't know that *these two* lines must look different, so it fixes one pair and breaks another."

### 1:00 to 3:00 · Live demo (`npm run demo`, local pages, no wifi needed)
1. **0:00 Dashboard.** Tick **Simulate** (deutan): Library and Labs merge; Online and Offline look the same.
2. **0:15** Press **Fix colours**. Lines separate *and* get dashes and direct labels ("Labs", "Library"); chips get ✓ ✕ !; links underline. Read the card: pairs before → after, colours changed (4 of 9).
3. **0:35** Tick **Show original** twice: "Greys, layout, text untouched."
4. **0:45 Metro page** (still simulated): Red Line and Green Line are one brown line; Fix → solid vs dashed, both labelled. "Which line do I change to at Central? Now you can tell."
5. **1:00 Sign-up page:** the email box is red-bordered, the password box green, and they look identical. Fix → "✕ Error" and "✓ OK".
6. **1:10 Name colours** (`Alt+Shift+N`): hover a slice: "Crimson · vivid red". "For shopping, clothes, anything."
7. **1:20 Flip to Dev.** **Run audit**: numbered outlines appear on the page. Open one issue → **Preview fix** → "✓ Verified on this page". "This is the patch for the site's developers: copy, paste, done."
8. **1:40** *(only if a model is set up and wifi is reliable)* **AI patch** → verified. Otherwise show the terminal: `npm run audit -- <url>` failing the CI job.
9. **1:50** Page theme **Dark**: the page and the popup both go dark, and the fix still holds.

### 3:00 to 4:00 · AI / data component
- One slide, three boxes: **Simulate** (Machado 2009, the model inside Chrome DevTools) → **Score** (CIEDE2000 on every must-differ pair) → **Optimise** (seeded simulated annealing that maximises the worst-case distance while staying close to the original and keeping contrast).
- **Benchmark slide** (42 colour sets from d3, Tableau, Plotly, Bootstrap, Material… and our demo pages):
  - Deutan: **72 → 0** confusable pairs. Global daltonization filter: still **30**, and it changed **93%** of colours. We left **44%** untouched.
  - Tritan: the global filter made it **worse** (18 → 25). ChromaFix: 0.
- **Detection slide:** 19 hand-labelled components across 6 pages: 14/14 traps found, 0 accessible controls flagged. *(Say it's our own test set.)*
- **Verification:** "Every patch, ours or the model's, is applied to the live page and re-measured before you see it. A weak patch gets rejected; we tested that."
- "The colour-distance code passes the published CIEDE2000 reference data, there are 60 unit tests, and both benchmarks rerun with one command."

### 4:00 to 5:00 · Impact and next
- **Who benefits:** colour-blind students and employees reading dashboards, grade portals, transit maps and status pages: today, on any site, with no change needed from the site.
- **Feasible:** no server, no account, no data leaves the browser; installs in seconds; runs in about 50 ms.
- **Two-sided impact:** users get a fix today; developers get the verified patch and a CI check so it never ships again.
- **Next:** a GitHub Action around the CLI; canvas charts; a study with colour-blind users.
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
| "What about canvas charts or images?" | "No per-series fix yet, because canvas has no elements to recolour. Tuning and page theme do apply to canvas, and **Name colours** samples any pixel, so you can still ask 'what colour is this?' about a photo or a heatmap." |
| "Does it break sites?" | "It only touches colour properties, stores every original and reverts with one click. We demo on pages we've tested and we're upfront about that." |
| "Privacy?" | "No server, no network calls. It runs only when you click (`activeTab`). Always-fix asks for one site at a time." |
| "Why the presets and share codes?" | "Many colour-blind people set things up once with help from someone else. A share code moves that setup to another device or person in one paste, with no account." |
| "Business or adoption?" | "Free for users. Dev Mode and the CLI are the B2B path: a CI check that blocks colour-only UI before it ships, helping companies meet WCAG and the European Accessibility Act." |
| "Is the AI just an API call?" | "No. The core AI is our own perceptual model and optimiser; that's what detects and fixes. The language model is optional, only writes code in the developer's style, and never has the last word: our scorer applies its patch on the page and rejects it if it fails." |
| "Why not train a model to detect traps?" | "No labelled dataset exists, and our rule-based detector already finds 14 of 14 on our test pages with no false alarms, and explains every finding with a WCAG reference." |
| "What if the AI is wrong?" | "Then it fails verification on the page, we send it the reasons once, and if it still fails we label it 'do not ship'. Show the weak-patch test." |
| "Doesn't dark mode break your fix?" | "The theme is applied before simulation, so Simulate shows exactly what you'd see. It keeps hues and leaves photos alone." |
| "Why not ask sites to fix their colours?" | "They should, and the dev audit helps. But users can't wait for every site." |

## Demo safety checklist
- [ ] `npm run demo` running; pages open at `http://localhost:5173`
- [ ] Extension loaded from `dist/`, profile set to Deutan 100%, popup pinned to the toolbar
- [ ] Site memory cleared before the demo (so circle-to-fix shows a real change)
- [ ] Dev Mode off at the start (the popup remembers it); "Shapes, icons and labels" on; page theme on Original
- [ ] Extension reloaded after the last `npm run build`
- [ ] If showing AI patches: press **Connect** once at the venue (Gemini key, or Ollama running locally) and run one AI patch; otherwise skip step 8
- [ ] Browser zoom set so the chart is readable from the back of the auditorium
- [ ] Backup video on the presenter's desktop, tested on the venue display
- [ ] Notifications off, other tabs closed
