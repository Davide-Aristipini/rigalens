import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { pages } from './catalog.mjs';
import { sitemap } from './seo.mjs';
import { documentFor, missingPage } from './render.mjs';

const { values } = parseArgs({options: { public: {type: 'boolean'}, url: {type:'string'} }});
const live = Boolean(values.public);
const target = live ? 'dist/site-public' : 'dist/site';
const app = 'dist/rigalens/browser';

function siteUrl(value) {
  const url = URL.parse(value ?? (live ? '' : 'http://127.0.0.1:4180/rigalens/'));
  const local = url && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if (!url || url.username || url.password || /[?#]/.test(url.href)
    || !/^\/(?:[a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]*$/.test(url.pathname)
    || (live ? url.protocol !== 'https:' || local || url.port || !url.hostname.includes('.')
      : !local || url.protocol !== 'http:')) {
    throw new Error('Use an absolute HTTPS site URL for production or a loopback URL for preview.');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url;
}

const base = siteUrl(values.url);
const publicPath = base.pathname;
const dist = name => join(target, name);

// Copy the necessary browser output only. Fail if new artifact types appear.
async function copyApp(folder = '') {
  const allowed = /^(?:index\.html|local\.json|mark\.svg|third-party-notices\.txt|(?:main|styles|worker|chunk)-[\w-]+\.(?:css|js)|media\/[\w-]+\.woff2)$/;
  for (const item of await readdir(join(app, folder), {withFileTypes: true})) {
    const file = folder + item.name;
    if (item.isDirectory() && file === 'media') {
      await copyApp('media/');
      continue;
    }
    if (!item.isFile() || !allowed.test(file)) throw new Error('Unexpected Angular artifact');
    if (file !== 'index.html') await copyFile(join(app, file), dist(`app/${file}`));
  }
}

const angular = await readFile(`${app}/index.html`, 'utf8');
const marker = JSON.parse(await readFile(`${app}/local.json`, 'utf8'));
if (marker.local !== false || Object.keys(marker).length !== 1 || !angular.includes('noindex, nofollow')
    || !angular.includes('<base href="./">') || /review-site/.test(angular)) {
  throw new Error('Expected the unmodified static Angular build with local features disabled');
}
await rm(target, {recursive:true, force:true});
await mkdir(dist('app/media'), {recursive:true});
await mkdir(dist('assets'), {recursive:true});
await copyApp();
const files = await readdir(dist('app/media'));
const font = name => {
  const match = files.find(item => item.startsWith(`${name}-latin-wght-normal-`) && item.endsWith('.woff2'));
  if (!match) throw new Error('Required local font is missing');
  return `${publicPath}app/media/${match}`;
};
const fonts = {inter: font('inter'), mono: font('jetbrains-mono')};
const settings = {base, publicPath, fonts, live};
const css = (await readFile('site/site.css', 'utf8'))
  .replaceAll('__FONT_INTER__', fonts.inter).replaceAll('__FONT_MONO__', fonts.mono);

await Promise.all([
  writeFile(dist('app/index.html'), angular.replace('</head>', '<meta name="review-site" content="../"></head>')),
  writeFile(dist('local.json'), '{"local":false}\n'),
  writeFile(dist('assets/site.css'), css),
  copyFile('site/controls.js', dist('assets/controls.js')),
  copyFile('../LICENSE', dist('license.txt')),
  copyFile('../NOTICE', dist('notice.txt')),
  copyFile('../docs/images/social-preview.png', dist('assets/social-en.png')),
  copyFile('../docs/images/social-preview-it.png', dist('assets/social-it.png')),
  writeFile(dist('sitemap.xml'), sitemap(base)),
  writeFile(dist('robots.txt'), `User-agent: *\n${live ? `Allow: /\nSitemap: ${base.href}sitemap.xml` : 'Disallow: /'}\n`),
  writeFile(dist('404.html'), missingPage(settings)),
]);
for (const entry of pages) {
  const file = dist(`${entry.path}index.html`);
  await mkdir(dirname(file), {recursive: true});
  await writeFile(file, documentFor(settings, entry));
}
console.log(`Built ${pages.length} bilingual content pages, a 404 and the static sandbox (${live ? 'public artifact' : 'noindex preview'}).`);
