import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LESSONS, PATHS, PLANNED } from '../content/paths';
import { BLOCKS, PROMPTS, WEEKS } from '../content/plan';
import { Store } from '../core/store';
import { Scene } from '../scene/scene';

@Component({ selector: 'app-today', imports: [RouterLink, Scene], templateUrl: './today.html', styleUrl: './today.css' })
export class Today {
  readonly store = inject(Store);
  readonly paused = signal(false);
  readonly ready = LESSONS.length;
  readonly planned = PLANNED;
  readonly words: Record<string, string> = { open: 'not started', next: 'next', done: 'finished', mastered: 'mastered' };
  readonly marks: Record<string, string> = { done: '\u2713', mastered: '\u2605', next: '\u25B8' };
  readonly finished = computed(() => this.store.doneCount() === LESSONS.length);
  readonly preview = computed(() => {
    const steps = this.store.next().steps;
    return steps.find(s => (s.flows?.length ?? 0) > 1) ?? steps[0];
  });
  readonly blocks = computed(() => {
    const done = this.store.p().blocks[this.store.today()] ?? [];
    const due = this.store.due().length;
    const what: Record<string, string> = {
      recall: due ? `${due} card${due === 1 ? '' : 's'}` : 'No cards due',
      project: WEEKS.flatMap(w => w.tasks).find(t => !this.store.p().tasks[t.id])?.name ?? 'Plan finished',
      theory: this.store.next().station,
      practice: PROMPTS[Math.floor(Date.parse(this.store.today()) / 864e5) % PROMPTS.length],
    };
    return BLOCKS.map(b => ({ ...b, done: done.includes(b.id), what: what[b.id] }));
  });
  readonly left = computed(() => {
    const m = this.blocks().filter(b => !b.done).reduce((s, b) => s + b.minutes, 0);
    return m ? `${Math.floor(m / 60) ? Math.floor(m / 60) + ' h ' : ''}${m % 60 ? (m % 60) + ' min ' : ''}left today` : 'Done for today';
  });
  readonly paths = computed(() => {
    const done = this.store.p().done, next = this.store.next().id;
    return PATHS.map(p => ({
      ...p,
      pegs: p.levels.flatMap(l => l.stops.map(s => ({ ...s, state: !s.id ? 'plan' : this.store.mastered(s.id) ? 'mastered' : done[s.id] ? 'done' : s.id === next ? 'next' : 'open' }))),
    }));
  });
}
