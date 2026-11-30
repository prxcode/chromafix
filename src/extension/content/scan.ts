import type { RGB, SetKind } from '../../core/types';
import { chroma, parseCssColor, rgbToHex } from '../../core/color/convert';
import { contrastRatio } from '../../core/color/contrast';
import { statusOf, type Status } from '../../core/color/semantic';

export type Prop = 'fill' | 'stroke' | 'background-color' | 'color' | 'border-color';

// one place a colour is used on the page
export interface Use {
  el: Element;
  prop: Prop;
}

export interface Constraint {
  rgb: RGB;
  min: number;
}

export interface ScannedColour {
  hex: string;
  rgb: RGB;
  uses: Use[];
  pinned: boolean;
  against: Constraint[];
}

export interface ScannedSet {
  id: string;
  kind: SetKind;
  colours: ScannedColour[];
}

const SHAPES = 'path,rect,circle,ellipse,polygon,polyline,line';
const MIN_CHROMA = 10;
const MAX_ELEMENTS = 15000;
const GRAPHIC_CONTRAST = 3;
const TEXT_CONTRAST = 4.5;

export interface Candidate {
  use: Use;
  rgb: RGB;
  hex: string;
}

export function scanPage(root: ParentNode = document): ScannedSet[] {
  const candidates = collect(root);
  const groups = groupByComponent(candidates);
  const sets = mergeSharedPalettes(groups);
  const out: ScannedSet[] = sets.map((g, i) => toSet(`set-${i}`, g));
  out.push(...scanLinks(root, out.length));
  return out.filter((s) => s.colours.length >= 2);
}

export interface CollectOptions {
  // also read text and border colours (circle to fix, locked rules)
  text?: boolean;
}

export function collect(root: ParentNode, keep: (el: Element) => boolean = () => true, opts: CollectOptions = {}): Candidate[] {
  const out: Candidate[] = [];
  let seen = 0;
  // filter first, then cap, so content far down a big page is still reachable
  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (isOurs(el) || !keep(el) || !isVisible(el)) continue;
    if (++seen > MAX_ELEMENTS) break;
    const cs = getComputedStyle(el);
    if (el.matches(SHAPES) || (opts.text && el.matches('text, use'))) {
      push(out, el, 'fill', cs.fill);
      push(out, el, 'stroke', cs.stroke);
    } else if (!(el instanceof SVGElement)) {
      push(out, el, 'background-color', cs.backgroundColor);
      if (opts.text) {
        if (hasOwnText(el)) push(out, el, 'color', cs.color);
        if (parseFloat(cs.borderTopWidth) > 0) push(out, el, 'border-color', cs.borderTopColor);
      }
    }
  }
  return out;
}

function hasOwnText(el: Element): boolean {
  return Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
}

function push(out: Candidate[], el: Element, prop: Prop, value: string): void {
  if (!value || value === 'none') return;
  const rgb = parseCssColor(value);
  if (!rgb || chroma(rgb) < MIN_CHROMA) return;
  out.push({ use: { el, prop }, rgb, hex: rgbToHex(rgb) });
}

// lowest ancestor that holds at least two distinct colours = one component
function groupByComponent(cands: Candidate[]): Map<Element, Candidate[]> {
  const coloursIn = new Map<Element, Set<string>>();
  for (const c of cands) {
    for (let a = c.use.el.parentElement, depth = 0; a && depth < 8; a = a.parentElement, depth++) {
      if (!coloursIn.has(a)) coloursIn.set(a, new Set());
      coloursIn.get(a)!.add(c.hex);
    }
  }
  const groups = new Map<Element, Candidate[]>();
  for (const c of cands) {
    let owner: Element | null = null;
    for (let a = c.use.el.parentElement, depth = 0; a && depth < 8; a = a.parentElement, depth++) {
      if ((coloursIn.get(a)?.size ?? 0) >= 2) {
        owner = a;
        break;
      }
    }
    if (!owner) continue;
    if (!groups.has(owner)) groups.set(owner, []);
    groups.get(owner)!.push(c);
  }
  return groups;
}

// a legend next to its chart shares the palette, so they must be fixed together
function mergeSharedPalettes(groups: Map<Element, Candidate[]>): { owner: Element; cands: Candidate[] }[] {
  const list = Array.from(groups, ([owner, cands]) => ({ owner, cands, hexes: new Set(cands.map((c) => c.hex)), kind: groupKind(owner, cands) }));
  const parent = list.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      let shared = 0;
      for (const h of list[i].hexes) if (list[j].hexes.has(h)) shared++;
      // a chart merges with its legend, status dots merge with status dots, never across
      const compatible = list[i].kind === list[j].kind || (list[i].kind !== 'status' && list[j].kind !== 'status');
      if (shared >= 2 && compatible) parent[find(i)] = find(j);
    }
  }
  const merged = new Map<number, { owner: Element; cands: Candidate[] }>();
  list.forEach((g, i) => {
    const r = find(i);
    if (!merged.has(r)) merged.set(r, { owner: g.owner, cands: [] });
    merged.get(r)!.cands.push(...g.cands);
  });
  return Array.from(merged.values());
}

