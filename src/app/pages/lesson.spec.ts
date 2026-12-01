import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, expect, it, vi } from 'vitest';
import { LESSON } from '../content/all';
import { load } from '../content/load';
import { PATH_OF } from '../content/paths';
import { NAMES, PARTS } from '../scene/parts';
import { LessonPage } from './lesson';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
async function open(id: string) {
  const f = TestBed.createComponent(LessonPage);
  f.componentRef.setInput('id', id);
  f.componentRef.setInput('content', await load(PATH_OF.get(id)!.id));
  f.detectChanges();
  return f;
}

it('a wrong or missing answer does not pass the gate', async () => {
  const l = LESSON.get('redis')!, c = (await open('redis')).componentInstance;
  c.go(l.steps.length);
  c.go(l.steps.length + 1);
  expect(c.step()).toBe(l.steps.length);
  c.pick((l.quiz[0].answer + 1) % l.quiz[0].options.length);
  c.go(l.steps.length + 1);
  expect(c.step()).toBe(l.steps.length);
  c.pick(l.quiz[0].answer);
  c.go(l.steps.length + 1);
  expect(c.step()).toBe(l.steps.length + 1);
});

it('a lever is released on the next step', async () => {
  const l = LESSON.get('redis')!, c = (await open('redis')).componentInstance;
  c.go(l.steps.findIndex(s => s.levers));
  c.flip(0);
  expect(c.state()).not.toBe(c.now());
  c.go(c.step() + 1);
  expect(c.lever()).toBeNull();
});

it('a lever press on a step without levers changes nothing', async () => {
  const l = LESSON.get('redis')!, c = (await open('redis')).componentInstance;
  c.go(l.steps.findIndex(s => !s.levers) || 1);
  c.flip(0);
  expect(c.state()).toBe(c.now());
});

it('arrow keys leave the code block alone', async () => {
  const f = await open('redis'), c = f.componentInstance;
  c.go(1);
  f.detectChanges();
  f.nativeElement.querySelector('pre').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  expect(c.step()).toBe(1);
});

it('shows nothing, and does not leave the page, while the id and the content are out of step', async () => {
  const f = await open('redis');
  f.componentRef.setInput('id', 'cap');
  f.detectChanges();
  expect(f.componentInstance.lesson()).toBeUndefined();
  expect(f.nativeElement.querySelector('h1')).toBeNull();
  f.componentRef.setInput('content', await load('design'));
  f.detectChanges();
  expect(f.nativeElement.querySelector('h1').textContent).toContain('CAP, then PACELC');
});

it('lists the kinds of the bench in a closed key under it, once each, with a text name and a hidden drawing', async () => {
  const el: HTMLElement = (await open('deadlocks-and-lock-waits')).nativeElement;
  const key = el.querySelector<HTMLDetailsElement>('section.stage > details.legend')!;
  expect(key.open).toBe(false);
  expect(key.querySelector('summary')!.textContent).toBe('Key');
  expect(el.querySelector('section.stage')!.lastElementChild).toBe(key);
  const items = [...key.querySelectorAll('li')];
  expect(items.map(li => li.textContent!.trim())).toEqual(['Session or query', 'Table', 'Worker']);
  expect(items.every(li => li.querySelector('svg')!.getAttribute('aria-hidden') === 'true' && li.querySelectorAll('svg path').length > 3)).toBe(true);
});

it('names every kind that has a part', () => {
  expect(Object.keys(NAMES).sort()).toEqual(Object.keys(PARTS).sort());
});
