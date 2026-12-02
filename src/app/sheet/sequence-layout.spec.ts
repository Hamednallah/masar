import { describe, expect, it } from 'vitest';
import { LESSONS } from '../content/all';
import type { SeqItem, SeqMessage, Sequence } from '../core/model';
import { isStop, messagesOf, pairing, textW } from '../core/notation';
import { BAR, MIN_W, ROW, SELF, STEP, layoutSequence } from './sequence-layout';
import { sequenceWords } from './words';

const seq = (items: SeqItem[], n = 4): Sequence => ({ type: 'sequence', lifelines: ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n).map(id => ({ id, label: id.toUpperCase() })), items });
const call = (from: string, to: string, text = 'ask'): SeqMessage => ({ from, to, text, kind: 'call' });
const reply = (from: string, to: string, text = 'answer'): SeqMessage => ({ from, to, text, kind: 'reply' });
const send = (from: string, to: string, text = 'send'): SeqMessage => ({ from, to, text, kind: 'async' });

describe('sequence layout', () => {
  const xs = (l: ReturnType<typeof layoutSequence>) => l.lifelines.map(x => x.x);
  it('fills the sheet at its least width, so three lifelines with short texts spread across it', () => {
    const l = layoutSequence(seq([send('a', 'b'), send('b', 'c')], 3));
    expect(l.w).toBe(MIN_W);
    expect(l.lifelines[0].x).toBeLessThan(MIN_W / 4);
    expect(MIN_W - l.lifelines[2].x).toBeLessThan(MIN_W / 4);
  });
  it('puts two lifelines further apart when the text between them is wider, and leaves a pair with short text alone', () => {
    const l = layoutSequence(seq([send('a', 'b', 'x'.repeat(30)), send('b', 'c', 'ok')], 4));
    const [a, b, c] = xs(l);
    expect(b - a).toBeGreaterThanOrEqual(textW('x'.repeat(30), 20) + 28);
    expect(c - b).toBeLessThan(b - a);
  });
  it('gives a message across two gaps the room of both together', () => {
    const l = layoutSequence(seq([send('a', 'c', 'x'.repeat(30))], 4));
    expect(l.lifelines[2].x - l.lifelines[0].x).toBeGreaterThanOrEqual(textW('x'.repeat(30), 20) + 28);
  });
  it('keeps the lifeline heads apart and as wide as their labels', () => {
    const l = layoutSequence({ ...seq([], 3), lifelines: [{ id: 'a', label: 'Booking service' }, { id: 'b', label: 'PostgreSQL' }, { id: 'c', label: 'K' }] });
    l.lifelines.slice(1).forEach((h, k) => expect(h.hx - (l.lifelines[k].hx + l.lifelines[k].hw)).toBeGreaterThanOrEqual(10));
    expect(l.lifelines[0].hw).toBeGreaterThan(textW('Booking service', 20));
    expect(l.lifelines[0].hx).toBeGreaterThanOrEqual(0);
  });
  it('gives each message its own row, in the order written', () => {
    const l = layoutSequence(seq([send('a', 'b'), send('b', 'c'), send('c', 'a')]));
    expect(l.msgs.map(m => m.y - l.msgs[0].y)).toEqual([0, ROW, 2 * ROW]);
  });
  it('draws a call with a filled head and a solid line, an async with an open head and a solid line, a reply with an open head and a dashed line', () => {
    const m = layoutSequence(seq([call('a', 'b'), reply('b', 'a'), send('a', 'b')])).msgs;
    expect(m.map(x => [x.filled, x.dashed])).toEqual([[true, false], [false, true], [false, false]]);
  });
  it('draws an activation from a call to its reply, lying on the callee', () => {
    const l = layoutSequence(seq([call('a', 'b'), send('b', 'c'), reply('b', 'a')]));
    expect(l.bars).toHaveLength(1);
    expect(l.bars[0]).toMatchObject({ x: xs(l)[1] - BAR / 2, y: l.msgs[0].y, h: l.msgs[2].y - l.msgs[0].y, w: BAR });
  });
  it('ends a call on the edge of its activation, and starts the reply from it', () => {
    const l = layoutSequence(seq([call('a', 'b'), reply('b', 'a')]));
    expect(l.msgs[0].x2).toBe(xs(l)[1] - BAR / 2);
    expect(l.msgs[1].x1).toBe(xs(l)[1] - BAR / 2);
    expect(l.msgs[1].x2).toBe(xs(l)[0]);
  });
  it('draws no activation for a call that is never answered, and ends it on the lifeline', () => {
    const l = layoutSequence(seq([call('a', 'b')]));
    expect(l.bars).toEqual([]);
    expect(l.msgs[0].x2).toBe(xs(l)[1]);
  });
  it('shifts a nested activation to the right of the one it sits in', () => {
    const l = layoutSequence(seq([call('a', 'b'), call('a', 'b', 'again'), reply('b', 'a'), reply('b', 'a')]));
    const bx = xs(l)[1];
    expect(l.bars.map(b => b.x).sort((p, q) => p - q)).toEqual([bx - BAR / 2, bx - BAR / 2 + STEP]);
    expect(l.bars.find(b => b.x > bx - BAR / 2)!.h).toBe(ROW);
  });
  it('starts a message from the edge of the activation its sender is in, and shifts that edge by the nesting depth', () => {
    const l = layoutSequence(seq([call('a', 'b'), send('b', 'c', 'one'), call('a', 'b', 'deeper'), send('b', 'c', 'two'), reply('b', 'a'), reply('b', 'a')], 3));
    const bx = xs(l)[1];
    expect(l.msgs[1].x1).toBe(bx + BAR / 2);
    expect(l.msgs[3].x1).toBe(bx + STEP + BAR / 2);
  });
  it('ends the lifeline at its stop, with a cross, and runs the others to the bottom', () => {
    const l = layoutSequence(seq([send('a', 'b'), { stop: 'b' }, send('a', 'c')]));
    const b = l.lifelines.find(x => x.id === 'b')!, a = l.lifelines.find(x => x.id === 'a')!;
    expect(l.stops).toHaveLength(1);
    expect(b.y2).toBe(l.stops[0].y);
    expect(l.stops[0].x).toBe(b.x);
    expect(a.y2).toBeGreaterThan(l.msgs[1].y);
    expect(b.y2).toBeLessThan(l.msgs[1].y);
  });
  it('carries the mark of a stop, and sits a note at a stopped lifeline below the cross', () => {
    const l = layoutSequence(seq([{ stop: 'a', mark: 'bad' }, { note: 'it died', at: 'a' }]));
    expect(l.stops[0].mark).toBe('bad');
    expect(l.notes[0].y).toBeGreaterThan(l.stops[0].y);
  });
  it('lets a lifeline run on past a stop in one operand when another operand still uses it', () => {
    const l = layoutSequence(seq([{ frame: 'alt', parts: [{ guard: 'x', items: [{ stop: 'a' }] }, { guard: 'y', items: [send('a', 'b')] }] }]));
    expect(l.lifelines[0].y2).toBeGreaterThanOrEqual(l.msgs[0].y);
  });
  it('ends the activation of a call at the cross when its target stops before it can answer', () => {
    const l = layoutSequence(seq([call('a', 'b'), { stop: 'b' }]));
    expect(l.bars).toHaveLength(1);
    expect(l.bars[0].y + l.bars[0].h).toBe(l.stops[0].y);
  });
  it('wraps a frame around its messages, and indents a frame inside a frame', () => {
    const l = layoutSequence(seq([{ frame: 'loop', parts: [{ guard: 'while up', items: [send('a', 'b'), { frame: 'opt', parts: [{ guard: 'if x', items: [send('b', 'c')] }] }] }] }]));
    const [outer, inner] = l.frames;
    expect(outer).toMatchObject({ op: 'loop', guard: 'while up' });
    for (const m of l.msgs) expect(m.y).toBeGreaterThan(outer.y), expect(m.y).toBeLessThan(outer.y + outer.h);
    expect(inner.x).toBeGreaterThan(outer.x);
    expect(inner.x + inner.w).toBeLessThan(outer.x + outer.w);
    expect(inner.y).toBeGreaterThan(outer.y);
    expect(inner.y + inner.h).toBeLessThan(outer.y + outer.h);
    expect(l.msgs[1].y).toBeGreaterThan(inner.y);
    expect(l.msgs[1].y).toBeLessThan(inner.y + inner.h);
    expect(l.msgs[0].y).toBeLessThan(inner.y);
  });
  it('makes a frame only as wide as the lifelines its items touch, plus a margin', () => {
    const l = layoutSequence(seq([{ frame: 'opt', parts: [{ guard: 'g', items: [send('b', 'c')] }] }], 6));
    const f = l.frames[0], [, b, c, d] = xs(l);
    expect(f.x).toBeLessThan(b);
    expect(f.x).toBeGreaterThan(xs(l)[0]);
    expect(f.x + f.w).toBeGreaterThan(c);
    expect(f.x + f.w).toBeLessThan(d);
  });
  it('holds the activation of a call inside its frame, bar and all', () => {
    const l = layoutSequence(seq([{ frame: 'opt', parts: [{ guard: 'g', items: [call('a', 'b'), reply('b', 'a')] }] }]));
    const [f] = l.frames, [bar] = l.bars;
    expect(bar.x + bar.w).toBeLessThan(f.x + f.w);
    expect(bar.x).toBeGreaterThan(f.x);
  });
  it('lifts the text of a message clear of the tick or the cross at the middle of its line', () => {
    const l = layoutSequence(seq([{ ...send('a', 'b'), mark: 'ok' }]));
    const [m] = l.msgs;
    expect(m.ty + 6).toBeLessThanOrEqual(m.mid.y - 9);
  });
  it('widens a frame to hold its guard, and never past the drawing', () => {
    const l = layoutSequence(seq([{ frame: 'opt', parts: [{ guard: 'x'.repeat(30), items: [send('a', 'a', 'z')] }] }]));
    const f = l.frames[0];
    expect(f.w).toBeGreaterThanOrEqual(f.pw + 10 + textW(`[${'x'.repeat(30)}]`, 20));
    expect(f.x + f.w).toBeLessThanOrEqual(l.w);
  });
  it('keeps two sibling frames apart, so they share no border', () => {
    const one = (guard: string): SeqItem => ({ frame: 'opt', parts: [{ guard, items: [send('a', 'b')] }] });
    const [f, g] = layoutSequence(seq([one('x'), one('y')])).frames;
    expect(g.y - (f.y + f.h)).toBeGreaterThanOrEqual(8);
  });
  it('cuts an alt and a par between their parts with a divider that carries the next guard', () => {
    const f = (frame: 'alt' | 'par'): SeqItem => ({ frame, parts: [{ guard: 'one', items: [send('a', 'b', 'first')] }, { guard: 'two', items: [send('a', 'b', 'second')] }] });
    for (const op of ['alt', 'par'] as const) {
      const l = layoutSequence(seq([f(op)]));
      expect(l.frames[0].cuts).toHaveLength(1);
      expect(l.frames[0].cuts[0].guard).toBe('two');
      expect(l.frames[0].cuts[0].y).toBeGreaterThan(l.msgs[0].y);
      expect(l.frames[0].cuts[0].y).toBeLessThan(l.msgs[1].y);
    }
  });
  it('gives a loop and an opt no divider', () => {
    expect(layoutSequence(seq([{ frame: 'opt', parts: [{ guard: 'g', items: [send('a', 'b')] }] }])).frames[0].cuts).toEqual([]);
  });
  it('lets each operand of an alt start with the calls open at the frame, and runs the activation to the last reply', () => {
    const alt: SeqItem = { frame: 'alt', parts: [{ guard: 'hit', items: [reply('b', 'a', 'value')] }, { guard: 'miss', items: [reply('b', 'a', 'nil'), call('b', 'c', 'load'), reply('c', 'b', 'row')] }] };
    const l = layoutSequence(seq([call('a', 'b', 'get'), alt], 3));
    expect(l.msgs.filter(m => m.text === 'value' || m.text === 'nil').map(m => m.x1)).toEqual([xs(l)[1] - BAR / 2, xs(l)[1] - BAR / 2]);
    const get = l.bars.find(b => b.y === l.msgs[0].y)!;
    expect(get.y + get.h).toBe(l.msgs.find(m => m.text === 'nil')!.y);
    expect(l.bars).toHaveLength(2);
  });
  it('draws a message to itself as a loop on the right, in a taller row', () => {
    const l = layoutSequence(seq([send('a', 'a', 'think'), send('a', 'b')]));
    expect(l.msgs[0].self).toBe(true);
    expect(l.msgs[0].loop).toBeGreaterThan(20);
    expect(l.msgs[0].tx).toBeGreaterThan(l.msgs[0].x1 + l.msgs[0].loop);
    expect(l.msgs[1].y - l.msgs[0].y).toBeGreaterThanOrEqual(SELF - 10);
  });
  it('shows a self call with its reply as a nested bar and a short return, not as two loops', () => {
    const l = layoutSequence(seq([call('a', 'b'), call('b', 'b', 'recurse'), reply('b', 'b', 'done'), reply('b', 'a')]));
    expect(l.msgs.filter(m => m.self)).toHaveLength(1);
    expect(l.msgs[2]).toMatchObject({ self: false, loop: 0, dashed: true });
    expect(l.bars).toHaveLength(2);
    const bx = xs(l)[1], nested = l.bars.find(b => b.x === bx - BAR / 2 + STEP)!;
    expect(nested.y).toBe(l.msgs[1].y);
    expect(nested.y + nested.h).toBe(l.msgs[2].y);
    expect(l.msgs[1].x2).toBe(bx + STEP + BAR / 2);
  });
  it('puts a note on the right of its lifeline, and on the left when the right is out of the sheet', () => {
    const l = layoutSequence(seq([{ note: 'beside a', at: 'a' }, { note: 'beside d, the last one', at: 'd' }]));
    expect(l.notes[0].x).toBeGreaterThan(xs(l)[0]);
    expect(l.notes[1].x + l.notes[1].w).toBeLessThan(xs(l)[3]);
    expect(l.notes[1].lines).toEqual(['beside d, the last one']);
  });
  it('keeps every drawn thing inside the sheet and the lifeline heads apart, at 6 lifelines', () => {
    const l = layoutSequence(seq([call('a', 'f'), reply('f', 'a'), { note: 'x'.repeat(30), at: 'f' }, send('a', 'a'), { frame: 'opt', parts: [{ guard: 'g', items: [send('e', 'f')] }] }], 6));
    const [h0, h1] = l.lifelines;
    expect(h1.hx - (h0.hx + h0.hw)).toBeGreaterThanOrEqual(10);
    for (const m of l.msgs) expect(Math.min(m.x1, m.x2)).toBeGreaterThan(0), expect(Math.max(m.x1, m.x2)).toBeLessThan(l.w);
    for (const n of l.notes) expect(n.x + n.w).toBeLessThanOrEqual(l.w);
    for (const f of l.frames) expect(f.x).toBeGreaterThanOrEqual(0), expect(f.x + f.w).toBeLessThanOrEqual(l.w);
    expect(l.h).toBeGreaterThan(l.msgs.at(-1)!.y);
  });
  it('counts what animates: messages, notes and stops, in order', () => {
    const l = layoutSequence(seq([send('a', 'b'), { note: 'n', at: 'a' }, { stop: 'c' }]));
    expect(l.count).toBe(3);
    expect([l.msgs[0].i, l.notes[0].i, l.stops[0].i]).toEqual([0, 1, 2]);
  });
});

