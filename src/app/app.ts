import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from './core/store';
import { LESSONS } from './content/paths';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header>
      <a class="brand" routerLink="/"><svg viewBox="0 0 48 34" aria-hidden="true"><path class="l" d="M4 12L24 22V33L4 23Z" /><path class="r" d="M44 12L24 22V33L44 23Z" /><path class="t" d="M24 2L44 12L24 22L4 12Z" /><path class="s" d="M24 8L32 12L24 16L16 12Z" /></svg><span>Masar</span><span lang="ar" dir="rtl">مسار</span></a>
      <nav aria-label="Main">
        <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Today</a>
        <a routerLink="/review" routerLinkActive="on" ariaCurrentWhenActive="page">Review @if (due()) {<b>{{ due() }}</b>}</a>
        <a routerLink="/plan" routerLinkActive="on" ariaCurrentWhenActive="page">Plan</a>
      </nav>
      <p class="ride">{{ store.doneCount() }} finished, {{ mastered() }} mastered</p>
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
  readonly mastered = computed(() => LESSONS.filter(l => this.store.mastered(l.id)).length);
  readonly due = computed(() => this.store.due().length);
}
