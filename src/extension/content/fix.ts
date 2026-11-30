import type { RGB, Vision } from '../../core/types';
import { hexToRgb, rgbToHex } from '../../core/color/convert';
import { optimiseSet } from '../../core/optimise';
import { scoreSet } from '../../core/score';
import { STATUS_LABEL } from '../../core/color/semantic';
import type { SetReport } from '../shared/messages';
import { applyPlan, patternCue, type Addition, type Override } from './inject';
import { chartCues, formCues, statusCues, type CueResult } from './cues';
import { collect, type FormTrap, type ScannedSet } from './scan';

export interface FixOutcome {
  detail: SetReport[];
  changed: number;
  cues: number;
}

export interface FixOptions {
  // user-locked colours: original hex -> chosen hex; the optimiser works around them
  rules?: Record<string, string>;
  // add shapes, icons and labels so colour is never the only cue
  cues?: boolean;
  formTraps?: FormTrap[];
}

export function planFix(sets: ScannedSet[], vision: Vision, opts: FixOptions = {}): FixOutcome {
  const rules = opts.rules ?? {};
  const overrides: Override[] = [];
  const defs: string[] = [];
  const adds: Addition[] = [];
  const detail: SetReport[] = [];
  let changed = 0;
  let cues = 0;

  const take = (c: CueResult) => {
    overrides.push(...c.overrides);
    defs.push(...c.defs);
    adds.push(...c.adds);
    cues += c.adds.length + c.defs.length;
    return c.kinds;
  };

  for (const s of sets) {
    const original = s.colours.map((c) => c.rgb);
    const locked = s.colours.map((c) => c.hex in rules);
    const input = s.colours.map((c, i) => (locked[i] ? hexToRgb(rules[c.hex]) : c.rgb));
    const pinned = s.colours.map((c, i) => c.pinned || locked[i]);
    const r = optimiseSet({ colours: input, pinned, against: s.colours.map((c) => c.against) }, vision);
    const before = scoreSet(original, vision);
    const after = r.colours.map(rgbToHex);
    const kinds: string[] = [];

    s.colours.forEach((c, i) => {
      if (after[i] === c.hex) return;
      changed++;
      for (const u of c.uses) overrides.push({ el: u.el, prop: u.prop, value: after[i] });
    });

    if (s.kind === 'link') {
      // colour-only links always get an underline (wcag 1.4.1)
      for (const u of s.colours[1].uses) overrides.push({ el: u.el, prop: 'text-decoration-line', value: 'underline' });
      kinds.push('underline');
    } else if (opts.cues && before.confusable.length) {
      kinds.push(...take(s.kind === 'chips' ? statusCues(s, after) : chartCues(s, after)));
    } else if (r.fallback) {
      kinds.push(...take(fallbackPatterns(s, r.colours, after, vision)));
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
      fallback: kinds.length ? kinds.join(', ') : undefined,
    });
  }

  if (opts.cues && opts.formTraps?.length) {
    take(formCues(opts.formTraps));
    for (const t of opts.formTraps) {
      const hex = rgbToHex(t.rgb);
      detail.push({
        kind: 'form',
        before: [hex],
        after: [hex],
        locked: [false],
        worstBefore: 0,
        worstAfter: 0,
        pairsBefore: 1,
        pairsAfter: 0,
        fallback: `${STATUS_LABEL[t.status].toLowerCase()} icon`,
      });
    }
  }

  // rules for colours the set scan did not cover (circled text, icons, borders)
  const covered = new Set(sets.flatMap((s) => s.colours.map((c) => c.hex)));
  const loose = Object.keys(rules).filter((h) => !covered.has(h));
  if (loose.length) {
    for (const c of collect(document, () => true, { text: true })) {
      if (!loose.includes(c.hex)) continue;
      overrides.push({ el: c.use.el, prop: c.use.prop, value: rules[c.hex] });
      changed++;
    }
  }

  applyPlan(overrides, defs, adds);
  return { detail, changed, cues };
}

// without cues mode: patterns only where colour alone could not separate the set
function fallbackPatterns(s: ScannedSet, rgbs: RGB[], after: string[], vision: Vision): CueResult {
  const out: CueResult = { overrides: [], defs: [], adds: [], kinds: [] };
  const score = scoreSet(rgbs, vision);
  const cued = new Set<number>();
  for (const p of score.confusable) if (!cued.has(p.a)) cued.add(p.b);
  let k = 0;
  for (const i of cued) {
    const cue = patternCue(k++, after[i]);
    out.defs.push(cue.def);
    for (const u of s.colours[i].uses) {
      if (u.prop === 'fill') out.overrides.push({ el: u.el, prop: 'fill', value: cue.url });
      else if (u.prop === 'stroke') out.overrides.push({ el: u.el, prop: 'stroke-dasharray', value: cue.dash });
      else if (u.prop === 'background-color') out.overrides.push({ el: u.el, prop: 'background-image', value: cue.css });
    }
  }
  if (cued.size) out.kinds.push('patterns');
  return out;
}
