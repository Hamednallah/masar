export interface Pt { x: number; y: number }

/** Along the long axis first, then across: one corner, and the same road in both directions. */
export function route(a: Pt, b: Pt): Pt[] {
  if (a.x === b.x || a.y === b.y) return [a, b];
  if (a.x > b.x) return route(b, a).reverse();
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? [a, { x: b.x, y: a.y }, b] : [a, { x: a.x, y: b.y }, b];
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

export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
