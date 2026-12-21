import { expect, test } from '@playwright/test';

test('choose a sample, see its change and open the same review', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Example file').selectOption({ label: 'metrics.py' });
  await page.getByRole('button', { name: 'Show suggested change' }).click();
  await expect(page.locator('pre.add')).toContainText('ValueError');
  await page.getByRole('link', { name: 'Try the sandbox' }).click();
  await expect(page.getByTestId('report').first()).toContainText('missing observations');
  await expect(page.getByTestId('editor').first()).toBeVisible();
});

test('Italian navigation, changes and local instructions fit narrow windows', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to Italian' }).click();
  for (const route of ['/', '/dashboard', '/workspace', '/reports', '/settings', '/setup']) {
    // Click through the application: a full reload resets the in-memory locale.
    if (route !== '/') {
      await page.locator(`header a[href$="#${route}"]`).first().click();
      await expect(page).toHaveURL(`/#${route}`);
    }
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'it');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  }
});

test('dashboard uses the prepared reports and opens the selected result', async ({page}) => {
  await page.goto('/#/dashboard');
  await expect(page.locator('.summary strong')).toHaveText(['3', '4', '3']);
  await page.locator('.activity a').filter({ hasText: 'metrics.py' }).click();
  await expect(page.getByTestId('report')).toContainText('missing observations');
});
