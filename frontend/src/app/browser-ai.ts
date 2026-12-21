import { computed, signal } from '@angular/core';
import type { Locale, Task, Translator } from './types';

type Status = 'checking' | 'unsupported' | 'available' | 'loading' | 'ready' | 'failed';
type Hardware = { requestAdapter(): Promise<{ limits: { maxBufferSize: number; maxStorageBufferBindingSize: number } } | null> };

export class BrowserAI {
  readonly modelName = 'Qwen2.5-Coder-0.5B-Instruct-q4f32_1-MLC';
  private readonly state = signal<Status>('checking');
  readonly supported = computed(() => !['checking', 'unsupported'].includes(this.state()));
  readonly loading = computed(() => this.state() === 'loading');
  readonly ready = computed(() => this.state() === 'ready');
  readonly progress = signal(0);
  private worker?: Worker;
  private pending?: { resolve(text: string): void; reject(): void };
  private deadline?: ReturnType<typeof setTimeout>;

  constructor(private readonly t: Translator) {}

  get requirements(): string {
    return this.t('About 300 MB to download · 1.1 GB GPU memory · WebGPU. Model files from Hugging Face and GitHub may stay in your browser cache.',
      'Circa 300 MB da scaricare · 1,1 GB di memoria GPU · WebGPU. I file del modello da Hugging Face e GitHub possono restare nella cache del browser.');
  }

  readonly status = computed(() => {
    switch (this.state()) {
      case 'checking': return this.t('Checking WebGPU…', 'Verifica WebGPU…');
      case 'unsupported': return this.t('WebGPU unavailable. You can still use the demo.', 'WebGPU non disponibile. Puoi usare la demo.');
      case 'available': return this.t('WebGPU detected. Free GPU memory cannot be measured.', 'WebGPU disponibile. Memoria GPU libera non misurabile.');
      case 'loading': return this.t('Loading model…', 'Caricamento modello…');
      case 'ready': return this.t('Ready on this device', 'Pronto sul dispositivo');
      case 'failed': return this.t('Model unavailable. Retry or switch to Demo.', 'Modello non disponibile. Riprova o scegli Demo.');
    }
  });

  async check(): Promise<void> {
    if (this.state() !== 'checking') return;
    try {
      const gpu = (navigator as Navigator & { gpu?: Hardware }).gpu;
      const adapter = globalThis.isSecureContext && typeof Worker !== 'undefined' && await gpu?.requestAdapter();
      const minBuffer = 128 * 1024 * 1024;
      this.state.set(adapter && adapter.limits.maxBufferSize >= minBuffer &&
        adapter.limits.maxStorageBufferBindingSize >= minBuffer ? 'available' : 'unsupported');
    } catch { this.state.set('unsupported'); }
  }

  // Loading the worker (including the WebLLM runtime) requires an explicit user action.
  download(): void {
    if (!this.supported() || this.loading() || this.ready()) return;
    this.state.set('loading');
    this.progress.set(0);
    try {
      const worker = new Worker(new URL('./inference.worker', import.meta.url), { type: 'module' });
      this.worker = worker;
      worker.onmessage = ({ data }) => {
        if (worker !== this.worker) return;
        switch (data.type) {
          case 'progress': this.progress.set(Math.min(1, Math.max(0, data.value))); break;
          case 'ready':
            clearTimeout(this.deadline);
            this.state.set('ready');
            this.progress.set(1);
            break;
          case 'result':
            clearTimeout(this.deadline);
            this.pending?.resolve(data.text);
            this.pending = undefined;
            break;
          default: this.fail();
        }
      };
      worker.onerror = event => {
        event.preventDefault();
        if (worker === this.worker) this.fail();
      };
      this.deadline = setTimeout(() => this.fail(), 15 * 60_000);
      worker.postMessage({ type: 'load', model: this.modelName });
    } catch { this.fail(); }
  }

  generate(code: string, task: Task, locale: Locale): Promise<string> {
    if (!this.worker || !this.ready() || this.pending) return Promise.reject();
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
      this.deadline = setTimeout(() => this.fail(), 120_000);
      this.worker!.postMessage({ type: 'generate', code, task, locale });
    });
  }

  cancel(): void {
    clearTimeout(this.deadline);
    this.worker?.terminate();
    this.worker = undefined;
    this.pending?.reject();
    this.pending = undefined;
    this.progress.set(0);
    if (this.supported()) this.state.set('available');
  }

  private fail(): void {
    this.cancel();
    this.state.set('failed');
  }
}
