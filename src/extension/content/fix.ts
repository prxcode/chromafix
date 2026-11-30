import type { RGB, Vision } from '../../core/types';
import { hexToRgb, rgbToHex } from '../../core/color/convert';
import { optimiseSet } from '../../core/optimise';
import { scoreSet } from '../../core/score';
import type { SetReport } from '../shared/messages';
import { applyPlan, patternCue, type Override } from './inject';
import type { ScannedSet } from './scan';

export interface FixOutcome {
  detail: SetReport[];
  changed: number;
}

// optimise every set, then turn the result into style overrides
// rules: colours the user locked (original hex -> chosen hex); the optimiser works around them
export function planFix(sets: ScannedSet[], vision: Vision, rules: Record<string, string> = {}): FixOutcome {
  const overrides: Override[] = [];
  const defs: string[] = [];
  const detail: SetReport[] = [];
  let changed = 0;

  for (const s of sets) {
    const original = s.colours.map((c) => c.rgb);
    const locked = s.colours.map((c) => c.hex in rules);
    const input = s.colours.map((c, i) => (locked[i] ? hexToRgb(rules[c.hex]) : c.rgb));
    const pinned = s.colours.map((c, i) => c.pinned || locked[i]);
    const r = optimiseSet({ colours: input, pinned, against: s.colours.map((c) => c.against) }, vision);
    const before = scoreSet(original, vision);
    const after = r.colours.map(rgbToHex);
    let fallback: string | undefined;

    s.colours.forEach((c, i) => {
      if (after[i] === c.hex) return;
      changed++;
      for (const u of c.uses) overrides.push({ el: u.el, prop: u.prop, value: after[i] });
    });

    // colour-only links always get an underline (wcag 1.4.1)
    if (s.kind === 'link') {
      for (const u of s.colours[1].uses) overrides.push({ el: u.el, prop: 'text-decoration-line', value: 'underline' });
      fallback = 'underline';
    } else if (r.fallback) {
      fallback = addPatterns(s, r.colours, after, vision, overrides, defs);
    }

    detail.push({
      kind: s.kind,
      before: s.colours.map((c) => c.hex),
      after,
      locked,
      worstBefore: before.worst,
      worstAfter: r.worstAfter,
      pairsBefore: before.confusable.length,
      pairsAfter: r.pairsAfter,
      fallback,
    });
  }

  applyPlan(overrides, defs);
  return { detail, changed };
}

function addPatterns(s: ScannedSet, rgbs: RGB[], after: string[], vision: Vision, overrides: Override[], defs: string[]): string | undefined {
  const score = scoreSet(rgbs, vision);
  // one colour of each clashing pair stays solid, the other gets a cue
  const cued = new Set<number>();
  for (const p of score.confusable) if (!cued.has(p.a)) cued.add(p.b);
  if (!cued.size) return undefined;

  let k = 0;
  for (const i of cued) {
    const cue = patternCue(k++, after[i]);
    defs.push(cue.def);
    for (const u of s.colours[i].uses) {
      if (u.prop === 'fill') overrides.push({ el: u.el, prop: 'fill', value: cue.url });
      else if (u.prop === 'stroke') overrides.push({ el: u.el, prop: 'stroke-dasharray', value: cue.dash });
      else if (u.prop === 'background-color') overrides.push({ el: u.el, prop: 'background-image', value: cue.css });
    }
  }
  return 'pattern';
}
