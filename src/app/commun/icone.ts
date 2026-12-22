import { Component, input } from '@angular/core';

const TRACES = {
  retour: 'M15 5l-7 7 7 7',
  suite: 'M9 5l7 7-7 7',
  photo: 'M4 5h16v14H4zM8.5 10a1.5 1.5 0 1 0 0-.01M4 17l5-4 4 3 3-2 4 3',
  son: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  video: 'M3 6h12v12H3zM15 11l6-3v8l-6-3',
  personne: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 20c1-4 4-5 7-5s6 1 7 5M4 4l16 16',
  cle: 'M8 11a4 4 0 1 0 4 4c0-.8-.2-1.5-.6-2.1L20 4M16 8l3 3',
  telephone: 'M7 3h10v18H7zM11 18h2',
  joindre: 'M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L14 7.6',
};

@Component({
  selector: 'rv-icone',
  template: '<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="traces[nom()]" /></svg>',
  styles: ':host { display: flex; flex-shrink: 0 } svg { width: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }',
})
export class Icone {
  readonly nom = input.required<keyof typeof TRACES>();
  protected readonly traces = TRACES;
}
