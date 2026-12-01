import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DefaultScheduler, Rating } from 'ts-fsrs';
import { EMPTY, KEY, Store, parse } from './store';
import { LESSON } from '../content/all';
import { CATALOG } from '../content/catalog';
import { BY_ID, ORDER } from '../content/paths';

const full = { stability: 3, stabilityFast: 2, difficulty: 3, state: 2, scheduleStatus: 'review', cardId: 'x', reps: 1, lapses: 0, scheduledDays: 4, learningStep: 0, dueAt: '2026-12-05T00:00:00.000Z', lastReviewAt: '2026-12-01T00:00:00.000Z' };
const file = (cards: object) => JSON.stringify({ version: 1, cards });
const id = `cap:${LESSON.get('cap')!.cards[0].id}`;

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe('cards in a progress file', () => {
  it('keeps a complete card and drops unknown keys', () => {
    expect(parse(file({ a: { ...full, junk: [1] } })).cards).toEqual({ a: full });
  });
  it.each(['stability', 'stabilityFast', 'difficulty', 'reps', 'learningStep'])('drops a card without %s', key => {
    expect(parse(file({ a: { ...full, [key]: undefined } })).cards).toEqual({});
  });
  it('keeps what the scheduler itself writes', async () => {
    const s = await DefaultScheduler();
    const now = new Date('2026-12-01');
    const card = JSON.parse(JSON.stringify(s.review({ card: s.newCard({ now }), grade: Rating.Again, now }).card));
    expect(parse(file({ a: card })).cards).toEqual({ a: card });
  });
});

describe('two tabs', () => {
  it('takes over what another tab saved', () => {
    const store = TestBed.inject(Store);
    const other = JSON.stringify({ version: 1, tasks: { t1: true } });
    window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: other }));
    expect(store.p().tasks).toEqual({ t1: true });
  });
  it('ignores an unreadable value from another tab', () => {
    const store = TestBed.inject(Store);
    store.toggle('tasks', 't1');
    window.dispatchEvent(new StorageEvent('storage', { key: KEY, newValue: '{' }));
    expect(store.p().tasks).toEqual({ t1: true });
  });
});

it('a card becomes due while the app stays open', () => {
  vi.useFakeTimers({ now: new Date('2026-12-05T00:00:00Z') });
  const store = TestBed.inject(Store);
  store.finish('cap');
  store.saveCard(id, { ...full, dueAt: '2026-12-05T00:01:00.000Z' });
  TestBed.tick();
  expect(store.due().map(c => c.id)).not.toContain(id);
  vi.advanceTimersByTime(61_000);
  expect(store.due().map(c => c.id)).toContain(id);
});

describe('the review deck', () => {
  const must = (path: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `must-${path}:m${i + 1}`, path, lesson: null, card: `m${i + 1}` }));
  const cards = (lesson: string, path: string, ids: string[]) => ids.map(card => ({ id: `${lesson}:${card}`, path, lesson, card }));
  const stamp = '2026-12-01T10:00:00.000Z';

  it('lists the cards of finished lessons in path order, then the learned packs, with where their text lives', () => {
    const store = TestBed.inject(Store);
    store.p.set({ ...EMPTY, done: { 'ng-component': stamp, 'jpa-states': stamp, redis: stamp, cap: stamp, nest: stamp, 'indexes-deep': stamp }, learn: { jpa: true, micro: true } });
    expect(store.deck()).toEqual([
      ...cards('ng-component', 'angular', ['c1', 'c2', 'c3', 'c4']),
      ...cards('jpa-states', 'jpa', ['c1', 'c2', 'c3', 'c4', 'c5']),
      ...cards('indexes-deep', 'db', ['c1', 'c2', 'c3', 'c4', 'c5']),
      ...cards('redis', 'redis', ['c1', 'c2', 'c3', 'c4', 'c5']),
      ...cards('cap', 'design', ['c1', 'c2']),
      ...cards('nest', 'node', ['c1', 'c2']),
      ...must('jpa', 21),
    ]);
  });
  it('is empty before anything is finished or learned', () => {
    expect(TestBed.inject(Store).deck()).toEqual([]);
  });
  it('offers only the cards that are not scheduled yet or are due', () => {
    const store = TestBed.inject(Store);
    store.p.set({ ...EMPTY, done: { cap: stamp }, cards: { 'cap:c1': { ...full, dueAt: '2999-01-01T00:00:00.000Z' } } });
    expect(store.due().map(c => c.id)).toEqual(['cap:c2']);
  });
});

describe('next lesson', () => {
  it('is the first lesson of the first path when nothing is finished', () => {
    expect(TestBed.inject(Store).next()).toMatchObject({ id: 'ng-component', path: 'angular', station: 'Your first component', minutes: 25 });
  });
  it('skips finished lessons and wraps to the start when all are finished', () => {
    const store = TestBed.inject(Store);
    store.finish('ng-component');
    expect(store.next().id).toBe('ng-typescript');
    ORDER.forEach(id => store.finish(id));
    expect(store.next().id).toBe('ng-component');
  });

  describe('with an optional lesson at the end of the order', () => {
    // No optional path has a lesson yet, so one stands in for it.
    const row = { ...BY_ID.get('cap')!, id: 'opt-stub', path: 'java' };
    const core = [...ORDER];
    beforeEach(() => { CATALOG.push(row); BY_ID.set(row.id, row); ORDER.push(row.id); });
    afterEach(() => { CATALOG.pop(); BY_ID.delete(row.id); ORDER.pop(); });

    it('skips it while a core lesson is open', () => {
      const store = TestBed.inject(Store);
      core.slice(0, -1).forEach(id => store.finish(id));
      expect(store.next().id).toBe(core.at(-1));
    });
    it('reaches it once every core lesson is finished, then wraps to the start', () => {
      const store = TestBed.inject(Store);
      core.forEach(id => store.finish(id));
      expect(store.next().id).toBe('opt-stub');
      store.finish('opt-stub');
      expect(store.next().id).toBe(core[0]);
    });
  });
});

it('a lesson is mastered only after questions, speaking and building', () => {
  const store = TestBed.inject(Store);
  expect(store.mastered('cap')).toBe(false);
  store.finish('cap');
  store.toggle('said', 'cap');
  expect(store.mastered('cap')).toBe(false);
  store.toggle('drilled', 'cap');
  expect(store.mastered('cap')).toBe(true);
  expect(parse(JSON.stringify(store.p()))).toEqual(store.p());
});

it('keeps a copy of stored progress it cannot read', () => {
  localStorage.setItem(KEY, '{"version":2,"done":{}}');
  TestBed.inject(Store);
  TestBed.tick();
  expect(localStorage.getItem(KEY + ':unreadable')).toBe('{"version":2,"done":{}}');
});
