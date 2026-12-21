import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Icon } from '../icon';
import { Studio } from '../studio';

@Component({
  selector: 'cs-browser-options',
  standalone: true,
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3><cs-icon name="cpu" [size]="18" /> {{ gpu.modelName }}</h3>
    <p class="hint">{{ gpu.requirements }}</p>
    <p class="hint">
      {{ s.t('Once loaded, the model analyzes your code in this browser.',
             'Una volta caricato, il modello analizza il codice in questo browser.') }}
    </p>
    <div role="status" class="status" [class.ready]="gpu.ready()">
      @if (gpu.ready()) { <cs-icon name="check" [size]="16" /> }
      {{ gpu.status() }}
    </div>
    @if (gpu.loading()) {
      <div class="progress">
        <progress max="1" [value]="gpu.progress()"
                  [attr.aria-label]="s.t('Model download', 'Download del modello')"></progress>
        <span>{{ percent() }}%</span>
      </div>
      <button class="button" type="button" (click)="gpu.cancel()">
        <cs-icon name="square" [size]="14" /> {{ s.t('Cancel download', 'Annulla download') }}
      </button>
    } @else if (!gpu.ready() && gpu.supported()) {
      <label>
        <input type="checkbox" #consent data-testid="gpu-consent" [checked]="accepted()"
               (change)="accepted.set(consent.checked)" />
        <span>{{ s.t('I agree to download the model over the network. The browser may cache files on this device.',
                     'Acconsento a scaricare il modello tramite la rete. Il browser potrebbe conservare i file nella cache del dispositivo.') }}</span>
      </label>
      <button class="button primary" type="button" data-testid="download-model"
              [disabled]="!accepted() || s.busy()" (click)="download()">
        <cs-icon name="download" [size]="16" /> {{ s.t('Download model', 'Scarica modello') }}
      </button>
    }
  `,
  styleUrl: './page.css',
  styles: `
    h3, .progress, .status, label { display: flex; align-items: center; gap: 9px; }
    h3 { margin: 0; overflow-wrap: anywhere; font-size: .99rem; font-weight: 640; }
    h3 cs-icon { color: var(--accent); }
    .status { margin-top: 16px; font-size: .86rem; font-weight: 550; overflow-wrap: anywhere; }
    .ready { color: var(--green); }
    .progress { margin: 12px 0; color: var(--muted); font: .78rem var(--mono); }
    progress { width: 100%; min-width: 0; height: 9px; accent-color: var(--accent); }
    label { align-items: flex-start; margin: 16px 0; font-size: .86rem; line-height: 1.55; cursor: pointer; }
    input { flex: none; width: 17px; height: 17px; margin: 2px 0 0; accent-color: var(--accent); }
    cs-icon { flex: none; }
  `,
})
export class BrowserOptionsComponent {
  readonly s = inject(Studio);
  readonly gpu = this.s.gpu;
  readonly percent = computed(() => Math.round(this.gpu.progress() * 100));
  readonly accepted = signal(false);

  download(): void {
    if (!this.accepted() || this.s.mode() !== 'browser' || this.s.busy()
        || !this.gpu.supported() || this.gpu.ready() || this.gpu.loading()) return;

    this.accepted.set(false);
    this.gpu.download();
  }
}
