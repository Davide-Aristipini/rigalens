import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { BrowserAI } from './browser-ai';
import { Companion } from './companion';
import { demoReport, samples } from './demo';
import { download } from './export';
import { ReviewBook } from './review-book';
import { isReviewSite, siteEntry } from './site';
import { codeLimit, type Locale, type Mode, type Report, type Task } from './types';
export type { Locale, Mode, Report, Sample, Suggestion, Task } from './types';

@Injectable({ providedIn: 'root' })
export class Studio {
  readonly site = isReviewSite();
  private readonly entry = this.site ? siteEntry(location.hash.slice(1)) : null;
  readonly locale = signal<Locale>(this.entry?.lang ?? 'en');
  readonly theme = signal<'light' | 'dark'>('light');
  readonly t = (en: string, it: string) => this.locale() === 'it' ? it : en;
  readonly gpu = new BrowserAI(this.t);
  readonly mode = signal<Mode>('demo');
  readonly samples = samples;
  readonly sampleId = signal(samples[0].id);
  readonly code = signal(samples[0].code);
  readonly language = signal(samples[0].language);
  readonly task = signal<Task>('review');
  private readonly books = {
    demo: new ReviewBook(samples.map(item => demoReport(item, this.t))),
    browser: new ReviewBook(),
    local: new ReviewBook(),
  };
  readonly reports = computed(() => this.books[this.mode()].all());
  readonly report = computed(() => this.books[this.mode()].active());
  readonly busy = signal(false);
  readonly error = signal('');
  private readonly companion = new Companion();
  readonly local = this.companion.local.asReadonly();
  readonly provider = this.companion.provider.asReadonly();
  readonly providers = this.companion.providers.asReadonly();
  readonly cloud = this.companion.cloud;
  readonly hasKey = this.companion.hasKey.asReadonly();
  readonly model = this.companion.model;
  readonly models = this.companion.models.asReadonly();
  readonly historyEnabled = this.companion.historyEnabled.asReadonly();
  private operation?: AbortController;
  private historyRead?: AbortController;

  constructor() {
    const lifetime = new AbortController();
    window.addEventListener('pagehide', () => {
      this.historyRead?.abort();
      this.forgetKey();
      this.gpu.cancel();
      this.books.browser.clear();
      this.books.local.clear();
      this.mode.set('demo');
      this.selectSample(this.sampleId());
    }, { signal: lifetime.signal });
    document.addEventListener('visibilitychange', () => this.companion.expire(), { signal: lifetime.signal });
    inject(DestroyRef).onDestroy(() => {
      lifetime.abort();
      this.historyRead?.abort();
      this.forgetKey();
      this.gpu.cancel();
    });
    if (this.entry) {
      document.documentElement.lang = this.locale();
      if (this.entry.sample) this.selectSample(this.entry.sample);
      if (this.entry.mode) this.setMode(this.entry.mode);
    } else {
      void this.initialize();
    }
  }

  private async initialize() {
    try { await this.companion.connect(); }
    catch {
      this.error.set(this.t('Local settings could not be loaded. Demo remains available.', 'Impostazioni locali non disponibili. La demo resta attiva.'));
    }
  }

  private async readHistory() {
    const request = new AbortController();
    this.historyRead = request;
    try {
      const saved = await this.companion.history(request.signal);
      if (!request.signal.aborted) this.books.local.merge(saved);
    } catch {
      if (!request.signal.aborted) this.error.set(this.t('Could not load local history.', 'Impossibile leggere lo storico locale.'));
    }
  }

  toggleLocale() {
    this.locale.update(l => l === 'en' ? 'it' : 'en');
    document.documentElement.lang = this.locale();
    const translate = (r: Report) => {
      const sample = samples.find(item => `demo-${item.id}` === r.id);
      return sample && r.provider === 'demo' ? demoReport(sample, this.t) : r;
    };
    this.books.demo.all.update(items => items.map(translate));
    this.books.demo.active.update(r => r && translate(r));
  }

  toggleTheme() {
    this.theme.update(v => v === 'light' ? 'dark' : 'light');
    document.documentElement.dataset['theme'] = this.theme();
  }

  setMode(mode: Mode) {
    if (mode === 'local' && !this.local()) return;
    if (mode === this.mode()) return;
    this.historyRead?.abort();
    this.forgetKey();
    if (this.mode() === 'browser') this.gpu.cancel();
    this.mode.set(mode);
    this.error.set('');
    // Never carry user input across trust boundaries.
    this.selectSample(this.sampleId());
    if (mode === 'browser') void this.gpu.check();
    if (mode === 'local' && this.historyEnabled()) void this.readHistory();
  }

