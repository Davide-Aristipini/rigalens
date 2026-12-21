// Run against a freshly started Compose stack. No credentials or model downloads.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../frontend/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const mode = process.argv[2];
assert.ok(['static', 'local'].includes(mode), 'Expected static or local');
const local = mode === 'local';
const origin = 'http://127.0.0.1:8080';
const probes = [
  'https://huggingface.co/mlc-ai/policy-check',
  'https://us.aws.cdn.hf.co/policy-check',
  'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/policy-check.wasm',
];
const browser = await chromium.launch({
  args: [
    '--no-proxy-server',
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ],
});

try {
  const context = await browser.newContext({ baseURL: origin, serviceWorkers: 'block' });
  let externalRequests = 0;
  await context.route('**/*', route => {
    const url = route.request().url();
    if (new URL(url).origin === origin) return route.continue();
    if (probes.includes(url)) return route.fulfill({
      headers: { 'Access-Control-Allow-Origin': origin },
      contentType: 'application/wasm',
      body: Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]),
    });
    externalRequests++;
    return route.abort();
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.policyViolations = 0;
    document.addEventListener('securitypolicyviolation', () => window.policyViolations++);
  });
  const root = await page.goto('/');
  assert.equal(root.status(), 200);
  await page.locator('cs-root main router-outlet').waitFor({ state: 'attached' });
  const headers = root.headers();
  assert.equal(headers['referrer-policy'], 'no-referrer');
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.equal(headers['cross-origin-resource-policy'], 'same-origin');
  assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.doesNotMatch(headers['content-security-policy'], /'unsafe-eval'/);
  assert.ok(await page.evaluate(() => crossOriginIsolated));

  // Only the intercepted fixtures above can satisfy these cross-origin requests.
  const workerReady = await page.evaluate(async urls => {
    const source = `onmessage = async ({data}) => {
      try {
        for (const url of data) {
          const response = await fetch(url, {credentials: 'omit'});
          await WebAssembly.compile(await response.arrayBuffer());
        }
        postMessage(true);
      } catch { postMessage(false); }
    };`;
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const worker = new Worker(url, { type: 'module' });
    try {
      return await new Promise(resolve => {
        worker.onmessage = event => resolve(event.data);
        worker.onerror = () => resolve(false);
        worker.postMessage(urls);
        setTimeout(() => resolve(false), 5000);
      });
    } finally {
      worker.terminate();
      URL.revokeObjectURL(url);
    }
  }, probes);
  assert.equal(workerReady, true);
  assert.equal(await page.evaluate(() => window.policyViolations), 0);
  assert.equal(externalRequests, 0);

  const api = context.request;
  const marker = await api.get('/local.json');
  assert.equal(marker.status(), 200);
  assert.equal(marker.headers()['cache-control'], 'no-store');
  assert.equal((await marker.json()).local, local);
  const health = await api.get('/api/health');
  assert.equal(health.status(), local ? 200 : 404);
  assert.equal(health.headers()['cache-control'], 'no-store');
  assert.equal(health.headers()['access-control-allow-origin'], undefined);
  if (local) {
    const rebound = await api.get('/local.json', { headers: { Host: 'invalid.example' } });
    assert.equal(rebound.status(), 403);
    const data = {
      id: 'check', created_at: '2026-01-01T00:00:00Z', provider: 'ollama',
      model: 'fixture', language: 'text', task: 'review', summary: 'Test', suggestions: [],
    };
    const send = headers => api.post('/api/export/json', { headers, data });
    const client = { 'X-Review-Client': 'local' };
    assert.equal((await send({ Origin: origin })).status(), 403);
    assert.equal((await send({ ...client, Origin: 'https://invalid.example' })).status(), 403);
    const exported = await send({ ...client, Origin: origin });
    assert.equal(exported.status(), 200);
    assert.equal((await exported.json()).id, data.id);
  }
} finally {
  await browser.close();
}
