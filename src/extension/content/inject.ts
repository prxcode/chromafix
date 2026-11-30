export interface Override {
  el: Element;
  prop: string;
  value: string;
}

// a node we add to the page (icon, label), inserted before `before` or appended
export interface Addition {
  node: Node;
  parent: Node;
  before: Node | null;
}

interface Saved {
  value: string;
  priority: string;
}

const DEFS_ID = 'chromafix-defs';
const originals = new Map<Element, Map<string, Saved>>();
let plan: Override[] = [];
let patterns: string[] = [];
let additions: Addition[] = [];

function styleOf(el: Element): CSSStyleDeclaration {
  return (el as HTMLElement | SVGElement).style;
}

function set(o: Override): void {
  const style = styleOf(o.el);
  if (!originals.has(o.el)) originals.set(o.el, new Map());
  const saved = originals.get(o.el)!;
  if (!saved.has(o.prop)) {
    saved.set(o.prop, { value: style.getPropertyValue(o.prop), priority: style.getPropertyPriority(o.prop) });
  }
  style.setProperty(o.prop, o.value, 'important');
}

function restore(): void {
  for (const [el, props] of originals) {
    const style = styleOf(el);
    for (const [prop, s] of props) {
      if (s.value) style.setProperty(prop, s.value, s.priority);
      else style.removeProperty(prop);
    }
  }
  originals.clear();
  for (const a of additions) (a.node as ChildNode).remove();
  document.getElementById(DEFS_ID)?.remove();
}

function mount(): void {
  if (patterns.length && !document.getElementById(DEFS_ID)) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = DEFS_ID;
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
    svg.innerHTML = `<defs>${patterns.join('')}</defs>`;
    document.body.appendChild(svg);
  }
  for (const a of additions) {
    if (a.parent.isConnected) a.parent.insertBefore(a.node, a.before && a.before.parentNode === a.parent ? a.before : null);
  }
  plan.forEach(set);
}

// apply a new plan, replacing any previous one
export function applyPlan(next: Override[], defs: string[] = [], adds: Addition[] = []): void {
  restore();
  plan = next;
  patterns = defs;
  additions = adds;
  mount();
}

// show the original page but keep the plan for toggling back
export function suspend(): void {
  restore();
}

export function resume(): void {
  restore();
  mount();
}

export function clearPlan(): void {
  restore();
  plan = [];
  patterns = [];
  additions = [];
}

// redundant cues: patterns for fills, dashes for lines
const ANGLES = [45, -45, 0, 90];
const DASHES = ['8 4', '2 4', '10 4 2 4', '1 6'];

export function patternCue(index: number, hex: string): { def: string; url: string; css: string; dash: string } {
  const k = index % ANGLES.length;
  const id = `chromafix-pat-${hex.slice(1)}-${k}`;
  const angle = ANGLES[k];
  const def =
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(${angle})">` +
    `<rect width="6" height="6" fill="${hex}"/><rect width="2" height="6" fill="#ffffff" fill-opacity="0.55"/></pattern>`;
  const css = `repeating-linear-gradient(${angle + 90}deg, rgba(255,255,255,0.55) 0 2px, transparent 2px 6px)`;
  return { def, url: `url(#${id})`, css, dash: DASHES[k] };
}
