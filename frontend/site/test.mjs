import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { preview } from './serve.mjs';
import { pages, page as entry, other } from './catalog.mjs';
import { parseArgs } from 'node:util';

const {values} = parseArgs({options:{public:{type:'boolean'},url:{type:'string'}}});
const prefix = values.url ? new URL(values.url).pathname.replace(/\/?$/, '/') : '/rigalens/';
const { base, server } = await preview({port:0, live:Boolean(values.public),prefix});
const browser = await chromium.launch({args:['--disable-background-networking']});
const blocked = [];
const errors = [];
let checked = 0;

async function open(width, js, theme) {
  const context = await browser.newContext({
    viewport:{width,height:900}, colorScheme:theme, javaScriptEnabled:js,
    serviceWorkers:'block', reducedMotion:'reduce',
  });
  context.on('weberror', () => errors.push('uncaught error'));
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== new URL(base).origin || !url.pathname.startsWith(prefix)
      || url.pathname.includes('/api/') || url.pathname.includes('/worker-') || request.method() !== 'GET') {
      blocked.push(request.resourceType());
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('404')) errors.push('console error');
  });
  return {context,page};
}

async function checkPages(width, js, theme) {
  const {context,page} = await open(width, js, theme);
  try {
    for (const p of pages) {
      const response = await page.goto(base + p.path);
      assert.equal(response.status(),200);
      const name = `${p.lang}:${p.id}, ${width}px`;
      assert.equal(await page.title(),p.title,name);
      assert.equal(await page.locator('html').getAttribute('lang'),p.lang,name);
      assert.ok(await page.getByRole('heading', {level:1}).isVisible(),name);
      assert.equal(new URL(await page.locator('.language').getAttribute('href'),base).href,
        base + entry(other(p.lang),p.id).path,name);
      const stats = await page.evaluate(async () => {
        await document.fonts.ready;
        return {
          flows:document.documentElement.scrollWidth <= innerWidth+1,
          text:document.querySelector('main').innerText.trim().length,
          hasKeyField:!!document.querySelector('input[type=password]'),
          loadedApplication:performance.getEntriesByType('resource').some(r => /\/app\/(?:main-|worker-)/.test(r.name)),
        };
      });
      assert.ok(stats.flows, `Horizontal overflow on ${name}`);
      assert.ok(stats.text > 200 && !stats.hasKeyField && !stats.loadedApplication,name);
      checked++;
    }
  } finally { await context.close(); }
}

async function handoff() {
  const {context,page} = await open(1280,true,'light');
  try {
    await page.goto(base);
    const theme = page.locator('.theme');
    await theme.click();
    assert.equal(await theme.getAttribute('aria-pressed'),'true');
    const tabs = page.getByRole('tab');
    await tabs.first().press('ArrowRight');
    assert.equal(await tabs.nth(1).getAttribute('aria-selected'),'true');
    await page.locator('.launch').click();
    await page.getByTestId('editor').waitFor();
    assert.equal(await page.getByTestId('sample').inputValue(),'average');
    assert.equal(await page.getByTestId('mode-local').count(),0);
    await page.locator('header .brand').click();
    await page.waitForURL(base);
    await page.locator('.language').click();
    await page.waitForURL(base+'it/');
    await page.locator('.lead a.button:not(.primary)').click();
    await page.waitForURL(base+entry('it','install').path);
    assert.ok((await page.locator('article').innerText()).includes('docker compose up -d'));
    await page.locator('.language').click();
    await page.waitForURL(base+entry('en','install').path);
    for (const lang of ['en','it']) {
      for (const name of ['total','average','sort','use','reports','webgpu','install']) {
        const content = entry(lang,name);
        await page.goto(base + content.path);
        await page.locator('.toc .button').click();
        await page.locator('main h1').waitFor();
        assert.equal(await page.locator('html').getAttribute('lang'),lang);
        assert.equal(await page.locator('input[type=password],[data-testid=mode-local]').count(),0);
        if (content.sample) assert.equal(await page.getByTestId('sample').inputValue(),name);
        if (name === 'webgpu') assert.equal(await page.getByTestId('mode-browser').getAttribute('aria-pressed'),'true');
        await page.locator('header .brand').click();
        await page.waitForURL(base + entry(lang,'home').path);
      }
    }
    const response = await page.goto(base+'not-a-real-page/');
    assert.equal(response.status(),404);
    assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
    await page.locator('a[lang=it]').click();
    await page.waitForURL(base+'it/');
  } finally { await context.close(); }
}

try {
  await Promise.all([
    checkPages(320,false,'light'), checkPages(390,true,'dark'),
    checkPages(768,true,'light'), checkPages(1440,true,'light'),
  ]);
  await handoff();
  assert.deepEqual(blocked,[], 'Unexpected third-party, API, model or write requests');
  assert.deepEqual(errors,[], 'Browser errors');
  console.log(`Site passed ${checked} content renders, 14 app entry routes, keyboard, locale, privacy and 404 checks.`);
} finally {
  await browser.close();
  server.close();
}
