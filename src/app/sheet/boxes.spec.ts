import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassDiagram, ErDiagram, Sheet } from '../core/model';
import { SheetView } from './sheet';
import { keyOf } from './key';
import { endMark, markLen } from './shapes';
import { classWords, erWords } from './words';

const tables: ErDiagram = {
  type: 'er',
  entities: [
    { id: 'd', x: 150, y: 130, name: 'dealers', rows: [{ key: 'PK', name: 'id', type: 'uuid' }, { name: 'name', type: 'text' }] },
    { id: 'v', x: 600, y: 130, name: 'vehicles', rows: [{ key: 'PK', name: 'id', type: 'uuid' }, { key: 'FK', name: 'dealer_id', type: 'not null', mark: 'hot' }] },
    { id: 't', x: 600, y: 400, name: 'tags', mark: 'bad', rows: [{ key: 'PK,FK', name: 'vehicle_id' }] },
  ],
  links: [
    { a: 'd', b: 'v', ends: ['0..1', '0..*'], label: 'owns', mark: 'hot' },
    { a: 'v', b: 't', ends: ['1', '1..*'], label: 'has', identifying: true, mark: 'ok' },
  ],
  note: { x: 40, y: 330, text: 'tags is keyed by its vehicle' },
};
const classes: ClassDiagram = {
  type: 'class',
  classes: [
    { id: 'a', x: 200, y: 140, name: 'Order', stereotype: 'entity', attrs: ['id: Long'], ops: ['total(): long'] },
    { id: 'b', x: 700, y: 140, name: 'OrderLine', attrs: ['qty: int'] },
    { id: 'c', x: 200, y: 400, name: 'Customer' },
    { id: 'd', x: 700, y: 400, name: 'Gift' },
    { id: 'e', x: 450, y: 480, name: 'Item' },
  ],
  links: [
    { kind: 'composition', from: 'a', to: 'b', mult: ['1', '*'], label: 'lines', mark: 'hot' },
    { kind: 'association', from: 'c', to: 'a', mult: ['1', '1..*'], arrow: true },
    { kind: 'aggregation', from: 'b', to: 'd', mult: ['0..1', '*'] },
    { kind: 'generalization', from: 'd', to: 'e' },
    { kind: 'dependency', from: 'c', to: 'e' },
  ],
};

function show(sheet: Sheet) {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  const f = TestBed.createComponent(SheetView);
  f.componentRef.setInput('sheet', sheet);
  f.componentRef.setInput('caption', 'The tables');
  f.detectChanges();
  return f;
}
beforeEach(() => TestBed.configureTestingModule({}));

describe('the marks at the end of a line', () => {
  it('draws a table end with the maximum next to the box and the minimum after it', () => {
    const ring = (x: number) => `M${x - 7} 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0`;
    expect(endMark(0, 0, 1, 0, '1')).toEqual([{ c: 'ln', d: 'M12 -11L12 11M26 -11L26 11' }]);
    expect(endMark(0, 0, 1, 0, '0..1')).toEqual([{ c: 'ln', d: 'M12 -11L12 11' }, { c: 'hole', d: ring(26) }]);
    expect(endMark(0, 0, 1, 0, '1..*')).toEqual([{ c: 'ln', d: 'M0 -11L20 0L0 11M30 -11L30 11' }]);
    expect(endMark(0, 0, 1, 0, '0..*')).toEqual([{ c: 'ln', d: 'M0 -11L20 0L0 11' }, { c: 'hole', d: ring(30) }]);
  });
  it('turns the marks with the line, to the left and down', () => {
    expect(endMark(100, 50, -1, 0, '0..*')[0].d).toBe('M100 61L80 50L100 39');
    expect(endMark(0, 0, 0, 1, '1')[0].d).toBe('M11 12L-11 12M11 26L-11 26');
  });
  it('draws a filled diamond for a composition, a hollow one for an aggregation, a hollow triangle for a generalization and an open head', () => {
    expect(endMark(0, 0, 1, 0, 'composition')).toEqual([{ c: 'solid', d: 'M0 0L12 8L24 0L12 -8Z' }]);
    expect(endMark(0, 0, 1, 0, 'aggregation')).toEqual([{ c: 'hole', d: 'M0 0L12 8L24 0L12 -8Z' }]);
    expect(endMark(0, 0, 1, 0, 'generalization')).toEqual([{ c: 'hole', d: 'M0 0L20 10L20 -10Z' }]);
    expect(endMark(0, 0, 1, 0, 'open')).toEqual([{ c: 'head open', d: 'M14 -7L0 0L14 7' }]);
  });
  it('knows how far each mark reaches along the line', () => {
    expect(['1', '0..1', '1..*', '0..*', 'composition', 'aggregation', 'generalization', 'open'].map(m => markLen(m as never))).toEqual([26, 33, 30, 37, 24, 24, 20, 14]);
    expect(markLen(undefined)).toBe(0);
  });
});