  selectSample(id: string) {
    const sample = samples.find(s => s.id === id);
    if (!sample) return;
    this.cancel();
    this.error.set('');
    this.sampleId.set(sample.id);
    this.code.set(sample.code);
    this.language.set(sample.language);
    this.task.set('review');
    this.books[this.mode()].active.set(this.mode() === 'demo' ? demoReport(sample, this.t) : null);
  }

  setProvider(id: string) {
    if (!this.providers().includes(id) || id === this.provider()) return;
    this.forgetKey();
    this.companion.provider.set(id);
    this.error.set('');
    this.books.local.active.set(null);
  }

  rememberKey(value: string) {
    if (this.mode() !== 'local' || !this.local() || !this.cloud()) return;
    this.forgetKey();
    this.companion.retain(value.trim());
    this.error.set(this.hasKey() ? '' : this.t('Check the key format.', 'Verifica il formato della chiave.'));
  }

  forgetKey() {
    this.cancel();
    this.companion.erase();
    this.companion.models.set([]);
    this.model.set('');
  }

  async loadModels() {
    if (this.mode() !== 'local' || !this.local() || this.busy()) return;
    await this.perform(async signal => {
      const data = await this.companion.call<{models: string[]}>('models', signal, { provider: this.provider() });
      if (signal.aborted) return;
      this.companion.models.set(data.models);
      if (!data.models.includes(this.model())) this.model.set('');
      if (!data.models.length) this.error.set(this.t('No models available for this account or server.', 'Nessun modello disponibile per questo account o server.'));
    });
  }

  async run() {
    if (this.busy()) return;
    const code = this.code();
    const mode = this.mode();
    const limit = codeLimit(mode);
    if (!code.trim() || code.length > limit) {
      this.error.set(this.t(`Enter code up to ${limit} characters.`, `Inserisci codice fino a ${limit} caratteri.`));
      return;
    }
    const task = this.task();
    const language = this.language().trim();
    const locale = this.locale();
    await this.perform(async signal => {
      let result: Report;
      if (mode === 'demo') {
        const sample = samples.find(item => item.id === this.sampleId())!;
        if (sample.code !== code) throw new Error();
        result = demoReport(sample, this.t);
      } else if (mode === 'browser') {
        const summary = await this.gpu.generate(code, task, locale);
        result = {
          id: crypto.randomUUID(), created_at: new Date().toISOString(), provider: 'browser',
          model: this.gpu.modelName, language, task, summary, suggestions: [],
        };
      } else {
        const provider = this.provider();
        const model = this.model();
        if (!this.local() || !this.models().includes(model)) throw new Error();
        result = await this.companion.call<Report>('review', signal, { provider, model, code, language, task, locale });
      }
      if (!signal.aborted) {
        this.books[mode].add(result);
        if (mode === 'local' && this.companion.saveFailed()) {
          this.error.set(this.t('Review complete. Saving failed; export your report now.', 'Revisione completata. Salvataggio fallito: esporta il report ora.'));
        }
      }
    });
  }

  selectReport(r: Report) {
    this.cancel();
    if (r.provider === 'demo') {
      this.setMode('demo');
      this.selectSample(r.id.replace(/^demo-/, ''));
    }
    this.books[this.mode()].active.set(r);
  }

  async clearReports() {
    this.cancel();
    this.historyRead?.abort();
    const mode = this.mode();
    if (mode === 'local' && this.historyEnabled()) {
      await this.perform(async signal => {
        await this.companion.call('history', signal, undefined, true);
        if (!signal.aborted) this.books.local.clear();
      }, this.t('Could not clear local disk history.', 'Impossibile cancellare lo storico su disco.'));
    } else this.books[mode].clear();
  }

  async export(r: Report, format: 'pdf' | 'json') {
    try { await download(r, format); }
    catch { this.error.set(this.t('Could not export this report.', 'Impossibile esportare il report.')); }
  }

  cancel() {
    this.operation?.abort();
    this.operation = undefined;
    if (this.busy() && this.mode() === 'browser') this.gpu.cancel();
    this.busy.set(false);
  }

  private async perform(action: (signal: AbortSignal) => Promise<void>, failure?: string) {
    const request = new AbortController();
    this.operation = request;
    this.busy.set(true);
    this.error.set('');
    try { await action(request.signal); }
    catch {
      if (!request.signal.aborted) {
        this.error.set(failure ?? (this.mode() === 'browser'
          ? this.t('Browser inference failed. Try a shorter example or use Demo.', 'Inferenza non riuscita. Prova un esempio più breve o usa Demo.')
          : this.t('Request failed. Check the local server, model and provider settings.', 'Richiesta non riuscita. Controlla server locale, modello e impostazioni.')));
      }
    } finally {
      if (this.operation === request) {
        this.busy.set(false);
        this.operation = undefined;
      }
    }
  }
}
