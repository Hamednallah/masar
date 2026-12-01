import { describe, expect, it } from 'vitest';
import { LESSON, PACK } from './all';
import { load } from './load';
import { PATHS } from './paths';

const ids = (p: (typeof PATHS)[number]) =>
  p.levels.flatMap((l) => l.stops.flatMap((s) => (s.id ? [s.id] : [])));

describe('load', () => {
  it.each(PATHS.map((p) => [p.id, p] as const))('%s brings the lesson of each of its stops and its pack', async (id, p) => {
    const { lessons, pack } = await load(id);
    for (const stop of ids(p)) expect(lessons.find((l) => l.id === stop)).toBe(LESSON.get(stop));
    expect(pack).toBe(PACK.get(id));
  });

  it('gives the same object on a second call', async () => {
    expect(await load('redis')).toBe(await load('redis'));
  });

  it.each(['nope', 'constructor', 'toString', '__proto__'])('rejects the unknown path %s and names it', async (id) => {
    await expect(load(id)).rejects.toThrow(id);
  });
});
