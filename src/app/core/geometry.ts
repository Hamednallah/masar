export interface Pt { x: number; y: number }

/** Metro-map route: straight, one 45 degree run, straight. */
export function route(a: Pt, b: Pt): Pt[] {
  const dx = b.x - a.x, dy = b.y - a.y;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (ax < 1 || ay < 1 || Math.abs(ax - ay) < 1) return [a, b];
  const diag = Math.min(ax, ay), straight = (Math.max(ax, ay) - diag) / 2;
  const sx = Math.sign(dx), sy = Math.sign(dy);
  const p = ax > ay ? { x: a.x + sx * straight, y: a.y } : { x: a.x, y: a.y + sy * straight };
  return [a, p, { x: p.x + sx * diag, y: p.y + sy * diag }, b];
}

export const d = (pts: Pt[]) => 'M' + pts.map(p => `${p.x} ${p.y}`).join('L');

export function pointAt(pts: Pt[], f: number): Pt {
  const len = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  let left = Math.min(1, Math.max(0, f)) * len.reduce((s, l) => s + l, 0);
  for (let i = 0; i < len.length; i++) {
    if (left <= len[i]) {
      const k = len[i] ? left / len[i] : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
    }
    left -= len[i];
  }
  return pts[pts.length - 1];
}

/** Accelerate out of a station, brake into the next. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
