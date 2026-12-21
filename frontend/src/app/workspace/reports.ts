import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon';
import { Studio } from '../studio';
import { ReportComponent } from './report';
import { providerName, reportDate, taskName } from './view';

type Side = 'A' | 'B';

@Component({
  selector: 'cs-reports',
  standalone: true,
  imports: [RouterLink, Icon, ReportComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.html',
  styleUrls: ['./page.css', './reports.css'],
})
export class ReportsComponent {
  readonly s = inject(Studio);
  readonly sides: Side[] = ['A', 'B'];
  readonly taskName = taskName;
  readonly reportDate = reportDate;
  readonly query = signal('');
  readonly confirming = signal(false);
  private readonly secondId = signal<string | null>(null);

  readonly matching = computed(() => {
    const text = this.query().trim().toLocaleLowerCase(this.s.locale());
    if (!text) return this.s.reports();
    return this.s.reports().filter(report => [
      taskName(this.s, report.task), report.language, report.summary,
      providerName(this.s, report.provider), report.model,
    ].some(field => field.toLocaleLowerCase(this.s.locale()).includes(text)));
  });

  readonly current = computed(() => {
    const id = this.s.report()?.id;
    return this.matching().find(report => report.id === id) ?? this.matching().at(0) ?? null;
  });

  readonly other = computed(() => {
    const id = this.secondId();
    if (!id || id === this.current()?.id) return null;
    return this.s.reports().find(report => report.id === id) ?? null;
  });

  toggleCompare(): void {
    this.confirming.set(false);
    if (this.other()) {
      this.secondId.set(null);
      return;
    }
    const first = this.current();
    if (!first) return;
    this.s.selectReport(first);
    this.query.set('');
    this.secondId.set(this.s.reports().find(report => report.id !== first.id)?.id ?? null);
  }

  choose(id: string, side: Side): void {
    const a = this.current();
    const b = this.other();
    const next = this.s.reports().find(report => report.id === id);
    if (!a || !b || !next) return;

    // Choosing the opposite report swaps the pair, even with only two reports.
    if (side === 'A') {
      if (id === b.id) this.secondId.set(a.id);
      this.s.selectReport(next);
    } else {
      if (id === a.id) this.s.selectReport(b);
      this.secondId.set(id);
    }
  }

  clear(): void {
    if (!this.confirming() || this.s.mode() === 'demo' || this.s.busy()) return;
    this.confirming.set(false);
    this.secondId.set(null);
    this.query.set('');
    this.s.clearReports();
  }
}
