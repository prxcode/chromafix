import type { SimMode } from '../../core/types';
import { simMatrix } from '../../core/simulate';
import { parseCssColor } from '../../core/color/convert';
import { luminance } from '../../core/color/contrast';
import type { PageTheme } from '../shared/messages';

const SVG_ID = 'chromafix-sim-svg';
const FILTER_ID = 'chromafix-sim';
const THEME_STYLE_ID = 'chromafix-theme';
// invert brightness but keep hues; media is flipped back so photos look normal.
// dark mode uses a partial invert so white lands on charcoal (#1f1f1f) and black text on #e0e0e0;
// light mode stays a full invert so dark pages become a clean white
const DARK_INVERT = 0.88;
function flipFor(theme: 'dark' | 'light'): { page: string; media: string } {
  const a = theme === 'dark' ? DARK_INVERT : 1;
  // invert(a) maps v -> a + v(1-2a); its inverse is invert(1) then contrast(1/(2a-1)) about 0.5
  const undo = a === 1 ? '' : ` contrast(${(1 / (2 * a - 1)).toFixed(4)})`;
  return {
    page: `invert(${a}) hue-rotate(180deg)`,
    media: `hue-rotate(180deg) invert(1)${undo}`,
  };
}

const view = {
  sim: null as SimMode | null,
  severity: 1,
  hue: 0,
  saturation: 1,
  tuneOn: true,
  theme: 'original' as PageTheme,
};

// dark: flip light pages; light: flip dark pages; never flip a page already in the asked theme
export function setPageTheme(mode: PageTheme): void {
  view.theme = mode;
  render();
}

// auto follows the os / browser colour scheme, and re-renders live when it changes
const systemDark = matchMedia('(prefers-color-scheme: dark)');
systemDark.addEventListener('change', () => {
  if (view.theme === 'system') render();
});

function resolvedTheme(): 'original' | 'dark' | 'light' {
  if (view.theme === 'system') return systemDark.matches ? 'dark' : 'light';
  return view.theme;
}

export function pageIsDark(): boolean {
  for (const el of [document.body, document.documentElement]) {
    if (!el) continue;
    const rgb = parseCssColor(getComputedStyle(el).backgroundColor);
    if (rgb) return luminance(rgb) < 0.2;
  }
  return false;
}

function flipping(): boolean {
  const theme = resolvedTheme();
  if (theme === 'original') return false;
  return theme === 'dark' ? !pageIsDark() : pageIsDark();
}

function mountThemeStyle(on: boolean): void {
  const existing = document.getElementById(THEME_STYLE_ID);
  if (!on) {
    existing?.remove();
    return;
  }
  // rebuild when switching dark <-> light, since the unflip differs
  const theme = resolvedTheme() === 'dark' ? 'dark' : 'light';
  if (existing?.getAttribute('data-theme') === theme) return;
  existing?.remove();
  const style = document.createElement('style');
  style.setAttribute('data-theme', theme);
  style.id = THEME_STYLE_ID;
  style.setAttribute('data-chromafix', '');
  // pin the canvas colour so the flip covers the whole viewport, then unflip media.
  // <canvas> is left flipped: apps like google docs / sheets draw the document itself on canvas,
  // so unflipping it leaves a bright white page inside a dark ui
  const bg = pageIsDark() ? '#000' : '#fff';
  style.textContent = `html { background-color: ${bg} !important; }
img, video, picture, iframe, embed, object, svg image, [style*="url("] { filter: ${flipFor(theme).media} !important; }`;
  (document.head ?? document.documentElement).appendChild(style);
}

// page-wide preview of what a cvd viewer sees
export function setSimulation(mode: SimMode | null, severity: number): void {
  view.sim = mode;
  view.severity = severity;
  render();
}

// manual tuning applied on top of the page, before simulation
export function setTuning(hue: number, saturation: number): void {
  view.hue = hue;
  view.saturation = saturation;
  render();
}

export function setTuningVisible(on: boolean): void {
  view.tuneOn = on;
  render();
}

function render(): void {
  const root = document.documentElement;
  const parts: string[] = [];
  const flip = view.tuneOn && flipping();
  mountThemeStyle(flip);
  if (flip) parts.push(flipFor(resolvedTheme() === 'dark' ? 'dark' : 'light').page);
  if (view.tuneOn && view.hue) parts.push(`hue-rotate(${view.hue}deg)`);
  if (view.tuneOn && view.saturation !== 1) parts.push(`saturate(${view.saturation})`);
  if (view.sim) {
    mountFilter(view.sim, view.severity);
    parts.push(`url(#${FILTER_ID})`);
  } else {
    document.getElementById(SVG_ID)?.remove();
  }
  if (parts.length) root.style.setProperty('filter', parts.join(' '), 'important');
  else root.style.removeProperty('filter');
}

function mountFilter(mode: SimMode, severity: number): void {
  const m = simMatrix(mode, severity);
  const values = [m[0], m[1], m[2], 0, 0, m[3], m[4], m[5], 0, 0, m[6], m[7], m[8], 0, 0, 0, 0, 0, 1, 0].join(' ');
  let svg = document.getElementById(SVG_ID) as Element | null;
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = SVG_ID;
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    // linearRGB matches how the machado matrices are defined
    svg.innerHTML = `<filter id="${FILTER_ID}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values=""/></filter>`;
    document.body.appendChild(svg);
  }
  svg.querySelector('feColorMatrix')!.setAttribute('values', values);
}

// run with our filters briefly removed, so a screenshot shows the page's real colours
export async function withRawPage<T>(fn: () => Promise<T>): Promise<T> {
  const hadFilter = !!document.documentElement.style.getPropertyValue('filter');
  if (hadFilter) {
    document.documentElement.style.removeProperty('filter');
    mountThemeStyle(false);
    // let the browser paint the unfiltered frame before capturing
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  try {
    return await fn();
  } finally {
    if (hadFilter) render();
  }
}
