import { Component, DestroyRef, ElementRef, Injector, ViewEncapsulation, afterNextRender, effect, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import type { Sheet } from '../core/model';
import { reducedMotion } from '../core/motion';
import { BoxesView } from './boxes';
import { SequenceView } from './sequence';
import { StateView } from './state';

/** A flat UML drawing on paper, laid on the bench mat. One component for every kind, switched on the type. */
@Component({ selector: 'app-sheet', imports: [SequenceView, StateView, BoxesView], templateUrl: './sheet.html', styleUrl: './sheet.css', encapsulation: ViewEncapsulation.None })
export class SheetView {
  readonly sheet = input.required<Sheet>();
  readonly caption = input('');
  readonly paused = input(false);
  readonly reduced = reducedMotion();
  private readonly paper = viewChild.required<ElementRef<HTMLElement>>('paper');
  /** The box scrolls only when the drawing is larger than it: then it takes the keyboard, otherwise the arrow keys belong to the lesson. */
  readonly scrolls = signal(false);
  /** A new sheet, or a replay, is a new number: the drawing is rebuilt and draws from the first message. */
  readonly run = linkedSignal<Sheet, number>({ source: this.sheet, computation: (_, prev) => (prev?.value ?? 0) + 1 });

  constructor() {
    const injector = inject(Injector);
    // A host listener on window adds the global-target code to the initial bundle.
    const resize = () => this.measure();
    window.addEventListener('resize', resize);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', resize));
    effect(() => {
      this.run();
      afterNextRender(() => this.reveal(), { injector });
    });
  }

  replay() {
    this.run.update(k => k + 1);
  }

  measure() {
    const box = this.paper().nativeElement;
    this.scrolls.set(box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight);
  }

  /** On a narrow screen the sheet is wider than its box: bring the first hot element to the middle. */
  private reveal() {
    const box = this.paper().nativeElement, hot = box.querySelector('.hot');
    this.measure();
    box.scrollLeft = 0;
    box.scrollTop = 0;
    if (!hot) return;
    const at = (hot.querySelector('text') ?? hot).getBoundingClientRect(), b = box.getBoundingClientRect();
    box.scrollLeft += at.left + at.width / 2 - (b.left + b.width / 2);
    box.scrollTop += at.top + at.height / 2 - (b.top + b.height / 2);
  }
}