describe('what the layout reports', () => {
  const four = (items: SeqItem[], labels = ['a', 'b', 'c', 'd']): Sequence => ({ type: 'sequence', lifelines: labels.map((label, k) => ({ id: 'abcdef'[k], label })), items });
  it('reports nothing for a sheet whose texts fit, at 3 lifelines and at 6', () => {
    expect(layoutSequence(seq([call('a', 'b', 'publish BookingPlaced'), reply('b', 'a', 'ok')], 3)).problems).toEqual([]);
    expect(layoutSequence(seq([send('a', 'b', 'short'), send('e', 'f', 'short')], 6)).problems).toEqual([]);
  });
  it('reports a text wider than the gap it sits in, naming the text', () => {
    const p = layoutSequence(four([send('a', 'b', 'x'.repeat(30)), send('b', 'c', 'y'.repeat(30)), send('c', 'd', 'z'.repeat(30))])).problems;
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('units wide, at most 987 for 4 lifelines');
    expect(p[0]).toContain('"x');
  });
  it('reports a head label wider than the room between two lifelines', () => {
    const six = Array.from({ length: 6 }, () => 'x'.repeat(16));
    const p = layoutSequence({ type: 'sequence', lifelines: six.map((label, k) => ({ id: 'abcdef'[k], label })), items: [] }).problems;
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('at most 1128 for 6 lifelines');
    expect(p[0]).toContain('"xxxxxxxxxxxxxxxx"');
  });
  it('reports a message to itself on the last lifeline that runs past the sheet', () => {
    const p = layoutSequence(seq([send('a', 'b', 'w'.repeat(20)), send('f', 'f', 'x'.repeat(30))], 6)).problems;
    expect(p).toHaveLength(1);
    expect(p[0]).toContain('"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"');
  });
  it('reports a frame guard that needs more room than the drawing has', () => {
    const p = layoutSequence(seq([send('a', 'b', 'w'.repeat(20)), { frame: 'opt', parts: [{ guard: 'g'.repeat(30), items: [send('f', 'f', 'z')] }] }], 6)).problems;
    expect(p).toHaveLength(1);
    expect(p[0]).toContain(`[${'g'.repeat(30)}]`);
  });
});

