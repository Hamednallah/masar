import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DefaultScheduler, Rating } from 'ts-fsrs';
import { KEY, Store, parse } from './store';
import { LESSON } from '../content/paths';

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
