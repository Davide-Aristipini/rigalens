import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Landing } from './landing';

describe('overview', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('switches synthetic files, displays a change, and opens the same sample', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({local:false})));
    TestBed.configureTestingModule({providers:[provideRouter([])]});
    const view = TestBed.createComponent(Landing);
    view.detectChanges();
    const el: HTMLElement = view.nativeElement;
    const select = el.querySelector('select')!;
    expect(el.querySelector('h2')?.textContent).toContain('Validate');
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    view.detectChanges();
    expect(el.querySelector('h2')?.textContent).toContain('empty list');
    el.querySelector('button')!.click();
    view.detectChanges();
    expect(el.querySelector('pre.add')?.textContent).toContain('ValueError');
    view.componentInstance.open('demo');
    await view.whenStable();
    expect(view.componentInstance.s.report()?.language).toBe('Python');
  });
});
