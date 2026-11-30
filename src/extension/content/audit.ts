import type { RGB, Vision } from '../../core/types';
import { parseCssColor, rgbToHex } from '../../core/color/convert';
import { contrastRatio, suggestContrast } from '../../core/color/contrast';
import { optimiseSet } from '../../core/optimise';
import { DEFAULT_THRESHOLD, scoreSet } from '../../core/score';
import type { Audit, Issue, PreviewResult } from '../shared/messages';
import { backgroundOf, scanFormTraps, scanPage, type Prop, type ScannedSet } from './scan';

// audits always check all three types at full severity: a site should work for everyone
const ALL: Vision = { types: ['protan', 'deutan', 'tritan'], severity: 1 };
const TYPE_NAMES = ['protan', 'deutan', 'tritan'] as const;
const MAX_TEXT = 2500;
const HL_ATTR = 'data-chromafix-hl';

interface Target {
  kind: 'set' | 'link' | 'text' | 'form' | 'graphic';
  set?: ScannedSet;
  els: Element[];
  bg: RGB;
  min?: number;
  root: Element;
}

const targets = new Map<string, Target>();

export function runAudit(): Audit {
  const t0 = performance.now();
  targets.clear();
  const issues: Issue[] = [];
  const sets = scanPage();
  let n = 0;
  const id = () => `I${++n}`;

  for (const s of sets) {
    const els = s.colours.flatMap((c) => c.uses.map((u) => u.el));
    const root = commonAncestor(els);
    const bg = backgroundOf(root);
    const snippet = snippetOf(root);

    if (s.kind === 'link') {
      const link = s.colours[1];
      const ratio = contrastRatio(link.rgb, s.colours[0].rgb);
      // wcag technique g183: 3:1 against body text is acceptable without an underline
      if (ratio >= 3) continue;
      const key = id();
      targets.set(key, { kind: 'link', els: link.uses.map((u) => u.el), bg, root });
      const sels = unique(link.uses.map((u) => cssPath(u.el)));
      issues.push({
        id: key, sc: '1.4.1', title: 'Links are marked by colour alone',
        detail: `${link.uses.length} link(s) differ from body text only by colour (contrast with text ${ratio.toFixed(2)}:1, needs 3:1 without an underline).`,
        elements: link.uses.length, colours: [s.colours[0].hex, link.hex], suggested: [s.colours[0].hex, link.hex],
        css: `${sels.join(',\n')} {\n  text-decoration: underline;\n}`, snippet,
      });
      continue;
    }

    const score = scoreSet(s.colours.map((c) => c.rgb), ALL);
    if (score.confusable.length) {
      const worst = score.confusable.reduce((a, b) => (a.dE < b.dE ? a : b));
      const typeOf = worstType(s.colours[worst.a].rgb, s.colours[worst.b].rgb);
      const fix = optimiseSet({ colours: s.colours.map((c) => c.rgb), pinned: s.colours.map((c) => c.pinned), against: s.colours.map((c) => c.against) }, ALL);
      const suggested = fix.colours.map(rgbToHex);
      const key = id();
      targets.set(key, { kind: 'set', set: s, els, bg, root });
      const what = s.kind === 'chips' ? 'status colours' : s.kind === 'legend' ? 'legend colours' : 'chart colours';
      issues.push({
        id: key, sc: '1.4.1',
        title: `${capital(what)} can't be told apart`,
        detail: `${score.confusable.length} colour pair(s) fall below ΔE00 ${DEFAULT_THRESHOLD} for colour-blind viewers. Worst: ${s.colours[worst.a].hex} vs ${s.colours[worst.b].hex}, ΔE00 ${worst.dE.toFixed(1)} (${typeOf}). ` +
          (s.kind === 'chips' ? 'Also add an icon or text so colour is not the only cue.' : 'Also add patterns, dashes or direct labels.'),
        elements: els.length, colours: s.colours.map((c) => c.hex), suggested,
        css: setCss(s, suggested), snippet,
      });
    }

    // non-text contrast of graphics against their background (1.4.11)
    const bgOf = (c: ScannedSet['colours'][number]) => c.against[0]?.rgb ?? bg;
    const low = s.colours.filter((c) => contrastRatio(c.rgb, bgOf(c)) < 3 && !c.pinned);
    if (low.length && s.kind !== 'chips') {
      const suggested = s.colours.map((c) => (low.includes(c) ? rgbToHex(suggestContrast(c.rgb, bgOf(c), 3)) : c.hex));
      const key = id();
      targets.set(key, { kind: 'graphic', set: s, els, bg, root, min: 3 });
      issues.push({
        id: key, sc: '1.4.11', title: 'Chart colours too faint against the background',
        detail: `${low.map((c) => `${c.hex} (${contrastRatio(c.rgb, bgOf(c)).toFixed(2)}:1)`).join(', ')} on ${rgbToHex(bgOf(low[0]))}; graphics need 3:1.`,
        elements: low.reduce((k, c) => k + c.uses.length, 0), colours: s.colours.map((c) => c.hex), suggested,
        css: setCss(s, suggested), snippet,
      });
    }
  }

  // form fields whose state is shown only by border colour
  for (const t of scanFormTraps()) {
    const key = id();
    targets.set(key, { kind: 'form', els: [t.el], bg: backgroundOf(t.el.parentElement), root: t.el.parentElement ?? t.el });
    const sel = cssPath(t.el);
    issues.push({
      id: key, sc: '1.4.1', title: `Form ${t.status} shown only by border colour`,
      detail: `The ${t.el.tagName.toLowerCase()} has a ${rgbToHex(t.rgb)} border and no message or icon next to it.`,
      elements: 1, colours: [rgbToHex(t.rgb)], suggested: [rgbToHex(t.rgb)],
      css: `${sel} {\n  border-width: 2px;\n  border-style: ${t.status === 'error' ? 'dashed' : 'solid'};\n}\n/* and render a visible message, e.g. <span role="alert">Required</span> */`,
      snippet: snippetOf(t.el.parentElement ?? t.el),
    });
  }

  issues.push(...textContrastIssues(id));

  const counts: Record<string, number> = {};
  for (const i of issues) counts[i.sc] = (counts[i.sc] ?? 0) + 1;
  const css = issues.map((i) => `/* ${i.id} · WCAG ${i.sc} · ${i.title} */\n${i.css}`).join('\n\n');
  return { issues, counts, css, markdown: toMarkdown(issues, counts), ms: Math.round(performance.now() - t0) };
}

