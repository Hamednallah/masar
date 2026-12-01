import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, NavigationSkipped, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { CATALOG } from './content/catalog';
import { Store } from './core/store';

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
    <div class="notes">
      @if (store.saveFailed()) {
        <p class="warn" role="alert">This browser is not saving your progress. Download a copy from Plan before you close it.</p>
      }
      @if (lost()) {
        <p class="warn" role="alert">That page did not load. Check your connection and reload. <button type="button" class="plain" (click)="reload()">Reload</button></p>
      }
    </div>
    <main><router-outlet /></main>
  `,
  styleUrl: './app.css',
})
export class App {
  readonly store = inject(Store);
  readonly mastered = computed(() => CATALOG.filter(l => this.store.mastered(l.id)).length);
  readonly due = computed(() => this.store.due().length);
  /** From a failed navigation until the next one succeeds. */
  readonly lost = toSignal(
    inject(Router).events.pipe(filter(e => e instanceof NavigationError || e instanceof NavigationEnd || e instanceof NavigationSkipped), map(e => e instanceof NavigationError)),
    { initialValue: false },
  );

  reload() {
    location.reload();
  }
}
