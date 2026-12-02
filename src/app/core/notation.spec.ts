import { describe, expect, it } from 'vitest';
import type { ChartMove, ChartState, ClassBox, ClassDiagram, ClassLink, ErDiagram, ErEntity, ErLink, ErRow, SeqItem, SeqMessage, Sequence, StateChart } from './model';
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

const pk: ErRow = { key: 'PK', name: 'id', type: 'uuid' };
const fk = (name = 'dealer_id'): ErRow => ({ key: 'FK', name, type: 'not null' });
const ent = (id: string, x: number, y: number, rows: ErRow[], extra: Partial<ErEntity> = {}): ErEntity => ({ id, x, y, name: id, rows, ...extra });
const rel = (a: string, b: string, ends: ErLink['ends'] = ['1', '0..*'], extra: Partial<ErLink> = {}): ErLink => ({ a, b, ends, label: 'owns', ...extra });
const er = (): ErDiagram => ({ type: 'er', entities: [ent('dealers', 150, 260, [pk, { name: 'name', type: 'text' }]), ent('vehicles', 600, 260, [pk, fk()])], links: [rel('dealers', 'vehicles')] });
const withEntity = (id: string, set: Partial<ErEntity>): ErDiagram => ({ ...er(), entities: er().entities.map(e => (e.id === id ? { ...e, ...set } : e)) });
const withRows = (rows: ErRow[], id = 'dealers'): ErDiagram => ({ ...er(), entities: er().entities.map(e => (e.id === id ? { ...e, rows } : e)) });

