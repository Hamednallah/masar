import { describe, expect, it } from 'vitest';
import { pointAt, route } from './geometry';
import { EMPTY, dayKey, parse } from './store';

describe('route', () => {
  it('follows the long side first', () => {
    expect(route({ x: 0, y: 0 }, { x: 300, y: 100 })).toEqual([{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 100 }]);
    expect(route({ x: 0, y: 0 }, { x: 10, y: 100 })).toEqual([{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 10, y: 100 }]);
  });
  it('uses the same road in both directions', () => {
    const a = { x: 10, y: 80 }, b = { x: 260, y: 300 }, c = { x: 260, y: 20 };
    expect(route(b, a)).toEqual([...route(a, b)].reverse());
    expect(route(c, a)).toEqual([...route(a, c)].reverse());
  });
  it('is straight when the stations line up', () => {
    expect(route({ x: 0, y: 5 }, { x: 9, y: 5 })).toHaveLength(2);
  });
  it('starts and ends on the stations', () => {
    const pts = route({ x: 10, y: 400 }, { x: 60, y: 20 });
    expect(pointAt(pts, 0)).toEqual({ x: 10, y: 400 });
    expect(pointAt(pts, 1)).toEqual({ x: 60, y: 20 });
  });
});

describe('progress file', () => {
  it('reads back what it wrote', () => {
    const p = { ...EMPTY, done: { cap: '2026-12-01T10:00:00.000Z' }, tasks: { '0-1': true as const } };
    expect(parse(JSON.stringify(p))).toEqual(p);
  });
  it('drops values of the wrong shape', () => {
    const p = parse('{"version":1,"done":{"cap":"yesterday"},"at":{"cap":-3},"tasks":{"a":"yes"},"cards":{"x":{"dueAt":"never"}},"blocks":{"d":[1]}}');
    expect(p).toEqual(EMPTY);
  });
  it.each(['[]', '{}', '{"version":2}', 'null'])('rejects %s', text => {
    expect(() => parse(text)).toThrow('not a Masar progress file');
  });
  it('uses the local day', () => {
    expect(dayKey(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01');
  });
});
