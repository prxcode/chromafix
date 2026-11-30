import type { RGB } from '../../core/types';
import { chroma, hexToRgb, parseCssColor, rgbToHex } from '../../core/color/convert';
import { nameColour } from '../../core/color/names';
import { withRawPage } from './filter';

const TIP_ID = 'chromafix-namer';
const MEDIA = 'img, picture, video, canvas, svg image, iframe, embed, object';
let active = false;

// cached screenshot of the visible tab, for pixels that have no css colour (photos, video)
let shot: { ctx: CanvasRenderingContext2D; scale: number } | null = null;
let shooting = false;
let recapture = 0;

// hover any element to hear its colour in words; click to sample any pixel (images too)
export function setNaming(on: boolean): void {
  if (on === active) return;
  active = on;
  if (on) {
    void capture();
    addEventListener('scroll', scheduleCapture, true);
    addEventListener('resize', scheduleCapture);
    addEventListener('mousemove', onMove, true);
    addEventListener('click', onClick, true);
    addEventListener('keydown', onKey, true);
  } else {
    shot = null;
    clearTimeout(recapture);
    removeEventListener('scroll', scheduleCapture, true);
    removeEventListener('resize', scheduleCapture);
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

function scheduleCapture(): void {
  shot = null;
  clearTimeout(recapture);
  recapture = window.setTimeout(() => void capture(), 250);
}

async function capture(): Promise<void> {
  if (shooting || !active) return;
  shooting = true;
  const tip = document.getElementById(TIP_ID);
  if (tip) tip.style.visibility = 'hidden';
  try {
    const grab = () => withRawPage(() => chrome.runtime.sendMessage({ kind: 'CAPTURE' }));
    let res = await grab();
    // the first capture after a load or scroll can fail once while the frame settles
    if (!res?.ok) {
      await new Promise((r) => setTimeout(r, 300));
      res = await grab();
    }
    if (!res?.ok) return;
    const bitmap = await createImageBitmap(await (await fetch(res.dataUrl)).blob());
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0);
    shot = { ctx, scale: bitmap.width / innerWidth };
  } catch {
    shot = null;
  } finally {
    shooting = false;
    if (tip) tip.style.visibility = '';
  }
}

// average a small patch so one noisy pixel in a photo does not decide the name
function pixelAt(x: number, y: number): RGB | null {
  if (!shot) return null;
  const s = shot.scale;
  const px = Math.round(x * s);
  const py = Math.round(y * s);
  const r = Math.max(1, Math.round(s));
  const d = shot.ctx.getImageData(Math.max(0, px - r), Math.max(0, py - r), r * 2 + 1, r * 2 + 1).data;
  let R = 0, G = 0, B = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    R += d[i]; G += d[i + 1]; B += d[i + 2]; n++;
  }
  return n ? [R / n, G / n, B / n] : null;
}

function onMove(e: MouseEvent): void {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el || el.closest(`#${TIP_ID}`)) return;
  // elements with their own colour: exact css value. photos, video and the rest: the real pixel
  const own = el.matches(MEDIA) ? null : ownColour(el);
  if (own) {
    show(e.clientX, e.clientY, own, 'Click to sample the exact pixel');
    return;
  }
  const px = pixelAt(e.clientX, e.clientY);
  if (px) {
    show(e.clientX, e.clientY, px, el.matches(MEDIA) || hasBgImage(el) ? 'Colour in this image' : 'Colour under the pointer');
    return;
  }
  // never guess a photo's colour from the card behind it
  if (el.matches(MEDIA) || hasBgImage(el)) {
    show(e.clientX, e.clientY, null, 'Click to sample this image');
    return;
  }
  const fallback = colourOf(el);
  show(e.clientX, e.clientY, fallback, fallback ? 'Click to sample the exact pixel' : 'Click to sample this pixel');
}

// a colour this element paints itself (not inherited from a parent background)
function ownColour(el: Element): RGB | null {
  const cs = getComputedStyle(el);
  if (el instanceof SVGElement) {
    const fill = cs.fill !== 'none' ? parseCssColor(cs.fill) : null;
    if (fill) return fill;
    const stroke = cs.stroke !== 'none' ? parseCssColor(cs.stroke) : null;
    if (stroke) return stroke;
  }
  if (hasBgImage(el)) return null;
  const bg = parseCssColor(cs.backgroundColor);
  const ownText = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
  if (bg && chroma(bg) >= 4) return bg;
  if (ownText) return parseCssColor(cs.color);
  return bg;
}

function hasBgImage(el: Element): boolean {
  return getComputedStyle(el).backgroundImage.includes('url(');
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
