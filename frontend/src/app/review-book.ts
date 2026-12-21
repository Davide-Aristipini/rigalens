import { signal } from '@angular/core';
import type { Report } from './types';

/** Volatile reports belong to one execution mode, never a shared global list. */
export class ReviewBook {
  readonly all = signal<Report[]>([]);
  readonly active = signal<Report | null>(null);

  constructor(initial: Report[] = []) {
    this.all.set(initial);
    this.active.set(initial[0] ?? null);
  }

  add(result: Report) {
    this.active.set(result);
    this.all.update(items => [result, ...items.filter(r => r.id !== result.id)].slice(0, 100));
  }

  merge(saved: Report[]) {
    this.all.update(items => [...items, ...saved.filter(r => !items.some(c => c.id === r.id))].slice(0, 100));
  }

  clear() {
    this.all.set([]);
    this.active.set(null);
  }
}
