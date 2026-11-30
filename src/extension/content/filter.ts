import type { SimMode } from '../../core/types';
import { simMatrix } from '../../core/simulate';

const SVG_ID = 'chromafix-sim-svg';
const FILTER_ID = 'chromafix-sim';

// page-wide preview of what a cvd viewer sees
export function setSimulation(mode: SimMode | null, severity: number): void {
  const root = document.documentElement;
  if (!mode) {
    document.getElementById(SVG_ID)?.remove();
    root.style.removeProperty('filter');
    return;
  }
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
  root.style.setProperty('filter', `url(#${FILTER_ID})`, 'important');
}
