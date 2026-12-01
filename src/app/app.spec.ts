import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, expect, it } from 'vitest';
import { App } from './app';

@Component({ template: 'fine' })
class Fine {}

beforeEach(() => {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Fine },
        { path: 'next', component: Fine },
        { path: 'broken', component: Fine, resolve: { x: () => Promise.reject(new Error('chunk gone')) } },
      ]),
    ],
  });
});

it('tells the user a page did not load, and clears after the next good navigation', async () => {
  const f = TestBed.createComponent(App), router = TestBed.inject(Router);
  const alert = () => f.nativeElement.querySelector('[role=alert]') as HTMLElement | null;
  await router.navigateByUrl('/');
  f.detectChanges();
  expect(alert()).toBeNull();

  await expect(router.navigateByUrl('/broken')).rejects.toThrow('chunk gone');
  f.detectChanges();
  expect(alert()!.textContent).toContain('That page did not load. Check your connection and reload.');
  expect(alert()!.querySelector('button')!.textContent).toBe('Reload');

  await router.navigateByUrl('/next');
  f.detectChanges();
  expect(alert()).toBeNull();
});

it('clears the alert when the user picks the page they are already on', async () => {
  const f = TestBed.createComponent(App), router = TestBed.inject(Router);
  await router.navigateByUrl('/');
  await expect(router.navigateByUrl('/broken')).rejects.toThrow('chunk gone');
  await router.navigateByUrl('/');
  f.detectChanges();
  expect(f.nativeElement.querySelector('[role=alert]')).toBeNull();
});