describe('sequence words', () => {
  const named: Sequence = { type: 'sequence', lifelines: [{ id: 'db', label: 'PostgreSQL' }, { id: 'rl', label: 'Relay' }], items: [] };
  it('says every item in order, with the frame it sits in and the mark it carries', () => {
    const s: Sequence = {
      ...named,
      items: [
        { frame: 'loop', parts: [{ guard: 'while the relay runs', items: [{ from: 'rl', to: 'db', text: 'SELECT unsent rows', kind: 'call' }, { from: 'db', to: 'rl', text: 'rows', kind: 'reply' }, { stop: 'rl', mark: 'bad' }] }] },
        { note: 'Still unsent', at: 'rl' },
      ],
    };
    expect(sequenceWords(s)).toEqual([
      'loop, while the relay runs:', 'Relay calls PostgreSQL: SELECT unsent rows', 'PostgreSQL replies to Relay: rows', 'Relay stops, broken',
      'end of loop', 'Note at Relay: Still unsent',
    ]);
  });
  it('says every mark in words: works, broken, the point of this step and did not happen', () => {
    const marked = (mark: 'ok' | 'bad' | 'hot' | 'off') => sequenceWords(seq([{ ...send('a', 'b', 'x'), mark }])).join();
    expect([marked('ok'), marked('bad'), marked('hot'), marked('off')]).toEqual(['A sends to B: x, works', 'A sends to B: x, broken', 'A sends to B: x, the point of this step', 'A sends to B: x, did not happen']);
  });
  it('introduces the second part of an alt with otherwise, and of a par with at the same time', () => {
    const part = (guard: string) => ({ guard, items: [] });
    expect(sequenceWords({ ...named, items: [{ frame: 'alt', parts: [part('x'), part('y')] }] })).toEqual(['alt, x:', 'otherwise, y:', 'end of alt']);
    expect(sequenceWords({ ...named, items: [{ frame: 'par', parts: [part(''), part('')] }] })).toEqual(['par:', 'at the same time:', 'end of par']);
  });
});

describe('the sequence sheets in the lessons', () => {
  const sheets = LESSONS.flatMap(l => l.steps.flatMap(s => [s, ...(s.levers ?? []).map(v => ({ ...s, ...v.set }))].flatMap(x => (x.sheet?.type === 'sequence' ? [{ id: l.id, sheet: x.sheet }] : []))));
  const stops = (items: SeqItem[]): SeqItem[] => items.flatMap(i => (isStop(i) ? [i] : 'frame' in i ? i.parts.flatMap(p => stops(p.items)) : []));
  it('mark every stop bad: in these lessons a lifeline only stops when the process crashes', () => {
    const all = sheets.flatMap(s => stops(s.sheet.items));
    expect(all.length).toBeGreaterThan(0);
    for (const x of all) expect(x).toMatchObject({ mark: 'bad' });
  });
  it('answer every call of the entity manager merge sheet', () => {
    const merge = sheets.filter(s => s.id === 'jpa-states');
    expect(merge.length).toBeGreaterThan(0);
    for (const { sheet } of merge) {
      const { busy } = pairing(sheet.items);
      messagesOf(sheet.items).forEach((m, i) => { if (m.kind === 'call') expect(busy.has(i), m.text).toBe(true); });
    }
  });
});
