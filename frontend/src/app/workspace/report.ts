import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Icon } from '../icon';
import { Studio, type Report } from '../studio';
import { CopyCodeComponent } from './copy-code';
import { providerName, reportDate, taskName } from './view';

@Component({
  selector: 'cs-report',
  standalone: true,
  imports: [Icon, CopyCodeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './report.html',
  styleUrls: ['./page.css', './report.css'],
})
export class ReportComponent {
  readonly s = inject(Studio);
  readonly report = input.required<Report>();
  readonly task = computed(() => taskName(this.s, this.report().task));
  readonly date = computed(() => reportDate(this.report().created_at, this.s.locale()));
  readonly provider = computed(() => providerName(this.s, this.report().provider));
  readonly demo = computed(() => this.report().provider === 'demo');
}
