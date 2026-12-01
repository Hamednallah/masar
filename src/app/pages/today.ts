import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BLOCKS, PROMPTS, WEEKS } from '../content/plan';
import { LESSONS } from '../content/lines';
import { Store } from '../core/store';
import { CourseMap } from './map';

@Component({
  selector: 'app-today',
  imports: [RouterLink, CourseMap],
  templateUrl: './today.html',
  styleUrl: './today.css',
})
export class Today {
  readonly store = inject(Store);
  readonly finished = computed(() => this.store.doneCount() === LESSONS.length);
  readonly blocks = computed(() => {
    const done = this.store.p().blocks[this.store.today()] ?? [];
    const what: Record<string, string> = {
      recall: this.dueText(),
      project: this.task()?.name ?? 'Plan finished',
      theory: this.store.next().station,
      practice: PROMPTS[Math.floor(Date.parse(this.store.today()) / 864e5) % PROMPTS.length],
    };
    return BLOCKS.map(b => ({ ...b, done: done.includes(b.id), what: what[b.id] }));
  });
  readonly current = computed(() => this.blocks().findIndex(b => !b.done));
  readonly left = computed(() => {
    const m = this.blocks().filter(b => !b.done).reduce((s, b) => s + b.minutes, 0);
    return m ? `${Math.floor(m / 60) ? Math.floor(m / 60) + ' h ' : ''}${m % 60 ? (m % 60) + ' min ' : ''}left today` : 'Done for today';
  });

  private task() {
    const tasks = this.store.p().tasks;
    return WEEKS.flatMap(w => w.tasks).find(t => !tasks[t.id]);
  }
  private dueText() {
    const n = this.store.due().length;
    return n ? `${n} card${n === 1 ? '' : 's'}` : 'No cards due';
  }
}