describe('a table sheet', () => {
  it('is one image named by the caption, and says the same in words with every mark spoken', () => {
    const el: HTMLElement = show(tables).nativeElement;
    expect(el.querySelector('svg')!.getAttribute('role')).toBe('img');
    expect(el.querySelector('svg')!.getAttribute('aria-label')).toBe('The tables');
    expect([...el.querySelectorAll('ol.sr li')].map(li => li.textContent)).toEqual([
      'Table dealers: PK id uuid; name text',
      'Table vehicles: PK id uuid; FK dealer_id not null (the point of this step)',
      'Table tags, broken: PK,FK vehicle_id',
      'dealers owns vehicles, not identifying, the point of this step: each dealers row has zero or more vehicles rows; each vehicles row has zero or one dealers row',
      'vehicles has tags, identifying, works: each vehicles row has one or more tags rows; each tags row has exactly one vehicles row',
      'Note: tags is keyed by its vehicle',
    ]);
  });
  it('is spoken the same way by the words function', () => {
    expect(erWords(tables)).toHaveLength(6);
  });
  it('draws each table as a box with its name, and its rows as a key, a column and a type', () => {
    const el: HTMLElement = show(tables).nativeElement;
    expect(el.querySelectorAll('g.shape')).toHaveLength(3);
    expect([...el.querySelectorAll('g.words text.b')].map(t => t.textContent)).toEqual(['dealers', 'vehicles', 'tags']);
    expect([...el.querySelectorAll('g.words')[1].querySelectorAll('text')].map(t => t.textContent)).toEqual(['vehicles', 'PK', 'id', 'uuid', 'FK', 'dealer_id', 'not null']);
  });
  it('tints the name of each table inside its border', () => {
    expect(show(tables).nativeElement.querySelector('g.shape path.tint').getAttribute('d')).toBe('M51 75h198v43h-198z');
  });
  it('colours the marked row, and marks the table and the line in their own groups', () => {
    const el: HTMLElement = show(tables).nativeElement;
    expect([...el.querySelectorAll('g.words text.hot')].map(t => t.textContent)).toEqual(['FK', 'dealer_id', 'not null']);
    expect(el.querySelectorAll('g.shape.bad path.tick')).toHaveLength(1);
    expect(el.querySelectorAll('g.line.hot')).toHaveLength(1);
    expect(el.querySelectorAll('g.line.ok path.tick')).toHaveLength(1);
    expect(el.querySelectorAll('g.words .bad, g.words g.hot')).toHaveLength(0);
  });
  it('draws a solid line for an identifying relationship and a dashed one for the rest', () => {
    const lines = [...show(tables).nativeElement.querySelectorAll('g.line')];
    expect(lines.map(l => l.querySelector('path.ln')!.classList.contains('dash'))).toEqual([true, false]);
  });
  it('draws zero as a ring and a crow\'s foot as three points at each end of each line', () => {
    const lines = [...show(tables).nativeElement.querySelectorAll('g.line')];
    expect(lines.map(l => l.querySelectorAll('path.hole').length)).toEqual([2, 0]);
    const foot = (l: Element) => [...l.querySelectorAll('path.ln')].filter(p => /^M[-\d. ]+L[-\d. ]+L[-\d. ]+(M|$)/.test(p.getAttribute('d')!)).length;
    expect(lines.map(foot)).toEqual([1, 1]);
  });
  it('spreads the lines over at most 3 seconds, and draws each one after the one before', () => {
    const el: HTMLElement = show(tables).nativeElement;
    expect(el.querySelector<SVGElement>('svg')!.style.getPropertyValue('--per')).toBe('0.3s');
    expect([...el.querySelectorAll<SVGElement>('g.line')].map(g => g.style.getPropertyValue('--i'))).toEqual(['0', '1']);
    const many: ErDiagram = { ...tables, links: Array.from({ length: 20 }, () => tables.links[0]) };
    expect(show(many).nativeElement.querySelector('svg').style.getPropertyValue('--per')).toBe('0.15s');
  });
  it('writes the label of each line', () => {
    const lines = [...show(tables).nativeElement.querySelectorAll('g.line')];
    expect(lines.map(l => l.querySelector('text')!.textContent)).toEqual(['owns', 'has']);
  });
});

