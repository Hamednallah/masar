import { Routes } from '@angular/router';
import { interviewContent, lessonContent, pathContent } from './resolve';

export const routes: Routes = [
  { path: '', title: 'Today | Masar', loadComponent: () => import('./pages/today').then(m => m.Today) },
  { path: 'path/:id', resolve: { content: pathContent }, loadComponent: () => import('./pages/path').then(m => m.PathPage) },
  { path: 'path/:id/interview', resolve: { content: interviewContent }, loadComponent: () => import('./pages/interview').then(m => m.Interview) },
  { path: 'lesson/:id', resolve: { content: lessonContent }, loadComponent: () => import('./pages/lesson').then(m => m.LessonPage) },
  { path: 'review', title: 'Review | Masar', loadComponent: () => import('./pages/review').then(m => m.Review) },
  { path: 'plan', title: 'Plan | Masar', loadComponent: () => import('./pages/plan').then(m => m.Plan) },
  { path: '**', redirectTo: '' },
];
