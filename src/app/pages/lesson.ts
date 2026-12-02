import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { Loaded } from '../content/load';
import { BY_ID, ORDER, PATH_OF } from '../content/paths';
import type { SceneState } from '../core/model';
import { Store } from '../core/store';
import { NAMES, PARTS } from '../scene/parts';
import { Scene } from '../scene/scene';
import { keyOf } from '../sheet/key';
import { SheetView } from '../sheet/sheet';

@Component({ selector: 'app-lesson', imports: [Scene, SheetView, RouterLink], templateUrl: './lesson.html', styleUrls: ['./lesson.css', '../scene/parts.css'], host: { '(document:keydown)': 'key($event)' } })
export class LessonPage {
  readonly id = input.required<string>();
  readonly content = input<Loaded>();
  readonly store = inject(Store);
  private readonly title = inject(Title);
  readonly scene = viewChild(Scene);
  readonly sheet = viewChild(SheetView);
  readonly stage = computed(() => this.scene() ?? this.sheet());
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly injector = inject(Injector);
  readonly gated = computed(() => !!this.question() && this.picked() !== this.question().answer);

  readonly parts = PARTS;
  readonly names = NAMES;
  readonly lesson = computed(() => this.content()?.lessons.find(l => l.id === this.id()));
  readonly notation = computed(() => keyOf(this.state().sheet!));
  readonly kinds = computed(() => [...new Set(this.lesson()?.nodes.map(n => n.kind))]);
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
  readonly active = computed(() => this.now().levers?.[this.lever() ?? -1]);
  readonly state = computed<SceneState>(() => {
    const s = this.now(), v = this.active();
    return v ? { ...s, ...v.set } : s;
  });
  readonly question = computed(() => this.lesson()!.quiz[this.step() - this.lesson()!.steps.length]);
  readonly following = computed(() => BY_ID.get(ORDER[ORDER.indexOf(this.id()) + 1] ?? ''));

  constructor() {
    effect(() => {
      const l = this.lesson();
      if (l) this.title.setTitle(`${l.title} | Masar`);
    });
  }

  go(step: number) {
    const to = Math.max(0, Math.min(this.last(), step));
    if ((to > this.step() && this.gated()) || to === this.step()) return;
    const stageChanges = to >= this.lesson()!.steps.length || this.step() >= this.lesson()!.steps.length;
    this.step.set(to);
    this.paused.set(false);
    if (stageChanges) afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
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
    this.stage()?.replay();
  }
  key(e: KeyboardEvent) {
    const inField = e.target instanceof Element && e.target.closest('pre, input, textarea, select, .paper[tabindex]');
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || inField || !this.lesson()) return;
    if (e.key === 'ArrowRight') this.go(this.step() + 1);
    else if (e.key === 'ArrowLeft') this.go(this.step() - 1);
    else if (e.key === ' ' && e.target === document.body) {
      e.preventDefault();
      this.paused.update(p => !p);
    }
  }
}
