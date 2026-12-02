import { describe, expect, it } from 'vitest';
import type { ClassBox, ClassDiagram, ClassLink, ErDiagram, ErEntity, ErLink, ErRow } from '../core/model';
import { layoutBoxes } from './box-layout';
import { overlap } from './state-layout';
import type { Box } from './state-layout';

const pk: ErRow = { key: 'PK', name: 'id', type: 'uuid' };
const ent = (id: string, x: number, y: number, rows: ErRow[], extra: Partial<ErEntity> = {}): ErEntity => ({ id, x, y, name: id, rows, ...extra });
const rel = (a: string, b: string, ends: ErLink['ends'] = ['1', '0..*'], extra: Partial<ErLink> = {}): ErLink => ({ a, b, ends, label: 'owns', ...extra });
const er = (links: ErLink[] = [rel('dealers', 'vehicles')], extra: Partial<ErDiagram> = {}): ErDiagram => ({
  type: 'er', entities: [ent('dealers', 150, 260, [pk, { name: 'name', type: 'text' }]), ent('vehicles', 600, 260, [pk, { key: 'FK', name: 'dealer_id', type: 'not null' }])], links, ...extra,
});
const withEntity = (d: ErDiagram, id: string, set: Partial<ErEntity>): ErDiagram => ({ ...d, entities: d.entities.map(e => (e.id === id ? { ...e, ...set } : e)) });

