import { Component, ElementRef, Injector, ViewEncapsulation, afterNextRender, effect, inject, input, linkedSignal, viewChild } from '@angular/core';
import type { Sheet } from '../core/model';
import { reducedMotion } from '../core/motion';
import { SequenceView } from './sequence';
import { StateView } from './state';

/** A flat UML drawing on paper, laid on the bench mat. One component for both kinds, switched on the type. */
@Component({ selector: 'app-sheet', imports: [SequenceView, StateView], templateUrl: './sheet.html', styleUrl: './sheet.css', encapsulation: ViewEncapsulation.None })
export class SheetView {
  readonly sheet = input.required<Sheet>();
  readonly caption = input('');
  readonly paused = input(false);
  readonly reduced = reducedMotion();
  private readonly paper = viewChild.required<ElementRef<HTMLElement>>('paper');
  /** A new sheet, or a replay, is a new number: the drawing is rebuilt and draws from the first message. */
  readonly run = linkedSignal<Sheet, number>({ source: this.sheet, computation: (_, prev) => (prev?.value ?? 0) + 1 });

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      this.run();
      afterNextRender(() => this.reveal(), { injector });
    });
  }

  replay() {
    this.run.update(k => k + 1);
  }

  /** On a narrow screen the sheet is wider than its box: bring the first hot element to the middle. */
  private reveal() {
    const box = this.paper().nativeElement, hot = box.querySelector('.hot');
    box.scrollLeft = 0;
    box.scrollTop = 0;
    if (!hot) return;
    const at = (hot.querySelector('text') ?? hot).getBoundingClientRect(), b = box.getBoundingClientRect();
    box.scrollLeft += at.left + at.width / 2 - (b.left + b.width / 2);
    box.scrollTop += at.top + at.height / 2 - (b.top + b.height / 2);
  }
}
