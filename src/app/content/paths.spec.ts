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
  it('has security as a core path right after Databases', () => {
    const i = PATHS.findIndex((p) => p.id === 'db');
    expect(PATHS[i + 1]).toMatchObject({ id: 'security', name: 'Web security: OWASP and ASVS', goal: 'Ship code that passes a security review' });
    expect(PATHS[i + 1].optional).toBeUndefined();
  });
  it('lays out security as Start, Build and Strong with 14 stops', () => {
    const p = PATHS.find((x) => x.id === 'security')!;
    expect(p.levels.map((l) => [l.name, l.stops.length])).toEqual([['Start', 4], ['Build', 6], ['Strong', 4]]);
    expect(p.levels.flatMap((l) => l.stops.map((s) => s.slug))).toEqual(['sec-top10', 'sec-asvs', 'sec-access', 'sec-injection', 'sec-auth', 'sec-jwt', 'sec-secrets', 'sec-validation', 'sec-headers', 'sec-ssrf', 'sec-logging', 'sec-supply-chain', 'sec-abuse', 'sec-testing']);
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
