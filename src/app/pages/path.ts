import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LESSON, PATHS } from '../content/paths';
import { Store } from '../core/store';

@Component({
  selector: 'app-path',
  imports: [RouterLink],
  template: `
    @if (path(); as p) {
      <div class="page">
        <h1>{{ p.name }}</h1>
        <p class="goal">{{ p.goal }}</p>
        @for (l of p.levels; track l.name) {
          <section>
            <h2>{{ l.name }}</h2>
            <ul>
              @for (s of l.stops; track s.name) {
                <li [class]="s.state">
                  <i aria-hidden="true"></i>
                  @if (s.id) { <a [routerLink]="['/lesson', s.id]">{{ s.name }}</a><span>{{ s.note }}</span> } @else { <span class="soon">{{ s.name }}</span><span>Planned</span> }
                </li>
              }
            </ul>
          </section>
        }
      </div>
    }
  `,
  styleUrl: './path.css',
})
export class PathPage {
  readonly id = input.required<string>();
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  readonly path = computed(() => {
    const p = PATHS.find(x => x.id === this.id()), done = this.store.p().done;
    return p && {
      ...p,
      levels: p.levels.map(l => ({
        ...l,
        stops: l.stops.map(s => {
          const state = !s.id ? 'plan' : this.store.mastered(s.id) ? 'mastered' : done[s.id] ? 'done' : 'open';
          const note = state === 'mastered' ? 'Mastered' : state === 'done' ? 'Finished' : s.id ? `${LESSON.get(s.id)!.minutes} min` : '';
          return { ...s, state, note };
        }),
      })),
    };
  });
  constructor() {
    effect(() => {
      const p = this.path();
      if (p) this.title.setTitle(`${p.name} | Masar`);
      else this.router.navigateByUrl('/');
    });
  }
}
