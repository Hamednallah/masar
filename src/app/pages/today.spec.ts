import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../content/catalog';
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

describe('paths', () => {
  const list = (f: ComponentFixture<Today>) => [...(f.nativeElement as HTMLElement).querySelectorAll('.paths ul')].map((ul) => [...ul.querySelectorAll(':scope > li > a > strong')].map((e) => e.textContent));

  it('lists the core paths first, then the optional ones under their own heading and note', () => {
    const f = TestBed.createComponent(Today);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(list(f)).toEqual([
      ['Angular', 'JPA and Hibernate', 'Databases', 'Web security: OWASP and ASVS', 'Redis', 'Messaging', 'Microservices', 'System design', 'Node, Express, NestJS', 'Kubernetes', 'Cloud architecture'],
      ['Java', 'Spring Boot', 'JavaScript', 'TypeScript', 'Node.js in depth'],
    ]);
    const heading = el.querySelector('.paths h3')!;
    expect(heading.textContent).toBe('Optional, when you want them');
    expect(heading.nextElementSibling!.textContent).toBe('They do not count in the plan.');
    expect(heading.nextElementSibling!.nextElementSibling!.tagName).toBe('UL');
  });

  it('counts the lessons that are ready and planned in core paths only', () => {
    const row = { ...BY_ID.get('cap')!, id: 'opt-stub', path: 'java' };
    CATALOG.push(row); BY_ID.set(row.id, row); ORDER.push(row.id);
    try {
      const f = TestBed.createComponent(Today);
      f.detectChanges();
      expect(text(f.nativeElement, '.paths header p')).toBe('69 of 153 lessons are ready. Empty pegs are planned.');
    } finally {
      CATALOG.pop(); BY_ID.delete(row.id); ORDER.pop();
    }
  });

  it('offers the next optional lesson once every core lesson is finished', () => {
    const row = { ...BY_ID.get('cap')!, id: 'opt-stub', path: 'java' };
    CATALOG.push(row); BY_ID.set(row.id, row); ORDER.push(row.id);
    try {
      TestBed.inject(Store).p.set({ ...EMPTY, done: Object.fromEntries(ORDER.slice(0, -1).map((id) => [id, '2026-12-01T10:00:00.000Z'])) });
      const f = TestBed.createComponent(Today);
      f.detectChanges();
      expect(text(f.nativeElement, 'h1')).toBe('CAP, then PACELC');
      expect(f.nativeElement.querySelector('a.go').getAttribute('href')).toContain('/lesson/opt-stub');
    } finally {
      CATALOG.pop(); BY_ID.delete(row.id); ORDER.pop();
    }
  });
});
