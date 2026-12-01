import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, expect, it, vi } from 'vitest';
import { BY_ID, ORDER } from '../content/paths';
import { EMPTY, Store } from '../core/store';
import { Today } from './today';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
const text = (el: HTMLElement, sel: string) => el.querySelector(sel)!.textContent;

it('shows the lesson and its hook at once, and its preview once the path has loaded', async () => {
  const f = TestBed.createComponent(Today);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  expect(text(el, 'h1')).toBe('Your first component');
  expect(el.querySelector('app-scene')).toBeNull();
  expect(text(el, 'h1 + p')).toBe('Start from zero. By the end you can build a counter and say why the page changes.');
  expect(el.querySelector('.model .hold')).not.toBeNull();

  await f.whenStable();
  f.detectChanges();
  expect(el.querySelector('app-scene svg')!.getAttribute('aria-label')).toBe('Your first component');
});

it('previews the next lesson of whichever path it is on', async () => {
  const store = TestBed.inject(Store);
  store.p.set({ ...EMPTY, done: Object.fromEntries(ORDER.slice(0, ORDER.indexOf('jpa-context')).map((id) => [id, '2026-12-01T10:00:00.000Z'])) });
  const f = TestBed.createComponent(Today);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  expect(text(el, 'h1')).toBe('The persistence context');
  expect(el.querySelector('app-scene svg')!.getAttribute('aria-label')).toBe('The persistence context');
  expect(text(el, 'h1 + p')).toBe('Learn the one object that decides when Hibernate talks to the database, and when it stays silent.');
});

it('still shows the lesson and its hook, without a preview, when its path does not load', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const store = TestBed.inject(Store);
  Object.assign(store, { next: () => ({ ...BY_ID.get('ng-component')!, path: 'gone' }) });
  const f = TestBed.createComponent(Today);
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  expect(text(el, 'h1')).toBe('Your first component');
  expect(text(el, 'h1 + p')).toBe('Start from zero. By the end you can build a counter and say why the page changes.');
  expect(el.querySelector('app-scene')).toBeNull();
  expect(log).toHaveBeenCalledWith('Could not load the content of gone.', expect.objectContaining({ message: 'unknown path gone' }));
});
