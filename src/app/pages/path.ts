import { Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { Loaded } from '../content/load';
import { BY_ID, PATHS } from '../content/paths';
import { Store } from '../core/store';

@Component({
  selector: 'app-path',
  imports: [RouterLink],
  template: `
    @if (path(); as p) {
      <div class="page">
        <h1>{{ p.name }}</h1>
        <p class="goal">{{ p.goal }}@if (p.optional) { <b class="opt">Optional</b> }</p>
        @if (pack(); as k) {
          <section>
            <h2>First</h2>
            <div class="first">
              @for (t of k.intro; track t) { <p>{{ t }}</p> }
              <details><summary>Words to know ({{ k.terms.length }})</summary><dl>@for (t of k.terms; track t.term) { <dt>{{ t.term }}</dt><dd>{{ t.def }}</dd> }</dl></details>
              <details><summary>Memorise ({{ k.must.length }})</summary><dl>@for (c of k.must; track c.id) { <dt>{{ c.q }}</dt><dd>{{ c.a }}</dd> }</dl></details>
              <button type="button" class="plain" [attr.aria-pressed]="!!store.p().learn[k.path]" (click)="store.toggle('learn', k.path)">{{ store.p().learn[k.path] ? 'In your review deck' : 'Add these to review' }}</button>
            </div>
          </section>
        }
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
        @if (pack(); as k) {
          <section>
            <h2>Last</h2>
            <div class="first"><p>Forty-five interview questions: 15 easy, 15 mid, 15 hard. Answer aloud, then compare.</p><a class="go" [routerLink]="['/path', k.path, 'interview']">Start the interview</a></div>
          </section>
        }
      </div>
    }
  `,
  styleUrl: './path.css',
})
export class PathPage {
  readonly id = input.required<string>();
  readonly store = inject(Store);
  readonly content = input<Loaded>();
  readonly pack = computed(() => {
    const k = this.content()?.pack;
    return k?.must.length ? k : undefined;
  });
  private readonly title = inject(Title);
  readonly path = computed(() => {
    const p = PATHS.find(x => x.id === this.id()), done = this.store.p().done;
    return p && {
      ...p,
      levels: p.levels.map(l => ({
        ...l,
        stops: l.stops.map(s => {
          const state = !s.id ? 'plan' : this.store.mastered(s.id) ? 'mastered' : done[s.id] ? 'done' : 'open';
          const note = state === 'mastered' ? 'Mastered' : state === 'done' ? 'Finished' : s.id ? `${BY_ID.get(s.id)!.minutes} min` : '';
          return { ...s, state, note };
        }),
      })),
    };
  });
  constructor() {
    effect(() => {
      const p = this.path();
      if (p) this.title.setTitle(`${p.name} | Masar`);
    });
  }
}
