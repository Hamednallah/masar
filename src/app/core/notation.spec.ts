import { describe, expect, it } from 'vitest';
import type { ChartMove, ChartState, SeqItem, SeqMessage, Sequence, StateChart } from './model';
import { notation } from './notation';

const life = (...ids: string[]) => ids.map(id => ({ id, label: id.toUpperCase() }));
const seq = (items: SeqItem[], ids = ['a', 'b']): Sequence => ({ type: 'sequence', lifelines: life(...ids), items });
const call = (from: string, to: string, text = 'ask'): SeqMessage => ({ from, to, text, kind: 'call' });
const reply = (from: string, to: string, text = 'answer'): SeqMessage => ({ from, to, text, kind: 'reply' });
const async_ = (from: string, to: string, text = 'send'): SeqMessage => ({ from, to, text, kind: 'async' });

describe('sequence notation', () => {
  it('accepts a call, its reply, a loop, a note and a stop', () => {
    const s = seq([call('a', 'b'), reply('b', 'a'), { frame: 'loop', parts: [{ guard: 'while it runs', items: [async_('a', 'b')] }] }, { note: 'a short note', at: 'a' }, { stop: 'a' }, { ...async_('a', 'b'), mark: 'off' }]);
    expect(notation(s)).toEqual([]);
  });
  it('wants at least 2 lifelines', () => {
    expect(notation(seq([], ['a']))).toEqual(['1 lifelines, want 2 to 6']);
  });
  it('wants at most 6 lifelines', () => {
    expect(notation(seq([], ['a', 'b', 'c', 'd', 'e', 'f', 'g']))).toEqual(['7 lifelines, want 2 to 6']);
  });
  it('allows at most 14 rows, counting messages, notes and frame headers', () => {
    const items = Array.from({ length: 13 }, () => async_('a', 'b'));
    expect(notation(seq([...items, { note: 'n', at: 'a' }]))).toEqual([]);
    expect(notation(seq([...items, { note: 'n', at: 'a' }, { frame: 'opt', parts: [{ guard: 'g', items: [] }] }]))).toEqual(['15 rows, want at most 14']);
  });
  it('does not count a stop as a row', () => {
    const items = Array.from({ length: 14 }, () => async_('a', 'b'));
    expect(notation(seq([...items.slice(0, 13), { stop: 'a' }, { ...items[0], mark: 'off' }]))).toEqual([]);
  });
  it('allows a message text of 30 characters and no more', () => {
    expect(notation(seq([async_('a', 'b', 'x'.repeat(30))]))).toEqual([]);
    expect(notation(seq([async_('a', 'b', 'x'.repeat(31))]))).toHaveLength(1);
  });
  it('allows a lifeline label of 16 characters and no more', () => {
    const s = seq([]);
    expect(notation({ ...s, lifelines: [{ id: 'a', label: 'x'.repeat(16) }, s.lifelines[1]] })).toEqual([]);
    expect(notation({ ...s, lifelines: [{ id: 'a', label: 'x'.repeat(17) }, s.lifelines[1]] })).toHaveLength(1);
  });
  it('rejects a note longer than three lines of 30', () => {
    expect(notation(seq([{ note: 'word '.repeat(18).trim(), at: 'a' }]))).toEqual([]);
    expect(notation(seq([{ note: 'word '.repeat(19).trim(), at: 'a' }]))).toHaveLength(1);
  });
  it('rejects a guard over 30 characters', () => {
    expect(notation(seq([{ frame: 'opt', parts: [{ guard: 'g'.repeat(31), items: [] }] }]))).toHaveLength(1);
  });
  it('rejects an unknown lifeline in a message', () => {
    expect(notation(seq([async_('a', 'zz')]))).toEqual(['unknown lifeline zz in send']);
  });
  it('rejects an unknown lifeline in a note', () => {
    expect(notation(seq([{ note: 'n', at: 'zz' }]))).toEqual(['unknown lifeline zz in a note']);
  });
  it('rejects an unknown lifeline in a stop', () => {
    expect(notation(seq([{ stop: 'zz' }]))).toEqual(['unknown lifeline zz in a stop']);
  });
  it('rejects a reply with no call before it', () => {
    expect(notation(seq([reply('b', 'a')]))).toEqual(['reply "answer" answers no earlier call']);
  });
  it('rejects a reply that goes the same way as the call', () => {
    expect(notation(seq([call('a', 'b'), reply('a', 'b')]))).toEqual(['reply "answer" answers no earlier call']);
  });
  it('rejects a second reply to one call', () => {
    expect(notation(seq([call('a', 'b'), reply('b', 'a'), reply('b', 'a')]))).toHaveLength(1);
  });
  it('rejects a reply between other lifelines than the call', () => {
    expect(notation(seq([call('a', 'b'), reply('c', 'a')], ['a', 'b', 'c']))).toHaveLength(1);
  });
  it('pairs nested calls from the inside out', () => {
    expect(notation(seq([call('a', 'b'), call('a', 'b'), reply('b', 'a'), reply('b', 'a')]))).toEqual([]);
  });
  it('rejects a reply to an async message', () => {
    expect(notation(seq([async_('a', 'b'), reply('b', 'a')]))).toEqual(['reply "answer" answers an async message']);
  });
  it('wants one part in a loop and in an opt', () => {
    const two = [{ guard: 'g', items: [] }, { guard: 'h', items: [] }];
    expect(notation(seq([{ frame: 'loop', parts: two }]))).toEqual(['loop has 2 parts, want 1']);
    expect(notation(seq([{ frame: 'opt', parts: two }]))).toEqual(['opt has 2 parts, want 1']);
  });
  it('wants at least two parts in an alt and in a par', () => {
    const one = [{ guard: 'g', items: [] }];
    expect(notation(seq([{ frame: 'alt', parts: one }]))).toEqual(['alt has 1 part, want 2 or more']);
    expect(notation(seq([{ frame: 'par', parts: one }]))).toEqual(['par has 1 part, want 2 or more']);
  });
  it('rejects an empty guard except in a par', () => {
    expect(notation(seq([{ frame: 'loop', parts: [{ guard: '', items: [] }] }]))).toEqual(['loop has an empty guard']);
    expect(notation(seq([{ frame: 'par', parts: [{ guard: '', items: [] }, { guard: '', items: [] }] }]))).toEqual([]);
  });
  it('lets only a message marked off touch a lifeline after its stop', () => {
    expect(notation(seq([{ stop: 'a' }, async_('a', 'b', 'late')]))).toEqual(['"late" touches a stopped lifeline and is not marked off']);
    expect(notation(seq([{ stop: 'a' }, async_('b', 'a', 'late')]))).toHaveLength(1);
    expect(notation(seq([{ stop: 'a' }, { ...async_('a', 'b'), mark: 'off' }]))).toEqual([]);
  });
  it('lets any message touch a lifeline before its stop and any lifeline but the stopped one after', () => {
    expect(notation(seq([async_('a', 'b'), { stop: 'a' }, async_('b', 'c')], ['a', 'b', 'c']))).toEqual([]);
  });
});

