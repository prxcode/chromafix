import type { RGB } from '../../core/types';
import { chroma, hexToRgb, parseCssColor, rgbToHex } from '../../core/color/convert';
import { nameColour } from '../../core/color/names';

const TIP_ID = 'chromafix-namer';
let active = false;

// hover any element to hear its colour in words; click to sample any pixel (images too)
export function setNaming(on: boolean): void {
  if (on === active) return;
  active = on;
  if (on) {
    addEventListener('mousemove', onMove, true);
    addEventListener('click', onClick, true);
    addEventListener('keydown', onKey, true);
  } else {
    removeEventListener('mousemove', onMove, true);
    removeEventListener('click', onClick, true);
    removeEventListener('keydown', onKey, true);
    document.getElementById(TIP_ID)?.remove();
  }
}

export function isNaming(): boolean {
  return active;
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') setNaming(false);
}

function onMove(e: MouseEvent): void {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || el.closest(`#${TIP_ID}`)) return;
  const picked = colourOf(el);
  if (!picked) {
    show(e.clientX, e.clientY, null, el.tagName === 'IMG' ? 'Click to sample this image' : 'No colour here');
    return;
  }
  show(e.clientX, e.clientY, picked, 'Click to sample the exact pixel');
}

async function onClick(e: MouseEvent): Promise<void> {
  const Dropper = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
  if (!Dropper) return;
  e.preventDefault();
  e.stopPropagation();
  const { clientX: x, clientY: y } = e;
  try {
    const res = await new Dropper().open();
    show(x, y, parseCssColor(res.sRGBHex) ?? hexToRgb(res.sRGBHex), 'Sampled pixel', true);
  } catch {
    // user pressed escape in the picker
  }
}

// the colour that carries meaning for this element
function colourOf(el: Element): RGB | null {
  const cs = getComputedStyle(el);
  if (el instanceof SVGElement) {
    const fill = cs.fill !== 'none' ? parseCssColor(cs.fill) : null;
    if (fill) return fill;
    const stroke = cs.stroke !== 'none' ? parseCssColor(cs.stroke) : null;
    if (stroke) return stroke;
  }
  const bg = parseCssColor(cs.backgroundColor);
  if (bg && chroma(bg) >= 4) return bg;
  const ownText = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
  if (ownText) return parseCssColor(cs.color);
  if (bg) return bg;
  return el.parentElement ? colourOf(el.parentElement) : null;
}

function show(x: number, y: number, rgb: RGB | null, hint: string, pinned = false): void {
  let tip = document.getElementById(TIP_ID);
  if (!tip) {
    tip = document.createElement('div');
    tip.id = TIP_ID;
    tip.setAttribute('data-chromafix', '');
    tip.setAttribute('role', 'status');
    tip.setAttribute('aria-live', 'polite');
    document.documentElement.appendChild(tip);
  }
  const left = Math.min(x + 16, innerWidth - 250);
  const top = Math.min(y + 18, innerHeight - 90);
  tip.setAttribute('style', `position:fixed;left:${left}px;top:${top}px;z-index:2147483647;background:#16181d;color:#fff;border-radius:10px;` +
    `padding:8px 10px;font:13px/1.35 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);pointer-events:none;max-width:240px;` +
    (pinned ? 'outline:2px solid #56b4e9;' : ''));
  if (!rgb) {
    tip.innerHTML = `<div style="opacity:.75">${hint}</div>`;
    return;
  }
  const n = nameColour(rgb);
  const hex = rgbToHex(rgb);
  tip.innerHTML =
    `<div style="display:flex;gap:8px;align-items:center"><span style="width:22px;height:22px;border-radius:5px;background:${hex};border:1px solid rgba(255,255,255,.4);flex:none"></span>` +
    `<div><div style="font-weight:700;font-size:14px">${n.name}</div><div style="opacity:.8">${capital(n.family)} · ${hex}</div></div></div>` +
    `<div style="opacity:.6;font-size:11px;margin-top:4px">${hint} · Esc to stop</div>`;
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
