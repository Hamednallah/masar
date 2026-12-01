import { describe, expect, it } from 'vitest';
import { PATHS } from './paths';

const slugs = PATHS.flatMap((p) => p.levels.flatMap((l) => l.stops.map((s) => s.slug)));

describe('paths', () => {
  it('has no slug twice, across all paths', () => {
    expect(slugs.filter((s, i) => slugs.indexOf(s) !== i)).toEqual([]);
  });
  it('marks the five in-depth paths optional, and no other', () => {
    expect(PATHS.filter((p) => p.optional).map((p) => p.id)).toEqual(['java', 'spring', 'js', 'ts', 'nodejs']);
  });
  it('puts every optional path after every core path', () => {
    const first = PATHS.findIndex((p) => p.optional);
    expect(PATHS.slice(first).every((p) => p.optional)).toBe(true);
  });
  it.each(['java', 'spring', 'js', 'ts', 'nodejs'])('gives each stop of %s a slug that starts with its path id and a hyphen', (id) => {
    const stops = PATHS.find((p) => p.id === id)!.levels.flatMap((l) => l.stops);
    expect(stops.length).toBeGreaterThan(0);
    expect(stops.filter((s) => !s.slug.startsWith(`${id}-`)).map((s) => s.slug)).toEqual([]);
  });
  it.each([['java', 20], ['spring', 21], ['js', 20], ['ts', 20], ['nodejs', 16]])('lays out %s as three levels with %i stops', (id, count) => {
    const p = PATHS.find((x) => x.id === id)!;
    expect(p.levels.map((l) => l.name)).toEqual(['Lower mid', 'Mid', 'Advanced']);
    expect(p.levels.flatMap((l) => l.stops)).toHaveLength(count);
  });
});
