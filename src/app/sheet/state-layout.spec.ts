import { describe, expect, it } from 'vitest';
import { LESSONS } from '../content/all';
import type { ChartMove, ChartState, StateChart } from '../core/model';
import { CROP, layoutState } from './state-layout';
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
  it('crops the view to the shapes, lines, labels and note, plus a margin', () => {
    const bare = layoutState(chart([st('A', 200, 100), st('B', 500, 100)], [mv('A', 'B')]));
    expect(bare.view).toEqual({ x: 140 - CROP, y: 69 - CROP, w: 420 + 2 * CROP, h: 62 + 2 * CROP });
    const noted = layoutState(chart([st('A', 200, 100), st('B', 500, 100)], [mv('A', 'B', 'go')], { x: 100, y: 300, text: 'a note below' }));
    const n = noted.note!, v = noted.view, l = noted.moves[0].label!;
    expect(v.y + v.h).toBe(n.y + n.h + CROP);
    expect(v.y).toBeLessThanOrEqual(l.cy - l.h / 2 - CROP);
    expect(v.x).toBe(Math.min(100, 140) - CROP);
  });
  it('draws a move from a state to itself as a loop on its right, with the label outside and no NaN', () => {
    const l = layoutState(chart([st('A', 200, 100)], [mv('A', 'A', 'retry')]));
    const [m] = l.moves, [a] = l.shapes;
    expect(m.pts).toHaveLength(4);
    for (const p of m.pts) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    expect(m.pts[0].x).toBeGreaterThan(a.x + a.w / 2 - 20);
    expect(Math.max(...m.pts.map(p => p.x))).toBeGreaterThan(a.x + a.w / 2 + 20);
    expect(Number.isFinite(m.ux) && Number.isFinite(m.uy)).toBe(true);
    expect(Math.hypot(m.ux, m.uy)).toBeCloseTo(1, 5);
    expect(m.label!.cx - m.label!.w / 2).toBeGreaterThan(a.x + a.w / 2);
    expect(Number.isFinite(m.mid.x) && Number.isFinite(m.mid.y)).toBe(true);
  });
  it('draws the loop on top of the state when another state is close on the right', () => {
    const l = layoutState(chart([st('A', 200, 200), st('B', 360, 200)], [mv('A', 'A', 'retry'), mv('A', 'B')]));
    expect(Math.min(...l.moves[0].pts.map(p => p.y))).toBeLessThan(200 - 31 - 20);
    expect(l.problems).toEqual([]);
  });
  it('draws the loop on top of the state when another move leaves it on the right, so no label lands on that line', () => {
    const l = layoutState(chart([st('A', 200, 200), st('B', 700, 200)], [mv('A', 'A', 'retry'), mv('A', 'B', 'give up')]));
    expect(Math.min(...l.moves[0].pts.map(p => p.y))).toBeLessThan(200 - 31 - 20);
    expect(l.moves[0].label!.cy).toBeLessThan(200 - 31);
    expect(l.problems).toEqual([]);
  });
  it('draws two opposite moves between the same two states as parallel lines 28 apart, each with its label on the outer side', () => {
    const l = layoutState(chart([st('A', 200, 100), st('B', 600, 100)], [mv('A', 'B', 'go'), mv('B', 'A', 'back')]));
    const [f, b] = l.moves;
    expect(f.pts.map(p => p.y)).toEqual([86, 86]);
    expect(b.pts.map(p => p.y)).toEqual([114, 114]);
    expect(f.pts[0].x).toBeGreaterThan(200);
    expect(f.label!.cy + f.label!.h / 2).toBeLessThan(86);
    expect(b.label!.cy - b.label!.h / 2).toBeGreaterThan(114);
  });
  it('keeps a lone move on the line between the centres, and does not pair a move that has a via', () => {
    const lone = layoutState(chart([st('A', 200, 100), st('B', 600, 100)], [mv('A', 'B', 'go')])).moves[0];
    expect(lone.pts.map(p => p.y)).toEqual([100, 100]);
    const bent = layoutState(chart([st('A', 200, 100), st('B', 600, 100)], [mv('A', 'B', 'go'), mv('B', 'A', 'back', { via: [[400, 200]] })]));
    expect(bent.moves[0].pts.map(p => p.y)).toEqual([100, 100]);
    expect(bent.moves[1].pts[1]).toEqual({ x: 400, y: 200 });
  });
  it('draws a line whose bend sits on the centre of its state without NaN', () => {
    const l = layoutState(chart([st('A', 200, 100), st('B', 600, 100)], [mv('A', 'B', 'go', { via: [[200, 100]] })]));
    for (const p of l.moves[0].pts) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });
  it('is the 1120 x 520 authoring sheet at most, and a chart as wide as the sheet is reported as too wide to read', () => {
    expect(layoutState(chart([st('A', 50, 100), st('B', 1000, 100, { label: 'B' })], [mv('A', 'B')])).problems).toEqual(['the chart is 1118 units wide, at most 1053: bring the states closer']);
    expect(layoutState(chart([st('A', 100, 100), st('B', 500, 100)], [mv('A', 'B')])).problems).toEqual([]);
  });
  it('reports a move that runs through a third state, and not one that bends around it', () => {
    const states = [st('A', 200, 100), st('B', 400, 100), st('C', 700, 100)];
    expect(layoutState(chart(states, [mv('A', 'C', 'go')])).problems).toEqual(['the move from A to C runs through B']);
    expect(layoutState(chart(states, [mv('A', 'C', 'go', { via: [[400, 250], [700, 250]] })])).problems).toEqual([]);
  });
  it('reports a note that covers a state', () => {
    const l = layoutState(chart([st('A', 200, 100), st('B', 600, 100)], [mv('A', 'B')], { x: 560, y: 80, text: 'on top of B' }));
    expect(l.problems).toEqual(['the note covers state B']);
  });
  it('reports a label that the note leaves no free place for', () => {
    const text = ['x', 'y', 'z'].map(c => c.repeat(26)).join(' ');
    const l = layoutState(chart([st('A', 200, 100), st('B', 800, 100)], [mv('A', 'B', 'go')], { x: 350, y: 56, text }));
    expect(l.problems).toEqual(['the label "go" of the move from A to B has no free place']);
  });
});

describe('state words', () => {
  it('says each move as from, on the text, becomes to, and names a start, an end and a choice by what they are', () => {
    const c = chart([st('s', 60, 100, { kind: 'start', label: undefined }), st('New', 300, 100), st('Managed', 600, 100, { mark: 'hot' }), st('e', 900, 100, { kind: 'end', label: undefined })], [mv('s', 'New'), mv('New', 'Managed', 'persist'), mv('Managed', 'e', 'commit / row deleted', { mark: 'bad' })], { x: 0, y: 300, text: 'merge is not a move' });
    expect(stateWords(c)).toEqual(['start becomes New', 'New, on persist, becomes Managed', 'Managed, on commit / row deleted, becomes end, broken', 'State Managed, the point of this step', 'Note: merge is not a move']);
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
  it('draws the two moves between Managed and Removed as parallel lines, 28 apart', () => {
    const sheet = LESSONS.find(l => l.id === 'jpa-states')!.steps[0].sheet as StateChart, l = layoutState(sheet);
    const at = (from: string, to: string) => l.moves[sheet.moves.findIndex(m => m.from === from && m.to === to)].pts;
    const remove = at('man', 'rem'), persist = at('rem', 'man');
    expect(remove[0].y).toBe(remove[1].y);
    expect(persist[0].y).toBe(persist[1].y);
    expect(persist[0].y - remove[0].y).toBe(28);
  });
});
