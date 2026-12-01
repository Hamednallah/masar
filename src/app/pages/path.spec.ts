import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, expect, it } from 'vitest';
import { load } from '../content/load';
import { PathPage } from './path';

beforeEach(() => {
  localStorage.clear();
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
});
async function open(id: string) {
  const f = TestBed.createComponent(PathPage);
  f.componentRef.setInput('id', id);
  f.componentRef.setInput('content', await load(id));
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

it('says Optional once, next to the goal, on an optional path', async () => {
  const el = await open('java');
  expect(el.querySelector('.goal')!.textContent).toContain('Know what the JVM does with your code');
  expect(el.querySelector('.goal b')!.textContent).toBe('Optional');
  const head = [...el.querySelectorAll('.page > :not(section)')].map(e => e.textContent).join(' ');
  expect(head.match(/Optional/g)).toHaveLength(1);
});

it('says nothing about optional on a core path', async () => {
  expect((await open('k8s')).querySelector('.goal b')).toBeNull();
});

it('shows an optional path with no lesson yet as planned stops, with no memorise block and no interview', async () => {
  const el = await open('spring');
  expect(el.querySelectorAll('h2')).toHaveLength(3);
  expect(el.querySelectorAll('li .soon')).toHaveLength(21);
  expect(el.querySelector('details, a.go')).toBeNull();
});
