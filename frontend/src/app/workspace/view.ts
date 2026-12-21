import type { Studio } from '../studio';

export function providerName(s: Studio, id: string): string {
  switch (id) {
    case 'openai': return 'OpenAI';
    case 'gemini': return 'Google Gemini';
    case 'anthropic': return 'Anthropic';
    case 'ollama': return 'Ollama';
    case 'lmstudio': return 'LM Studio';
    case 'compatible': return s.t('OpenAI-compatible', 'Compatibile con OpenAI');
    case 'demo': return 'Demo';
    case 'browser': return 'WebGPU';
    default: return id;
  }
}

export function taskName(s: Studio, task: string): string {
  switch (task) {
    case 'explain': return s.t('Explanation', 'Spiegazione');
    case 'document': return s.t('Documentation', 'Documentazione');
    case 'refactor': return 'Refactoring';
    case 'review': return s.t('Code review', 'Revisione');
    default: return task;
  }
}

export function configured(s: Studio): boolean {
  switch (s.mode()) {
    case 'demo': return true;
    case 'browser': return s.gpu.ready();
    case 'local': return s.local() && s.providers().includes(s.provider()) && !!s.model()
      && (!s.cloud() || s.hasKey());
    default: return false;
  }
}

const dates = {
  en: new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }),
  it: new Intl.DateTimeFormat('it', { dateStyle: 'medium', timeStyle: 'short' }),
};

export function reportDate(iso: string, locale: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : dates[locale === 'it' ? 'it' : 'en'].format(date);
}
