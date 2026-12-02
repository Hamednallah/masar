import type { Mark, SeqItem, SeqMessage, Sequence } from '../core/model';
import { SHEET, answers, isFrame, isMessage, isNote, isStop, messagesOf, noteBox } from '../core/notation';

export const ROW = 44, SELF = 58, BAR = 12, STEP = 6, HEAD_Y = 14, HEAD_H = 46, FRAME_ROW = 34;
const LOOP = 40, STOP_ROW = 40;

export interface LMsg { i: number; text: string; kind: SeqMessage['kind']; mark?: Mark; x1: number; x2: number; y: number; filled: boolean; dashed: boolean; self: boolean; loop: number; tx: number; ty: number; anchor: 'middle' | 'start' }
export interface LBar { i: number; x: number; y: number; w: number; h: number }
export interface LNote { i: number; x: number; y: number; w: number; h: number; lines: string[] }
export interface LStop { i: number; x: number; y: number }
export interface LFrame { x: number; y: number; w: number; h: number; op: string; guard: string; cuts: { y: number; guard: string }[] }
export interface LLife { id: string; label: string; x: number; hx: number; y2: number }
export interface SeqLayout { w: number; h: number; headW: number; lifelines: LLife[]; msgs: LMsg[]; bars: LBar[]; notes: LNote[]; stops: LStop[]; frames: LFrame[]; count: number }
interface Open { call: number; depth: number; y: number; i: number }

/** Lifelines evenly across, one row per message, frames indented by nesting. */
export function layoutSequence(s: Sequence): SeqLayout {
  const n = s.lifelines.length, spacing = SHEET.w / n, headW = Math.min(176, Math.round(spacing - 24));
  const xs = new Map(s.lifelines.map((l, k) => [l.id, spacing * (k + 0.5)]));
  const msgs = messagesOf(s.items), pair = answers(msgs), answered = new Set(pair.values());
  const open = new Map<string, Open[]>(s.lifelines.map(l => [l.id, []]));
  const out: SeqLayout = { w: SHEET.w, h: 0, headW, lifelines: [], msgs: [], bars: [], notes: [], stops: [], frames: [], count: 0 };
  const ends = new Map<string, number>();
  let y = HEAD_Y + HEAD_H + 10, k = 0;

  // Where a line meets a lifeline: the edge of the activation it is in, else the lifeline itself.
  const edge = (id: string, dir: number) => {
    const top = open.get(id)!.at(-1);
    return top ? xs.get(id)! + top.depth * STEP + (dir * BAR) / 2 : xs.get(id)!;
  };

  const message = (m: SeqMessage) => {
    const idx = k++, i = out.count++, self = m.from === m.to, dir = self || xs.get(m.to)! > xs.get(m.from)! ? 1 : -1;
    const top = y, ly = self ? top + 38 : top + 32;
    let x1: number, x2: number;
    if (m.kind === 'reply' && !self) {
      const stack = open.get(m.from)!, at = stack.findIndex(o => o.call === pair.get(idx));
      const o = stack.splice(at, 1)[0];
      x1 = xs.get(m.from)! + o.depth * STEP + (dir * BAR) / 2;
      out.bars.push({ i: o.i, x: xs.get(m.from)! + o.depth * STEP - BAR / 2, y: o.y, w: BAR, h: ly - o.y });
      x2 = edge(m.to, -dir);
    } else {
      x1 = edge(m.from, dir);
      if (m.kind === 'call' && !self && answered.has(idx)) {
        const depth = open.get(m.to)!.length;
        open.get(m.to)!.push({ call: idx, depth, y: ly, i });
        x2 = xs.get(m.to)! + depth * STEP - (dir * BAR) / 2;
      } else x2 = self ? x1 : edge(m.to, -dir);
    }
    out.msgs.push({
      i, text: m.text, kind: m.kind, mark: m.mark, x1, x2, y: ly, filled: m.kind === 'call', dashed: m.kind === 'reply', self, loop: self ? LOOP : 0,
      tx: self ? x1 + LOOP + 10 : (x1 + x2) / 2, ty: self ? top + 30 : ly - 9, anchor: self ? 'start' : 'middle',
    });
    y += self ? SELF : ROW;
  };

  const walk = (items: SeqItem[], depth: number) => {
    for (const it of items) {
      if (isMessage(it)) message(it);
      else if (isNote(it)) {
        const b = noteBox(it.note), lx = xs.get(it.at)!, right = lx + 16 + b.w <= SHEET.w - 12;
        out.notes.push({ i: out.count++, x: right ? lx + 16 : lx - 16 - b.w, y: y + 4, w: b.w, h: b.h, lines: b.lines });
        y += b.h + 14;
      } else if (isStop(it)) {
        out.stops.push({ i: out.count++, x: xs.get(it.stop)!, y: y + STOP_ROW / 2 });
        ends.set(it.stop, y + STOP_ROW / 2);
        y += STOP_ROW;
      } else if (isFrame(it)) {
        const f: LFrame = { x: 14 + depth * 14, y, w: SHEET.w - 28 - depth * 28, h: 0, op: it.frame, guard: it.parts[0].guard, cuts: [] };
        out.frames.push(f);
        y += FRAME_ROW;
        it.parts.forEach((p, j) => {
          if (j) { f.cuts.push({ y: y + 2, guard: p.guard }); y += FRAME_ROW; }
          walk(p.items, depth + 1);
        });
        y += 12;
        f.h = y - f.y;
      }
    }
  };
  walk(s.items, 0);

  out.h = y + 14;
  out.lifelines = s.lifelines.map(l => ({ id: l.id, label: l.label, x: xs.get(l.id)!, hx: xs.get(l.id)! - headW / 2, y2: ends.get(l.id) ?? out.h - 10 }));
  return out;
}
