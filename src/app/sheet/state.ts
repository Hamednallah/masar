import { Component, ViewEncapsulation, computed, input } from '@angular/core';
import type { StateChart } from '../core/model';
import { layoutState } from './state-layout';
import { badge, diamond, fold, line, openHead, page, ring, rounded } from './shapes';
import { stateWords } from './words';

@Component({ selector: 'app-state', templateUrl: './state.html', encapsulation: ViewEncapsulation.None })
export class StateView {
  readonly sheet = input.required<StateChart>();
  readonly caption = input('');
  readonly words = computed(() => stateWords(this.sheet()));
  readonly v = computed(() => {
    const l = layoutState(this.sheet());
    return {
      ...l,
      per: Math.min(0.3, 3 / Math.max(1, l.moves.length)),
      viewBox: `${l.view.x} ${l.view.y} ${l.view.w} ${l.view.h}`,
      shapes: l.shapes.map(s => ({
        ...s,
        box: s.kind === 'state' ? rounded(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, 18) : s.kind === 'choice' ? diamond(s.x, s.y, s.w / 2, s.h / 2) : '',
        dot: s.kind === 'start' ? ring(s.x, s.y, s.w / 2) : s.kind === 'end' ? ring(s.x, s.y, 9) : '',
        outer: s.kind === 'end' ? ring(s.x, s.y, s.w / 2) : '',
        badge: badge(s.mark, s.x + s.w / 2 - 2, s.y - s.h / 2 + 2),
      })),
      moves: l.moves.map(m => {
        const tip = m.pts.at(-1)!;
        return { ...m, origin: `${m.pts[0].x}px ${m.pts[0].y}px`, d: line(...m.pts.map(p => [p.x, p.y] as [number, number])), head: openHead(tip.x, tip.y, m.ux, m.uy), badge: badge(m.mark, m.mid.x, m.mid.y) };
      }),
      note: l.note && { ...l.note, d: page(l.note.x, l.note.y, l.note.w, l.note.h), fold: fold(l.note.x, l.note.y, l.note.w) },
    };
  });
}
