import { signal } from '@angular/core';
import { isReviewSite } from './site';
import type { Report } from './types';

const loopback = () => !isReviewSite() && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  && ['http:', 'https:'].includes(location.protocol);
const cloud = new Set(['openai', 'gemini', 'anthropic']);
const known = new Set([...cloud, 'ollama', 'lmstudio', 'compatible']);

export class Companion {
  readonly local = signal(false);
  readonly historyEnabled = signal(false);
  readonly saveFailed = signal(false);
  readonly providers = signal<string[]>([]);
  readonly provider = signal('ollama');
  readonly models = signal<string[]>([]);
  readonly model = signal('');
  readonly hasKey = signal(false);
  readonly cloud = () => cloud.has(this.provider());
  #key = '';
  #expiry = 0;
  #timer?: ReturnType<typeof setTimeout>;

  async connect(): Promise<boolean> {
    if (!loopback()) return false;
    const init: RequestInit = { cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(4500) };
    const marker = await fetch(new URL('local.json', document.baseURI), init);
    if (!marker.ok || (await marker.json()).local !== true) return false;
    const response = await fetch('/api/config', init);
    if (!response.ok) throw new Error();
    const config: { providers: string[]; history: boolean } = await response.json();
    const providers = config.providers.filter(id => known.has(id));
    if (!providers.length) throw new Error();
    this.providers.set(providers);
    this.provider.set(providers.includes('ollama') ? 'ollama' : providers[0]);
    this.historyEnabled.set(config.history === true);
    this.local.set(true);
    return true;
  }

  retain(key: string): void {
    this.erase();
    if (!this.local() || !this.cloud() || !loopback() || !/^[\x21-\x2b\x2d-\x7e]{1,512}$/.test(key)) return;
    this.#expiry = Date.now() + 600_000;
    this.#key = key;
    this.hasKey.set(true);
    this.#timer = setTimeout(() => this.erase(), 600_000);
  }

  expire(): void {
    if (this.hasKey() && Date.now() >= this.#expiry) this.erase();
  }

  erase(): void {
    clearTimeout(this.#timer);
    this.#key = '';
    this.#expiry = 0;
    if (this.hasKey()) {
      this.models.set([]);
      this.model.set('');
    }
    this.hasKey.set(false);
  }

  async call<T>(path: 'history' | 'models' | 'review', signal: AbortSignal, body?: object): Promise<T>;
  async call(path: 'history', signal: AbortSignal, body: undefined, remove: true): Promise<void>;
  async call<T>(path: 'history' | 'models' | 'review', signal: AbortSignal, body?: object, remove = false): Promise<T | void> {
    if (!this.local() || !loopback() || !known.has(this.provider())) throw new Error();
    const headers: Record<string, string> = { 'X-Review-Client': 'local' };
    if (body) headers['Content-Type'] = 'application/json';
    if (path !== 'history' && this.cloud()) {
      this.expire();
      if (!this.#key) throw new Error();
      headers['X-Provider-Key'] = this.#key;
    }
    const response = await fetch(`/api/${path}`, {
      method: remove ? 'DELETE' : body ? 'POST' : 'GET',
      signal: AbortSignal.any([signal, AbortSignal.timeout(path === 'review' ? 610_000 : 90_000)]),
      cache: 'no-store', credentials: 'omit', redirect: 'error', mode: 'same-origin',
      headers, body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error();
    if (path === 'review') this.saveFailed.set(response.headers.get('X-History-Saved') === 'false');
    return response.status === 204 ? undefined : response.json();
  }

  history(signal: AbortSignal) {
    return this.call<Report[]>('history', signal);
  }
}