describe('table layout', () => {
  it('sizes a table by its header, its rows and its widest key, column and type', () => {
    const [dealers, vehicles] = layoutBoxes(er()).boxes;
    expect([dealers.w, dealers.h, vehicles.w, vehicles.h]).toEqual([200, 112, 286, 112]);
  });
  it('writes the name in the header and each row as a key, a column and a type at the right edge', () => {
    const v = layoutBoxes(er()).boxes[1];
    expect(v.head).toBe(44);
    expect(v.rules).toEqual([248]);
    expect(v.texts.slice(0, 4)).toEqual([
      { x: 600, y: 233, t: 'vehicles', cls: 'b mid' },
      { x: 471, y: 273, t: 'PK', cls: 'hl k' }, { x: 507, y: 273, t: 'id', cls: 'hl' }, { x: 729, y: 273, t: 'uuid', cls: 'small end' },
    ]);
    expect(v.texts.slice(4).map(t => [t.t, t.y])).toEqual([['FK', 303], ['dealer_id', 303], ['not null', 303]]);
  });
  it('carries the mark of a row to its three texts, and the mark of the table to the box', () => {
    const d = withEntity(er(), 'vehicles', { mark: 'bad', rows: [pk, { key: 'FK', name: 'dealer_id', type: 'null', mark: 'hot' }] });
    const v = layoutBoxes(d).boxes[1];
    expect(v.mark).toBe('bad');
    expect(v.texts.filter(t => t.mark === 'hot').map(t => t.t)).toEqual(['FK', 'dealer_id', 'null']);
  });
  it('runs a straight line from the border of one table to the border of the next', () => {
    expect(layoutBoxes(er()).lines[0].pts).toEqual([{ x: 250, y: 260 }, { x: 457, y: 260 }]);
  });
  it('puts the mark of each end at the border, pointing along the line, and says which mark it is', () => {
    const [a, b] = layoutBoxes(er()).lines[0].ends;
    expect([a.at, a.ux, a.uy, a.mark]).toEqual([{ x: 250, y: 260 }, 1, 0, '1']);
    expect([b.at, b.ux, b.uy, b.mark]).toEqual([{ x: 457, y: 260 }, -1, 0, '0..*']);
  });
  it('draws a line dashed unless it is identifying', () => {
    expect(layoutBoxes(er()).lines[0].dashed).toBe(true);
    expect(layoutBoxes(er([rel('dealers', 'vehicles', ['1', '0..*'], { identifying: true })])).lines[0].dashed).toBe(false);
  });
  it('sits the label above a horizontal line, in the middle between the marks', () => {
    expect(layoutBoxes(er()).lines[0].label).toEqual({ text: 'owns', cx: 354, cy: 232, w: 55, h: 24 });
  });
  it('sits the label to the right of a vertical line', () => {
    const d: ErDiagram = { ...er([rel('dealers', 'vehicles')]), entities: [ent('dealers', 300, 100, [pk]), ent('vehicles', 300, 400, [pk, { key: 'FK', name: 'dealer_id' }])] };
    const l = layoutBoxes(d).lines[0], label = l.label!;
    expect(label.cx - label.w / 2).toBeGreaterThan(300 + 11);
    expect(label.cy).toBe(243);
  });
  it('bends a line through its points and keeps each end mark along the segment next to its table', () => {
    const l = layoutBoxes(er([rel('dealers', 'vehicles', ['1', '0..*'], { via: [[150, 430], [600, 430]] })])).lines[0];
    expect(l.pts.slice(1, 3)).toEqual([{ x: 150, y: 430 }, { x: 600, y: 430 }]);
    expect([l.ends[0].ux, l.ends[0].uy, l.ends[1].ux, l.ends[1].uy]).toEqual([0, 1, 0, 1]);
  });
  it('puts the label of a bent line beside its longest segment', () => {
    const l = layoutBoxes(er([rel('dealers', 'vehicles', ['1', '0..*'], { via: [[150, 430], [600, 430]] })])).lines[0];
    expect([l.label!.cx, l.label!.cy]).toEqual([375, 402]);
    expect(l.mid).toEqual({ x: 375, y: 430 });
  });
  it('keeps the label off the margin of a table, and off a line that passes by', () => {
    const gap = (g: number) => withEntity(er(), 'vehicles', { x: 250 + g + 143 });
    expect(layoutBoxes(gap(66)).problems).toContain('the label "owns" of the line from dealers to vehicles has no free place');
    expect(layoutBoxes(gap(73)).problems).toEqual([]);
    const crossing: ErDiagram = { ...er(), entities: [...er().entities, ent('c', 354, 100, [pk]), ent('d', 354, 420, [pk])], links: [...er().links, rel('c', 'd', ['1', '1'])] };
    expect(layoutBoxes(crossing).lines[0].label!.cx).toBe(322);
  });
  it('moves the label inside the sheet', () => {
    const d: ErDiagram = { ...er([rel('dealers', 'vehicles')]), entities: [ent('dealers', 1090, 100, [pk]), ent('vehicles', 1090, 400, [pk, { key: 'FK', name: 'dealer_id' }])] };
    expect(layoutBoxes(d).lines[0].label!.cx).toBeLessThan(1090);
  });
  it('reports a bent line that leaves one table too close to its mark, even when the other end has room', () => {
    const bend = (y: number) => layoutBoxes(er([rel('dealers', 'vehicles', ['1', '0..*'], { via: [[150, y], [600, 430]] })])).problems;
    expect(bend(430)).toEqual([]);
    expect(bend(326)).toContain('the line from dealers to vehicles is too short for its marks');
  });
  it('leaves room: no label, mark or line crosses another, on a diagram of four tables', () => {
    const rows = [pk, { key: 'FK' as const, name: 'dealer_id', type: 'not null' }];
    const d: ErDiagram = {
      type: 'er',
      entities: [ent('dealers', 170, 110, [pk, { name: 'name', type: 'text' }]), ent('vehicles', 650, 110, rows), ent('payments', 170, 400, rows), ent('bookings', 650, 400, rows)],
      links: [rel('dealers', 'vehicles'), rel('vehicles', 'bookings', ['1', '0..1'], { label: 'is booked by' }), rel('bookings', 'payments', ['1', '1..*'], { label: 'is paid by' })],
    };
    const l = layoutBoxes(d);
    expect(l.problems).toEqual([]);
    const boxes: Box[] = l.boxes.map(b => ({ x0: b.x - b.w / 2, y0: b.y - b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 }));
    const labels = l.lines.map(x => x.label!).map(x => ({ x0: x.cx - x.w / 2, y0: x.cy - x.h / 2, x1: x.cx + x.w / 2, y1: x.cy + x.h / 2 }));
    for (const lab of labels) for (const o of [...boxes, ...labels.filter(x => x !== lab)]) expect(overlap(lab, o)).toBe(false);
  });
  it('reports a line too short for its two marks', () => {
    const d = withEntity(er(), 'vehicles', { x: 400 });
    expect(layoutBoxes(d).problems).toContain('the line from dealers to vehicles is too short for its marks');
    expect(layoutBoxes(withEntity(er(), 'vehicles', { x: 457 + 150 })).problems).toEqual([]);
  });
  it('reports a line that runs through a third table', () => {
    const d: ErDiagram = { ...er(), entities: [...er().entities, ent('owners', 350, 260, [pk])] };
    expect(layoutBoxes(d).problems).toContain('the line from dealers to vehicles runs through owners');
  });
  it('reports a label that has no free place', () => {
    const d = withEntity(er([rel('dealers', 'vehicles', ['1', '0..*'], { label: 'is booked by' })]), 'vehicles', { x: 250 + 143 + 100 });
    expect(layoutBoxes(d).problems).toEqual(['the label "is booked by" of the line from dealers to vehicles has no free place']);
  });
  it('reports a note that covers a table', () => {
    const d = er([], { note: { x: 100, y: 230, text: 'a note on top of dealers' } });
    expect(layoutBoxes(d).problems).toEqual(['the note covers dealers']);
  });
  it('reports a diagram too wide to read on a phone, at 15 px for the smallest text', () => {
    expect(layoutBoxes(withEntity(er(), 'vehicles', { x: 1050 })).problems).toContain('the diagram is 1191 units wide, at most 1053: bring the boxes closer');
    expect(layoutBoxes(er()).problems).toEqual([]);
  });
  it('crops the view to the tables and their marks, plus a margin', () => {
    expect(layoutBoxes(er()).view).toEqual({ x: 26, y: 180, w: 741, h: 160 });
  });
  it('sizes the note and keeps it clear of the tables', () => {
    const l = layoutBoxes(er([], { note: { x: 40, y: 400, text: 'a note below' } }));
    expect(l.note).toMatchObject({ x: 40, y: 400, lines: ['a note below'] });
    expect(l.problems).toEqual([]);
    expect(l.view.y + l.view.h).toBe(l.note!.y + l.note!.h + 24);
  });
});

