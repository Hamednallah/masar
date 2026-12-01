import { describe, expect, it } from 'vitest';
import type { Lesson } from '../core/model';
import { LESSON, LESSONS, PACKS } from './all';
import { CATALOG, PACK_META } from './catalog';
import { ORDER, PATH_OF } from './paths';

const facts = (l: Lesson, path: string) => ({
  id: l.id,
  station: l.station,
  title: l.title,
  minutes: l.minutes,
  hook: l.hook,
  path,
  cards: l.cards.map((c) => c.id),
});

describe('catalog', () => {
  it('has one row for every lesson, with the facts the content holds', () => {
    expect(CATALOG.map((r) => r.id).sort()).toEqual(LESSONS.map((l) => l.id).sort());
    for (const r of CATALOG) expect(r).toEqual(facts(LESSON.get(r.id)!, PATH_OF.get(r.id)!.id));
  });
  it('lists the lessons in path order', () => {
    expect(CATALOG.map((r) => r.id)).toEqual(ORDER);
  });
  it('has a row for every pack, in order, with its must-know card ids', () => {
    expect(PACK_META).toEqual(PACKS.map((p) => ({ path: p.path, must: p.must.map((c) => c.id) })));
  });
  it('carries the facts of one known lesson', () => {
    expect(CATALOG.find((r) => r.id === 'redis')).toEqual({
      id: 'redis',
      station: 'Cache-aside',
      title: 'Cache-aside, end to end',
      minutes: 25,
      hook: 'Build the pattern, then break it six ways and fix each one.',
      path: 'redis',
      cards: ['c1', 'c2', 'c3', 'c4', 'c5'],
    });
  });
  it('carries the first must-know cards of one known pack and an empty pack', () => {
    expect(PACK_META.find((p) => p.path === 'jpa')!.must.slice(0, 3)).toEqual(['m1', 'm2', 'm3']);
    expect(PACK_META.find((p) => p.path === 'cloud')!.must).toEqual([]);
  });
});
