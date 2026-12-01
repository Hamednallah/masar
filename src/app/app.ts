import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from './core/store';
import { LESSONS } from './content/lines';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header>
      <a class="brand" routerLink="/"><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 19h9l14-14h11" /><circle cx="12" cy="19" r="4" /><circle cx="26" cy="5" r="4" /></svg><span>Masar</span><span lang="ar" dir="rtl">مسار</span></a>
      <nav aria-label="Main">
        <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Today</a>
        <a routerLink="/review" routerLinkActive="on" ariaCurrentWhenActive="page">Review @if (due()) {<b>{{ due() }}</b>}</a>
        <a routerLink="/plan" routerLinkActive="on" ariaCurrentWhenActive="page">Plan</a>
      </nav>
      <p class="ride">{{ store.doneCount() }} of {{ total }} stations</p>
    </header>
    @if (store.saveFailed()) {
      <p class="warn" role="alert">This browser is not saving your progress. Download a copy from Plan before you close it.</p>
    }
    <main><router-outlet /></main>
  `,
  styleUrl: './app.css',
})
export class App {
  readonly store = inject(Store);
  readonly total = LESSONS.length;
  readonly due = computed(() => this.store.due().length);
}
