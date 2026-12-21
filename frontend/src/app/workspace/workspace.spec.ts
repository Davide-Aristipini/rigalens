import { computed, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { Studio, type Mode, type Report, type Task } from '../studio';
import { ReportsComponent } from './reports';
import { SettingsComponent } from './settings';
import { WorkspaceComponent } from './workspace';

function example(id: string, language: string): Report {
  return {
    id, language, created_at: '2026-03-04T10:00:00Z', provider: 'demo', model: 'Demo', task: 'review',
    summary: `<strong>Summary ${id}</strong>`,
    suggestions: [{ title: 'Simplify', detail: 'Drop the extra operation.', before: 'n + 0', after: 'n' }],
  };
}

function mockStudio() {
  const first = example('1', 'TypeScript');
  const second = example('2', 'Python');
  const third = example('3', 'Java');
  const reports = signal([first, second, third]);
  const report = signal<Report | null>(first);
  const locale = signal<'en' | 'it'>('en');
  const theme = signal<'light' | 'dark'>('light');
  const mode = signal<Mode>('demo');
  const sampleId = signal('1');
  const provider = signal('openai');
  const hasKey = signal(false);
  const loading = signal(false);
  const code = signal('const n = 1;');
  const language = signal(first.language);
  return {
    locale, theme, mode, report, reports, provider, hasKey, code, language, sampleId,
    t: (en: string, it: string) => locale() === 'en' ? en : it,
    toggleLocale: () => locale.update(value => value === 'en' ? 'it' : 'en'),
    toggleTheme: () => theme.update(value => value === 'light' ? 'dark' : 'light'),
    local: signal(false),
    setMode: (id: Mode) => mode.set(id),
    samples: [
      { id: '1', name: 'one.ts', code: 'const n = 1;', language: 'TypeScript' },
      { id: '2', name: 'two.py', code: 'n = 2', language: 'Python' },
    ],
    selectSample: (id: string) => {
      sampleId.set(id);
      code.set('n = 2');
      language.set(second.language);
      report.set(second);
    },
    task: signal<Task>('review'),
    run: vi.fn(),
    cancel: vi.fn(),
    busy: signal(false),
    error: signal(''),
    selectReport: (value: Report) => report.set(value),
    clearReports: () => {
      reports.set([]);
      report.set(null);
    },
    export: vi.fn(),
    historyEnabled: signal(false),
    providers: signal(['openai', 'gemini', 'ollama']),
    setProvider: (id: string) => provider.set(id),
    cloud: computed(() => provider() !== 'ollama'),
    models: signal<string[]>([]),
    model: signal(''),
    loadModels: vi.fn(),
    rememberKey: (value: string) => hasKey.set(value.length > 0),
    forgetKey: () => hasKey.set(false),
    gpu: {
      supported: signal(true), status: signal('Available'), progress: signal(0.25),
      loading, ready: signal(false), modelName: 'Sample model', requirements: 'WebGPU',
      download: vi.fn(() => loading.set(true)), cancel: vi.fn(() => loading.set(false)),
    },
  };
}

function mount<C>(component: Type<C>, studio = mockStudio()) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Studio, useValue: studio }],
  });
  const fixture = TestBed.createComponent(component);
  const root = fixture.nativeElement as HTMLElement;
  const detect = () => fixture.detectChanges();
  const byId = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
    root.querySelector<T>(`[data-testid="${id}"]`)!;
  const click = (id: string) => {
    byId(id).click();
    detect();
  };
  const set = (id: string, value: string) => {
    const node = byId<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(id);
    node.value = value;
    node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    detect();
  };
  detect();
  return { studio, root, byId, click, set, detect };
}

