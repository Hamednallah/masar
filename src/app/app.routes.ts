import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', title: 'Today | Masar', loadComponent: () => import('./pages/today').then(m => m.Today) },
  { path: 'path/:id', loadComponent: () => import('./pages/path').then(m => m.PathPage) },
  { path: 'lesson/:id', loadComponent: () => import('./pages/lesson').then(m => m.LessonPage) },
  { path: 'review', title: 'Review | Masar', loadComponent: () => import('./pages/review').then(m => m.Review) },
  { path: 'plan', title: 'Plan | Masar', loadComponent: () => import('./pages/plan').then(m => m.Plan) },
  { path: '**', redirectTo: '' },
];
