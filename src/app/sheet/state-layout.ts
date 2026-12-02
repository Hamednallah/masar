import type { Pt } from '../core/geometry';
import type { Mark, StateChart } from '../core/model';
import { SHEET, noteBox, sizeOf, textW } from '../core/notation';

export const CORNER = 18, LABEL_PX = 20;
export interface LShape { id: string; kind: 'state' | 'start' | 'end' | 'choice'; x: number; y: number; w: number; h: number; label: string; mark?: Mark }
export interface LLabel { text: string; cx: number; cy: number; w: number; h: number }
export interface LMove { i: number; pts: Pt[]; ux: number; uy: number; label?: LLabel; mark?: Mark }
export interface StLayout { w: number; h: number; shapes: LShape[]; moves: LMove[]; note?: { x: number; y: number; w: number; h: number; lines: string[] } }
interface Box { x0: number; y0: number; x1: number; y1: number }

/** Zero on the border, negative inside, growing along any ray out of the centre. */
function gauge(s: LShape, q: Pt) {
  const dx = Math.abs(q.x - s.x), dy = Math.abs(q.y - s.y);
  if (s.kind === 'state') {
    const ax = dx - (s.w / 2 - CORNER), ay = dy - (s.h / 2 - CORNER);
    return Math.hypot(Math.max(ax, 0), Math.max(ay, 0)) + Math.min(Math.max(ax, ay), 0) - CORNER;
  }
  return s.kind === 'choice' ? dx / (s.w / 2) + dy / (s.h / 2) - 1 : Math.hypot(dx, dy) - s.w / 2;
}

function border(s: LShape, toward: Pt): Pt {
  const dx = toward.x - s.x, dy = toward.y - s.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  let lo = 0, hi = SHEET.w;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (gauge(s, { x: s.x + ux * mid, y: s.y + uy * mid }) < 0) lo = mid;
    else hi = mid;
  }
  return { x: Math.round((s.x + ux * lo) * 100) / 100, y: Math.round((s.y + uy * lo) * 100) / 100 };
}

const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const crosses = (a: Pt, b: Pt, r: Box) => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
  for (let t = 0; t <= n; t++) {
    const x = a.x + ((b.x - a.x) * t) / n, y = a.y + ((b.y - a.y) * t) / n;
    if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true;
  }
  return false;
};

/** Positions from the author. Lines run border to border, labels sit clear of every shape, line and label. */
export function layoutState(c: StateChart): StLayout {
  const shapes: LShape[] = c.states.map(s => ({ id: s.id, kind: s.kind ?? 'state', x: s.x, y: s.y, ...sizeOf(s), label: s.label ?? '', mark: s.mark }));
  const at = new Map(shapes.map(s => [s.id, s]));
  const moves: LMove[] = c.moves.map((m, i) => {
    const a = at.get(m.from)!, b = at.get(m.to)!, via = (m.via ?? []).map(([x, y]) => ({ x, y }));
    const pts = [border(a, via[0] ?? b), ...via, border(b, via.at(-1) ?? a)];
    const p = pts.at(-2)!, q = pts.at(-1)!, len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { i, pts, ux: (q.x - p.x) / len, uy: (q.y - p.y) / len, mark: m.mark };
  });
  const note = c.note && { x: c.note.x, y: c.note.y, ...noteBox(c.note.text) };
  const solid: Box[] = [...shapes.map(s => ({ x0: s.x - s.w / 2 - 6, y0: s.y - s.h / 2 - 6, x1: s.x + s.w / 2 + 6, y1: s.y + s.h / 2 + 6 })), ...(note ? [{ x0: note.x, y0: note.y, x1: note.x + note.w, y1: note.y + note.h }] : [])];
  const placed: Box[] = [];
  const clear = (r: Box) => r.x0 >= 0 && r.x1 <= SHEET.w && r.y0 >= 0 && r.y1 <= SHEET.h && ![...solid, ...placed].some(o => overlap(o, r)) && !moves.some(m => m.pts.slice(1).some((q, k) => crosses(m.pts[k], q, r)));

  c.moves.forEach((m, i) => {
    if (!m.text) return;
    const pts = moves[i].pts, w = Math.ceil(textW(m.text, LABEL_PX)) + 8, h = 24;
    const seg = pts.slice(1).map((q, k) => ({ p: pts[k], q, len: Math.hypot(q.x - pts[k].x, q.y - pts[k].y) })).sort((x, y) => y.len - x.len)[0];
    let nx = -(seg.q.y - seg.p.y) / seg.len, ny = (seg.q.x - seg.p.x) / seg.len;
    if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
    const off = Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2) + 8;
    const tries = [0.5, 0.35, 0.65].flatMap(t => [1, -1].map(side => {
      const cx = seg.p.x + (seg.q.x - seg.p.x) * t + nx * off * side, cy = seg.p.y + (seg.q.y - seg.p.y) * t + ny * off * side;
      return { text: m.text!, cx: Math.round(cx), cy: Math.round(cy), w, h };
    }));
    const box = (l: LLabel): Box => ({ x0: l.cx - l.w / 2, y0: l.cy - l.h / 2, x1: l.cx + l.w / 2, y1: l.cy + l.h / 2 });
    const label = tries.find(l => clear(box(l))) ?? tries[0];
    placed.push(box(label));
    moves[i].label = label;
  });
  return { w: SHEET.w, h: SHEET.h, shapes, moves, note };
}
