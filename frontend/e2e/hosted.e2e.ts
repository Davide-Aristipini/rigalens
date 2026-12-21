import { readFile } from 'node:fs/promises';
import { expect, test as base, type Locator, type Page } from '@playwright/test';

// Install before the first navigation, including for popups. A blocked request
// fails the test even if the application catches the network error.
const test = base.extend<{ hostedOnly: void }>({
  hostedOnly: [async ({ context, baseURL }, use) => {
    const origin = new URL(baseURL!).origin;
    expect(origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    const blocked: string[] = [];
    const errors: Error[] = [];
    context.on('weberror', event => errors.push(event.error()));
    await context.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin && !/^\/api(?:\/|$)/.test(url.pathname)
          && ['GET', 'HEAD'].includes(request.method())) {
        return route.continue();
      }
      blocked.push(`${request.method()} ${request.resourceType()}`);
      return route.abort('blockedbyclient');
    });
    await context.routeWebSocket(/.*/, socket => {
      blocked.push('WebSocket');
      return socket.close();
    });
    await use();
    expect(blocked, 'Unexpected external, API or write requests').toEqual([]);
    expect(errors, 'Uncaught browser errors').toEqual([]);
  }, { auto: true }],
});

async function fitsViewport(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(page.viewportSize()!.width + 1);
}

async function checkView(page: Page) {
  await expect(page).toHaveTitle(/\S/);
  await expect(page.locator('html')).toHaveAttribute('lang', /^en\b/i);
  await expect(page.getByRole('main')).toBeVisible();
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveAccessibleName(/\S/);
  for (const role of ['button', 'link', 'textbox', 'combobox', 'switch', 'radio', 'checkbox', 'tab', 'img'] as const) {
    await expect(page.getByRole(role, { name: /^\s*$/ }), `Unnamed ${role}`).toHaveCount(0);
  }
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  await fitsViewport(page);
}

async function navigate(page: Page, route: 'dashboard' | 'workspace' | 'reports' | 'settings' | 'setup') {
  const main = page.getByRole('main');
  const previous = await main.innerText();
  const link = page.locator(`a[href$="#/${route}"]:visible`).first();
  if (!await link.isVisible()) {
    await page.getByRole('button', { name: /menu|navigation/i }).first().click();
  }
  await expect(link).toBeVisible();
  if (route === 'workspace') await link.press('Enter');
  else await link.click();
  await expect(page).toHaveURL(`/#/${route}`);
  await expect(main).not.toHaveText(previous, { useInnerText: true });
}

async function selectAnotherOption(select: Locator) {
  const other = select.locator('option:enabled:not(:checked):not([value=""])').first();
  const index = await other.evaluate(el => (el as HTMLOptionElement).index);
  await select.selectOption({ index });
}

test('navigate the hosted UI by keyboard and links; check accessible names and layout', async ({ page }) => {
  await page.goto('/');
  await checkView(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('body :focus')).toBeVisible();

  for (const route of ['dashboard', 'workspace', 'reports', 'settings', 'setup'] as const) {
    await navigate(page, route);
    await checkView(page);
  }
});

test('change the read-only sample and run a review after going offline', async ({ page, context }) => {
  await page.goto('/#/workspace');
  const editor = page.getByTestId('editor');
  const sample = page.getByTestId('sample').first();
  const report = page.getByTestId('report').first();
  const run = page.getByTestId('run');
  await expect(editor).toBeVisible();
  await expect(sample).toBeVisible();
  await expect(report).toContainText(/\S/);
  await expect(page.locator('[data-testid=editor]:read-write, [data-testid=editor] :read-write')).toHaveCount(0);
  const source = () => editor.evaluate(el => {
    const field = el.querySelector('textarea') ?? el;
    return field instanceof HTMLTextAreaElement ? field.value : field.textContent;
  });
  const initialCode = await source();
  const initialReport = await report.innerText();
  expect(initialCode).toMatch(/\S/);

  await context.setOffline(true);
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
  if (await sample.evaluate(el => el instanceof HTMLSelectElement)) {
    await selectAnotherOption(sample);
  } else {
    await page.getByTestId('sample').nth(1).click();
  }
  await expect.poll(source).not.toBe(initialCode);
  expect(await source()).toMatch(/\S/);
  await expect(report).not.toHaveText(initialReport, { useInnerText: true });
  await run.click();
  await expect(run).toBeEnabled();
  await expect(report).toBeVisible();
  await expect(report).toContainText(/\S/);
  await fitsViewport(page);
});