const st = (id: string, x: number, y: number, extra: Partial<ChartState> = {}): ChartState => ({ id, x, y, label: id, ...extra });
const mv = (from: string, to: string, text?: string, extra: Partial<ChartMove> = {}): ChartMove => ({ from, to, text, ...extra });
const chart = (states: ChartState[], moves: ChartMove[], note?: StateChart['note']): StateChart => ({ type: 'state', states, moves, note });
const base = () => chart(
  [st('s', 60, 100, { kind: 'start', label: undefined }), st('c', 160, 100, { kind: 'choice', label: undefined }), st('One', 400, 100), st('Two', 700, 100), st('e', 950, 100, { kind: 'end', label: undefined })],
  [mv('s', 'c'), mv('c', 'One', '[new]'), mv('c', 'Two', '[old]'), mv('One', 'Two', 'go'), mv('Two', 'e', 'done / log')],
);

describe('state notation', () => {
  it('accepts a chart with a start, a choice and an end', () => {
    expect(notation(base())).toEqual([]);
  });
  it('allows at most one start', () => {
    const c = base();
    expect(notation({ ...c, states: [...c.states, st('s2', 60, 300, { kind: 'start', label: undefined })], moves: [...c.moves, mv('s2', 'One')] })).toEqual(['2 start states, want at most 1']);
  });
  it('gives the start exactly one move', () => {
    const c = base();
    expect(notation({ ...c, moves: [...c.moves, mv('s', 'One')] })).toEqual(['start s has 2 moves, want 1']);
    expect(notation({ ...c, moves: c.moves.filter(m => m.from !== 's') })).toContain('start s has 0 moves, want 1');
  });
  it('gives the move from the start no text', () => {
    const c = base();
    expect(notation({ ...c, moves: [mv('s', 'c', 'boot'), ...c.moves.slice(1)] })).toEqual(['the move from start s has a text, a start has no trigger or guard']);
  });
  it('gives an end no outgoing move', () => {
    const c = base();
    expect(notation({ ...c, moves: [...c.moves, mv('e', 'One', 'again')] })).toEqual(['end e has an outgoing move']);
  });
  it('gives a choice at least two outgoing moves', () => {
    const c = base();
    expect(notation({ ...c, moves: c.moves.filter(m => m.to !== 'Two' || m.from !== 'c'), states: c.states })).toContain('choice c has 1 moves, want 2 or more');
  });
  it('gives each move out of a choice a guard in square brackets', () => {
    const c = base();
    expect(notation({ ...c, moves: [c.moves[0], mv('c', 'One', 'new'), ...c.moves.slice(2)] })).toEqual(['move from choice c to One needs a guard in square brackets']);
    expect(notation({ ...c, moves: [c.moves[0], mv('c', 'One'), ...c.moves.slice(2)] })).toHaveLength(1);
  });
  it('reaches every state from the start', () => {
    const c = base();
    expect(notation({ ...c, states: [...c.states, st('Lost', 700, 400)] })).toEqual(['state Lost cannot be reached from the start']);
  });
  it('keeps two states at least 40 units apart, edge to edge', () => {
    const c = base();
    const near = (gap: number) => notation({ ...c, states: c.states.map(s => (s.id === 'Two' ? { ...s, x: 400 + 120 + gap, y: 100 } : s)) });
    expect(near(40)).toEqual([]);
    expect(near(39)).toEqual(['One and Two are closer than 40']);
  });
  it('keeps every state inside the 1120 x 520 sheet', () => {
    const c = base();
    expect(notation({ ...c, states: c.states.map(s => (s.id === 'Two' ? { ...s, x: 1100 } : s)) })).toContain('Two leaves the 1120 x 520 sheet');
    expect(notation({ ...c, states: c.states.map(s => (s.id === 'Two' ? { ...s, y: 500 } : s)) })).toContain('Two leaves the 1120 x 520 sheet');
  });
  it('keeps every bend and the note inside the sheet', () => {
    const c = base();
    expect(notation({ ...c, moves: [...c.moves.slice(0, 3), mv('One', 'Two', 'go', { via: [[500, 530]] }), c.moves[4]] })).toEqual(['a bend from One to Two leaves the sheet']);
    expect(notation({ ...c, note: { x: 1000, y: 300, text: 'a note that sticks out of the page' } })).toEqual(['the note leaves the sheet']);
  });
  it('allows a label of 24 characters and no more', () => {
    const c = base();
    const named = (label: string) => notation({ ...c, states: c.states.map(s => (s.id === 'One' ? { ...s, label } : s)) });
    expect(named('x'.repeat(24))).toEqual([]);
    expect(named('x'.repeat(25))).toEqual([`label over 24 characters: ${'x'.repeat(25)}`]);
    expect(notation({ ...c, moves: [...c.moves.slice(0, 3), mv('One', 'Two', 'x'.repeat(25)), c.moves[4]] })).toHaveLength(1);
  });
  it('rejects a move to or from an unknown state', () => {
    expect(notation({ ...base(), moves: [...base().moves, mv('One', 'Nowhere', 'x')] })).toEqual(['unknown state Nowhere in a move']);
  });
});
