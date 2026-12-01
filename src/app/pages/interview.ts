import { Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { PACK, PATHS } from '../content/paths';
import { Store } from '../core/store';

const LEVELS = ['easy', 'mid', 'hard'] as const;
type LevelName = (typeof LEVELS)[number];

@Component({
  selector: 'app-interview',
  imports: [RouterLink],
  template: `
    @if (pack(); as k) {
      <div class="page">
        <p class="back"><a [routerLink]="['/path', id()]">{{ name() }}</a></p>
        <div class="levels" role="group" aria-label="Level">
          @for (l of levels; track l) { <button type="button" class="plain" [attr.aria-pressed]="level() === l" (click)="level.set(l)">{{ l }} <small>{{ solid()[l] }}/15</small></button> }
        </div>
        <h1>{{ now().q }}</h1>
        @if (open()) {
          <p class="answer" aria-live="polite">{{ now().a }}</p>
          <div class="grades" role="group" aria-label="How was your answer?">
            <button type="button" class="plain g1" (click)="grade(1)">Missed</button>
            <button type="button" class="plain g2" (click)="grade(2)">Shaky</button>
            <button type="button" class="plain g3" (click)="grade(3)">Solid</button>
          </div>
        } @else {
          <p class="hint">Answer aloud as if they sit in front of you.</p>
          <button type="button" class="go" (click)="open.set(true)">Show a good answer</button>
        }
        <ol class="rail">
          @for (q of k.interview[level()]; track q.q; let i = $index) {
            <li [class]="'s' + (store.p().asked[key(i)] ?? 0)" [class.here]="i === at()"><button type="button" (click)="at.set(i)" [attr.aria-label]="'Question ' + (i + 1)" [attr.aria-current]="i === at() ? 'step' : null"></button></li>
          }
        </ol>
      </div>
    }
  `,
  styleUrl: './interview.css',
})
export class Interview {
  readonly id = input.required<string>();
  readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  readonly levels = LEVELS;
  readonly level = signal<LevelName>('easy');
  readonly pack = computed(() => PACK.get(this.id()));
  readonly name = computed(() => PATHS.find(p => p.id === this.id())?.name ?? '');
  /** Open on the first question that is not solid yet. */
  readonly at = linkedSignal<unknown, number>({ source: () => [this.id(), this.level()], computation: () => Math.max(0, untracked(() => this.weakFrom(0))) });
  readonly open = linkedSignal<unknown, boolean>({ source: () => [this.level(), this.at()], computation: () => false });
  readonly list = computed(() => this.pack()?.interview[this.level()] ?? []);
  readonly now = computed(() => this.list()[this.at()] ?? this.list()[0]);
  readonly solid = computed(() => {
    const asked = this.store.p().asked;
    return Object.fromEntries(LEVELS.map(l => [l, Object.entries(asked).filter(([k, v]) => v === 3 && k.startsWith(`${this.id()}:${l}:`)).length]));
  });

  constructor() {
    effect(() => {
      if (!this.pack()?.interview.easy.length) this.router.navigateByUrl('/');
      else this.title.setTitle(`${this.name()} interview | Masar`);
    });
  }
  key(i: number) {
    return `${this.id()}:${this.level()}:${this.list()[i]?.q}`;
  }
  grade(n: 1 | 2 | 3) {
    this.store.grade(this.key(this.at()), n);
    const next = this.weakFrom(this.at() + 1);
    if (next >= 0 && next !== this.at()) this.at.set(next);
    else this.open.set(false);
  }
  /** The next question, from here and around, that is not solid. */
  private weakFrom(start: number) {
    const list = this.list(), asked = this.store.p().asked;
    for (let i = 0; i < list.length; i++) {
      const k = (start + i) % list.length;
      if ((asked[this.key(k)] ?? 0) < 3) return k;
    }
    return -1;
  }
}
