import type { RGB } from '../../core/types';
import { hexToRgb, rgbToHex } from '../../core/color/convert';
import { contrastRatio, suggestContrast } from '../../core/color/contrast';
import { STATUS_ICON, STATUS_LABEL, statusOf, type Status } from '../../core/color/semantic';
import { patternCue, type Addition, type Override } from './inject';
import { backgroundOf, type FormTrap, type ScannedSet } from './scan';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LINE_SHAPES = 'polyline, path, line';

export interface CueResult {
  overrides: Override[];
  defs: string[];
  adds: Addition[];
  kinds: string[];
}

function result(): CueResult {
  return { overrides: [], defs: [], adds: [], kinds: [] };
}

// charts: first series stays solid, the rest get dashes (lines) or hatching (areas), plus direct labels
export function chartCues(s: ScannedSet, after: string[]): CueResult {
  const r = result();
  const names = legendNames(s);
  const placed = new Map<Element, number[]>();
  let labels = 0;

  s.colours.forEach((c, i) => {
    const cue = patternCue(i - 1, after[i]);
    if (i > 0) {
      r.defs.push(cue.def);
      for (const u of c.uses) {
        if (u.prop === 'stroke') r.overrides.push({ el: u.el, prop: 'stroke-dasharray', value: cue.dash });
        else if (u.prop === 'fill' && isArea(u.el)) r.overrides.push({ el: u.el, prop: 'fill', value: cue.url });
        else if (u.prop === 'background-color') r.overrides.push({ el: u.el, prop: 'background-image', value: cue.css });
      }
    }
    const name = names.get(c.hex);
    const line = c.uses.find((u) => u.prop === 'stroke' && u.el.matches(LINE_SHAPES) && pathLength(u.el) > 40);
    if (name && line) {
      const label = directLabel(line.el, name, after[i], placed);
      if (label) {
        r.adds.push(label);
        labels++;
      }
    }
  });
  if (s.colours.length > 1) r.kinds.push('patterns');
  if (labels) r.kinds.push('labels');
  return r;
}

// status chips and dots: add the icon their colour was standing in for
export function statusCues(s: ScannedSet, after: string[]): CueResult {
  const r = result();
  const statuses = s.colours.map((c) => statusOf(c.rgb));
  if (new Set(statuses.filter(Boolean)).size < 2) return r;

  s.colours.forEach((c, i) => {
    const st = statuses[i];
    if (!st) return;
    for (const u of c.uses) {
      if (u.prop !== 'background-color') continue;
      r.adds.push(iconFor(u.el, st, hexToRgb(after[i])));
    }
  });
  if (r.adds.length) r.kinds.push('icons');
  return r;
}

// form fields: an icon and a word next to the field, and a thicker border
export function formCues(traps: FormTrap[]): CueResult {
  const r = result();
  for (const t of traps) {
    const bg = backgroundOf(t.el.parentElement);
    const fg = suggestContrast(t.rgb, bg, 4.5);
    const span = mark(document.createElement('span'));
    span.textContent = `${STATUS_ICON[t.status]} ${STATUS_LABEL[t.status]}`;
    span.setAttribute('role', 'status');
    span.setAttribute('style', `margin-left:6px;font:700 12px system-ui,sans-serif;color:${rgbToHex(fg)};white-space:nowrap`);
    r.adds.push({ node: span, parent: t.el.parentNode!, before: t.el.nextSibling });
    r.overrides.push({ el: t.el, prop: 'border-width', value: '2px' });
    if (t.status === 'error') r.overrides.push({ el: t.el, prop: 'border-style', value: 'dashed' });
  }
  if (traps.length) r.kinds.push('form icons');
  return r;
}

function iconFor(el: Element, st: Status, bg: RGB): Addition {
  const span = mark(document.createElement('span'));
  span.textContent = STATUS_ICON[st];
  span.setAttribute('role', 'img');
  span.setAttribute('aria-label', STATUS_LABEL[st]);
  const hasText = !!el.textContent?.trim();
  if (hasText) {
    // chip with text: icon goes in front of the label, in the chip's own text colour
    span.setAttribute('style', 'margin-right:4px;font-weight:800');
    return { node: span, parent: el, before: el.firstChild };
  }
  // empty dot or cell: icon centred inside, black or white for contrast
  const h = el.getBoundingClientRect().height;
  const ink = contrastRatio([0, 0, 0], bg) >= contrastRatio([255, 255, 255], bg) ? '#000' : '#fff';
  const size = Math.max(8, Math.min(14, h * 0.85));
  span.setAttribute('style', `display:block;width:100%;height:100%;text-align:center;font:800 ${size}px/${h}px system-ui,sans-serif;color:${ink};overflow:hidden`);
  return { node: span, parent: el, before: null };
}

// series names from legend entries that use the same colour
function legendNames(s: ScannedSet): Map<string, string> {
  const names = new Map<string, string>();
  for (const c of s.colours) {
    for (const u of c.uses) {
      const r = u.el.getBoundingClientRect();
      if (r.width > 40 || r.height > 24) continue;
      let text = '';
      if (u.el instanceof SVGElement) {
        const next = u.el.nextElementSibling;
        if (next?.tagName.toLowerCase() === 'text') text = next.textContent ?? '';
      } else {
        text = u.el.parentElement?.textContent ?? '';
      }
      text = text.trim().replace(/\s+/g, ' ');
      if (text && text.length <= 30) {
        names.set(c.hex, text);
        break;
      }
    }
  }
  return names;
}

function directLabel(el: Element, name: string, hex: string, placed: Map<Element, number[]>): Addition | null {
  const end = endPoint(el);
  const svg = (el as SVGElement).ownerSVGElement;
  if (!end || !svg) return null;
  const ys = placed.get(svg) ?? [];
  let y = end.y - 8;
  // nudge away from labels already placed in this chart
  while (ys.some((p) => Math.abs(p - y) < 13)) y -= 13;
  ys.push(y);
  placed.set(svg, ys);
  const text = mark(document.createElementNS(SVG_NS, 'text'));
  text.setAttribute('x', String(end.x));
  text.setAttribute('y', String(y));
  text.setAttribute('text-anchor', 'end');
  text.setAttribute('font-size', '12');
  text.setAttribute('font-weight', '700');
  text.setAttribute('font-family', 'system-ui, sans-serif');
  text.setAttribute('fill', hex);
  text.setAttribute('stroke', '#ffffff');
  text.setAttribute('stroke-width', '3');
  text.setAttribute('paint-order', 'stroke');
  text.textContent = name;
  return { node: text, parent: el.parentNode!, before: null };
}

function endPoint(el: Element): { x: number; y: number } | null {
  if (el instanceof SVGPolylineElement && el.points.numberOfItems) {
    const p = el.points.getItem(el.points.numberOfItems - 1);
    return { x: p.x, y: p.y };
  }
  if (el instanceof SVGGeometryElement) {
    const len = el.getTotalLength();
    const p = el.getPointAtLength(len);
    return { x: p.x, y: p.y };
  }
  return null;
}

function pathLength(el: Element): number {
  return el instanceof SVGGeometryElement ? el.getTotalLength() : 0;
}

function isArea(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width * r.height > 150;
}

function mark<T extends Element>(el: T): T {
  el.setAttribute('data-chromafix', '');
  return el;
}
