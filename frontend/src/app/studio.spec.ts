import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserAI } from './browser-ai';
import { Companion } from './companion';
import { Studio } from './studio';
import { makePdf } from './export';
import { PDFDocument } from 'pdf-lib';

afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('offline studio', () => {
  it('uses prepared reviews with no model or key', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({local:false}));
    vi.stubGlobal('fetch', fetch);
    const s = TestBed.inject(Studio);
    const count = fetch.mock.calls.length;
    for (const sample of s.samples) {
      s.selectSample(sample.id);
      await s.run();
      expect(s.report()?.provider).toBe('demo');
      expect(s.report()?.suggestions[0].before).toBeTruthy();
    }
    expect(fetch).toHaveBeenCalledTimes(count);
    s.setMode('local');
    expect(s.mode()).toBe('demo');
    const en = s.report()?.summary;
    s.toggleLocale();
    expect(s.report()?.summary).not.toBe(en);
    await s.clearReports();
    expect(s.reports()).toEqual([]);
    await s.run();
    expect(s.reports()).toHaveLength(1);
  });

  it('exports a readable paginated PDF without a server', async () => {
    const s = TestBed.inject(Studio);
    const report = { ...s.reports()[0], summary: 'Caffè ☕\n'.repeat(65) };
    const pdf = await PDFDocument.load(await makePdf(report), { updateMetadata: false });
    expect(pdf.getTitle()).toBe(`RigaLens · ${report.language}`);
    expect(pdf.getProducer()).toBe('RigaLens');
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});

describe('temporary credentials', () => {
  const synthetic = ['unit', 'test', 'only'].join('-');
  function local() {
    const client = new Companion();
    client.local.set(true);
    client.provider.set('openai');
    return client;
  }
  it('drops the reference on demand and after ten minutes', () => {
    vi.useFakeTimers();
    const client = local();
    client.retain(synthetic);
    expect(client.hasKey()).toBe(true);
    expect(JSON.stringify(client)).not.toContain(synthetic);
    client.erase();
    expect(client.hasKey()).toBe(false);
    client.retain(synthetic);
    vi.advanceTimersByTime(600_001);
    expect(client.hasKey()).toBe(false);
  });
  it('rejects cloud keys when hosted and for local model endpoints', () => {
    const client = new Companion();
    client.provider.set('gemini');
    client.retain(synthetic);
    expect(client.hasKey()).toBe(false);
    client.local.set(true);
    client.provider.set('ollama');
    client.retain(synthetic);
    expect(client.hasKey()).toBe(false);
  });
  it('uses only same-origin headers, never history, and refuses calls after expiry', async () => {
    const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json([])));
    vi.stubGlobal('fetch', fetch);
    const client = local();
    client.retain(synthetic);
    const {signal} = new AbortController();
    await client.call('models', signal, {provider:'openai'});
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/models');
    expect(init).toMatchObject({redirect:'error', credentials:'omit', cache:'no-store', mode:'same-origin'});
    expect(init.body.includes(synthetic)).toBe(false);
    expect(init.headers['X-Provider-Key'] === synthetic).toBe(true);
    await client.history(signal);
    expect(Object.hasOwn(fetch.mock.calls[1][1].headers, 'X-Provider-Key')).toBe(false);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 600_001);
    await expect(client.call('models', signal, {provider:'openai'})).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('browser inference', () => {
  it('does not fetch a model on unsupported devices', async () => {
    vi.stubGlobal('isSecureContext', false);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const gpu = new BrowserAI(en => en);
    await gpu.check();
    gpu.download();
    expect(gpu.supported()).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('needs opt-in, propagates progress and terminates the worker on cancellation', async () => {
    vi.stubGlobal('isSecureContext', true);
    const post = vi.fn(), stop = vi.fn();
    let notify!: (data: unknown) => void;
    vi.stubGlobal('Worker', class {
      postMessage = post;
      terminate = stop;
      set onmessage(handler: (event: unknown)=>void) { notify = data => handler({data}); }
    });
    vi.stubGlobal('navigator', {gpu:{requestAdapter: async () => ({limits:{maxBufferSize:2**28,maxStorageBufferBindingSize:2**28}})}});
    const gpu = new BrowserAI(en => en);
    await gpu.check();
    expect(post).not.toHaveBeenCalled();
    gpu.download();
    expect(post).toHaveBeenCalledTimes(1);
    notify({type:'progress', value:0.6});
    expect(gpu.progress()).toBe(0.6);
    gpu.cancel();
    notify({type:'ready'});
    expect(gpu.ready()).toBe(false);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
