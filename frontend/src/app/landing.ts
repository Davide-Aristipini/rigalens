import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { demoReport, samples } from './demo';
import { Icon } from './icon';
import { Studio, type Mode } from './studio';

function highlight(line: string) {
  return line.split(/(\b(?:type|def|const|export|function|let|for|of|return|number|Item|calculateTotal|average|topScores|sum|len|sort|slice|\d+)\b)/g)
    .map(text => ({
      text,
      style: /^(type|def|const|export|function|let|for|of|return)$/.test(text) ? 'kw'
        : /^(Item|number|\d+)$/.test(text) ? 'type'
        : /^(calculateTotal|average|topScores|sum|len|sort|slice)$/.test(text) ? 'fn' : '',
    }));
}

@Component({
  selector: 'cs-landing',
  imports: [Icon, RouterLink],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing {
  readonly s = inject(Studio);
  readonly samples = samples;
  readonly selected = signal(0);
  readonly sample = computed(() => samples[this.selected()]);
  readonly report = computed(() => demoReport(this.sample(), this.s.t));
  readonly code = computed(() => this.sample().code.split('\n').map(highlight));
  readonly changed = signal(false);
  readonly issue = signal(0);
  readonly line = computed(() => this.issue() === 1 ? 1 : [6, 3, 2][this.selected()]);
  readonly short = ['TS', 'PY', 'JS'];
  readonly ribbons = Array.from({ length: 22 }, (_, i) =>
    `M -20 ${85 + i * 7} C 140 ${90 + i * 12}, 158 ${340 - i * 6}, 330 ${300 + i * 3} S 450 ${240 + i * 9}, 620 ${350 + i * 7}`);

  choose(index: number) {
    this.selected.set(index);
    this.issue.set(0);
    this.changed.set(false);
  }

  nextIssue() {
    this.issue.update(n => n === 0 ? 1 : 0);
    this.changed.set(false);
  }

  open(mode: Mode) {
    this.s.setMode(mode);
    this.s.selectSample(this.sample().id);
    if (mode === 'demo') void this.s.run();
  }
}
