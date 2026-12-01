import { Component, ElementRef, afterNextRender, Injector, computed, inject, linkedSignal, resource, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { load } from '../content/load';
import { CardState, Store } from '../core/store';

const GRADES = [{ n: 1, name: 'Forgot' }, { n: 2, name: 'Hard' }, { n: 3, name: 'Good' }, { n: 4, name: 'Easy' }] as const;

@Component({
  selector: 'app-review',
  imports: [RouterLink],
  template: `
    @if (failed() || loaded.error()) {
      <p class="empty" role="alert">Review could not start. Reload this page. Your progress is safe.</p>
    } @else if (card()) {
      <section class="table">
        <p class="left">{{ queue().length }} to go</p>
        <h1 class="sr">Review</h1>
        <button #face type="button" class="card" [class.open]="open()" [attr.aria-disabled]="!text()" (click)="turn()" [attr.aria-expanded]="open()">
          <span class="face">@if (text(); as t) {{{ t.q }}<small>Say the answer aloud, then turn the card</small>} @else {Loading the card}</span>
          <span class="face back" aria-live="polite">@if (open()) {<small>{{ text()?.q }}</small>{{ text()?.a }}}</span>
        </button>
        @if (open()) {
          <div class="grades" role="group" aria-label="How well did you know it?">
            @for (g of grades; track g.n) { <button type="button" [class]="'plain g' + g.n" [disabled]="busy()" (click)="grade(g.n)">{{ g.name }}</button> }
          </div>
        }
      </section>
    } @else {
      <section class="empty">
        <h1>{{ store.deck().length ? 'Nothing due now' : 'No cards yet' }}</h1>
        <p>{{ store.deck().length ? 'Cards come back when you are about to forget them.' : 'Finish a lesson and its cards appear here.' }}</p>
        <a class="go" [routerLink]="['/lesson', store.next().id]">Start {{ store.next().station }}</a>
      </section>
    }
  `,
  styleUrl: './review.css',
})
export class Review {
  readonly store = inject(Store);
  readonly grades = GRADES;
  readonly busy = signal(false);
  readonly failed = signal(false);
  private readonly injector = inject(Injector);
  private readonly face = viewChild<ElementRef<HTMLElement>>('face');
  readonly queue = computed(() => this.store.due());
  readonly card = computed(() => this.queue()[0]);
  readonly open = linkedSignal<string | undefined, boolean>({ source: () => this.card()?.id, computation: () => false });
  readonly loaded = resource({ params: () => this.card()?.path, loader: ({ params }) => load(params).catch(e => { console.error(`Could not load the content of ${params}.`, e); throw e; }) });
  /** Undefined while the card's path loads. */
  readonly text = computed(() => {
    const c = this.card(), m = this.loaded.hasValue() ? this.loaded.value() : undefined;
    return c && m && (c.lesson ? m.lessons.find(l => l.id === c.lesson)?.cards : m.pack.must)?.find(x => x.id === c.card);
  });

  turn() {
    if (this.text()) this.open.set(true);
  }

  async grade(n: 1 | 2 | 3 | 4) {
    const c = this.card();
    if (!c || this.busy()) return;
    this.busy.set(true);
    try {
      const { DefaultScheduler } = await import('ts-fsrs');
      const scheduler = await DefaultScheduler();
      const now = new Date(), saved = this.store.p().cards[c.id];
      const review = (card: ReturnType<typeof scheduler.newCard>) => scheduler.review({ card, grade: n, now }).card;
      let next;
      try {
        next = review(saved ? ({ ...saved, dueAt: new Date(saved.dueAt), lastReviewAt: saved.lastReviewAt ? new Date(saved.lastReviewAt) : null } as ReturnType<typeof scheduler.newCard>) : scheduler.newCard({ now }));
      } catch (e) {
        console.error(`Review history of ${c.id} could not be used. The card starts again.`, e);
        next = review(scheduler.newCard({ now }));
      }
      this.open.set(false);
      this.store.saveCard(c.id, JSON.parse(JSON.stringify(next)) as CardState);
      afterNextRender(() => this.face()?.nativeElement.focus(), { injector: this.injector });
    } catch (e) {
      console.error(e);
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
