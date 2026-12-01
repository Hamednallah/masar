import { Component, computed, inject, signal } from '@angular/core';
import { WEEKS } from '../content/plan';
import { Store } from '../core/store';

@Component({
  selector: 'app-plan',
  template: `
    <div class="page">
      <h1>Four weeks, one project</h1>
      <div class="weeks">
        @for (w of weeks(); track w.name) {
          <section>
            <h2>{{ w.name }}</h2>
            <p>{{ w.goal }}</p>
            <div class="bar" role="img" [attr.aria-label]="w.done + ' of ' + w.tasks.length + ' done'"><b [style.transform]="'scaleX(' + w.done / w.tasks.length + ')'"></b></div>
            <ul>
              @for (t of w.tasks; track t.id) {
                <li><label><input type="checkbox" [checked]="t.done" (change)="store.toggle('tasks', t.id)" /><span>{{ t.name }}</span></label></li>
              }
            </ul>
          </section>
        }
      </div>
      <section class="own">
        <h2>Your progress lives on this device</h2>
        <p>Download a copy here and open it on your other device to continue there.</p>
        <div class="row">
          <button type="button" class="plain" (click)="save()">Download progress</button>
          <label class="plain">Open a progress file<input type="file" accept="application/json" (change)="open($event)" /></label>
        </div>
        @if (note(); as n) { <p role="status">{{ n }}</p> }
        <h2>Study times in your calendar</h2>
        <p>Subscribe to this address in your calendar app. Evenings at 19:00 Riyadh time, Friday off.</p>
        <p><a [href]="feed">{{ feed }}</a></p>
      </section>
    </div>
  `,
  styleUrl: './plan.css',
})
export class Plan {
  readonly store = inject(Store);
  readonly note = signal('');
  readonly feed = new URL('plan.ics', document.baseURI).href;
  readonly weeks = computed(() => {
    const done = this.store.p().tasks;
    return WEEKS.map(w => {
      const tasks = w.tasks.map(t => ({ ...t, done: !!done[t.id] }));
      return { ...w, tasks, done: tasks.filter(t => t.done).length };
    });
  });

  save() {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(this.store.p(), null, 1)], { type: 'application/json' }));
      a.download = `masar-${this.store.today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      this.note.set('Progress downloaded.');
    } catch (e) {
      console.error(e);
      this.note.set('The file could not be made. Reload and try again.');
    }
  }
  async open(e: Event) {
    const box = e.target as HTMLInputElement, file = box.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error('That file is too large to be Masar progress.');
      if (!confirm('Replace the progress on this device with this file?')) return;
      this.store.import(await file.text());
      this.note.set('Progress opened on this device.');
    } catch (err) {
      this.note.set(err instanceof SyntaxError ? 'That file is not valid. Download it again from the other device.' : (err as Error).message);
    } finally {
      box.value = '';
    }
  }
}
