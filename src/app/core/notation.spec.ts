import { describe, expect, it } from 'vitest';
import type { ChartMove, ChartState, SeqItem, SeqMessage, Sequence, StateChart } from './model';
import { notation, pairing } from './notation';

const life = (...ids: string[]) => ids.map(id => ({ id, label: id.toUpperCase() }));
const seq = (items: SeqItem[], ids = ['a', 'b']): Sequence => ({ type: 'sequence', lifelines: life(...ids), items });
const call = (from: string, to: string, text = 'ask'): SeqMessage => ({ from, to, text, kind: 'call' });
const reply = (from: string, to: string, text = 'answer'): SeqMessage => ({ from, to, text, kind: 'reply' });
const async_ = (from: string, to: string, text = 'send'): SeqMessage => ({ from, to, text, kind: 'async' });

describe('sequence notation', () => {
  it('accepts a call, its reply, a loop, a note and a stop', () => {
    const s = seq([call('a', 'b'), reply('b', 'a'), { frame: 'loop', parts: [{ guard: 'while it runs', items: [async_('a', 'b')] }] }, { note: 'a short note', at: 'a' }, { stop: 'a' }, { note: 'below the cross', at: 'a' }]);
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
    expect(notation(seq([...items.slice(0, 13), { stop: 'a' }, { note: 'n', at: 'b' }]))).toEqual([]);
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
  it('lets no message touch a lifeline after its stop, whatever its mark', () => {
    expect(notation(seq([{ stop: 'a' }, async_('a', 'b', 'late')]))).toEqual(['"late" touches lifeline a after its stop']);
    expect(notation(seq([{ stop: 'a' }, async_('b', 'a', 'late')]))).toEqual(['"late" touches lifeline a after its stop']);
    for (const mark of ['off', 'bad', 'hot', 'ok'] as const) expect(notation(seq([{ stop: 'a' }, { ...async_('a', 'b'), mark }]))).toHaveLength(1);
  });
  it('lets any message touch a lifeline before its stop and any lifeline but the stopped one after', () => {
    expect(notation(seq([async_('a', 'b'), { stop: 'a' }, async_('b', 'c')], ['a', 'b', 'c']))).toEqual([]);
  });
  it('lets a note stand at a stopped lifeline', () => {
    expect(notation(seq([{ stop: 'a', mark: 'bad' }, { note: 'it died', at: 'a' }]))).toEqual([]);
  });
  it('keeps a stop inside its operand: a sibling operand may still use the lifeline, the frame may not', () => {
    const alt: SeqItem = { frame: 'alt', parts: [{ guard: 'x', items: [{ stop: 'a' }] }, { guard: 'y', items: [async_('a', 'b', 'still here')] }] };
    expect(notation(seq([alt]))).toEqual([]);
    expect(notation(seq([alt, async_('a', 'b', 'after')]))).toEqual(['"after" touches lifeline a after its stop']);
    expect(notation(seq([{ frame: 'opt', parts: [{ guard: 'x', items: [{ stop: 'a' }, async_('a', 'b', 'same')] }] }]))).toEqual(['"same" touches lifeline a after its stop']);
  });
  it('rejects a duplicate lifeline id', () => {
    expect(notation({ ...seq([]), lifelines: [...life('a', 'b'), { id: 'a', label: 'Other' }] })).toEqual(['duplicate lifeline id a']);
  });
  it('wants a frame guard without brackets, since the drawing adds them', () => {
    expect(notation(seq([{ frame: 'opt', parts: [{ guard: '[if x]', items: [] }] }]))).toEqual(['guard has brackets, the drawing adds them: [if x]']);
  });
  it('rejects a word longer than 30 characters in a note', () => {
    expect(notation(seq([{ note: 'x'.repeat(30), at: 'a' }]))).toEqual([]);
    expect(notation(seq([{ note: `ok ${'x'.repeat(31)}`, at: 'a' }]))).toHaveLength(1);
  });
});

describe('what a frame operand sees', () => {
  const alt = (...ops: SeqItem[][]): SeqItem => ({ frame: 'alt', parts: ops.map((items, i) => ({ guard: `g${i}`, items })) });
  const ids = ['a', 'b', 'c'];
  it('accepts a call, then an alt that replies in one operand and loads and replies in the other', () => {
    expect(notation(seq([call('a', 'b', 'get'), alt([reply('b', 'a', 'value')], [reply('b', 'a', 'nil'), call('b', 'c', 'load'), reply('c', 'b', 'row')])], ids))).toEqual([]);
  });
  it('accepts a call and an alt that answers it with a different reply in each operand', () => {
    expect(notation(seq([call('a', 'b', 'login'), alt([reply('b', 'a', '200')], [reply('b', 'a', '401')])]))).toEqual([]);
  });
  it('rejects a reply in one operand to a call made in its sibling operand', () => {
    expect(notation(seq([alt([call('a', 'b')], [reply('b', 'a')])]))).toEqual(['reply "answer" answers no earlier call']);
  });
  it('rejects a reply after the frame to a call made inside only one operand', () => {
    expect(notation(seq([alt([call('a', 'b')], [{ note: 'n', at: 'a' }]), reply('b', 'a')]))).toEqual(['reply "answer" answers no earlier call']);
  });
  it('counts a call as answered after the frame when every operand answered it, or the only operand did', () => {
    expect(notation(seq([call('a', 'b'), alt([reply('b', 'a')], [reply('b', 'a')]), reply('b', 'a')]))).toHaveLength(1);
    expect(notation(seq([call('a', 'b'), { frame: 'loop', parts: [{ guard: 'g', items: [reply('b', 'a')] }] }, reply('b', 'a')]))).toHaveLength(1);
    expect(notation(seq([call('a', 'b'), { frame: 'opt', parts: [{ guard: 'g', items: [reply('b', 'a')] }] }, reply('b', 'a')]))).toHaveLength(1);
  });
  it('keeps a call open after the frame when one operand left it unanswered', () => {
    expect(notation(seq([call('a', 'b'), alt([reply('b', 'a')], [async_('a', 'b')]), reply('b', 'a')]))).toEqual([]);
  });
  it('pairs nested calls from the inside out', () => {
    const { pairs } = pairing([call('a', 'b'), call('a', 'b'), reply('b', 'a'), reply('b', 'a')]);
    expect([...pairs]).toEqual([[2, 1], [3, 0]]);
  });
  it('gives a call that is answered, or whose target stops, an activation', () => {
    expect([...pairing([call('a', 'b'), call('a', 'b'), reply('b', 'a')]).busy]).toEqual([1]);
    expect([...pairing([call('a', 'b'), { stop: 'b' }]).busy]).toEqual([0]);
    expect([...pairing([call('a', 'b'), { stop: 'a' }]).busy]).toEqual([]);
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
  it('gives the move from the start no trigger or guard, but lets it carry an effect', () => {
    const c = base(), first = (text: string) => notation({ ...c, moves: [mv('s', 'c', text), ...c.moves.slice(1)] });
    const bad = ['the move from start s has a trigger or a guard, it may only carry an effect: / text'];
    expect(first('boot')).toEqual(bad);
    expect(first('[ready]')).toEqual(bad);
    expect(first('boot / init')).toEqual(bad);
    expect(first('/ init')).toEqual([]);
  });
  it('gives an end no outgoing move', () => {
    const c = base();
    expect(notation({ ...c, moves: [...c.moves, mv('e', 'One', 'again')] })).toEqual(['end e has an outgoing move']);
  });
  it('lets a choice have one exit, but not none', () => {
    const c = base();
    expect(notation({ ...c, moves: c.moves.filter(m => m.to !== 'Two' || m.from !== 'c') })).toEqual([]);
    expect(notation({ ...c, moves: c.moves.filter(m => m.from !== 'c') })).toContain('choice c has no exit');
  });
  it('gives each move out of a choice a guard in square brackets, and lets it add an effect', () => {
    const c = base(), exit = (text?: string) => notation({ ...c, moves: [c.moves[0], mv('c', 'One', text), ...c.moves.slice(2)] });
    expect(exit('new')).toEqual(['move from choice c to One needs a guard in square brackets']);
    expect(exit()).toHaveLength(1);
    expect(exit('x [new]')).toEqual(['move from choice c to One needs a guard in square brackets']);
    expect(exit('[new] / log')).toEqual([]);
  });
  it('allows a guard that is exactly one pair of square brackets, in any move', () => {
    const c = base(), go = (text: string) => notation({ ...c, moves: [...c.moves.slice(0, 3), mv('One', 'Two', text), c.moves[4]] });
    expect(go('go [ready] / log')).toEqual([]);
    for (const text of ['go [a] [b]', 'go [a', 'go a]', 'go [[a]]', 'go []', 'go ]a['])
      expect(go(text), text).toEqual([`move text needs exactly one pair of brackets around its guard: ${text}`]);
  });
  it('rejects a duplicate state id', () => {
    const c = base();
    expect(notation({ ...c, states: [...c.states, st('One', 400, 300)] })).toEqual(['duplicate state id One']);
  });
  it('keeps two states 40 apart on the diagonal, by distance and not by each axis', () => {
    const c = base(), at = (d: number) => notation({ ...c, states: c.states.map(s => (s.id === 'Two' ? { ...s, x: 400 + 120 + d, y: 100 + 62 + d } : s)) });
    expect(at(29)).toEqual([]);
    expect(at(28)).toEqual(['One and Two are closer than 40']);
  });
  it('rejects a word longer than 30 characters in the note of a chart', () => {
    expect(notation({ ...base(), note: { x: 20, y: 300, text: 'x'.repeat(31) } })).toHaveLength(1);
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
