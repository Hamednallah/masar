import { Component, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LESSON, ORDER } from '../content/lines';
import { Store } from '../core/store';
import { Scene } from '../scene/scene';

@Component({
  selector: 'app-lesson',
  imports: [Scene, RouterLink],
  templateUrl: './lesson.html',
  styleUrl: './lesson.css',
  host: { '(document:keydown)': 'key($event)' },
})
export class LessonPage {
  readonly id = input.required<string>();
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  readonly scene = viewChild(Scene);

  readonly lesson = computed(() => LESSON.get(this.id()));
  /** The stop after the last step is the question. */
  readonly step = linkedSignal(() => {
    const l = this.lesson();
    return l ? Math.min(untracked(() => this.store.p().at[l.id]) ?? 0, l.steps.length) : 0;
  });
  readonly paused = signal(false);
  readonly picked = linkedSignal<string, number | null>({ source: this.id, computation: () => null });
  readonly atQuiz = computed(() => this.step() === this.lesson()?.steps.length);
  readonly following = computed(() => LESSON.get(ORDER[ORDER.indexOf(this.id()) + 1] ?? ''));

  constructor() {
    effect(() => {
      const l = this.lesson();
      if (!l) this.router.navigateByUrl('/');
      else this.title.setTitle(`${l.title} | Masar`);
    });
  }

  go(step: number) {
    const l = this.lesson()!;
    this.step.set(Math.max(0, Math.min(l.steps.length, step)));
    this.store.stand(l.id, this.step());
  }
  pick(i: number) {
    if (this.picked() === this.lesson()!.quiz.answer) return;
    this.picked.set(i);
    if (i === this.lesson()!.quiz.answer) this.store.finish(this.id());
  }
  replay() {
    this.paused.set(false);
    this.scene()?.replay();
  }
  key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || !this.lesson()) return;
    if (e.key === 'ArrowRight') this.go(this.step() + 1);
    else if (e.key === 'ArrowLeft') this.go(this.step() - 1);
    else if (e.key === ' ' && e.target === document.body) {
      e.preventDefault();
      this.paused.update(p => !p);
    }
  }
}
