type Pt = [number, number];

const OVERLAY_ID = 'chromafix-overlay';
const TOAST_ID = 'chromafix-toast';

// full-page layer where the user draws a loop around the broken part
export function startCircle(onDone: (poly: Pt[]) => void): void {
  document.getElementById(OVERLAY_ID)?.remove();
  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('style', 'position:fixed;inset:0;z-index:2147483646;cursor:crosshair;background:rgba(0,0,0,0.08)');
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  canvas.setAttribute('style', 'width:100%;height:100%;display:block');
  const hint = document.createElement('div');
  hint.textContent = 'Draw around the colours you cannot tell apart · Esc to cancel';
  hint.setAttribute('style', bannerStyle('top:16px'));
  overlay.append(canvas, hint);
  document.documentElement.appendChild(overlay);

  const ctx = canvas.getContext('2d')!;
  ctx.scale(devicePixelRatio, devicePixelRatio);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0072b2';
  ctx.setLineDash([8, 6]);
  const pts: Pt[] = [];
  let drawing = false;

  const close = () => {
    overlay.remove();
    removeEventListener('keydown', onKey, true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  addEventListener('keydown', onKey, true);

  overlay.addEventListener('pointerdown', (e) => {
    drawing = true;
    pts.length = 0;
    pts.push([e.clientX, e.clientY]);
    overlay.setPointerCapture(e.pointerId);
  });
  overlay.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const [lx, ly] = pts[pts.length - 1];
    pts.push([e.clientX, e.clientY]);
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(e.clientX, e.clientY);
    ctx.stroke();
  });
  overlay.addEventListener('pointerup', () => {
    if (!drawing) return;
    drawing = false;
    close();
    if (pts.length > 5) onDone([...pts]);
  });
}

function inside([x, y]: Pt, poly: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// an element counts if any point of a 3x3 grid over its box falls inside the loop
export function inRegion(poly: Pt[]): (el: Element) => boolean {
  return (el) => {
    const r = el.getBoundingClientRect();
    for (const fx of [0.1, 0.5, 0.9]) {
      for (const fy of [0.1, 0.5, 0.9]) {
        if (inside([r.left + r.width * fx, r.top + r.height * fy], poly)) return true;
      }
    }
    return false;
  };
}

export function toast(text: string): void {
  document.getElementById(TOAST_ID)?.remove();
  const el = document.createElement('div');
  el.id = TOAST_ID;
  el.textContent = text;
  el.setAttribute('style', bannerStyle('bottom:24px') + ';max-width:min(520px,90vw);text-align:center;line-height:1.4');
  document.documentElement.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

function bannerStyle(pos: string): string {
  return `position:fixed;${pos};left:50%;transform:translateX(-50%);z-index:2147483647;background:#16181d;color:#fff;` +
    'font:600 14px system-ui,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.25);pointer-events:none';
}