describe('Workspace', () => {
  it('keeps demo code read-only and displays report content as text', () => {
    const ui = mount(WorkspaceComponent);
    expect(ui.byId<HTMLTextAreaElement>('editor').readOnly).toBe(true);
    expect(ui.byId('mode-local')).toBeNull();
    ui.set('sample', '2');
    expect(ui.byId<HTMLTextAreaElement>('editor').value).toBe('n = 2');
    expect(ui.byId('report').textContent).toContain('<strong>Summary 2</strong>');
    expect(ui.byId('report').querySelector('strong')).toBeNull();
    expect(ui.root.querySelector('.before code')?.textContent).toBe('n + 0');
    expect(ui.root.querySelector('.after code')?.textContent).toBe('n');
    ui.click('run');
    expect(ui.studio.run).toHaveBeenCalledOnce();
    ui.click('export-json');
    ui.click('export-pdf');
    expect(ui.studio.export).toHaveBeenCalledWith(ui.studio.report(), 'json');
    expect(ui.studio.export).toHaveBeenCalledWith(ui.studio.report(), 'pdf');
  });

  it('guards the editor shortcut and run button until the code, language and model are ready', () => {
    const ui = mount(WorkspaceComponent);
    ui.click('mode-browser');
    const editor = ui.byId<HTMLTextAreaElement>('editor');
    const run = () => editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    expect(editor.readOnly).toBe(false);
    run();
    expect(ui.studio.run).not.toHaveBeenCalled();
    ui.studio.gpu.ready.set(true);
    ui.detect();
    ui.set('editor', '   ');
    expect(ui.byId('run').disabled).toBe(true);
    ui.set('editor', 'n = 4');
    ui.set('language', '');
    expect(ui.byId('run').disabled).toBe(true);
    ui.set('language', 'Python');
    ui.set('task', 'document');
    expect(ui.studio.task()).toBe('document');
    run();
    expect(ui.studio.run).toHaveBeenCalledOnce();
    ui.studio.busy.set(true);
    ui.detect();
    run();
    expect(ui.studio.run).toHaveBeenCalledOnce();
    ui.click('cancel');
    expect(ui.studio.cancel).toHaveBeenCalledOnce();
  });
});

describe('Reports', () => {
  it('filters reports, compares different selections, and swaps the two sides', () => {
    const ui = mount(ReportsComponent);
    ui.set('filter-reports', 'pYtHon');
    expect(ui.byId('report').textContent).toContain('Summary 2');
    ui.click('compare');
    const summaries = () => Array.from(ui.root.querySelectorAll('.overview p'), node => node.textContent);
    expect(summaries()).toEqual(['<strong>Summary 2</strong>', '<strong>Summary 1</strong>']);
    ui.set('compare-B', '3');
    ui.set('compare-A', '3');
    expect(summaries()).toEqual(['<strong>Summary 3</strong>', '<strong>Summary 2</strong>']);
    ui.click('compare');
    expect(summaries()).toEqual(['<strong>Summary 3</strong>']);
  });

  it('requires confirmation to clear non-demo reports', () => {
    const studio = mockStudio();
    studio.mode.set('browser');
    const ui = mount(ReportsComponent, studio);
    ui.click('clear-reports');
    expect(studio.reports()).toHaveLength(3);
    ui.click('confirm-clear');
    expect(studio.reports()).toHaveLength(0);
    expect(ui.byId('compare').disabled).toBe(true);
    expect(ui.byId('report')).toBeNull();
  });
});