function textContrastIssues(id: () => string): Issue[] {
  const groups = new Map<string, { fg: RGB; bg: RGB; target: number; els: Element[] }>();
  let seen = 0;
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (seen > MAX_TEXT) break;
    if (el.closest('[data-chromafix], script, style, svg')) continue;
    const own = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    seen++;
    const cs = getComputedStyle(el);
    const fg = parseCssColor(cs.color);
    if (!fg) continue;
    const bg = backgroundOf(el);
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
    const target = large ? 3 : 4.5;
    if (contrastRatio(fg, bg) >= target) continue;
    const key = `${rgbToHex(fg)}|${rgbToHex(bg)}|${target}`;
    if (!groups.has(key)) groups.set(key, { fg, bg, target, els: [] });
    groups.get(key)!.els.push(el);
  }
  const out: Issue[] = [];
  for (const g of groups.values()) {
    const key = id();
    const fix = rgbToHex(suggestContrast(g.fg, g.bg, g.target));
    targets.set(key, { kind: 'text', els: g.els, bg: g.bg, root: commonAncestor(g.els), min: g.target });
    const sels = unique(g.els.slice(0, 12).map(cssPath));
    out.push({
      id: key, sc: '1.4.3', title: 'Text contrast too low',
      detail: `${g.els.length} text element(s) in ${rgbToHex(g.fg)} on ${rgbToHex(g.bg)}: ${contrastRatio(g.fg, g.bg).toFixed(2)}:1, needs ${g.target}:1.`,
      elements: g.els.length, colours: [rgbToHex(g.fg)], suggested: [fix],
      css: `${sels.join(',\n')} {\n  color: ${fix};\n}`, snippet: snippetOf(g.els[0]),
    });
  }
  return out;
}

