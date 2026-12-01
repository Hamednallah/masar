import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, expect, it, vi } from 'vitest';
import { EMPTY, Store } from '../core/store';
import type { CardState, Progress } from '../core/store';
import { Review } from './review';

const stamp = '2026-12-01T10:00:00.000Z';
const later: CardState = { stability: 3, stabilityFast: 2, difficulty: 3, state: 2, scheduleStatus: 'review', cardId: 'x', reps: 1, lapses: 0, scheduledDays: 4, learningStep: 0, dueAt: '2999-01-01T00:00:00.000Z', lastReviewAt: stamp };

beforeEach(() => {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
const faces = (el: HTMLElement) => [...el.querySelectorAll('.face')].map((x) => x.textContent);
const card = (el: HTMLElement) => el.querySelector('button.card') as HTMLButtonElement;

it('keeps the card still and unclickable until its path has loaded, then shows the lesson card text', async () => {
  TestBed.inject(Store).p.set({ ...EMPTY, done: { cap: stamp } });
  const f = TestBed.createComponent(Review);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('.left')!.textContent).toBe('2 to go');
  expect(card(el).getAttribute('aria-disabled')).toBe('true');
  card(el).click();
  f.detectChanges();
  expect(card(el).getAttribute('aria-expanded')).toBe('false');
  expect(el.querySelector('.grades')).toBeNull();
  expect(faces(el)[0]).toBe('Loading the card');

  await f.whenStable();
  f.detectChanges();
  expect(card(el).getAttribute('aria-disabled')).toBe('false');
  expect(faces(el)[0]).toContain('When does CAP force a choice?');
  card(el).click();
  f.detectChanges();
  expect(faces(el)[1]).toBe('When does CAP force a choice?Only during a network partition.');
  expect(el.querySelector('.grades')).not.toBeNull();
});

it('shows the text of a must-know card from the pack of its path', async () => {
  TestBed.inject(Store).p.set({ ...EMPTY, learn: { jpa: true } });
  const f = TestBed.createComponent(Review);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  expect(faces(el)[0]).toContain('Default of hibernate.jdbc.batch_size?');
  card(el).click();
  f.detectChanges();
  expect(faces(el)[1]).toContain('Zero. JDBC batching is off until you set it.');
});

it('moves to a card of another path without showing the previous path text', async () => {
  const store = TestBed.inject(Store);
  const jpa = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`must-jpa:m${i + 1}`, later]));
  store.p.set({ ...EMPTY, learn: { jpa: true, redis: true }, cards: { ...jpa, 'must-jpa:m1': { ...later, dueAt: '2000-01-01T00:00:00.000Z' } } });
  const f = TestBed.createComponent(Review);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  expect(faces(el)[0]).toContain('Default of hibernate.jdbc.batch_size?');

  store.saveCard('must-jpa:m1', later);
  f.detectChanges();
  expect(card(el).getAttribute('aria-disabled')).toBe('true');
  expect(faces(el)[0]).toBe('Loading the card');
  await f.whenStable();
  f.detectChanges();
  expect(faces(el)[0]).toContain('Maximum size of a string value?');
});

const jpaDue = (...gone: string[]): Progress => ({
  ...EMPTY,
  learn: { jpa: true },
  cards: Object.fromEntries(Array.from({ length: 21 }, (_, i) => `must-jpa:m${i + 1}`).filter((id) => !gone.includes(id)).map((id) => [id, later])),
});
const settle = async (f: ComponentFixture<Review>) => {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
};

it('closes the card when the queue changes under it, on the same path', async () => {
  const store = TestBed.inject(Store);
  store.p.set(jpaDue('must-jpa:m1', 'must-jpa:m2'));
  const f = TestBed.createComponent(Review);
  await settle(f);
  const el = f.nativeElement as HTMLElement;
  card(el).click();
  f.detectChanges();
  expect(el.querySelectorAll('.grades button')).toHaveLength(4);

  store.saveCard('must-jpa:m1', later);
  f.detectChanges();
  expect(faces(el)[0]).toContain('JPA default fetch type');
  expect(card(el).getAttribute('aria-expanded')).toBe('false');
  expect(el.querySelector('.grades')).toBeNull();
});

it('closes the card when the queue changes under it to another path', async () => {
  const store = TestBed.inject(Store);
  store.p.set({ ...jpaDue('must-jpa:m1'), learn: { jpa: true, redis: true } });
  const f = TestBed.createComponent(Review);
  await settle(f);
  const el = f.nativeElement as HTMLElement;
  card(el).click();
  f.detectChanges();
  expect(el.querySelectorAll('.grades button')).toHaveLength(4);

  store.saveCard('must-jpa:m1', later);
  f.detectChanges();
  expect(card(el).getAttribute('aria-expanded')).toBe('false');
  expect(el.querySelector('.grades')).toBeNull();
  await settle(f);
  expect(card(el).getAttribute('aria-expanded')).toBe('false');
  expect(el.querySelector('.grades')).toBeNull();
});

it('shows the alert, and keeps the cause in the console, when the content of the card does not load', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.assign(TestBed.inject(Store), { due: () => [{ id: 'x:c1', path: 'gone', lesson: 'x', card: 'c1' }] });
  const f = TestBed.createComponent(Review);
  await settle(f);
  const el = f.nativeElement as HTMLElement;
  expect(el.querySelector('[role=alert]')!.textContent).toContain('Review could not start. Reload this page.');
  expect(el.querySelector('button.card')).toBeNull();
  expect(log).toHaveBeenCalledWith('Could not load the content of gone.', expect.objectContaining({ message: 'unknown path gone' }));
});

it('says so when there is nothing to review', () => {
  const f = TestBed.createComponent(Review);
  f.detectChanges();
  expect(f.nativeElement.querySelector('h1').textContent).toBe('No cards yet');
});
