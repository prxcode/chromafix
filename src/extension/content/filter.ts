import type { SimMode } from '../../core/types';
import { simMatrix } from '../../core/simulate';

const SVG_ID = 'chromafix-sim-svg';
const FILTER_ID = 'chromafix-sim';

const view = {
  sim: null as SimMode | null,
  severity: 1,
  hue: 0,
  saturation: 1,
  tuneOn: true,
};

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
