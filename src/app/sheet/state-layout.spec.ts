import { describe, expect, it } from 'vitest';
import { LESSONS } from '../content/all';
import type { ChartMove, ChartState, StateChart } from '../core/model';
import { layoutState } from './state-layout';
import { stateWords } from './words';

const st = (id: string, x: number, y: number, extra: Partial<ChartState> = {}): ChartState => ({ id, x, y, label: id, ...extra });
const mv = (from: string, to: string, text?: string, extra: Partial<ChartMove> = {}): ChartMove => ({ from, to, text, ...extra });
const chart = (states: ChartState[], moves: ChartMove[], note?: StateChart['note']): StateChart => ({ type: 'state', states, moves, note });

describe('state layout', () => {
  it('draws a state as a 62 high box, wider for a longer label, and a start, an end and a choice at fixed sizes', () => {
    const l = layoutState(chart([st('A', 200, 100), st('A much longer label', 600, 100), st('s', 60, 300, { kind: 'start', label: undefined }), st('e', 200, 300, { kind: 'end', label: undefined }), st('c', 400, 300, { kind: 'choice', label: undefined })], []));
    const [a, long, s, e, c] = l.shapes;
    expect(a).toMatchObject({ kind: 'state', h: 62, w: 120 });
    expect(long.w).toBeGreaterThan(a.w);
    expect([s, e, c].map(x => [x.kind, x.w, x.h])).toEqual([['start', 22, 22], ['end', 30, 30], ['choice', 48, 48]]);
  });
  it('starts a straight line on the border of its first shape and ends it on the border of its last', () => {
    const l = layoutState(chart([st('A', 200, 100), st('B', 500, 100)], [mv('A', 'B', 'go')]));
    expect(l.moves[0].pts).toEqual([{ x: 260, y: 100 }, { x: 440, y: 100 }]);
  });
  it('meets a diagonal line at the border, on the side and on the rounded corner', () => {
    const side = layoutState(chart([st('A', 200, 100), st('B', 300, 200)], [mv('A', 'B')])).moves[0].pts[0];
    expect(side.x).toBeCloseTo(231, 0);
    expect(side.y).toBeCloseTo(131, 0);
    const corner = layoutState(chart([st('A', 200, 100), st('B', 500, 100 + 155)], [mv('A', 'B')])).moves[0].pts[0];
    expect(Math.hypot(corner.x - (260 - 18), corner.y - (131 - 18))).toBeCloseTo(18, 0);
  });
  it('meets a start on its circle, an end on its outer ring and a choice on its diamond', () => {
    const l = layoutState(chart([st('s', 60, 100, { kind: 'start', label: undefined }), st('c', 200, 100, { kind: 'choice', label: undefined }), st('e', 400, 100, { kind: 'end', label: undefined })], [mv('s', 'c'), mv('c', 'e', '[x]')]));
    expect(l.moves[0].pts).toEqual([{ x: 71, y: 100 }, { x: 176, y: 100 }]);
    expect(l.moves[1].pts).toEqual([{ x: 224, y: 100 }, { x: 385, y: 100 }]);
  });
  it('keeps a line straight without a via, and bends it through each via with one when given', () => {
    const states = [st('A', 200, 100), st('B', 600, 100)];
    expect(layoutState(chart(states, [mv('A', 'B', 'go')])).moves[0].pts).toHaveLength(2);
    const bent = layoutState(chart(states, [mv('A', 'B', 'go', { via: [[200, 30], [600, 30]] })])).moves[0].pts;
    expect(bent).toEqual([{ x: 200, y: 69 }, { x: 200, y: 30 }, { x: 600, y: 30 }, { x: 600, y: 69 }]);
  });
  it('points the open arrow head along the last segment', () => {
    const [m] = layoutState(chart([st('A', 200, 100), st('B', 500, 100)], [mv('A', 'B')])).moves;
    expect([m.ux, m.uy]).toEqual([1, 0]);
    const [up] = layoutState(chart([st('A', 200, 300), st('B', 200, 100)], [mv('A', 'B')])).moves;
    expect([up.ux, up.uy]).toEqual([0, -1]);
  });
  it('sits a label beside a horizontal line, above it, and beside a vertical line, to the right', () => {
    const h = layoutState(chart([st('A', 200, 100), st('B', 600, 100)], [mv('A', 'B', 'go')])).moves[0].label!;
    expect(h.cx).toBe(400);
    expect(h.cy + h.h / 2).toBeLessThan(100);
    const v = layoutState(chart([st('A', 200, 100), st('B', 200, 400)], [mv('A', 'B', 'go')])).moves[0].label!;
    expect(v.cx - v.w / 2).toBeGreaterThan(200);
    expect(v.cy).toBe(250);
  });
  it('beside the middle of the longest segment of a bent line', () => {
    const l = layoutState(chart([st('A', 100, 100), st('B', 700, 100)], [mv('A', 'B', 'go', { via: [[100, 40], [700, 40]] })]));
    expect(l.moves[0].label!.cx).toBe(400);
  });
  it('gives a move without text no label', () => {
    expect(layoutState(chart([st('A', 200, 100), st('B', 500, 100)], [mv('A', 'B')])).moves[0].label).toBeUndefined();
  });
  it('moves a label to the other side when the first side is taken by a shape', () => {
    const l = layoutState(chart([st('A', 200, 100), st('B', 600, 100), st('C', 400, 55, { label: 'C' })], [mv('A', 'B', 'go')]));
    expect(l.moves[0].label!.cy).toBeGreaterThan(100);
  });
  it('numbers the moves in order and sizes the note', () => {
    const l = layoutState(chart([st('A', 200, 100), st('B', 500, 100)], [mv('A', 'B'), mv('B', 'A', 'back', { via: [[350, 200]] })], { x: 20, y: 400, text: 'a note about both' }));
    expect(l.moves.map(m => m.i)).toEqual([0, 1]);
    expect(l.note).toMatchObject({ x: 20, y: 400, lines: ['a note about both'] });
  });
  it('is the 1120 x 520 sheet', () => {
    expect(layoutState(chart([], []))).toMatchObject({ w: 1120, h: 520 });
  });
});

