import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LESSON } from '../content/all';
import { load } from '../content/load';
import { PATH_OF } from '../content/paths';
import { NAMES, PARTS } from '../scene/parts';
import { keyOf } from '../sheet/key';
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

describe('a step with a sheet', () => {
  const l = LESSON.get('outbox-deep')!, withSheet = l.steps.findIndex(s => s.sheet), crash = l.steps.findIndex(s => s.title === 'A crash makes a copy');
  const stage = (f: { nativeElement: HTMLElement }) => ({ scene: f.nativeElement.querySelector('app-scene'), sheet: f.nativeElement.querySelector('app-sheet') });

  it('shows the sheet in place of the bench, and the bench again on a step without one', async () => {
    const f = await open('outbox-deep'), c = f.componentInstance;
    c.go(withSheet);
    f.detectChanges();
    expect(stage(f)).toMatchObject({ scene: null });
    expect(stage(f).sheet).not.toBeNull();
    c.go(crash);
    f.detectChanges();
    expect(stage(f).sheet).toBeNull();
    expect(stage(f).scene).not.toBeNull();
  });
  it('lets a lever replace the bench with a sheet, and back', async () => {
    const f = await open('outbox-deep'), c = f.componentInstance, lever = l.steps[crash].levers![0];
    c.go(crash);
    c.flip(0);
    f.detectChanges();
    expect(c.state().sheet).toBe(lever.set.sheet);
    expect(stage(f).scene).toBeNull();
    expect(stage(f).sheet).not.toBeNull();
    c.flip(0);
    f.detectChanges();
    expect(c.state().sheet).toBeUndefined();
    expect(stage(f).scene).not.toBeNull();
  });
  it('lets a lever replace one sheet with another, whole', async () => {
    const j = LESSON.get('jpa-states')!, f = await open('jpa-states'), c = f.componentInstance;
    expect(j.steps[0].sheet!.type).toBe('state');
    c.flip(0);
    f.detectChanges();
    expect(c.state().sheet).toBe(j.steps[0].levers![0].set.sheet);
    expect(c.state().sheet!.type).toBe('sequence');
    expect(f.nativeElement.querySelector('app-state')).toBeNull();
    expect(f.nativeElement.querySelector('app-sequence')).not.toBeNull();
  });
  it('lists the notation of the sheet in the key, and the parts of the bench when there is none', async () => {
    const f = await open('outbox-deep'), c = f.componentInstance;
    const labels = () => [...(f.nativeElement as HTMLElement).querySelectorAll('section.stage > details.legend li')].map(li => li.textContent!.trim());
    c.go(withSheet);
    f.detectChanges();
    expect(labels()).toEqual(keyOf(l.steps[withSheet].sheet!).map(k => k.label));
    c.go(crash);
    f.detectChanges();
    expect(labels()).toEqual([...new Set(l.nodes.map(n => n.kind))].map(k => NAMES[k]));
  });
  it('leaves the arrow keys to a sheet that scrolls, and keeps them for the lesson when it does not', async () => {
    const f = await open('outbox-deep'), c = f.componentInstance, el: HTMLElement = f.nativeElement;
    c.go(withSheet);
    f.detectChanges();
    const region = el.querySelector<HTMLElement>('[role="region"]')!, press = (key: string) => region.querySelector('svg')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    expect(region.tabIndex).toBe(-1);
    press('ArrowRight');
    expect(c.step()).toBe(withSheet + 1);
    press('ArrowLeft');
    expect(c.step()).toBe(withSheet);
    Object.defineProperty(region, 'scrollWidth', { value: 900, configurable: true });
    window.dispatchEvent(new Event('resize'));
    f.detectChanges();
    expect(region.tabIndex).toBe(0);
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      region.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      expect(c.step()).toBe(withSheet);
    }
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(c.step()).toBe(withSheet + 1);
  });
  it('shows Pause and Replay on a sheet unless the user asks for less motion, as on the bench', async () => {
    const tools = (f: { nativeElement: HTMLElement }) => f.nativeElement.querySelectorAll('.tools button').length;
    const still = await open('outbox-deep');
    still.componentInstance.go(withSheet);
    still.detectChanges();
    expect(tools(still)).toBe(0);
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const moving = await open('outbox-deep');
    moving.componentInstance.go(withSheet);
    moving.detectChanges();
    expect(tools(moving)).toBe(2);
  });
  describe('with motion', () => {
    const click = (f: { nativeElement: HTMLElement; detectChanges(): void }, sel: string, n = 0) => { f.nativeElement.querySelectorAll<HTMLElement>(sel)[n].click(); f.detectChanges(); };
    const tool = (f: { nativeElement: HTMLElement }, text: string) => [...f.nativeElement.querySelectorAll<HTMLElement>('.tools button')].findIndex(b => b.textContent === text);
    const paper = (f: { nativeElement: HTMLElement }) => f.nativeElement.querySelector('.paper');
    async function moving() {
      vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
      const f = await open('outbox-deep');
      f.componentInstance.go(withSheet);
      f.detectChanges();
      return f;
    }
    it('pauses and plays the drawing from the buttons of the page', async () => {
      const f = await moving();
      expect(paper(f)!.classList.contains('paused')).toBe(false);
      click(f, '.tools button', tool(f, 'Pause'));
      expect(paper(f)!.classList.contains('paused')).toBe(true);
      expect(tool(f, 'Play')).toBe(0);
      click(f, '.tools button', 0);
      expect(paper(f)!.classList.contains('paused')).toBe(false);
    });
    it('replays the drawing from the first message with the Replay button', async () => {
      const f = await moving(), before = paper(f)!.querySelector('svg');
      click(f, '.tools button', tool(f, 'Pause'));
      click(f, '.tools button', tool(f, 'Replay'));
      expect(paper(f)!.querySelector('svg')).not.toBe(before);
      expect(paper(f)!.classList.contains('paused')).toBe(false);
      expect(tool(f, 'Pause')).toBe(0);
    });
    it('draws the next step, not frozen, after a click on Pause and then on Next', async () => {
      const f = await moving(), first = paper(f)!.querySelector('svg');
      click(f, '.tools button', tool(f, 'Pause'));
      click(f, '.move .go');
      expect(f.componentInstance.step()).toBe(withSheet + 1);
      expect(paper(f)!.querySelector('svg')).not.toBe(first);
      expect(paper(f)!.querySelector('g.msg')).not.toBeNull();
      expect(paper(f)!.classList.contains('paused')).toBe(false);
      expect(tool(f, 'Pause')).toBe(0);
    });
    it('draws the lever sheet, not frozen, when a lever is pulled on a paused step', async () => {
      const f = await moving();
      f.componentInstance.go(crash);
      f.detectChanges();
      f.componentInstance.paused.set(true);
      f.detectChanges();
      click(f, '.lever');
      expect(paper(f)).not.toBeNull();
      expect(paper(f)!.classList.contains('paused')).toBe(false);
      expect(tool(f, 'Pause')).toBe(0);
    });
    it('un-pauses when a step is entered from the rail, and not when a step is refused', async () => {
      const f = await moving();
      click(f, '.tools button', tool(f, 'Pause'));
      f.componentInstance.go(withSheet);
      expect(f.componentInstance.paused()).toBe(true);
      click(f, '.rail button', 3);
      expect(f.componentInstance.paused()).toBe(false);
    });
  });
});
