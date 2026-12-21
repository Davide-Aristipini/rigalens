import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon';
import { Studio, type Task } from '../studio';
import { BrowserOptionsComponent } from './browser-options';
import { EditorComponent } from './editor';
import { codeLimit } from '../types';
import { ModeSwitchComponent } from './mode-switch';
import { ReportComponent } from './report';
import { configured, providerName, taskName } from './view';

@Component({
  selector: 'cs-workspace',
  standalone: true,
  imports: [RouterLink, Icon, ModeSwitchComponent, EditorComponent, ReportComponent, BrowserOptionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './workspace.html',
  styleUrls: ['./page.css', './workspace.css'],
})
export class WorkspaceComponent {
  readonly s = inject(Studio);
  readonly tasks: Task[] = ['review', 'explain', 'document', 'refactor'];
  readonly taskName = taskName;
  readonly demo = computed(() => this.s.mode() === 'demo');
  readonly provider = computed(() => providerName(this.s, this.s.provider()));
  readonly ready = computed(() => configured(this.s));
  readonly shown = signal<string | null>(null);
  private readonly output = viewChild<ElementRef<HTMLElement>>('resultColumn');
  readonly canRun = computed(() => this.ready() && !this.s.busy()
    && this.s.code().length <= codeLimit(this.s.mode()) && !!this.s.code().trim() && !!this.s.language().trim());

  selectTask(value: string): void {
    const task = this.tasks.find(candidate => candidate === value);
    if (task && !this.demo() && !this.s.busy()) this.s.task.set(task);
  }

  async run(): Promise<void> {
    if (!this.canRun()) return;
    this.shown.set(null);
    await this.s.run();
    if (this.demo() && this.s.report() && !this.s.error()) {
      this.shown.set(this.s.sampleId());
      this.output()?.nativeElement.scrollIntoView?.({ block: 'nearest' });
    }
  }
}
