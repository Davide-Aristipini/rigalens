import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon';
import { Studio } from '../studio';
import { ModeSwitchComponent } from './mode-switch';
import { providerName, reportDate, taskName } from './view';

@Component({
  selector: 'cs-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, ModeSwitchComponent],
  templateUrl: './dashboard.html',
  styleUrls: ['./page.css', './dashboard.css'],
})
export class Dashboard {
  readonly s = inject(Studio);
  readonly date = reportDate;
  readonly task = taskName;
  readonly provider = providerName;
  readonly changes = computed(() => this.s.reports().reduce((n, report) => n + report.suggestions.length, 0));
  readonly languages = computed(() => {
    const counts = new Map<string, number>();
    for (const {language} of this.s.reports()) counts.set(language, (counts.get(language) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  });
}