const box = (id: string, x: number, y: number, extra: Partial<ClassBox> = {}): ClassBox => ({ id, x, y, name: id, attrs: ['id: Long'], ...extra });
const tie = (kind: ClassLink['kind'], extra: Partial<ClassLink> = {}): ClassLink => ({ kind, from: 'Order', to: 'OrderLine', ...extra });
const klass = (links: ClassLink[] = [tie('composition', { mult: ['1', '*'] })]): ClassDiagram => ({
  type: 'class',
  classes: [box('Order', 300, 260, { stereotype: 'entity', attrs: ['id: Long', 'lines: List<OrderLine>'], ops: ['total(): long'] }), box('OrderLine', 800, 260, { attrs: ['order: Order'] })],
  links,
});

describe('class layout', () => {
  it('stacks the name, the attributes and the operations, and leaves out an empty compartment', () => {
    const [order, line] = layoutBoxes(klass()).boxes;
    expect([order.w, order.h, order.head, order.rules]).toEqual([284, 174, 62, [235, 305]]);
    expect(order.texts.map(t => [t.t, t.x, t.y, t.cls])).toEqual([
      ['<<entity>>', 300, 192, 'small mid'], ['Order', 300, 224, 'b mid'],
      ['id: Long', 172, 262, 'hl'], ['lines: List<OrderLine>', 172, 290, 'hl'], ['total(): long', 172, 332, 'hl'],
    ]);
    expect(line.rules).toEqual([line.y - line.h / 2 + 38]);
    const noOps = layoutBoxes({ ...klass(), classes: [box('Order', 300, 260), box('OrderLine', 800, 260, { attrs: undefined })] }).boxes;
    expect([noOps[0].rules.length, noOps[1].rules.length, noOps[1].h]).toEqual([1, 0, 38]);
  });
  it('runs a line border to border and draws the diamond of a composition at the whole', () => {
    const l = layoutBoxes(klass()), [a, b] = l.boxes, line = l.lines[0];
    expect(line.pts).toEqual([{ x: a.x + a.w / 2, y: 260 }, { x: b.x - b.w / 2, y: 260 }]);
    expect(line.ends.map(e => e.mark)).toEqual(['composition', undefined]);
    expect(line.dashed).toBe(false);
  });
  it('draws the diamond of an aggregation, the triangle of a generalization at the parent and the open head of a dependency', () => {
    const marks = (t: ClassLink) => layoutBoxes(klass([t])).lines[0].ends.map(e => e.mark);
    expect(marks(tie('aggregation', { mult: ['1', '*'] }))).toEqual(['aggregation', undefined]);
    expect(marks(tie('generalization'))).toEqual([undefined, 'generalization']);
    expect(marks(tie('dependency'))).toEqual([undefined, 'open']);
    expect(layoutBoxes(klass([tie('dependency')])).lines[0].dashed).toBe(true);
    expect(layoutBoxes(klass([tie('generalization')])).lines[0].dashed).toBe(false);
  });
  it('draws an association with no head, or with an open head where it can be followed', () => {
    const marks = (t: ClassLink) => layoutBoxes(klass([t])).lines[0].ends.map(e => e.mark);
    expect(marks(tie('association', { mult: ['1', '*'] }))).toEqual([undefined, undefined]);
    expect(marks(tie('association', { mult: ['1', '*'], arrow: true }))).toEqual([undefined, 'open']);
    expect(marks(tie('composition', { mult: ['1', '*'], arrow: true }))).toEqual(['composition', 'open']);
  });
  it('puts each multiplicity above the line, just past the mark at its end', () => {
    const l = layoutBoxes(klass()), [a, b] = l.boxes, [from, to] = l.lines[0].ends;
    expect(from.mult).toEqual({ text: '1', cx: a.x + a.w / 2 + 8 + 10, cy: 230, w: 20, h: 24 });
    expect(to.mult).toEqual({ text: '*', cx: b.x - b.w / 2 - 8 - 10, cy: 230, w: 20, h: 24 });
  });
  it('gives a line without multiplicities none, and writes a label on the line', () => {
    const l = layoutBoxes(klass([tie('association', { label: 'lines', mult: ['1', '*'] }), ])).lines[0];
    expect(l.label!.text).toBe('lines');
    expect(layoutBoxes(klass([tie('dependency')])).lines[0].ends.map(e => e.mult)).toEqual([undefined, undefined]);
    expect(layoutBoxes(klass([tie('dependency')])).lines[0].label).toBeUndefined();
  });
  it('moves a multiplicity to the other side, or along the line, when the first place is taken', () => {
    const d = klass();
    const taken: ClassDiagram = { ...d, classes: [...d.classes, box('Above', 530, 215, { attrs: undefined })] };
    expect(layoutBoxes(taken).lines[0].ends[0].mult!.cy).toBe(290);
  });
  it('reports a multiplicity with no free place', () => {
    const d = klass([tie('composition', { mult: ['1', '*'] })]);
    const hemmed: ClassDiagram = { ...d, classes: [...d.classes, box('Above', 530, 215, { attrs: undefined }), box('Below', 530, 305, { attrs: undefined })] };
    expect(layoutBoxes(hemmed).problems).toContain('the multiplicity "1" of the composition from Order to OrderLine has no free place');
  });
  it('reports a line too short, a line through a third class and a note on a class', () => {
    const near: ClassDiagram = { ...klass(), classes: klass().classes.map(c => (c.id === 'OrderLine' ? { ...c, x: 442 + 30 + 84 } : c)) };
    expect(layoutBoxes(near).problems).toContain('the composition from Order to OrderLine is too short for its marks');
    const tight = (len: number): ClassDiagram => ({ ...klass([tie('composition', { mult: ['1', '*'], label: 'ab' })]), classes: [box('Order', 150, 260, { attrs: undefined }), box('OrderLine', 230 + len + 80, 260, { attrs: undefined })] });
    expect(layoutBoxes(tight(92)).lines[0].label!.cy).toBeGreaterThan(260);
    expect(layoutBoxes(tight(96)).lines[0].label!.cy).toBeLessThan(260);
    const through: ClassDiagram = { ...klass(), classes: [...klass().classes, box('Mid', 620, 260, { attrs: undefined })] };
    expect(layoutBoxes(through).problems).toContain('the composition from Order to OrderLine runs through Mid');
    expect(layoutBoxes({ ...klass([]), note: { x: 200, y: 250, text: 'on top of the order' } }).problems).toEqual(['the note covers Order']);
  });
});