describe('Settings', () => {
  it('hides local credentials on static builds and responds to locale changes', () => {
    const ui = mount(SettingsComponent);
    expect(ui.byId('mode-local')).toBeNull();
    ui.root.querySelector<HTMLButtonElement>('button[lang="it"]')!.click();
    ui.detect();
    expect(ui.root.querySelector('h1')?.textContent).toBe('Impostazioni');
    ui.studio.mode.set('local');
    ui.detect();
    expect(ui.byId('api-key')).toBeNull();
  });

  it('needs a fresh opt-in for each download and provides cancellation and demo fallback', () => {
    const ui = mount(SettingsComponent);
    ui.click('mode-browser');
    expect(ui.byId('download-model').disabled).toBe(true);
    expect(ui.studio.gpu.download).not.toHaveBeenCalled();
    ui.click('gpu-consent');
    expect(ui.studio.gpu.download).not.toHaveBeenCalled();
    ui.click('download-model');
    expect(ui.studio.gpu.download).toHaveBeenCalledOnce();
    expect(ui.root.querySelector('progress')?.value).toBe(0.25);
    ui.root.querySelector<HTMLButtonElement>('cs-browser-options button')!.click();
    ui.detect();
    expect(ui.studio.gpu.cancel).toHaveBeenCalledOnce();
    expect(ui.byId('download-model').disabled).toBe(true);
    ui.studio.gpu.supported.set(false);
    ui.detect();
    expect(ui.byId('download-model')).toBeNull();
    ui.click('mode-demo');
    expect(ui.studio.mode()).toBe('demo');
  });

  it('cancels a pending download when switching back to demo', () => {
    const ui = mount(WorkspaceComponent);
    ui.click('mode-browser');
    ui.click('gpu-consent');
    ui.click('download-model');
    ui.click('mode-demo');
    expect(ui.studio.gpu.cancel).toHaveBeenCalledOnce();
    expect(ui.studio.gpu.loading()).toBe(false);
    ui.click('mode-browser');
    expect(ui.byId('download-model').disabled).toBe(true);
  });

  it('clears unfinished key entries on blur and provider changes, then clears on submit and expiry', () => {
    const studio = mockStudio();
    studio.local.set(true);
    studio.mode.set('local');
    const ui = mount(SettingsComponent, studio);
    const field = ui.byId<HTMLInputElement>('api-key');
    expect(field.type).toBe('password');
    expect(field.closest('form')).toBeNull();
    expect(ui.byId('load-models').disabled).toBe(true);
    ui.set('api-key', 'example');
    field.dispatchEvent(new Event('blur'));
    expect(field.value).toBe('');
    ui.set('api-key', 'example');
    studio.provider.set('gemini');
    ui.detect();
    expect(field.value).toBe('');
    ui.set('api-key', 'example');
    ui.click('use-key');
    expect(field.value).toBe('');
    expect(studio.hasKey()).toBe(true);
    expect(ui.byId('api-key')).toBeNull();
    expect(studio.loadModels).not.toHaveBeenCalled();
    ui.click('load-models');
    expect(studio.loadModels).toHaveBeenCalledOnce();
    studio.hasKey.set(false);
    ui.detect();
    expect(ui.byId<HTMLInputElement>('api-key').value).toBe('');
    expect(ui.byId('load-models').disabled).toBe(true);
  });

  it('forgets a submitted key when leaving a cloud provider or local mode', () => {
    const studio = mockStudio();
    studio.local.set(true);
    studio.mode.set('local');
    const ui = mount(SettingsComponent, studio);
    ui.set('api-key', 'example');
    ui.click('use-key');
    ui.set('provider', 'ollama');
    expect(studio.hasKey()).toBe(false);
    expect(ui.byId('api-key')).toBeNull();
    expect(ui.byId('load-models').disabled).toBe(false);
    ui.set('provider', 'openai');
    ui.set('api-key', 'example');
    ui.click('use-key');
    ui.click('mode-demo');
    expect(studio.hasKey()).toBe(false);
    expect(ui.byId('api-key')).toBeNull();
  });

  it('discards an unfinished entry when the local settings view closes', () => {
    const studio = mockStudio();
    studio.local.set(true);
    studio.mode.set('local');
    const ui = mount(SettingsComponent, studio);
    const field = ui.byId<HTMLInputElement>('api-key');
    ui.set('api-key', 'example');
    ui.click('mode-demo');
    expect(field.value).toBe('');
    expect(studio.hasKey()).toBe(false);
    ui.click('mode-local');
    expect(ui.byId<HTMLInputElement>('api-key').value).toBe('');
  });
});
