import type { Mark, SeqFrame, SeqItem, SeqMessage, Sequence } from '../core/model';
import { isFrame, isMessage, isNote, isStop, keepOpen, maxWidth, noteBox, pairing, textW } from '../core/notation';

export const ROW = 44, SELF = 58, BAR = 12, STEP = 6, HEAD_Y = 14, HEAD_H = 46, FRAME_ROW = 34, MIN_W = 780;
const LOOP = 40, STOP_ROW = 40, STUB = 36, PAD = 14, EDGE = 12, FRAME_M = 18, FRAME_GAP = 10, MT = 20, HL = 20, SM = 20;

export interface LMsg { i: number; text: string; kind: SeqMessage['kind']; mark?: Mark; x1: number; x2: number; y: number; filled: boolean; dashed: boolean; self: boolean; loop: number; tx: number; ty: number; anchor: 'middle' | 'start'; mid: { x: number; y: number } }
export interface LBar { i: number; x: number; y: number; w: number; h: number }
export interface LNote { i: number; x: number; y: number; w: number; h: number; lines: string[] }
export interface LStop { i: number; x: number; y: number; mark?: Mark }
export interface LFrame { x: number; y: number; w: number; h: number; pw: number; op: string; guard: string; cuts: { y: number; guard: string }[] }
export interface LLife { id: string; label: string; x: number; hx: number; hw: number; y2: number }
export interface SeqLayout { w: number; h: number; lifelines: LLife[]; msgs: LMsg[]; bars: LBar[]; notes: LNote[]; stops: LStop[]; frames: LFrame[]; count: number; problems: string[] }
interface Open { call: number; depth: number; y: number; i: number; x: number }
interface Claim { a: number; b: number; w: number }
type Span = [number, number] | undefined;

/** The width of the operator tab of a frame. */
export const tabW = (op: string) => Math.ceil(textW(op, SM)) + 24;
const guardW = (g: string) => (g ? textW(`[${g}]`, SM) : 0);
/** Room a frame needs for its operator and guards, which sit at different places of its top and its dividers. */
const frameNeed = (f: SeqFrame) => Math.ceil(Math.max(tabW(f.frame) + 10 + guardW(f.parts[0].guard) + 12, ...f.parts.slice(1).map(p => 24 + guardW(p.guard))));
const hull = (a: Span, b: Span): Span => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.max(a[1], b[1])]);

