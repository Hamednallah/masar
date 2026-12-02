import type { Pt } from '../core/geometry';
import type { ChartMove, Mark, StateChart } from '../core/model';
import { SHEET, maxWidth, noteBox, sizeOf, textW } from '../core/notation';

export const CORNER = 18, LABEL_PX = 20, CROP = 24;
const PAIR = 14, LOOP_OUT = 32;
export interface LShape { id: string; kind: 'state' | 'start' | 'end' | 'choice'; x: number; y: number; w: number; h: number; label: string; mark?: Mark }
export interface LLabel { text: string; cx: number; cy: number; w: number; h: number }
export interface LMove { i: number; pts: Pt[]; ux: number; uy: number; label?: LLabel; mark?: Mark; mid: Pt }
export interface StLayout { view: { x: number; y: number; w: number; h: number }; shapes: LShape[]; moves: LMove[]; note?: { x: number; y: number; w: number; h: number; lines: string[] }; problems: string[] }
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** What a line is clipped against: a state shape, or a square-cornered box of a table or class. */
export interface Clip { kind: LShape['kind'] | 'box'; x: number; y: number; w: number; h: number }

/** Zero on the border, negative inside, growing along any ray out of the centre. */
function gauge(s: Clip, q: Pt) {
  const dx = Math.abs(q.x - s.x), dy = Math.abs(q.y - s.y);
  if (s.kind === 'state' || s.kind === 'box') {
    const k = s.kind === 'box' ? 0 : CORNER, ax = dx - (s.w / 2 - k), ay = dy - (s.h / 2 - k);
    return Math.hypot(Math.max(ax, 0), Math.max(ay, 0)) + Math.min(Math.max(ax, ay), 0) - k;
  }
  return s.kind === 'choice' ? dx / (s.w / 2) + dy / (s.h / 2) - 1 : Math.hypot(dx, dy) - s.w / 2;
}

export function border(s: Clip, toward: Pt, from: Pt = s): Pt {
  const dx = toward.x - from.x, dy = toward.y - from.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  let lo = 0, hi = SHEET.w;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (gauge(s, { x: from.x + ux * mid, y: from.y + uy * mid }) < 0) lo = mid;
    else hi = mid;
  }
  return { x: Math.round((from.x + ux * lo) * 100) / 100, y: Math.round((from.y + uy * lo) * 100) / 100 };
}

export const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
export const crosses = (a: Pt, b: Pt, r: Box) => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
  for (let t = 0; t <= n; t++) {
    const x = a.x + ((b.x - a.x) * t) / n, y = a.y + ((b.y - a.y) * t) / n;
    if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) return true;
  }
  return false;
};

const box = (s: LShape): Box => ({ x0: s.x - s.w / 2, y0: s.y - s.h / 2, x1: s.x + s.w / 2, y1: s.y + s.h / 2 });

export interface Seg { p: Pt; q: Pt; len: number }
export const segments = (pts: Pt[]): Seg[] => pts.slice(1).map((q, k) => ({ p: pts[k], q, len: Math.hypot(q.x - pts[k].x, q.y - pts[k].y) }));
export const labelBox = (l: LLabel): Box => ({ x0: l.cx - l.w / 2, y0: l.cy - l.h / 2, x1: l.cx + l.w / 2, y1: l.cy + l.h / 2 });
/** Places beside a segment for a label, nearest the middle first: above or right of it, then the other side. `out` is the side a pair of lines leans away from. */
export function labelTries(text: string, seg: Seg, out?: Pt, gap = 8): LLabel[] {
  const w = Math.ceil(textW(text, LABEL_PX)) + 8, h = 24;
  let nx = -(seg.q.y - seg.p.y) / seg.len, ny = (seg.q.x - seg.p.x) / seg.len;
  if (ny > 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }
  const first = out && nx * out.x + ny * out.y < 0 ? -1 : 1, off = Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2) + gap;
  return [0.5, 0.35, 0.65].flatMap(t => [first, -first].map(side => {
    const cx = seg.p.x + (seg.q.x - seg.p.x) * t + nx * off * side, cy = seg.p.y + (seg.q.y - seg.p.y) * t + ny * off * side;
    return { text, cx: Math.round(cx), cy: Math.round(cy), w, h };
  }));
}

/** A loop on the right of the state, or on its top when a state or another line is in the way. */
function selfLoop(s: LShape, others: Box[], lines: Pt[][], lw: number): Pt[] {
  const right = (): Pt[] => {
    const a = border(s, { x: s.x + s.w / 2, y: s.y - s.h / 4 }), b = border(s, { x: s.x + s.w / 2, y: s.y + s.h / 4 }), out = Math.max(a.x, b.x) + LOOP_OUT;
    return [a, { x: out, y: a.y }, { x: out, y: b.y }, b];
  };
  const top = (): Pt[] => {
    const a = border(s, { x: s.x - s.w / 4, y: s.y - s.h / 2 }), b = border(s, { x: s.x + s.w / 4, y: s.y - s.h / 2 }), out = Math.min(a.y, b.y) - LOOP_OUT;
    return [a, { x: a.x, y: out }, { x: b.x, y: out }, b];
  };
  const r = right(), zone = { x0: r[0].x, y0: s.y - s.h / 2, x1: r[1].x + 12 + lw, y1: s.y + s.h / 2 };
  const blocked = others.some(o => overlap(o, zone) || r.slice(1).some((q, k) => crosses(r[k], q, o))) || lines.some(l => l.slice(1).some((q, k) => crosses(l[k], q, zone)));
  return blocked ? top() : r;
}

