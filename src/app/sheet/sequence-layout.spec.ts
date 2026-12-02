import { describe, expect, it } from 'vitest';
import type { SeqItem, SeqMessage, Sequence } from '../core/model';
import { BAR, ROW, SELF, layoutSequence } from './sequence-layout';
import { sequenceWords } from './words';

const seq = (items: SeqItem[], n = 4): Sequence => ({ type: 'sequence', lifelines: ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n).map(id => ({ id, label: id.toUpperCase() })), items });
const call = (from: string, to: string, text = 'ask'): SeqMessage => ({ from, to, text, kind: 'call' });
const reply = (from: string, to: string, text = 'answer'): SeqMessage => ({ from, to, text, kind: 'reply' });
const send = (from: string, to: string, text = 'send'): SeqMessage => ({ from, to, text, kind: 'async' });

describe('sequence layout', () => {
  it('spreads the lifelines evenly across the 1120 wide sheet', () => {
    expect(layoutSequence(seq([], 4)).lifelines.map(l => l.x)).toEqual([140, 420, 700, 980]);
    expect(layoutSequence(seq([], 2)).lifelines.map(l => l.x)).toEqual([280, 840]);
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
    expect(l.bars[0]).toMatchObject({ x: 420 - BAR / 2, y: l.msgs[0].y, h: l.msgs[2].y - l.msgs[0].y, w: BAR });
  });
  it('ends a call on the edge of its activation, and starts the reply from it', () => {
    const l = layoutSequence(seq([call('a', 'b'), reply('b', 'a')]));
    expect(l.msgs[0].x2).toBe(420 - BAR / 2);
    expect(l.msgs[1].x1).toBe(420 - BAR / 2);
    expect(l.msgs[1].x2).toBe(140);
  });
  it('draws no activation for a call that is never answered, and ends it on the lifeline', () => {
    const l = layoutSequence(seq([call('a', 'b')]));
    expect(l.bars).toEqual([]);
    expect(l.msgs[0].x2).toBe(420);
  });
  it('shifts a nested activation to the right of the one it sits in', () => {
    const l = layoutSequence(seq([call('a', 'b'), call('a', 'b', 'again'), reply('b', 'a'), reply('b', 'a')]));
    expect(l.bars.map(b => b.x).sort((p, q) => p - q)).toEqual([420 - BAR / 2, 420 - BAR / 2 + 6]);
    expect(l.bars.find(b => b.x > 420 - BAR / 2)!.h).toBe(ROW);
  });
  it('starts a message from the activation its sender is in', () => {
    const l = layoutSequence(seq([call('a', 'b'), send('b', 'c'), reply('b', 'a')]));
    expect(l.msgs[1].x1).toBe(420 + BAR / 2);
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
  it('draws a message after a stop, below the cross', () => {
    const l = layoutSequence(seq([{ stop: 'a' }, { ...send('a', 'b'), mark: 'off' }]));
    expect(l.msgs[0].y).toBeGreaterThan(l.stops[0].y);
    expect(l.msgs[0].mark).toBe('off');
  });
  it('wraps a frame around its messages, and indents a frame inside a frame', () => {
    const l = layoutSequence(seq([{ frame: 'loop', parts: [{ guard: 'while up', items: [send('a', 'b'), { frame: 'opt', parts: [{ guard: 'if x', items: [send('b', 'c')] }] }] }] }]));
    const [outer, inner] = l.frames;
    expect(outer).toMatchObject({ op: 'loop', guard: 'while up' });
    for (const m of l.msgs) expect(m.y).toBeGreaterThan(outer.y), expect(m.y).toBeLessThan(outer.y + outer.h);
    expect(inner.x).toBeGreaterThan(outer.x);
    expect(inner.x + inner.w).toBeLessThan(outer.x + outer.w);
    expect(l.msgs[1].y).toBeGreaterThan(inner.y);
    expect(l.msgs[1].y).toBeLessThan(inner.y + inner.h);
    expect(l.msgs[0].y).toBeLessThan(inner.y);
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
  it('draws a message to itself as a loop on the right, in a taller row', () => {
    const l = layoutSequence(seq([send('a', 'a', 'think'), send('a', 'b')]));
    expect(l.msgs[0].self).toBe(true);
    expect(l.msgs[0].loop).toBeGreaterThan(20);
    expect(l.msgs[0].tx).toBeGreaterThan(l.msgs[0].x1 + l.msgs[0].loop);
    expect(l.msgs[1].y - l.msgs[0].y).toBeGreaterThanOrEqual(SELF - 10);
  });
  it('puts a note on the right of its lifeline, and on the left when the right is out of the sheet', () => {
    const l = layoutSequence(seq([{ note: 'beside a', at: 'a' }, { note: 'beside d, the last one', at: 'd' }]));
    expect(l.notes[0].x).toBeGreaterThan(140);
    expect(l.notes[1].x + l.notes[1].w).toBeLessThan(980);
    expect(l.notes[1].lines).toEqual(['beside d, the last one']);
  });
  it('keeps every drawn thing inside the sheet and the lifeline heads apart, at 6 lifelines', () => {
    const l = layoutSequence(seq([call('a', 'f'), reply('f', 'a'), { note: 'x'.repeat(30), at: 'f' }, send('a', 'a')], 6));
    const [h0, h1] = l.lifelines;
    expect(h1.hx - (h0.hx + l.headW)).toBeGreaterThanOrEqual(10);
    for (const m of l.msgs) expect(Math.min(m.x1, m.x2)).toBeGreaterThan(0), expect(Math.max(m.x1, m.x2)).toBeLessThan(1120);
    for (const n of l.notes) expect(n.x + n.w).toBeLessThanOrEqual(1120);
    expect(l.h).toBeGreaterThan(l.msgs.at(-1)!.y);
  });
  it('counts what animates: messages, notes and stops, in order', () => {
    const l = layoutSequence(seq([send('a', 'b'), { note: 'n', at: 'a' }, { stop: 'c' }]));
    expect(l.count).toBe(3);
    expect([l.msgs[0].i, l.notes[0].i, l.stops[0].i]).toEqual([0, 1, 2]);
  });
});

describe('sequence words', () => {
  const named: Sequence = { type: 'sequence', lifelines: [{ id: 'db', label: 'PostgreSQL' }, { id: 'rl', label: 'Relay' }], items: [] };
  it('says every item in order, with the frame it sits in and the mark it carries', () => {
    const s: Sequence = {
      ...named,
      items: [
        { frame: 'loop', parts: [{ guard: 'while the relay runs', items: [{ from: 'rl', to: 'db', text: 'SELECT unsent rows', kind: 'call' }, { from: 'db', to: 'rl', text: 'rows', kind: 'reply' }, { stop: 'rl' }, { from: 'rl', to: 'db', text: 'UPDATE row', kind: 'async', mark: 'off' }] }] },
        { note: 'Still unsent', at: 'rl' },
      ],
    };
    expect(sequenceWords(s)).toEqual([
      'loop, while the relay runs:', 'Relay calls PostgreSQL: SELECT unsent rows', 'PostgreSQL replies to Relay: rows', 'Relay stops',
      'Relay sends to PostgreSQL: UPDATE row, did not happen', 'end of loop', 'Note at Relay: Still unsent',
    ]);
  });
  it('introduces the second part of an alt with otherwise, and of a par with at the same time', () => {
    const part = (guard: string) => ({ guard, items: [] });
    expect(sequenceWords({ ...named, items: [{ frame: 'alt', parts: [part('x'), part('y')] }] })).toEqual(['alt, x:', 'otherwise, y:', 'end of alt']);
    expect(sequenceWords({ ...named, items: [{ frame: 'par', parts: [part(''), part('')] }] })).toEqual(['par:', 'at the same time:', 'end of par']);
  });
});