describe('state words', () => {
  it('says each move as from, on the text, becomes to, and names a start, an end and a choice by what they are', () => {
    const c = chart([st('s', 60, 100, { kind: 'start', label: undefined }), st('New', 300, 100), st('Managed', 600, 100, { mark: 'hot' }), st('e', 900, 100, { kind: 'end', label: undefined })], [mv('s', 'New'), mv('New', 'Managed', 'persist'), mv('Managed', 'e', 'commit / row deleted', { mark: 'bad' })], { x: 0, y: 300, text: 'merge is not a move' });
    expect(stateWords(c)).toEqual(['start becomes New', 'New, on persist, becomes Managed', 'Managed, on commit / row deleted, becomes end, broken', 'Note: merge is not a move']);
  });
});

describe('every state sheet in the lessons', () => {
  const sheets = LESSONS.flatMap(l => l.steps.flatMap(s => [s, ...(s.levers ?? []).map(v => ({ ...s, ...v.set }))].flatMap(x => (x.sheet?.type === 'state' ? [[`${l.id} / ${s.title}`, x.sheet] as const] : []))));
  it('has some', () => expect(sheets.length).toBeGreaterThan(0));
  it.each(sheets)('%s: a label touches no shape, no other label and no line', (_, sheet) => {
    const l = layoutState(sheet), pad = 3;
    const labels = l.moves.flatMap(m => (m.label ? [m.label] : []));
    const box = (b: { cx: number; cy: number; w: number; h: number }) => ({ x0: b.cx - b.w / 2 - pad, x1: b.cx + b.w / 2 + pad, y0: b.cy - b.h / 2 - pad, y1: b.cy + b.h / 2 + pad });
    const hit = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    labels.forEach((a, i) => {
      for (const s of l.shapes) expect(hit(box(a), box({ cx: s.x, cy: s.y, w: s.w, h: s.h })), `${a.text} on ${s.id}`).toBe(false);
      for (const b of labels.slice(i + 1)) expect(hit(box(a), box(b)), `${a.text} on ${b.text}`).toBe(false);
      if (l.note) expect(hit(box(a), box({ cx: l.note.x + l.note.w / 2, cy: l.note.y + l.note.h / 2, w: l.note.w, h: l.note.h })), `${a.text} on the note`).toBe(false);
      for (const m of l.moves) m.pts.slice(1).forEach((q, k) => {
        const p = m.pts[k], r = box(a);
        for (let t = 0; t <= 1; t += 0.02) {
          const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
          expect(x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1, `${a.text} on a line`).toBe(false);
        }
      });
      expect(a.cx - a.w / 2).toBeGreaterThanOrEqual(0);
      expect(a.cx + a.w / 2).toBeLessThanOrEqual(1120);
    });
  });
});
