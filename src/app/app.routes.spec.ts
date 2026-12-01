import { TestBed } from '@angular/core/testing';
import { RedirectCommand, Router, convertToParamMap, provideRouter, withComponentInputBinding } from '@angular/router';
import type { ActivatedRouteSnapshot, ResolveFn, RouterStateSnapshot } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from './app.routes';
import { interviewContent, lessonContent, pathContent } from './resolve';
import { Store } from './core/store';
import { LessonPage } from './pages/lesson';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});

const run = (fn: ResolveFn<unknown>, id: string) =>
  TestBed.runInInjectionContext(() => fn({ paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

describe('resolvers', () => {
  it.each([lessonContent, pathContent, interviewContent])('send an unknown id home, whatever it is called', async (fn) => {
    for (const id of ['nope', 'constructor', '__proto__', 'toString', '']) {
      const r = await run(fn, id);
      expect(r, id).toBeInstanceOf(RedirectCommand);
      expect(TestBed.inject(Router).serializeUrl((r as RedirectCommand).redirectTo), id).toBe('/');
    }
  });
  it('bring the path of a known lesson, with the lesson in it', async () => {
    const m = (await run(lessonContent, 'cap')) as Awaited<ReturnType<typeof import('./content/load').load>>;
    expect(m.lessons.map((l) => l.id)).toContain('cap');
    expect(m.pack.path).toBe('design');
  });
  it('bring a known path', async () => {
    const m = (await run(pathContent, 'redis')) as Awaited<ReturnType<typeof import('./content/load').load>>;
    expect(m.pack.path).toBe('redis');
  });
  it('send an interview of a path without questions home, and bring one with questions', async () => {
    const r = await run(interviewContent, 'micro');
    expect(r).toBeInstanceOf(RedirectCommand);
    expect(TestBed.inject(Router).serializeUrl((r as RedirectCommand).redirectTo)).toBe('/');
    expect(((await run(interviewContent, 'redis')) as Awaited<ReturnType<typeof import('./content/load').load>>).pack.path).toBe('redis');
  });
  it('do not take a path id for a lesson id, nor the other way round', async () => {
    expect(await run(lessonContent, 'jpa')).toBeInstanceOf(RedirectCommand);
    expect(await run(pathContent, 'cap')).toBeInstanceOf(RedirectCommand);
  });
});

describe('pages on the real routes', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding())] }));

  it.each(['/lesson/nope', '/lesson/constructor', '/path/nope', '/path/constructor', '/path/nope/interview'])('%s goes home', async (url) => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl(url);
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('a lesson page follows the id to a lesson on another path', async () => {
    const h = await RouterTestingHarness.create();
    const page = await h.navigateByUrl('/lesson/ng-component', LessonPage);
    page.go(2);
    expect(h.routeNativeElement!.querySelector('h1')!.textContent).toContain('Your first component');
    const again = await h.navigateByUrl('/lesson/cap', LessonPage);
    h.detectChanges();
    expect(again).toBe(page);
    expect(page.lesson()!.id).toBe('cap');
    expect(page.path()!.id).toBe('design');
    expect(page.step()).toBe(0);
    expect(h.routeNativeElement!.querySelector('h1')!.textContent).toContain('CAP, then PACELC');
    expect(h.routeNativeElement!.querySelector('.say h2')!.textContent).toBeTruthy();
  });

  it('a lesson page opens on the step the learner left it at', async () => {
    TestBed.inject(Store).stand('ng-component', 2);
    const h = await RouterTestingHarness.create();
    const page = await h.navigateByUrl('/lesson/ng-component', LessonPage);
    expect(page.step()).toBe(2);
  });

  it('a lesson page offers the next lesson from the catalog', async () => {
    const h = await RouterTestingHarness.create();
    const page = await h.navigateByUrl('/lesson/ng-component', LessonPage);
    page.go(page.last());
    h.detectChanges();
    expect(h.routeNativeElement!.querySelector('a.go')!.textContent).toContain('Next: The TypeScript you need');
  });

  it('a path page shows its first part, its stops with minutes, and the interview link', async () => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/path/redis');
    const text = h.routeNativeElement!.textContent!;
    expect(text).toContain('Memorise (22)');
    expect(text).toContain('25 min');
    expect(h.routeNativeElement!.querySelector('a[href$="/path/redis/interview"]')).not.toBeNull();
  });

  it('a path page without a pack shows the stops and no first part', async () => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/path/micro');
    const text = h.routeNativeElement!.textContent!;
    expect(text).toContain('Microservices');
    expect(text).toContain('Sagas');
    expect(text).not.toContain('Memorise');
    expect(text).not.toContain('Start the interview');
  });

  it('the interview page opens on the first question of the path', async () => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/path/redis/interview');
    expect(h.routeNativeElement!.querySelector('h1')!.textContent).toBe('What is Redis and what do you use it for?');
  });

  it('the interview page of a path without questions goes home', async () => {
    const h = await RouterTestingHarness.create();
    await h.navigateByUrl('/path/micro/interview');
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
