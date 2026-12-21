import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon } from '../icon';
import { Studio, type Mode } from '../studio';

@Component({
  selector: 'cs-mode-switch',
  standalone: true,
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="group" [attr.aria-label]="s.t('Analysis mode', 'Modalità di analisi')">
      <button type="button" data-testid="mode-demo" [attr.aria-pressed]="s.mode() === 'demo'"
              [disabled]="s.busy()" (click)="select('demo')">
        <cs-icon name="layers" [size]="16" /> Demo
      </button>
      <button type="button" data-testid="mode-browser" [attr.aria-pressed]="s.mode() === 'browser'"
              [disabled]="s.busy()" (click)="select('browser')">
        <cs-icon name="cpu" [size]="16" /> {{ s.t('Browser AI', 'IA nel browser') }}
      </button>
      @if (s.local()) {
        <button type="button" data-testid="mode-local" [attr.aria-pressed]="s.mode() === 'local'"
                [disabled]="s.busy()" (click)="select('local')">
          <cs-icon name="server" [size]="16" /> {{ s.t('Local', 'Locale') }}
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    div {
      display: flex;
      gap: 3px;
      padding: 4px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: var(--subtle);
    }
    button {
      flex: 1 1 auto;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 8px 13px;
      min-height: 36px;
      background: transparent;
      border: 1px solid transparent;
      border-radius: 8px;
      color: var(--muted);
      font: inherit;
      font-size: .83rem;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { color: var(--ink); }
    [aria-pressed="true"] {
      background: var(--surface);
      color: var(--accent);
      border-color: var(--line);
      box-shadow: 0 1px 3px rgb(15 23 42 / 7%);
    }
    button:disabled { opacity: .7; cursor: wait; }
    @media (max-width: 480px) {
      button { padding-inline: 5px; gap: 5px; font-size: .78rem; }
    }
    @media (max-width: 370px) {
      cs-icon { display: none; }
    }
  `,
})
export class ModeSwitchComponent {
  readonly s = inject(Studio);

  select(mode: Mode): void {
    if (this.s.mode() !== mode && !this.s.busy()) {
      if (this.s.mode() === 'local' && this.s.hasKey()) this.s.forgetKey();
      if (this.s.mode() === 'browser' && this.s.gpu.loading()) this.s.gpu.cancel();
      this.s.setMode(mode);
    }
  }
}