// apply a candidate css patch on the live page and re-measure; nothing is trusted unchecked
export function previewCss(css: string | null, issueId: string): PreviewResult | null {
  document.getElementById('chromafix-preview')?.remove();
  if (!css) return null;
  const t = targets.get(issueId);
  const style = document.createElement('style');
  style.id = 'chromafix-preview';
  style.setAttribute('data-chromafix', '');
  style.textContent = css;
  document.head.appendChild(style);
  if (!t) return { issueId, pass: false, worstBefore: 0, worstAfter: 0, contrastOk: false, notes: ['Issue not found, run the audit again'] };

  const notes: string[] = [];
  if (t.kind === 'link') {
    const ok = t.els.every((el) => getComputedStyle(el).textDecorationLine.includes('underline'));
    notes.push(ok ? 'All links now underlined' : 'Some links still have no underline');
    return { issueId, pass: ok, worstBefore: 0, worstAfter: 0, contrastOk: true, notes };
  }
  if (t.kind === 'text') {
    const ok = t.els.every((el) => contrastRatio(parseCssColor(getComputedStyle(el).color) ?? [0, 0, 0], backgroundOf(el)) >= t.min!);
    notes.push(ok ? `All text now meets ${t.min}:1` : `Some text is still below ${t.min}:1`);
    return { issueId, pass: ok, worstBefore: 0, worstAfter: 0, contrastOk: ok, notes };
  }
  if (t.kind === 'form') {
    const el = t.els[0];
    const cs = getComputedStyle(el);
    const pseudo = ['::before', '::after'].some((p) => {
      const c = getComputedStyle(el.parentElement ?? el, p).content;
      return c && c !== 'none' && c !== 'normal';
    });
    const ok = cs.borderTopStyle !== 'solid' || pseudo || parseFloat(cs.outlineWidth) > 0;
    notes.push(ok ? 'Field state now has a non-colour cue' : 'Field state is still shown by colour only');
    return { issueId, pass: ok, worstBefore: 0, worstAfter: 0, contrastOk: true, notes };
  }

  // colour sets: read back what the page now renders for each colour group
  const s = t.set!;
  const before = s.colours.map((c) => c.rgb);
  const now = s.colours.map((c) => {
    const u = c.uses[0];
    return (u && readColour(u.el, u.prop)) ?? c.rgb;
  });
  const sb = scoreSet(before, ALL);
  const sa = scoreSet(now, ALL);
  // same constraints the optimiser used: never below min(3:1, original) against each colour's own background
  const contrastOk = now.every((c, i) => s.colours[i].against.every((k) => contrastRatio(c, k.rgb) >= Math.min(k.min, contrastRatio(before[i], k.rgb)) - 0.01));
  const changed = now.filter((c, i) => rgbToHex(c) !== rgbToHex(before[i])).length;
  notes.push(`${changed} of ${now.length} colours changed on the page`);
  notes.push(`Confusable pairs (P/D/T): ${sb.confusable.length} → ${sa.confusable.length}`);
  if (!contrastOk) notes.push('A colour lost contrast against the background');
  const pass = (t.kind === 'graphic' ? now.every((c, i) => contrastRatio(c, s.colours[i].against[0]?.rgb ?? t.bg) >= 3 || s.colours[i].pinned) : sa.confusable.length === 0) && contrastOk;
  return { issueId, pass, worstBefore: sb.worst, worstAfter: sa.worst, contrastOk, notes };
}

function readColour(el: Element, prop: Prop): RGB | null {
  const cs = getComputedStyle(el);
  const v = prop === 'fill' ? cs.fill : prop === 'stroke' ? cs.stroke : prop === 'color' ? cs.color : prop === 'border-color' ? cs.borderTopColor : cs.backgroundColor;
  return parseCssColor(v);
}

// numbered outlines over the components behind each issue; shared components get one box with several badges
export function setHighlights(on: boolean, issues: Issue[]): void {
  document.querySelectorAll(`[${HL_ATTR}]`).forEach((e) => e.remove());
  if (!on) return;
  const boxes = new Map<Element, string[]>();
  issues.forEach((issue, i) => {
    const t = targets.get(issue.id);
    if (!t) return;
    const parts = new Set(t.els.map(componentOf));
    for (const p of parts) {
      if (!boxes.has(p)) boxes.set(p, []);
      const tags = boxes.get(p)!;
      const tag = `${i + 1} · ${issue.sc}`;
      if (!tags.includes(tag)) tags.push(tag);
    }
  });
  for (const [el, tags] of boxes) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const box = document.createElement('div');
    box.setAttribute(HL_ATTR, '');
    box.setAttribute('data-chromafix', '');
    box.setAttribute('style', `position:absolute;left:${r.left + scrollX - 3}px;top:${r.top + scrollY - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;` +
      'border:2px dashed #d55e00;border-radius:6px;z-index:2147483640;pointer-events:none;box-sizing:border-box');
    const badge = document.createElement('span');
    badge.textContent = tags.join(' | ');
    badge.setAttribute('style', 'position:absolute;left:-2px;top:-20px;background:#d55e00;color:#fff;font:700 11px system-ui,sans-serif;padding:2px 6px;border-radius:4px;white-space:nowrap');
    box.appendChild(badge);
    document.body.appendChild(box);
  }
}

