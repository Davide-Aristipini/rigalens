export type Mode = 'demo' | 'browser' | 'local';
export type Task = 'explain' | 'document' | 'refactor' | 'review';
export type Locale = 'en' | 'it';
export const codeLimit = (mode: Mode) => mode === 'browser' ? 2400 : 12000;
export type Translator = (en: string, it: string) => string;
export interface Suggestion { title: string; detail: string; before: string; after: string }
export interface Report {
  id: string;
  created_at: string;
  provider: string;
  model: string;
  language: string;
  task: string;
  summary: string;
  suggestions: Suggestion[];
}
export interface Sample {
  id: string;
  name: string;
  language: string;
  code: string;
}
