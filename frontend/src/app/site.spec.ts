import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlSerializer, withHashLocation } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrowserAI } from './browser-ai';
import { Companion } from './companion';
import { demoReport, samples } from './demo';
import { Landing } from './landing';
import { Shell } from './shell';
import { SiteUrlSerializer } from './site';
import { Studio } from './studio';
import { WorkspaceComponent } from './workspace/workspace';

describe('static site handoff', () => {
  const serializer = new SiteUrlSerializer();
  const marker = document.createElement('meta');
  const originalUrl = location.href;
  const originalLang = document.documentElement.lang;

  beforeEach(() => {
    marker.name = 'review-site';
    marker.content = '../';
    document.head.append(marker);
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ local: true, providers: ['openai'] })));
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    marker.remove();
    history.replaceState(null, '', originalUrl);
    document.documentElement.lang = originalLang;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(['total', 'average', 'sort'])('opens the bundled %s report in Italian', id => {
    history.replaceState(null, '', `#/workspace?lang=it&sample=${id}&code=ignored`);
    const s = TestBed.inject(Studio);
    const prepared = samples.map(item => demoReport(item, (_, it) => it));
    expect(document.documentElement.lang).toBe('it');
    expect(s.code()).toBe(samples.find(item => item.id === id)!.code);
    expect(s.reports()).toEqual(prepared);
    expect(s.report()).toEqual(prepared.find(item => item.id === `demo-${id}`));
  });

  it('only checks WebGPU and never contacts the local server, even on loopback', async () => {
    history.replaceState(null, '', '#/workspace?lang=it&mode=browser&download=true&consent=true');
    const check = vi.spyOn(BrowserAI.prototype, 'check').mockResolvedValue(undefined);
    const download = vi.spyOn(BrowserAI.prototype, 'download').mockImplementation(() => {});
    const s = TestBed.inject(Studio);
    expect(await new Companion().connect()).toBe(false);
    s.setMode('local');
    expect(s.mode()).toBe('browser');
    expect(s.providers()).toEqual([]);
    expect(s.local()).toBe(false);
    expect(s.cloud()).toBe(false);
    expect(s.hasKey()).toBe(false);
    expect(check).toHaveBeenCalledOnce();
    expect(download).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['/workspace?lang=en&mode=demo&sample=sort', '/workspace?lang=en&mode=demo&sample=sort'],
    ['/workspace?mode=local&lang=fr&sample=other&key=ignored&next=ignored', '/workspace'],
    ['/workspace?sample=sort&sample=total&mode=browser&mode=demo', '/workspace'],
    ['/reports?lang=it&sample=average&mode=browser', '/reports?lang=it'],
    ['/setup?lang=en#ignored', '/setup?lang=en'],
    ['/workspace;code=ignored?lang=it', '/'],
  ])('filters the router state for %s', (url, expected) => {
    expect(serializer.serialize(serializer.parse(url))).toBe(expected);
  });

  it('ignores the handoff without the exact site marker', () => {
    marker.content = '../it/';
    history.replaceState(null, '', '#/workspace?lang=it&sample=average&mode=browser');
    const connect = vi.spyOn(Companion.prototype, 'connect').mockResolvedValue(false);
    const s = TestBed.inject(Studio);
    expect(s.site).toBe(false);
    expect(s.locale()).toBe('en');
    expect(s.sampleId()).toBe('total');
    expect(s.mode()).toBe('demo');
    expect(connect).toHaveBeenCalledOnce();
  });

  it('matches only the active path and updates both site links with the locale', async () => {
    const url = '/workspace?lang=it&sample=average';
    history.replaceState(null, '', `#${url}`);
    TestBed.configureTestingModule({ providers: [
      provideRouter([
        { path: '', component: Landing },
        { path: 'workspace', component: WorkspaceComponent },
      ], withHashLocation()),
      { provide: UrlSerializer, useValue: serializer },
    ] });
    const view = TestBed.createComponent(Shell);
    const root: HTMLElement = view.nativeElement;
    const router = TestBed.inject(Router);
    view.detectChanges();
    await router.navigateByUrl(url, { replaceUrl: true });
    await view.whenStable();
    expect(root.querySelectorAll('nav a.current')).toHaveLength(1);
    expect(root.querySelector('nav a.current')?.textContent).toContain('Area di lavoro');
    await router.navigateByUrl('/', { replaceUrl: true });
    view.detectChanges();
    expect(root.querySelector('.brand')?.textContent?.trim()).toBe('RigaLens');
    expect(root.querySelector('.brand')?.getAttribute('href')).toBe('../it/');
    expect(root.querySelector('.guides')?.getAttribute('href')).toBe('../it/guide/');
    view.componentInstance.s.toggleLocale();
    view.detectChanges();
    expect(root.querySelector('.brand')?.getAttribute('href')).toBe('../');
    expect(root.querySelector('.guides')?.getAttribute('href')).toBe('../guides/');
  });
});
