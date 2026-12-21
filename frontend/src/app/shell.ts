import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icon } from './icon';
import { Studio } from './studio';

@Component({
  selector: 'cs-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon],
  template: `
    <button class="skip" (click)="main.focus()">{{s.t('Skip to content','Vai al contenuto')}}</button>
    <header>
      <div class="wrap bar">
        @if (s.site) {
          <a class="brand" [href]="s.t('../', '../it/')">
            <img width="31" height="34" src="mark.svg" alt="">Riga<span>Lens</span>
          </a>
        } @else {
          <a class="brand" routerLink="/">
            <img width="31" height="34" src="mark.svg" alt="">Riga<span>Lens</span>
          </a>
        }
        <nav [attr.aria-label]="s.t('Main','Principale')">
          @for (link of links; track link.path) {
            <a [routerLink]="link.path" routerLinkActive="current" ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="activeMatch">
              @if (link.path === '/settings') { <cs-icon name="settings" [size]="17"/> }
              <span [class.pref]="link.path === '/settings'">{{s.t(link.en, link.it)}}</span>
            </a>
          }
        </nav>
        <div class="tools">
          <button class="icon-button language" (click)="s.toggleLocale()" [attr.aria-label]="s.t('EN · Switch to Italian','IT · Passa a inglese')">
            <cs-icon name="globe" [size]="16"/>{{s.locale().toUpperCase()}}
          </button>
          <button class="icon-button" (click)="s.toggleTheme()" [attr.aria-label]="s.theme() === 'light' ? s.t('Dark mode','Tema scuro') : s.t('Light mode','Tema chiaro')">
            <cs-icon [name]="s.theme() === 'light' ? 'moon' : 'sun'"/>
          </button>
          <span class="divider"></span>
          <a class="button dark" routerLink="/setup" [attr.aria-label]="s.t('Self-host','Installa in locale')">
            <cs-icon name="terminal" [size]="16"/><span>{{s.t('Self-host','Installa')}}</span>
          </a>
        </div>
      </div>
    </header>
    <main #main tabindex="-1"><router-outlet /></main>
  `,
  styles: `
    header{background:var(--surface);border-bottom:1px solid var(--line)}
    .bar,.brand,nav,.tools{display:flex;align-items:center}
    .bar{height:74px;justify-content:space-between}
    .brand{font-size:21px;font-weight:735;letter-spacing:-.055em;line-height:1}
    .brand img{margin-right:9px}
    .brand span{color:var(--accent);font-weight:650}
    .tools{gap:4px}.tools .button{min-height:36px;font-size:13px;padding:0 13px}
    .language{font-size:12px;gap:6px;color:var(--ink);font-weight:550}
    .divider{height:21px;width:1px;background:var(--line);margin:0 13px 0 9px}
    nav{gap:clamp(20px,2.4vw,36px);height:100%}
    nav a{position:relative;display:grid;align-items:center;color:var(--muted);font-size:14px;letter-spacing:-.02em;font-weight:510;height:100%}
    nav a cs-icon{display:none}
    nav a:hover,nav a.current{color:var(--accent)}
    nav a.current:after{content:"";position:absolute;inset:auto 0 -1px;height:2px;background:var(--accent)}
    main:focus{outline:none}
    .skip{position:fixed;top:-100px;left:8px;z-index:5;background:var(--surface);padding:10px}
    .skip:focus{top:8px}
    @media(max-width:1060px){.bar{width:94%}nav{gap:18px}.tools .divider{display:none}.tools .button{margin-left:5px}}
    @media(max-width:940px){
      .bar{width:90%;height:auto;flex-wrap:wrap;padding-top:14px}
      nav{order:3;flex:0 0 100%;height:46px;justify-content:space-between;gap:6px}
      nav a{font-size:13px}
    }
    @media(max-width:510px){
      .brand{font-size:18px}.brand img{width:26px;margin-right:6px}
      .tools .button{padding:0 8px;min-height:32px}.tools .button span{display:none}.tools{gap:0}
      nav a cs-icon{display:inline-flex}nav .pref{position:absolute;height:1px;width:1px;overflow:hidden;clip-path:inset(50%)}
      nav a{font-size:12px;text-align:center}nav a:last-child{padding-inline:4px}
    }
    @media(max-width:355px){.bar{width:95%}nav a{font-size:12px}.brand{font-size:16px}.language cs-icon{display:none}}
  `,
})
export class Shell {
  readonly s = inject(Studio);
  readonly activeMatch = this.s.site
    ? { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' } as const
    : { exact: true };
  readonly links = [
    { path: '/', en: 'Overview', it: 'Panoramica' },
    { path: '/dashboard', en: 'Dashboard', it: 'Dashboard' },
    { path: '/workspace', en: 'Workspace', it: 'Area di lavoro' },
    { path: '/reports', en: 'Reports', it: 'Report' },
    { path: '/settings', en: 'Settings', it: 'Impostazioni' },
  ];
}