describe('a class sheet', () => {
  it('says each class and each line in words, with the multiplicities and the end that can be followed', () => {
    expect(classWords(classes)).toEqual([
      'Class Order, stereotype entity: attributes id: Long; operations total(): long',
      'Class OrderLine: attributes qty: int',
      'Class Customer',
      'Class Gift',
      'Class Item',
      'Order is composed of OrderLine (lines), the point of this step: Order end exactly one, OrderLine end many',
      'Customer is associated with Order: Customer end exactly one, Order end one or more, can be followed to Order',
      'OrderLine has as shared parts Gift: OrderLine end zero or one, Gift end many',
      'Gift is a kind of Item',
      'Customer depends on Item',
    ]);
  });
  it('draws a box with a tinted name, and a rule above each compartment that is there', () => {
    const el: HTMLElement = show(classes).nativeElement, shapes = [...el.querySelectorAll('g.shape')];
    expect(shapes.map(s => s.querySelectorAll('path.ln').length)).toEqual([2, 1, 0, 0, 0]);
    expect([...el.querySelectorAll('g.words')[0].querySelectorAll('text')].map(t => t.textContent)).toEqual(['<<entity>>', 'Order', 'id: Long', 'total(): long']);
  });
  it('draws a filled diamond, a hollow diamond, a hollow triangle and an open head, each by its kind', () => {
    const lines = [...show(classes).nativeElement.querySelectorAll('g.line')];
    const has = (l: Element, sel: string) => l.querySelectorAll(sel).length;
    expect(has(lines[0], 'path.solid')).toBe(1);
    expect(has(lines[0], 'path.tick')).toBe(0);
    expect(has(lines[1], 'path.head.open')).toBe(1);
    expect(has(lines[2], 'path.hole')).toBe(1);
    expect(has(lines[3], 'path.hole')).toBe(1);
    expect(has(lines[4], 'path.head.open')).toBe(1);
    expect(lines.map(l => l.querySelector('path.ln')!.classList.contains('dash'))).toEqual([false, false, false, false, true]);
  });
  it('writes a multiplicity at each end that has one, and the label of the line', () => {
    const lines = [...show(classes).nativeElement.querySelectorAll('g.line')];
    expect(lines.map(l => [...l.querySelectorAll('text')].map(t => t.textContent))).toEqual([['1', '*', 'lines'], ['1', '1..*'], ['0..1', '*'], [], []]);
  });
});

describe('the key of a table sheet', () => {
  it('lists only the marks, the line styles and the note that are drawn, in a fixed order', () => {
    expect(keyOf(tables).map(k => k.label)).toEqual(['Exactly one', 'Zero or one', 'One or more', 'Zero or more', 'Identifying, solid line', 'Not identifying, dashed line', 'Note', 'The point of this step', 'Works', 'Broken']);
    const one: ErDiagram = { ...tables, note: undefined, entities: tables.entities.map(e => ({ ...e, mark: undefined })), links: [{ a: 'd', b: 'v', ends: ['1', '0..*'], label: 'owns' }] };
    expect(keyOf(one).map(k => k.label)).toEqual(['Exactly one', 'Zero or more', 'Not identifying, dashed line']);
  });
  it('draws each end mark with the same function as the sheet, on a border line', () => {
    const g = (id: string) => keyOf(tables).find(k => k.id === id)!.glyph.map(x => x.c);
    expect(g('1')).toEqual(['ln', 'ln', 'ln']);
    expect(g('0..*')).toEqual(['ln', 'ln', 'ln', 'hole']);
    expect(keyOf(tables).find(k => k.id === 'solid')!.glyph.map(x => x.c)).toEqual(['ln']);
    expect(keyOf(tables).find(k => k.id === 'dashed')!.glyph.map(x => x.c)).toEqual(['ln dash']);
  });
});

describe('the key of a class sheet', () => {
  it('lists only the kinds of line drawn, each with its mark', () => {
    expect(keyOf(classes).map(k => k.label)).toEqual(['Class: name, attributes, operations', 'Association', 'Can be followed', 'Composition, filled diamond at the whole', 'Aggregation, hollow diamond at the whole', 'Generalization, triangle at the parent', 'Dependency, dashed', 'The point of this step']);
    const bare: ClassDiagram = { ...classes, links: [{ kind: 'association', from: 'a', to: 'b', mult: ['1', '*'] }] };
    expect(keyOf(bare).map(k => k.label)).toEqual(['Class: name, attributes, operations', 'Association']);
  });
  it('draws the diamond of a composition filled, and a generalization with a triangle that is hollow', () => {
    const g = (id: string) => keyOf(classes).find(k => k.id === id)!.glyph.map(x => x.c);
    expect(g('composition')).toContain('solid');
    expect(g('aggregation')).toContain('hole');
    expect(g('generalization')).toContain('hole');
    expect(g('dependency')).toEqual(['ln dash', 'head open']);
  });
  it('puts the diamond at the left end of the line, and the triangle at the right end where the parent is', () => {
    const d = (id: string) => keyOf(classes).find(k => k.id === id)!.glyph.find(x => x.c === 'solid' || x.c === 'hole')!.d;
    expect([d('composition'), d('aggregation'), d('generalization')]).toEqual(['M4 18L16 26L28 18L16 10Z', 'M4 18L16 26L28 18L16 10Z', 'M68 18L48 8L48 28Z']);
  });
  it('draws the sample of a mark as a square-cornered box, as the sheet does', () => {
    expect(keyOf(classes).find(k => k.id === 'hot')!.glyph[0]).toEqual({ c: 'box', d: 'M8 6h56v24h-56z' });
  });
});

describe('the sheet component with a table or a class sheet', () => {
  it('switches on the type of the sheet', () => {
    const f = show(tables);
    expect(f.nativeElement.querySelector('app-boxes')).not.toBeNull();
    expect(f.nativeElement.querySelector('app-state')).toBeNull();
    f.componentRef.setInput('sheet', classes);
    f.detectChanges();
    expect(f.nativeElement.querySelector('app-boxes')).not.toBeNull();
    expect(f.nativeElement.querySelectorAll('g.shape')).toHaveLength(5);
  });
});
