import { expect, test as base, type Page } from '@playwright/test';

type Capture = {
  models: number;
  reviews: number;
  historyReads: number;
  historyDeletes: number;
  rejected: number;
};

const test = base.extend<{ requests: Capture }>({
  requests: async ({ context, baseURL }, use) => {
    const calls: Capture = {models: 0, reviews: 0, historyReads: 0, historyDeletes: 0, rejected: 0};
    const origin = new URL(baseURL!).origin;
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const headers = request.headers();
      const keySent = !!headers['x-provider-key'];
      const providerRequest = ['/api/models', '/api/review'].includes(url.pathname);
      if (url.origin !== origin || url.search || (keySent && !providerRequest)
          || headers['cookie'] || headers['authorization']) {
        calls.rejected++;
        return route.abort();
      }
      if (url.pathname === '/local.json') return route.fulfill({ json: {local:true} });
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (url.pathname === '/api/config') {
        return route.fulfill({json: { history: true, providers: ['openai', 'gemini', 'ollama'] }});
      }
      if (url.pathname === '/api/history') {
        if (request.method() === 'GET') {
          calls.historyReads++;
          return route.fulfill({json:[]});
        }
        if (request.method() === 'DELETE') {
          calls.historyDeletes++;
          return route.fulfill({status:204});
        }
      }
      if (!providerRequest || request.method() !== 'POST' || headers['x-review-client'] !== 'local') {
        calls.rejected++;
        return route.abort();
      }
      const body = request.postDataJSON();
      if (keySent !== (body.provider === 'openai') || (request.postData() ?? '').includes('fixture-only')) {
        calls.rejected++;
        return route.abort();
      }
      if (url.pathname === '/api/models') {
        calls.models++;
        if (Object.keys(body).join(',') !== 'provider') calls.rejected++;
        return route.fulfill({json:{models:['synthetic-model']}});
      }
      calls.reviews++;
      return route.fulfill({
        headers: {'X-History-Saved':'false'},
        json: {
          id:'local-result', created_at:'2026-01-01T10:00:00Z', provider:body.provider, model:body.model,
          language:body.language, task:body.task, summary:'Synthetic review received.', suggestions:[],
        },
      });
    });
    await use(calls);
    expect(calls.rejected).toBe(0);
  },
});

async function localSettings(page: Page) {
  await page.goto('/#/settings');
  await page.getByTestId('mode-local').click();
  await page.getByTestId('provider').selectOption('openai');
  const field = page.getByTestId('api-key');
  await expect(field).toHaveAttribute('type','password');
  await field.fill('fixture-only');
  await field.press('Enter');
  await expect(field).toHaveCount(0);
}

test('key route is explicit and page-only; no silent model choice or storage', async ({page, requests}) => {
  await localSettings(page);
  expect(requests.models).toBe(0);
  await page.getByTestId('load-models').click();
  await expect(page.getByTestId('model')).toBeEnabled();
  expect(requests.models).toBe(1);
  await expect(page.getByTestId('model')).toHaveValue('');
  await page.getByTestId('model').selectOption('synthetic-model');
  await page.getByRole('link',{name:'Open workspace'}).click();
  await page.getByTestId('editor').fill('const answer = 42;');
  await page.getByTestId('run').click();
  await expect(page.getByTestId('report')).toContainText('Synthetic review received.');
  await expect(page.getByRole('alert')).toContainText('Saving failed');
  expect(requests.reviews).toBe(1);
  expect(await page.evaluate(async () => ({
    local: localStorage.length, session: sessionStorage.length, cookies: !!document.cookie,
    indexed: (await indexedDB.databases()).length,
    rendered: document.body.textContent?.includes('fixture-only') ?? false,
  }))).toEqual({local:0,session:0,cookies:false,indexed:0,rendered:false});
  await page.locator('nav a[href$="#/settings"]').click();
  await page.getByTestId('forget-key').click();
  await expect(page.getByTestId('api-key')).toHaveValue('');
  await expect(page.getByTestId('load-models')).toBeDisabled();
});

test('expiry and provider change both require a fresh key', async ({page,requests}) => {
  await page.clock.install();
  await localSettings(page);
  await page.clock.fastForward(601_000);
  await expect(page.getByTestId('api-key')).toHaveValue('');
  await page.getByTestId('api-key').fill('fixture-only');
  await page.getByTestId('use-key').click();
  await expect(page.getByTestId('forget-key')).toBeVisible();
  await page.getByTestId('provider').selectOption('gemini');
  await expect(page.getByTestId('api-key')).toHaveValue('');
  await expect(page.getByTestId('load-models')).toBeDisabled();
  expect(requests.models).toBe(0);
});

test('demo and browser modes do not load, expose or delete disk history', async ({page,requests}) => {
  await page.goto('/#/workspace');
  await expect(page.getByTestId('mode-local')).toBeVisible();
  expect(requests.historyReads).toBe(0);
  await page.getByTestId('mode-browser').click();
  await expect(page.getByTestId('editor')).toHaveAttribute('maxlength', '2400');
  await page.getByTestId('editor').fill('const onlyInBrowser = true;');
  await page.getByTestId('mode-local').click();
  await expect.poll(() => requests.historyReads).toBe(1);
  await expect(page.getByTestId('editor')).not.toHaveValue(/onlyInBrowser/);
  await page.getByTestId('mode-demo').click();
  await page.locator('nav a[href$="#/reports"]').click();
  await expect(page.getByTestId('report-item')).toHaveCount(3);
  await expect(page.getByTestId('clear-reports')).toHaveCount(0);
  expect(requests.historyDeletes).toBe(0);
});