describe('er notation', () => {
  it('accepts two tables with a one-to-many line between them', () => {
    expect(notation(er())).toEqual([]);
  });
  it('rejects a line to or from an unknown entity', () => {
    expect(notation({ ...er(), links: [rel('dealers', 'zz')] })).toEqual(['unknown entity zz in a link']);
    expect(notation({ ...er(), links: [rel('zz', 'vehicles')] })).toEqual(['unknown entity zz in a link']);
  });
  it('wants one of the four marks at both ends of every line', () => {
    const bad = ['the line from dealers to vehicles needs one of 1, 0..1, 1..* or 0..* at each end'];
    expect(notation({ ...er(), links: [{ ...rel('dealers', 'vehicles'), ends: ['1', undefined] as never }] })).toEqual(bad);
    expect(notation({ ...er(), links: [{ ...rel('dealers', 'vehicles'), ends: ['0..n', '0..*'] as never }] })).toEqual(bad);
    expect(notation({ ...er(), links: [{ ...rel('dealers', 'vehicles'), ends: undefined as never }] })).toEqual(bad);
    expect(notation({ ...er(), links: [{ ...rel('dealers', 'vehicles'), ends: ['1'] as never }] })).toEqual(bad);
    expect(notation({ ...er(), links: [{ ...rel('dealers', 'vehicles'), ends: ['1', '0..*', '1'] as never }] })).toEqual(bad);
  });
  it('wants a PK row in every entity, and counts a row that is PK and FK', () => {
    expect(notation(withRows([{ name: 'name', type: 'text' }]))).toEqual(['dealers has no PK row']);
    expect(notation(withRows([{ key: 'PK,FK', name: 'id', type: 'uuid' }]))).toEqual([]);
  });
  it('counts a row that is PK and FK as the FK row of the many side', () => {
    expect(notation(withRows([{ key: 'PK,FK', name: 'dealer_id' }], 'vehicles'))).toEqual([]);
  });
  it('wants an FK row on the many side of a one-to-many, in whichever end it stands', () => {
    const noFk = 'FK rows on vehicles: 0, lines where it is the many side: 1';
    expect(notation(withRows([pk], 'vehicles'))).toEqual([noFk]);
    expect(notation({ ...withRows([pk], 'vehicles'), links: [rel('vehicles', 'dealers', ['0..*', '1'])] })).toEqual([noFk]);
    expect(notation({ ...er(), links: [rel('dealers', 'vehicles', ['0..1', '1..*'])] })).toEqual([]);
  });
  it('wants one FK row for each line that makes the table the many side', () => {
    const two: ErDiagram = { ...er(), entities: [...er().entities, ent('owners', 150, 60, [pk])], links: [rel('dealers', 'vehicles'), rel('owners', 'vehicles')] };
    expect(notation(two)).toEqual(['FK rows on vehicles: 1, lines where it is the many side: 2']);
    expect(notation({ ...two, entities: two.entities.map(e => (e.id === 'vehicles' ? { ...e, rows: [pk, fk(), fk('owner_id')] } : e)) })).toEqual([]);
  });
  it('asks nothing of a one-to-one line or a many-to-many line', () => {
    const plain = withRows([pk], 'vehicles');
    expect(notation({ ...plain, links: [rel('dealers', 'vehicles', ['1', '0..1'])] })).toEqual([]);
    expect(notation({ ...plain, links: [rel('dealers', 'vehicles', ['0..*', '1..*'])] })).toEqual([]);
  });
  it('rejects a duplicate entity id', () => {
    expect(notation({ ...er(), entities: [...er().entities, ent('dealers', 150, 100, [pk])] })).toEqual(['duplicate entity id dealers']);
  });
  it('does not draw a line from a table to itself', () => {
    expect(notation({ ...er(), links: [rel('dealers', 'dealers', ['1', '0..1'])] })).toEqual(['the line from dealers to itself is not drawn']);
  });
  it('allows names of 24 characters, a type of 14 and a line label of 24, and no more', () => {
    const long = (n: number) => 'x'.repeat(n);
    expect(notation({ ...er(), entities: [ent(long(24), 500, 260, [pk, { name: long(24), type: long(14) }])], links: [] })).toEqual([]);
    expect(notation({ ...er(), entities: [ent('a', 500, 260, [pk], { name: long(25) })], links: [] })).toEqual([`table name over 24 characters: ${long(25)}`]);
    const lone = (rows: ErRow[]): ErDiagram => ({ ...er(), entities: [ent('a', 500, 260, rows)], links: [] });
    expect(notation(lone([pk, { name: long(25) }]))).toEqual([`column name over 24 characters: ${long(25)}`]);
    expect(notation(lone([pk, { name: 'a', type: long(15) }]))).toEqual([`type over 14 characters: ${long(15)}`]);
    expect(notation({ ...er(), links: [rel('dealers', 'vehicles', ['1', '0..*'], { label: long(24) })] })).toEqual([]);
    expect(notation({ ...er(), links: [rel('dealers', 'vehicles', ['1', '0..*'], { label: long(25) })] })).toEqual([`line label over 24 characters: ${long(25)}`]);
  });
  it('allows 8 rows in a table and no more', () => {
    const rows = (n: number) => [pk, ...Array.from({ length: n - 1 }, (_, i) => ({ name: `c${i}` }))];
    expect(notation(withRows(rows(8)))).toEqual([]);
    expect(notation(withRows(rows(9)))).toEqual(['dealers has 9 rows, want at most 8']);
  });
  it('keeps two tables 40 apart edge to edge and every table, bend and the note inside the sheet', () => {
    const at = (x: number) => notation({ ...er(), entities: er().entities.map(e => (e.id === 'vehicles' ? { ...e, x } : e)) });
    expect(at(600)).toEqual([]);
    expect(at(300)).toEqual(['dealers and vehicles are closer than 40']);
    expect(at(1100)).toEqual(['vehicles leaves the 1120 x 520 sheet']);
    expect(notation(withEntity('dealers', { y: 40 }))).toEqual(['dealers leaves the 1120 x 520 sheet']);
    expect(notation(withEntity('dealers', { y: 480 }))).toEqual(['dealers leaves the 1120 x 520 sheet']);
    expect(notation({ ...er(), links: [rel('dealers', 'vehicles', ['1', '0..*'], { via: [[500, 530]] })] })).toEqual(['a bend from dealers to vehicles leaves the sheet']);
    const note = (x: number) => notation({ ...er(), note: { x, y: 400, text: 'x'.repeat(10) } });
    expect([note(976), note(977)]).toEqual([[], ['the note leaves the sheet']]);
  });
});

