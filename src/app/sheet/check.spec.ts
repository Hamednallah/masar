import { describe, expect, it } from 'vitest';
import type { ClassDiagram, ErDiagram } from '../core/model';
import { check } from './check';

const pk = { key: 'PK' as const, name: 'id', type: 'uuid' };
const er = (x: number): ErDiagram => ({
  type: 'er',
  entities: [{ id: 'a', x: 150, y: 260, name: 'a', rows: [pk] }, { id: 'b', x, y: 260, name: 'b', rows: [pk, { key: 'FK', name: 'a_id' }] }],
  links: [{ a: 'a', b: 'b', ends: ['1', '0..*'], label: 'owns' }],
});
const klass = (...extra: string[]): ClassDiagram => ({
  type: 'class',
  classes: [{ id: 'a', x: 150, y: 260, name: 'A' }, { id: 'b', x: 700, y: 260, name: 'B' }, ...extra.map(id => ({ id, x: 425, y: 260, name: id.toUpperCase() }))],
  links: [{ kind: 'composition', from: 'a', to: 'b', mult: ['1', '*'] }],
});

describe('check', () => {
  it('passes a table sheet and a class sheet that follow the rules and fit', () => {
    expect(check(er(600))).toEqual([]);
    expect(check(klass())).toEqual([]);
  });
  it('reports what a table sheet or a class sheet cannot fit, once the rules are met', () => {
    expect(check(er(405))).toContain('the line from a to b is too short for its marks');
    expect(check(klass('m'))).toEqual(['the composition from a to b runs through m']);
  });
  it('reports the rules of the notation first, and nothing of the layout with them', () => {
    const noPk = { ...er(405), entities: [{ id: 'a', x: 150, y: 260, name: 'a', rows: [] }, er(405).entities[1]] };
    expect(check(noPk)).toEqual(['a has no PK row']);
  });
});