/** Positions from the author. Lines run border to border, labels sit clear of every shape, line and label. */
export function layoutState(c: StateChart): StLayout {
  const shapes: LShape[] = c.states.map(s => ({ id: s.id, kind: s.kind ?? 'state', x: s.x, y: s.y, ...sizeOf(s), label: s.label ?? '', mark: s.mark }));
  const at = new Map(shapes.map(s => [s.id, s])), problems: string[] = [];
  const pairs = (m: ChartMove) => !m.via && m.from !== m.to && at.get(m.from)!.kind === 'state' && at.get(m.to)!.kind === 'state' && c.moves.some(o => !o.via && o.from === m.to && o.to === m.from);
  const sides: (Pt | undefined)[] = [];
  const route = (m: ChartMove, i: number): Pt[] => {
    const a = at.get(m.from)!, b = at.get(m.to)!, via = (m.via ?? []).map(([x, y]) => ({ x, y }));
    if (!pairs(m)) return [border(a, via[0] ?? b), ...via, border(b, via.at(-1) ?? a)];
    const len = Math.hypot(b.x - a.x, b.y - a.y), n = { x: ((b.y - a.y) / len), y: -((b.x - a.x) / len) };
    const oa = { x: a.x + n.x * PAIR, y: a.y + n.y * PAIR }, ob = { x: b.x + n.x * PAIR, y: b.y + n.y * PAIR };
    sides[i] = n;
    return [border(a, ob, oa), border(b, oa, ob)];
  };
  const lines = c.moves.map((m, i) => (m.from === m.to ? [] : route(m, i)));
  const moves: LMove[] = c.moves.map((m, i) => {
    const a = at.get(m.from)!, pts = m.from === m.to ? selfLoop(a, shapes.filter(s => s !== a).map(box), lines, m.text ? Math.ceil(textW(m.text, LABEL_PX)) + 8 : 0) : lines[i];
    const p = pts.at(-2)!, q = pts.at(-1)!, len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { i, pts, ux: (q.x - p.x) / len, uy: (q.y - p.y) / len, mark: m.mark, mid: p };
  });
  // The segment a label and a mark sit on: the longest, or the far side of a loop.
  const segs = moves.map((m, i) => {
    const all = segments(m.pts);
    const seg = c.moves[i].from === c.moves[i].to ? all[1] : [...all].sort((x, y) => y.len - x.len)[0];
    m.mid = { x: (seg.p.x + seg.q.x) / 2, y: (seg.p.y + seg.q.y) / 2 };
    return seg;
  });
  const note = c.note && { x: c.note.x, y: c.note.y, ...noteBox(c.note.text) };
  const noteRect: Box | undefined = note && { x0: note.x, y0: note.y, x1: note.x + note.w, y1: note.y + note.h };
  const solid: Box[] = [...shapes.map(s => ({ x0: s.x - s.w / 2 - 6, y0: s.y - s.h / 2 - 6, x1: s.x + s.w / 2 + 6, y1: s.y + s.h / 2 + 6 })), ...(noteRect ? [noteRect] : [])];
  const placed: Box[] = [];
  const clear = (r: Box) => r.x0 >= 0 && r.x1 <= SHEET.w && r.y0 >= 0 && r.y1 <= SHEET.h && !solid.some(o => overlap(o, r)) && !placed.some(o => overlap({ x0: o.x0 - 3, y0: o.y0 - 3, x1: o.x1 + 3, y1: o.y1 + 3 }, r)) && !moves.some(m => m.pts.slice(1).some((q, k) => crosses(m.pts[k], q, r)));

  c.moves.forEach((m, i) => {
    if (!m.text) return;
    const tries = labelTries(m.text, segs[i], sides[i]);
    const found = tries.find(l => clear(labelBox(l)));
    if (!found) problems.push(`the label "${m.text}" of the move from ${m.from} to ${m.to} has no free place`);
    const label = found ?? tries[0];
    placed.push(labelBox(label));
    moves[i].label = label;
  });

  c.moves.forEach((m, i) => {
    for (const s of shapes) if (s.id !== m.from && s.id !== m.to && moves[i].pts.slice(1).some((q, k) => crosses(moves[i].pts[k], q, box(s)))) problems.push(`the move from ${m.from} to ${m.to} runs through ${s.label || s.id}`);
  });
  if (noteRect) for (const s of shapes) if (overlap(noteRect, box(s))) problems.push(`the note covers state ${s.label || s.id}`);

  const all: Box[] = [...shapes.map(box), ...(noteRect ? [noteRect] : []), ...placed, ...moves.flatMap(m => m.pts.map(p => ({ x0: p.x, y0: p.y, x1: p.x, y1: p.y })))];
  const x0 = Math.min(...all.map(b => b.x0)) - CROP, y0 = Math.min(...all.map(b => b.y0)) - CROP;
  const view = { x: x0, y: y0, w: Math.max(...all.map(b => b.x1)) + CROP - x0, h: Math.max(...all.map(b => b.y1)) + CROP - y0 };
  if (all.length && view.w > maxWidth(15)) problems.push(`the chart is ${view.w} units wide, at most ${maxWidth(15)}: bring the states closer`);
  return { view: all.length ? view : { x: 0, y: 0, w: SHEET.w, h: SHEET.h }, shapes, moves, note, problems };
}