function groupKind(owner: Element, cands: Candidate[]): 'chart' | 'legend' | 'status' {
  if (cands.some((c) => c.use.el instanceof SVGElement)) return 'chart';
  return owner.closest('[class*=legend]') ? 'legend' : 'status';
}

function toSet(id: string, g: { owner: Element; cands: Candidate[] }): ScannedSet {
  const byHex = new Map<string, ScannedColour>();
  const bg = backgroundOf(g.owner);
  for (const c of g.cands) {
    if (!byHex.has(c.hex)) {
      byHex.set(c.hex, { hex: c.hex, rgb: c.rgb, uses: [], pinned: false, against: [] });
    }
    byHex.get(c.hex)!.uses.push(c.use);
  }
  for (const col of byHex.values()) {
    col.against.push({ rgb: bg, min: Math.min(GRAPHIC_CONTRAST, contrastRatio(col.rgb, bg)) });
    // chips carry text on top of the colour
    const textEl = col.uses.find((u) => u.prop === 'background-color' && u.el.textContent?.trim());
    if (textEl) {
      const fg = parseCssColor(getComputedStyle(textEl.el).color);
      if (fg) col.against.push({ rgb: fg, min: Math.min(TEXT_CONTRAST, contrastRatio(col.rgb, fg)) });
    }
  }
  const hasSvg = g.cands.some((c) => c.use.el instanceof SVGElement);
  const kind: SetKind = hasSvg ? 'svg-chart' : g.owner.closest('[class*=legend]') ? 'legend' : 'chips';
  return { id, kind, colours: Array.from(byHex.values()) };
}

// links told apart from body text by colour alone
function scanLinks(root: ParentNode, offset: number): ScannedSet[] {
  const byPair = new Map<string, ScannedSet>();
  for (const a of Array.from(root.querySelectorAll('a[href]'))) {
    if (isOurs(a) || !isVisible(a)) continue;
    const cs = getComputedStyle(a);
    if (cs.textDecorationLine.includes('underline')) continue;
    const block = a.parentElement;
    if (!block) continue;
    const linkRgb = parseCssColor(cs.color);
    const textRgb = parseCssColor(getComputedStyle(block).color);
    if (!linkRgb || !textRgb) continue;
    const lh = rgbToHex(linkRgb);
    const th = rgbToHex(textRgb);
    if (lh === th) continue;
    const key = `${th}|${lh}`;
    if (!byPair.has(key)) {
      const bg = backgroundOf(block);
      byPair.set(key, {
        id: `link-${offset + byPair.size}`,
        kind: 'link',
        colours: [
          { hex: th, rgb: textRgb, uses: [], pinned: true, against: [] },
          { hex: lh, rgb: linkRgb, uses: [], pinned: false, against: [{ rgb: bg, min: Math.min(TEXT_CONTRAST, contrastRatio(linkRgb, bg)) }] },
        ],
      });
    }
    byPair.get(key)!.colours[1].uses.push({ el: a, prop: 'color' });
  }
  return Array.from(byPair.values());
}

export function backgroundOf(el: Element | null): RGB {
  for (let a = el; a; a = a.parentElement) {
    const rgb = parseCssColor(getComputedStyle(a).backgroundColor);
    if (rgb) return rgb;
  }
  return [255, 255, 255];
}

function isOurs(el: Element): boolean {
  return !!el.closest('#chromafix-sim-svg, #chromafix-overlay, [data-chromafix]');
}

function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

export interface FormTrap {
  el: Element;
  rgb: RGB;
  status: Status;
}

// form fields whose state (error/ok/warning) is shown only by border colour
export function scanFormTraps(root: ParentNode = document): FormTrap[] {
  const out: FormTrap[] = [];
  for (const el of Array.from(root.querySelectorAll('input, select, textarea'))) {
    if (isOurs(el) || !isVisible(el)) continue;
    const cs = getComputedStyle(el);
    if (parseFloat(cs.borderTopWidth) <= 0) continue;
    const rgb = parseCssColor(cs.borderTopColor);
    if (!rgb || chroma(rgb) < MIN_CHROMA) continue;
    const status = statusOf(rgb);
    // blue is usually just a focus ring, not a state
    if (!status || status === 'info') continue;
    if (hasMessageAfter(el)) continue;
    out.push({ el, rgb, status });
  }
  return out;
}

// a visible text message next to the field means colour is not the only cue
function hasMessageAfter(el: Element): boolean {
  for (let s = el.nextElementSibling; s; s = s.nextElementSibling) {
    if (isOurs(s)) continue;
    if (s.textContent?.trim() && isVisible(s)) return true;
  }
  return false;
}
