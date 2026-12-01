import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HUB_POINT, LINES } from '../content/lines';
import { Store } from '../core/store';

@Component({
  selector: 'app-map',
  imports: [RouterLink],
  template: `
    <svg class="wide" viewBox="0 0 1090 560" role="group" aria-label="Course map">
      @for (l of lines; track l.id) {
        <g [class]="'l-' + l.id">
          <path class="track" [class.closed]="l.id === 'store'" [attr.d]="l.path" />
          <text class="name" [attr.x]="l.id === 'store' ? hub.x + 26 : l.stops[0].x - 14" [attr.y]="l.id === 'store' ? 358 : l.stops[0].y - 24">{{ l.name }}</text>
          @for (s of l.stops; track s.id) {
            @if (s.open) {
              <a [routerLink]="['/lesson', s.id]" [attr.aria-label]="s.label + (done()[s.id] ? ', finished' : '')">
                <circle class="hit" [attr.cx]="s.x" [attr.cy]="s.y" r="30" />
                @if (s.id === next()) { <circle class="here" [attr.cx]="s.x" [attr.cy]="s.y" r="20" /> }
                <circle class="stop" [class.done]="done()[s.id]" [attr.cx]="s.x" [attr.cy]="s.y" r="12" />
                @if (done()[s.id]) { <path class="tick" [attr.d]="'M' + (s.x - 5) + ' ' + s.y + 'l4 4 7 -8'" /> }
                <text class="label" [attr.x]="s.x" [attr.y]="s.y + 38">{{ s.label }}</text>
              </a>
            } @else {
              <circle class="stop closed" [attr.cx]="s.x" [attr.cy]="s.y" r="10" />
              <text class="label closed start" [attr.x]="s.x + 26" [attr.y]="s.y + 6">{{ s.label }}</text>
            }
          }
        </g>
      }
      <g class="hub">
        <rect [attr.x]="hub.x - 29" [attr.y]="hub.y - 52" width="58" height="104" rx="22" />
        <text class="label start" [attr.x]="hub.x + 46" [attr.y]="hub.y - 4">The</text>
        <text class="label start" [attr.x]="hub.x + 46" [attr.y]="hub.y + 20">interview</text>
      </g>
    </svg>
    <div class="tall">
      @for (l of lines; track l.id) {
        <section [class]="'l-' + l.id">
          <h3>{{ l.name }}</h3>
          <ol>
            @for (s of l.stops; track s.id) {
              <li [class.done]="done()[s.id]" [class.next]="s.id === next()">
                @if (s.open) { <a [routerLink]="['/lesson', s.id]">{{ s.label }}</a> } @else { <span>{{ s.label }}, opens later</span> }
              </li>
            }
          </ol>
        </section>
      }
    </div>
  `,
  styleUrl: './map.css',
})
export class CourseMap {
  private readonly store = inject(Store);
  readonly lines = LINES;
  readonly hub = HUB_POINT;
  readonly done = computed(() => this.store.p().done);
  readonly next = computed(() => this.store.next().id);
}
