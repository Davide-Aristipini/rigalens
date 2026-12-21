import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon';
import { Studio } from '../studio';
import { BrowserOptionsComponent } from './browser-options';
import { LocalOptionsComponent } from './local-options';
import { ModeSwitchComponent } from './mode-switch';
import { configured } from './view';

@Component({
  selector: 'cs-settings',
  standalone: true,
  imports: [RouterLink, Icon, ModeSwitchComponent, BrowserOptionsComponent, LocalOptionsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.html',
  styleUrls: ['./page.css', './settings.css'],
})
export class SettingsComponent {
  readonly s = inject(Studio);
  readonly ready = computed(() => configured(this.s));
}
