import { Component, ViewEncapsulation, computed, input } from '@angular/core';
import type { Sequence } from '../core/model';
import { textW } from '../core/notation';
import { layoutSequence } from './sequence-layout';
import { cross, filledHead, fold, line, openHead, page, pentagon } from './shapes';
import { sequenceWords } from './words';

@Component({ selector: 'app-sequence', templateUrl: './sequence.html', encapsulation: ViewEncapsulation.None })
export class SequenceView {
  readonly sheet = input.required<Sequence>();
  readonly caption = input('');
  readonly words = computed(() => sequenceWords(this.sheet()));
  readonly v = computed(() => {
    const l = layoutSequence(this.sheet());
    return {
      ...l,
      per: Math.min(0.3, 3 / Math.max(1, l.count)),
      viewBox: `0 0 ${l.w} ${l.h}`,
      lifelines: l.lifelines.map(x => ({ ...x, d: line([x.x, 60], [x.x, x.y2]) })),
      msgs: l.msgs.map(m => {
        const ux = m.self ? -1 : m.x2 > m.x1 ? 1 : -1, tip = m.self ? m.x1 : m.x2;
        return {
          ...m,
          origin: `${m.x1}px ${m.y}px`,
          d: m.self ? line([m.x1, m.y - 28], [m.x1 + m.loop, m.y - 28], [m.x1 + m.loop, m.y], [m.x1, m.y]) : line([m.x1, m.y], [m.x2, m.y]),
          head: (m.filled ? filledHead : openHead)(tip, m.y, ux),
        };
      }),
      stops: l.stops.map(x => ({ ...x, d: cross(x.x, x.y) })),
      notes: l.notes.map(n => ({ ...n, d: page(n.x, n.y, n.w, n.h), fold: fold(n.x, n.y, n.w) })),
      frames: l.frames.map(f => {
        const pw = Math.ceil(textW(f.op, 18)) + 24;
        return { ...f, pw, tab: pentagon(f.x, f.y, pw), cuts: f.cuts.map(c => ({ ...c, d: line([f.x, c.y], [f.x + f.w, c.y]) })) };
      }),
    };
  });
}
