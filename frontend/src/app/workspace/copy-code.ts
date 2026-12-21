import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { Icon } from '../icon';
import { Studio } from '../studio';

@Component({
  selector: 'cs-copy-code',
  standalone: true,
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button class="icon-button" type="button" (click)="copy()"
            [title]="s.t('Copy code', 'Copia codice')" [attr.aria-label]="s.t('Copy code', 'Copia codice')">
      @if (state() === 'success') {
        <cs-icon name="check" [size]="15" />
      } @else {
        <cs-icon name="copy" [size]="15" />
      }
    </button>
    <span role="status">
      @if (state() === 'success') { {{ s.t('Copied', 'Copiato') }} }
      @if (state() === 'error') { {{ s.t('Copy failed', 'Copia non riuscita') }} }
    </span>
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    .icon-button { padding: 5px; width: 30px; height: 30px; min-height: 0; color: var(--muted); }
    span:not(:empty) {
      position: absolute;
      right: 0;
      bottom: 100%;
      background: var(--ink);
      color: var(--surface);
      padding: 4px 8px;
      border-radius: 6px;
      font: 500 .75rem/1.5 system-ui, sans-serif;
      white-space: nowrap;
    }
  `,
})
export class CopyCodeComponent {
  readonly s = inject(Studio);
  readonly text = input.required<string>();
  readonly state = signal<'idle' | 'success' | 'error'>('idle');
  private readonly destroyRef = inject(DestroyRef);
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.timer));
  }

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.text());
      this.state.set('success');
    } catch {
      this.state.set('error');
    }
    if (!this.destroyRef.destroyed) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.state.set('idle'), 2400);
    }
  }
}