const box = (id: string, x: number, y: number, extra: Partial<ClassBox> = {}): ClassBox => ({ id, x, y, name: id, attrs: ['id: Long'], ...extra });
const tie = (kind: ClassLink['kind'], from: string, to: string, extra: Partial<ClassLink> = {}): ClassLink => ({ kind, from, to, ...extra });
const klass = (links: ClassLink[] = [tie('composition', 'Order', 'OrderLine', { mult: ['1', '*'] })]): ClassDiagram => ({ type: 'class', classes: [box('Order', 300, 260, { stereotype: 'entity', ops: ['total(): long'] }), box('OrderLine', 800, 260)], links });
const withBox = (extra: Partial<ClassBox>): ClassDiagram => ({ ...klass(), classes: klass().classes.map(c => (c.id === 'Order' ? { ...c, ...extra } : c)) });

describe('class notation', () => {
  it('accepts two classes with a composition between them', () => {
    expect(notation(klass())).toEqual([]);
  });
  it('rejects a line to or from an unknown class and a duplicate class id', () => {
    expect(notation(klass([tie('dependency', 'Order', 'zz')]))).toEqual(['unknown class zz in a link']);
    expect(notation({ ...klass(), classes: [...klass().classes, box('Order', 300, 60)] })).toEqual(['duplicate class id Order']);
  });
  it('does not draw a line from a class to itself', () => {
    expect(notation(klass([tie('dependency', 'Order', 'Order')]))).toEqual(['the link from Order to itself is not drawn']);
  });
  it('allows the multiplicities 1, 0..1, * and 1..* and nothing else', () => {
    for (const m of ['1', '0..1', '*', '1..*'] as const) expect(notation(klass([tie('association', 'Order', 'OrderLine', { mult: [m, m] })])), m).toEqual([]);
    for (const m of ['0..*', 'n', '2', '', '1..n']) expect(notation(klass([tie('association', 'Order', 'OrderLine', { mult: ['1', m as never] })])), m).toEqual([`multiplicity "${m}" on the link from Order to OrderLine is not 1, 0..1, * or 1..*`]);
  });
  it('wants a multiplicity at both ends of an association, a composition and an aggregation', () => {
    for (const kind of ['association', 'composition', 'aggregation'] as const) {
      expect(notation(klass([tie(kind, 'Order', 'OrderLine')])), kind).toEqual([`the ${kind} from Order to OrderLine needs a multiplicity at both ends`]);
      expect(notation(klass([tie(kind, 'Order', 'OrderLine', { mult: ['1', undefined] as never })])), kind).toEqual([`the ${kind} from Order to OrderLine needs a multiplicity at both ends`]);
    }
  });
  it('gives a generalization and a dependency no multiplicity', () => {
    for (const kind of ['generalization', 'dependency'] as const) {
      expect(notation(klass([tie(kind, 'OrderLine', 'Order')])), kind).toEqual([]);
      expect(notation(klass([tie(kind, 'OrderLine', 'Order', { mult: ['1', '*'] })])), kind).toEqual([`the ${kind} from OrderLine to Order has no multiplicity`]);
    }
  });
  it('gives the whole of a composition the multiplicity 1 or 0..1', () => {
    expect(notation(klass([tie('composition', 'Order', 'OrderLine', { mult: ['0..1', '*'] })]))).toEqual([]);
    expect(notation(klass([tie('composition', 'Order', 'OrderLine', { mult: ['*', '*'] })]))).toEqual(['the whole of the composition from Order to OrderLine has more than one: want 1 or 0..1']);
    expect(notation(klass([tie('aggregation', 'Order', 'OrderLine', { mult: ['*', '*'] })]))).toEqual([]);
  });
  it('lets a part have at most one composition owner, and any number of aggregations', () => {
    const three = { ...klass(), classes: [...klass().classes, box('Cart', 300, 60)] };
    const owner = (from: string, kind: ClassLink['kind'] = 'composition') => tie(kind, from, 'OrderLine', { mult: ['1', '*'] });
    expect(notation({ ...three, links: [owner('Order'), owner('Cart')] })).toEqual(['OrderLine has 2 composition owners, want at most 1']);
    expect(notation({ ...three, links: [owner('Order'), owner('Cart', 'aggregation')] })).toEqual([]);
  });
  it('writes an attribute as name: Type and an operation as name(): Type', () => {
    expect(notation(withBox({ attrs: ['+id: Long', '- lines: List<OrderLine>'], ops: ['+ add(l: OrderLine): void'] }))).toEqual([]);
    expect(notation(withBox({ attrs: ['id Long'] }))).toEqual(['attribute is not name: Type: id Long']);
    expect(notation(withBox({ ops: ['total()'] }))).toEqual(['operation is not name(): Type: total()']);
    expect(notation(withBox({ ops: ['total: long'] }))).toEqual(['operation is not name(): Type: total: long']);
  });
  it('writes a stereotype without its guillemets, since the drawing adds them', () => {
    for (const s of ['<<entity>>', 'entity>>', '<<entity']) expect(notation(withBox({ stereotype: s }))).toEqual([`stereotype has brackets, the drawing adds them: ${s}`]);
  });
  it('allows a class name of 24 characters, a line of 30 and a link label of 24, and no more', () => {
    const long = (n: number) => 'x'.repeat(n);
    const attr = (n: number) => `a: ${long(n - 3)}`;
    expect(notation(withBox({ name: long(24), attrs: [attr(30)] }))).toEqual([]);
    expect(notation(withBox({ name: long(25) }))).toEqual([`class name over 24 characters: ${long(25)}`]);
    expect(notation(withBox({ attrs: [attr(31)] }))).toEqual([`line over 30 characters: ${attr(31)}`]);
    expect(notation(klass([tie('association', 'Order', 'OrderLine', { mult: ['1', '*'], label: long(24) })]))).toEqual([]);
    expect(notation(klass([tie('association', 'Order', 'OrderLine', { mult: ['1', '*'], label: long(25) })]))).toEqual([`line label over 24 characters: ${long(25)}`]);
  });
  it('allows 8 lines in a compartment and no more', () => {
    const lines = (n: number) => Array.from({ length: n }, (_, i) => `a${i}: int`);
    expect(notation(withBox({ attrs: lines(8) }))).toEqual([]);
    expect(notation(withBox({ attrs: lines(9) }))).toEqual(['Order has 9 attributes, want at most 8']);
    expect(notation(withBox({ ops: lines(9).map(l => l.replace(':', '():')) }))).toEqual(['Order has 9 operations, want at most 8']);
  });
  it('keeps two classes 40 apart edge to edge and every class, bend and the note inside the sheet', () => {
    const at = (x: number) => notation({ ...klass(), classes: klass().classes.map(c => (c.id === 'OrderLine' ? { ...c, x } : c)) });
    expect(at(800)).toEqual([]);
    expect(at(400)).toEqual(['Order and OrderLine are closer than 40']);
    expect(at(1100)).toEqual(['OrderLine leaves the 1120 x 520 sheet']);
    expect(notation(klass([tie('composition', 'Order', 'OrderLine', { mult: ['1', '*'], via: [[500, 530]] })]))).toEqual(['a bend from Order to OrderLine leaves the sheet']);
    expect(notation({ ...klass(), note: { x: 1000, y: 300, text: 'a note that sticks out of the page' } })).toEqual(['the note leaves the sheet']);
  });
});
