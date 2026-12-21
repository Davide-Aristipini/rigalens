import { expect, test } from '@playwright/test';

test('a WebGPU capability check never starts a download; cancellation closes the worker', async ({ context, page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const workers: string[] = [];
  let blocked = 0;
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });

  // Simulate the hardware check. Hold the worker script so that even a browser
  // with real WebGPU cannot request model bytes while this test is running.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', {
      value: { requestAdapter: async () => ({limits:{maxBufferSize:2 ** 28,maxStorageBufferBindingSize:2 ** 28}}) },
      configurable: true,
    });
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/api/')) {
      blocked++;
      return route.abort();
    }
    if (/\/worker-[a-zA-Z0-9_-]+\.js$/.test(url.pathname)) {
      workers.push(url.pathname);
      await held;
      return route.abort().catch(() => undefined);
    }
    return route.continue();
  });
  try {
    await page.goto('/#/workspace');
    await page.getByTestId('mode-browser').click();
    const consent = page.getByTestId('gpu-consent');
    const button = page.getByTestId('download-model');
    await expect(button).toBeDisabled();
    await consent.check();
    expect(workers).toHaveLength(0);
    await button.click();
    await expect(page.getByRole('progressbar')).toBeVisible();
    await expect.poll(() => workers.length).toBe(1);
    await page.getByRole('button', {name:'Cancel download'}).click();
    await expect(consent).not.toBeChecked();
    await expect(button).toBeDisabled();
    await page.getByTestId('mode-demo').click();
    await expect(page.getByTestId('report')).toBeVisible();
    expect(blocked).toBe(0);
  } finally { release(); }
});
