import { inject } from '@angular/core';
import { RedirectCommand, Router } from '@angular/router';
import type { ResolveFn } from '@angular/router';
import { load } from './content/load';
import type { Loaded } from './content/load';
import { BY_ID, PATHS } from './content/paths';

const home = () => new RedirectCommand(inject(Router).parseUrl('/'));

export const lessonContent: ResolveFn<Loaded | RedirectCommand> = route => {
  const row = BY_ID.get(route.paramMap.get('id') ?? '');
  return row ? load(row.path) : home();
};

export const pathContent: ResolveFn<Loaded | RedirectCommand> = route => {
  const id = route.paramMap.get('id') ?? '';
  return PATHS.some(p => p.id === id) ? load(id) : home();
};

export const interviewContent: ResolveFn<Loaded | RedirectCommand> = async route => {
  const away = home();
  const id = route.paramMap.get('id') ?? '';
  const content = PATHS.some(p => p.id === id) ? await load(id) : undefined;
  return content?.pack.interview.easy.length ? content : away;
};