// the visible component an element belongs to: its chart, table, legend, list or paragraph
function componentOf(el: Element): Element {
  return el.closest('svg') ?? el.closest('table, ul, ol, [class*=legend], p, form, li') ?? el.parentElement ?? el;
}

function setCss(s: ScannedSet, suggested: string[]): string {
  const rules: string[] = [];
  s.colours.forEach((c, i) => {
    if (suggested[i] === c.hex) return;
    const byProp = new Map<Prop, string[]>();
    for (const u of c.uses) {
      const attr = u.el.getAttribute(u.prop);
      const sel = attr && attr.toLowerCase() === c.hex ? `[${u.prop}="${attr}" i]` : cssPath(u.el);
      if (!byProp.has(u.prop)) byProp.set(u.prop, []);
      byProp.get(u.prop)!.push(sel);
    }
    for (const [prop, sels] of byProp) {
      rules.push(`/* ${c.hex} → ${suggested[i]} */\n${unique(sels).join(',\n')} {\n  ${prop}: ${suggested[i]};\n}`);
    }
  });
  return rules.join('\n');
}

// short, readable selector: nearest id, then tag.class steps with nth-of-type when needed
export function cssPath(el: Element): string {
  const parts: string[] = [];
  for (let e: Element | null = el, depth = 0; e && depth < 4; e = e.parentElement, depth++) {
    if (e.id) {
      parts.unshift(`#${CSS.escape(e.id)}`);
      break;
    }
    let part = e.tagName.toLowerCase();
    const cls = Array.from(e.classList).filter((c) => !c.startsWith('chromafix')).slice(0, 2);
    if (cls.length) part += cls.map((c) => `.${CSS.escape(c)}`).join('');
    const parent = e.parentElement;
    if (parent) {
      const same = Array.from(parent.children).filter((c) => c.tagName === e!.tagName && (!cls.length || cls.every((k) => c.classList.contains(k))));
      if (same.length > 1) part += `:nth-of-type(${Array.from(parent.children).filter((c) => c.tagName === e!.tagName).indexOf(e) + 1})`;
    }
    parts.unshift(part);
  }
  return parts.join(' > ');
}

function commonAncestor(els: Element[]): Element {
  if (!els.length) return document.body;
  let a: Element | null = els[0];
  while (a && !els.every((e) => a!.contains(e))) a = a.parentElement;
  return a ?? document.body;
}

function snippetOf(el: Element): string {
  const html = el.outerHTML.replace(/\s+/g, ' ');
  return html.length > 3500 ? html.slice(0, 3500) + ' …' : html;
}

function worstType(a: RGB, b: RGB): string {
  let worst = Infinity;
  let name = 'deutan';
  for (const t of TYPE_NAMES) {
    const d = scoreSet([a, b], { types: [t], severity: 1 }).worst;
    if (d < worst) {
      worst = d;
      name = t;
    }
  }
  return name;
}

function toMarkdown(issues: Issue[], counts: Record<string, number>): string {
  const lines = [
    `# ChromaFix colour accessibility audit`,
    '',
    `Page: ${location.href}  `,
    `Date: ${new Date().toISOString().slice(0, 10)}  `,
    `Checked for protan, deutan and tritan vision (Machado 2009, full severity), confusable below ΔE00 ${DEFAULT_THRESHOLD}.`,
    '',
    `| WCAG | Issues |`,
    `| --- | --- |`,
    ...Object.entries(counts).map(([sc, k]) => `| ${sc} | ${k} |`),
    '',
  ];
  issues.forEach((i, k) => {
    lines.push(`## ${k + 1}. ${i.title} (WCAG ${i.sc})`, '', i.detail, '');
    if (i.suggested.join() !== i.colours.join()) lines.push(`Colours: ${i.colours.join(', ')} → ${i.suggested.join(', ')}`, '');
    lines.push('```css', i.css, '```', '');
  });
  return lines.join('\n');
}

function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// elements behind an issue (for the detection benchmark)
export function issueElements(id: string): Element[] {
  const t = targets.get(id);
  return t ? [...t.els, t.root] : [];
}
