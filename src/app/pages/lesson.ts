import { Component, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LESSON, ORDER, PATH_OF } from '../content/paths';
import { SceneState } from '../core/model';
import { Store } from '../core/store';
import { Scene } from '../scene/scene';

@Component({ selector: 'app-lesson', imports: [Scene, RouterLink], templateUrl: './lesson.html', styleUrl: './lesson.css', host: { '(document:keydown)': 'key($event)' } })
export class LessonPage {
  readonly id = input.required<string>();
  readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  readonly scene = viewChild(Scene);

  readonly lesson = computed(() => LESSON.get(this.id()));
  readonly path = computed(() => PATH_OF.get(this.id()));
  /** Steps, then one stop per question, then the last stop: master it. */
  readonly last = computed(() => {
    const l = this.lesson();
    return l ? l.steps.length + l.quiz.length : 0;
  });
  readonly step = linkedSignal(() => {
    const l = this.lesson();
    return l ? Math.min(untracked(() => this.store.p().at[l.id]) ?? 0, l.steps.length) : 0;
  });
  readonly paused = signal(false);
  readonly picked = linkedSignal<number, number | null>({ source: this.step, computation: () => null });
  readonly lever = linkedSignal<unknown, number | null>({ source: () => [this.id(), this.step()], computation: () => null });
  readonly now = computed(() => {
    const l = this.lesson()!;
    return l.steps[Math.min(this.step(), l.steps.length - 1)];
  });
  readonly state = computed<SceneState>(() => {
    const s = this.now(), k = this.lever();
    return k === null ? s : { ...s, ...s.levers![k].set };
  });
  readonly question = computed(() => this.lesson()!.quiz[this.step() - this.lesson()!.steps.length]);
  readonly following = computed(() => LESSON.get(ORDER[ORDER.indexOf(this.id()) + 1] ?? ''));

  constructor() {
    effect(() => {
      const l = this.lesson();
      if (!l) this.router.navigateByUrl('/');
      else this.title.setTitle(`${l.title} | Masar`);
    });
  }

  go(step: number) {
    const to = Math.max(0, Math.min(this.last(), step));
    const asked = this.question();
    if (to > this.step() && asked && this.picked() !== asked.answer) return;
    this.step.set(to);
    this.store.stand(this.id(), to);
    if (to === this.last()) this.store.finish(this.id());
  }
  flip(i: number) {
    this.lever.update(k => (k === i ? null : i));
    this.paused.set(false);
  }
  pick(i: number) {
    if (this.picked() !== this.question().answer) this.picked.set(i);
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
