import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed,
  effect, inject, signal, viewChild,
} from '@angular/core';
import { Icon } from '../icon';
import { Studio } from '../studio';
import { providerName } from './view';

@Component({
  selector: 'cs-local-options',
  standalone: true,
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './local-options.html',
  styleUrls: ['./page.css', './local-options.css'],
})
export class LocalOptionsComponent {
  readonly s = inject(Studio);
  readonly providerName = (id: string) => providerName(this.s, id);
  readonly selected = computed(() => this.s.local() && this.s.mode() === 'local'
    && this.s.providers().includes(this.s.provider()));
  readonly canLoad = computed(() => this.selected() && !this.s.busy()
    && (!this.s.cloud() || this.s.hasKey()));
  readonly emptyKey = signal(false);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('keyInput');
  private discardTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    // Drop an unfinished entry even when Studio changes provider outside this view.
    effect(() => {
      this.s.provider();
      this.s.mode();
      this.s.hasKey();
      this.clearDraft();
      this.emptyKey.set(false);
    });
    inject(DestroyRef).onDestroy(() => this.clearDraft());
  }

  selectProvider(id: string): void {
    this.clearDraft();
    if (this.s.busy() || id === this.s.provider() || !this.s.providers().includes(id)) return;
    if (this.s.hasKey()) this.s.forgetKey();
    this.s.setProvider(id);
  }

  onEntry(): void {
    this.emptyKey.set(false);
    if (this.discardTimer === undefined) {
      this.discardTimer = setTimeout(() => this.clearDraft(), 10 * 60 * 1000);
    }
  }

  clearDraft(): void {
    const field = this.field()?.nativeElement;
    if (field) field.value = '';
    clearTimeout(this.discardTimer);
    this.discardTimer = undefined;
  }

  useKey(field: HTMLInputElement): void {
    try {
      if (!this.selected() || !this.s.cloud() || this.s.busy() || this.s.hasKey()) return;
      if (field.value.trim()) {
        this.s.rememberKey(field.value.trim());
      } else {
        this.emptyKey.set(true);
      }
    } finally {
      this.clearDraft();
    }
  }
}