/** Lifelines spaced by the texts between them, one row per message, frames as wide as what they hold. */
export function layoutSequence(s: Sequence): SeqLayout {
  const n = s.lifelines.length, ix = new Map(s.lifelines.map((l, k) => [l.id, k]));
  const { pairs, busy } = pairing(s.items);
  const hw = s.lifelines.map(l => Math.max(110, Math.ceil(textW(l.label, HL)) + 28));

  // Pass 1: every text claims distance between two lifelines, or room beside the last one.
  const gap = hw.slice(1).map((w, k) => (hw[k] + w) / 2 + PAD), claims: Claim[] = [];
  let left = hw[0] / 2 + EDGE, right = hw[n - 1] / 2 + EDGE, widest = { w: 0, text: '' };
  const see = (w: number, text: string) => { if (w > widest.w) widest = { w, text }; };
  gap.forEach((g, k) => see(g, s.lifelines[k + 1].label));
  const claim = (a: number, b: number, w: number, text: string) => {
    if (b < n) claims.push({ a, b, w });
    else right = Math.max(right, w);
    see(w / (b - a), text);
  };
  const touched = (items: SeqItem[]): number[] =>
    items.flatMap(it => (isMessage(it) ? [ix.get(it.from)!, ix.get(it.to)!] : isNote(it) ? [ix.get(it.at)!] : isStop(it) ? [ix.get(it.stop)!] : it.parts.flatMap(p => touched(p.items))));
  const scan = (items: SeqItem[]) => {
    for (const it of items) {
      if (isMessage(it)) {
        const a = ix.get(it.from)!, b = ix.get(it.to)!, tw = textW(it.text, MT);
        if (a === b) claim(a, a + 1, BAR / 2 + 2 * STEP + LOOP + 10 + tw + PAD, it.text);
        else claim(Math.min(a, b), Math.max(a, b), tw + 2 * PAD + 20, it.text);
      } else if (isFrame(it)) {
        const t = touched(it.parts.flatMap(p => p.items)), need = frameNeed(it), a = Math.min(...t), b = Math.max(...t), text = `[${it.parts[0].guard}]`;
        if (t.length) (a < b ? claim(a, b, need - 2 * FRAME_M, text) : claim(a, a + 1, need - FRAME_M + EDGE, text));
        it.parts.forEach(p => scan(p.items));
      }
    }
  };
  scan(s.items);
  for (const c of claims.sort((p, q) => p.b - p.a - (q.b - q.a))) {
    const have = gap.slice(c.a, c.b).reduce((t, g) => t + g, 0);
    if (have < c.w) for (let k = c.a; k < c.b; k++) gap[k] += (c.w - have) / (c.b - c.a);
  }
  const span = left + gap.reduce((t, g) => t + g, 0) + right;
  if (span < MIN_W) {
    for (let k = 0; k < gap.length; k++) gap[k] += (MIN_W - span) / n;
    left += (MIN_W - span) / (2 * n);
  }
  const xs: number[] = [Math.round(left)];
  gap.forEach(g => xs.push(Math.round(xs.at(-1)! + g)));
  let W = Math.ceil(Math.max(MIN_W, xs[n - 1] + right));
  const X = (id: string) => xs[ix.get(id)!];

  // Pass 2: rows from the top, in the order written.
  const out: SeqLayout = { w: W, h: 0, lifelines: [], msgs: [], bars: [], notes: [], stops: [], frames: [], count: 0, problems: [] };
  let open = new Map<string, Open[]>(s.lifelines.map(l => [l.id, []]));
  const calls = new Map<number, Open>(), ends = new Map<number, number>(), stopY = new Map<string, number>(), lastY = new Map<string, number>();
  let y = HEAD_Y + HEAD_H + 10, k = 0;
  const copy = (m: Map<string, Open[]>) => new Map<string, Open[]>([...m].map(([id, v]) => [id, [...v]]));
  const close = (o: Open, at: number) => ends.set(o.call, at);

  // Where a line meets a lifeline: the edge of the activation it is in, else the lifeline itself.
  const edge = (id: string, dir: number) => {
    const top = open.get(id)!.at(-1);
    return top ? X(id) + top.depth * STEP + (dir * BAR) / 2 : X(id);
  };

  const message = (m: SeqMessage): Span => {
    const idx = k++, i = out.count++, self = m.from === m.to, dir = self || X(m.to) > X(m.from) ? 1 : -1;
    const top = y, ly = self ? top + 38 : top + 32, stack = open.get(m.from)!;
    const link = m.kind === 'reply' ? pairs.get(idx) : undefined, at = link === undefined ? -1 : stack.findIndex(o => o.call === link);
    let x1: number, x2: number, loop = 0, tx: number, ty = ly - 15, anchor: LMsg['anchor'] = 'middle', mid: LMsg['mid'], range: Span;
    if (at >= 0) {
      const o = stack.splice(at, 1)[0], bx = X(m.from) + o.depth * STEP;
      close(o, ly);
      if (self) { x1 = bx + BAR / 2 + STUB; x2 = bx + BAR / 2; tx = x1 + 10; ty = ly + 6; anchor = 'start'; mid = { x: (x1 + x2) / 2, y: ly }; range = [x2, tx + textW(m.text, MT)]; }
      else { x1 = bx + (dir * BAR) / 2; x2 = edge(m.to, -dir); tx = (x1 + x2) / 2; mid = { x: tx, y: ly }; range = [Math.min(x1, x2), Math.max(x1, x2)]; }
    } else {
      x1 = edge(m.from, dir);
      const depth = open.get(m.to)!.length, answered = m.kind === 'call' && busy.has(idx);
      if (answered) {
        const o: Open = { call: idx, depth, y: ly, i, x: X(m.to) };
        open.get(m.to)!.push(o);
        calls.set(idx, o);
      }
      x2 = answered ? X(m.to) + depth * STEP + ((self ? 1 : -dir) * BAR) / 2 : self ? x1 : edge(m.to, -dir);
      if (self) { loop = LOOP; tx = x1 + LOOP + 10; ty = top + 30; anchor = 'start'; mid = { x: x1 + LOOP, y: ly - 14 }; range = [x1, tx + textW(m.text, MT)]; }
      else { tx = (x1 + x2) / 2; mid = { x: tx, y: ly }; range = [Math.min(x1, x2), Math.max(x1, x2)]; }
    }
    out.msgs.push({ i, text: m.text, kind: m.kind, mark: m.mark, x1, x2, y: ly, filled: m.kind === 'call', dashed: m.kind === 'reply', self: loop > 0, loop, tx, ty, anchor, mid });
    lastY.set(m.from, ly);
    lastY.set(m.to, ly);
    y += loop ? SELF : ROW;
    return range;
  };

  const walk = (items: SeqItem[]): Span => {
    let r: Span;
    for (const it of items) {
      if (isMessage(it)) r = hull(r, message(it));
      else if (isNote(it)) {
        const b = noteBox(it.note), lx = X(it.at), nx = lx + 16 + b.w <= W - EDGE ? lx + 16 : lx - 16 - b.w;
        out.notes.push({ i: out.count++, x: nx, y: y + 4, w: b.w, h: b.h, lines: b.lines });
        r = hull(r, [nx, nx + b.w]);
        y += b.h + 14;
      } else if (isStop(it)) {
        const at = y + STOP_ROW / 2;
        out.stops.push({ i: out.count++, x: X(it.stop), y: at, mark: it.mark });
        stopY.set(it.stop, at);
        for (const o of open.get(it.stop)!) close(o, at);
        open.set(it.stop, []);
        r = hull(r, [X(it.stop) - 12, X(it.stop) + 12]);
        y += STOP_ROW;
      } else {
        const f: LFrame = { x: 0, y, w: 0, h: 0, pw: tabW(it.frame), op: it.frame, guard: it.parts[0].guard, cuts: [] };
        out.frames.push(f);
        y += FRAME_ROW;
        const before = open, after: Map<string, Open[]>[] = [];
        let inner: Span;
        it.parts.forEach((p, j) => {
          if (j) { f.cuts.push({ y: y + 2, guard: p.guard }); y += FRAME_ROW; }
          open = copy(before);
          inner = hull(inner, walk(p.items));
          after.push(open);
        });
        open = new Map<string, Open[]>([...before].map(([id, v]) => [id, keepOpen(v, after.map(e => e.get(id)!))]));
        const x0 = Math.max(4, (inner?.[0] ?? FRAME_M) - FRAME_M), x1 = Math.max((inner?.[1] ?? 0) + FRAME_M, x0 + frameNeed(it));
        f.x = x0; f.w = x1 - x0; f.h = y - f.y;
        W = Math.max(W, Math.ceil(x1 + 4));
        r = hull(r, [x0, x1]);
        y += FRAME_GAP;
      }
    }
    return r;
  };
  walk(s.items);

  out.w = W;
  out.h = y + 14;
  for (const [call, end] of ends) {
    const o = calls.get(call)!;
    out.bars.push({ i: o.i, x: o.x + o.depth * STEP - BAR / 2, y: o.y, w: BAR, h: end - o.y });
  }
  out.lifelines = s.lifelines.map((l, j) => ({ id: l.id, label: l.label, x: xs[j], hx: Math.round(xs[j] - hw[j] / 2), hw: hw[j], y2: stopY.has(l.id) ? Math.max(stopY.get(l.id)!, lastY.get(l.id) ?? 0) : out.h - 10 }));
  const cap = maxWidth(n <= 4 ? 16 : 14);
  if (W > cap) out.problems.push(`the drawing is ${W} units wide, at most ${cap} for ${n} lifelines, or its text renders too small: shorten "${widest.text}"`);
  return out;
}