async function download(page: Page, format: 'pdf' | 'json') {
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 10_000 }),
    page.getByTestId(`export-${format}`).first().click(),
  ]);
  expect(['blob:', 'data:']).toContain(new URL(file.url()).protocol);
  expect(file.suggestedFilename()).toMatch(new RegExp(`\\.${format}$`, 'i'));
  expect(await file.failure()).toBeNull();
  return readFile(await file.path());
}

test('download the visible report as structured JSON and a complete PDF', async ({ page }) => {
  await page.goto('/#/workspace');
  const report = page.getByTestId('report').first();
  await expect(report).toBeVisible();
  const data = JSON.parse((await download(page, 'json')).toString('utf8').replace(/^\uFEFF/, ''));
  const text = expect.stringMatching(/\S/);
  expect(data).toMatchObject({
    id: text, created_at: text, provider: text, model: text, language: text,
    task: expect.stringMatching(/^(explain|document|refactor|review)$/),
    summary: text,
    suggestions: expect.arrayContaining([expect.objectContaining({
      title: text, detail: text, before: expect.any(String), after: expect.any(String),
    })]),
  });
  expect(Date.parse(data.created_at)).not.toBeNaN();
  expect(data).not.toHaveProperty('code');
  await expect(report).toContainText(data.summary);

  const pdf = await download(page, 'pdf');
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.subarray(-128).toString('ascii').trim()).toMatch(/%%EOF$/);
});

test('open a comparison of the populated demo results', async ({ page }) => {
  await page.goto('/#/reports');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const compare = page.getByTestId('compare').first();
  if (!await compare.isVisible()) await navigate(page, 'workspace');
  await expect(compare).toBeVisible();
  const view = page.locator('body');
  const initial = await view.innerText();
  if (await compare.evaluate(el => el instanceof HTMLSelectElement)) {
    await selectAnotherOption(compare);
  } else {
    await compare.click();
  }
  await expect(view).not.toHaveText(initial, { useInnerText: true });
  await fitsViewport(page);
});

test('switch to browser AI without a model download, then return to demo', async ({ page }) => {
  await page.goto('/#/workspace');
  await expect(page.getByTestId('editor')).toBeVisible();
  const browser = page.getByTestId('mode-browser');
  const inWorkspace = await browser.isVisible();
  if (!inWorkspace) await navigate(page, 'settings');
  const main = page.getByRole('main');
  const demo = await main.innerText();
  const local = page.getByTestId('mode-local');
  if (await local.isVisible()) await expect(local).toBeDisabled();
  await browser.click();
  await expect(main).not.toHaveText(demo, { useInnerText: true });
  await expect(main).toContainText(/WebGPU|download|model/i);
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  await fitsViewport(page);

  const browserView = await main.innerText();
  await page.getByTestId('mode-demo').click();
  await expect(main).not.toHaveText(browserView, { useInnerText: true });
  if (!inWorkspace) await navigate(page, 'workspace');
  await expect(page.getByTestId('sample').first()).toBeVisible();
  await expect(page.getByTestId('report').first()).toBeVisible();
});

test('change the default light theme and switch settings from English to Italian', async ({ page }) => {
  await page.goto('/#/settings');
  const settings = page.getByTestId('settings');
  await expect(settings).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', /^en\b/i);
  const control = (name: RegExp) => page.getByRole('button', { name })
    .or(page.getByRole('switch', { name })).or(page.getByRole('radio', { name })).first();
  const background = () => settings.evaluate(el => getComputedStyle(el).getPropertyValue('--bg'));
  const light = await background();
  expect(light.trim()).not.toBe('');
  await control(/dark|theme|appearance/i).click();
  await expect.poll(background).not.toBe(light);
  const english = await settings.innerText();
  await control(/italian|language|^it$/i).click();
  await expect(page.locator('html')).toHaveAttribute('lang', /^it\b/i);
  await expect(settings).not.toHaveText(english, { useInnerText: true });
  await fitsViewport(page);
});
