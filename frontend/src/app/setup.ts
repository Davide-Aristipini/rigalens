import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';
import { Studio } from './studio';

@Component({
  selector: 'cs-setup',
  imports: [Icon, RouterLink],
  template: `
    <section class="wrap">
      <div class="eyebrow">Self-hosted</div>
      <h1>{{s.t('Run on your machine','Esegui sul tuo computer')}}</h1>
      <p>{{s.t('Start the review workspace and the FastAPI companion with Docker Compose. No API key is needed to start.',
        'Avvia l’area di lavoro e il servizio FastAPI con Docker Compose. Nessuna chiave API necessaria per l’avvio.')}}</p>
      <article class="panel">
        <h2>1. {{s.t('Start Docker','Avvia Docker')}}</h2>
        <p>{{s.t('From the project directory, with Docker Desktop or Docker Engine running:', 'Dalla cartella del progetto, con Docker Desktop o Docker Engine in esecuzione:')}}</p>
        <div class="command"><code>docker compose up -d</code>
          <button class="icon-button" [attr.aria-label]="s.t('Copy command','Copia comando')" (click)="copy()">
            <cs-icon [name]="copied() ? 'check' : 'copy'"/>
          </button>
        </div>
        <h2>2. {{s.t('Open your local workspace','Apri l’area di lavoro locale')}}</h2>
        <p>{{s.t('Visit','Visita')}} <code>http://127.0.0.1:8080</code>.
          {{s.t('In Settings, select Local and choose a provider. For Ollama or LM Studio, start the server with a model available first.',
          'Nelle impostazioni seleziona Locale e scegli un provider. Per Ollama o LM Studio avvia prima il servizio con un modello disponibile.')}}</p>
        <h2>3. {{s.t('Review with your provider','Usa il tuo provider')}}</h2>
        <p>{{s.t('Local models use the companion. For cloud requests the companion forwards your key and code to the provider you select. Your account may be charged. Never paste secrets into code.',
          'I modelli locali usano il servizio locale. Per le richieste cloud il servizio inoltra chiave e codice al provider scelto. Sono possibili addebiti sul tuo account. Evita segreti nel codice.')}}</p>
        @if (s.local()) {
          <a class="button primary" routerLink="/workspace" (click)="s.setMode('local')">{{s.t('Open local workspace','Apri in locale')}}<cs-icon name="arrow-right"/></a>
        } @else {
          <a class="button" routerLink="/workspace" (click)="s.setMode('demo')">{{s.t('Explore the demo','Esplora la demo')}}<cs-icon name="arrow-right"/></a>
        }
      </article>
    </section>
  `,
  styles: `
    .wrap{max-width:760px;padding:52px 0} h1{margin:10px 0 14px;font-size:clamp(30px,4vw,44px);letter-spacing:-.05em}
    p{color:var(--muted);line-height:1.7}article{padding:clamp(18px,4vw,36px);margin-top:32px}
    h2{font-size:18px;margin:26px 0 10px}h2:first-child{margin-top:0}
    .command{display:flex;align-items:center;justify-content:space-between;background:var(--subtle);padding:11px 16px;margin-top:14px;border:1px solid var(--line);border-radius:8px}
    code{font-size:13px;overflow-wrap:anywhere}.button{margin-top:24px}
  `,
})
export class Setup {
  readonly s = inject(Studio);
  readonly copied = signal(false);
  async copy() {
    try { await navigator.clipboard.writeText('docker compose up -d'); this.copied.set(true); }
    catch { this.copied.set(false); }
  }
}
