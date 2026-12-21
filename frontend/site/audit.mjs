import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { JSDOM, VirtualConsole } from 'jsdom';

const locales = ['en', 'it', 'x-default'];
const sitemapNS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const htmlNS = 'http://www.w3.org/1999/xhtml';
const clean = value => value?.replace(/\s+/g, ' ').trim() ?? '';
const attr = (node, name) => node?.getAttribute(name)?.trim() ?? '';
const all = (node, selector) => [...node.querySelectorAll(selector)];

// Diagnostics contain only fixed labels and numeric positions, never file contents,
// user-provided URLs, parser exceptions or local filesystem paths.
let errors = 0;
let context = 'options';
function check(ok, message) {
  if (!ok && ++errors <= 80) console.error(`[${context}] ${message}`);
  return Boolean(ok);
}

function options() {
  const { values } = parseArgs({
    options: { public: { type: 'boolean' }, url: { type: 'string' } },
  });
  const live = Boolean(values.public);
  if (live && !values.url) throw new Error();
  const base = new URL(values.url ?? 'http://127.0.0.1:4180/rigalens/');
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
  if (base.username || base.password || /[?#]/.test(base.href) ||
      (live ? base.protocol !== 'https:' || loopback :
        !loopback || !['http:', 'https:'].includes(base.protocol))) throw new Error();
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return { live, base, root: join('dist', live ? 'site-public' : 'site') };
}

function audit({ live, base, root }) {
  context = 'build';
  if (!lstatSync('dist').isDirectory() || !lstatSync(root).isDirectory()) throw new Error();
  const virtualConsole = new VirtualConsole();
  // Only entries in this inventory may be read. URL text never becomes a disk path.
  const files = new Map();
  function inventory(dir, prefix = '') {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      const key = prefix + entry.name;
      if (entry.isDirectory()) inventory(path, `${key}/`);
      else if (entry.isFile()) files.set(key, path);
      else check(false, 'Unsupported entry or symbolic link');
    }
  }
  inventory(root);
  const read = key => readFileSync(files.get(key), 'utf8');
  for (const key of ['local.json', 'app/local.json']) {
    context = key;
    const config = JSON.parse(read(key));
    check(config?.local === false && Object.keys(config).length === 1, 'Expected only local: false');
  }

  context = 'page inventory';
  const pages = new Map();
  function add(route, lang, kind) {
    const file = `${route}index.html`;
    if (check(files.has(file), `Missing ${lang} ${kind} page`)) {
      pages.set(file, { file, lang, kind, url: new URL(route, base).href, links: new Set() });
    }
  }
  for (const [prefix, lang, guides, examples] of [
    ['', 'en', 'guides/', 'examples/'], ['it/', 'it', 'guide/', 'esempi/'],
  ]) {
    add(prefix, lang, 'home');
    add(`${prefix}privacy/`, lang, 'privacy');
    for (const [section, kind, count] of [[guides, 'guide', 6], [examples, 'example', 3]]) {
      const start = prefix + section;
      add(start, lang, `${kind} index`);
      const children = [...files.keys()].filter(key => key.startsWith(start) &&
        /^[a-z0-9]+(?:-[a-z0-9]+)*\/index\.html$/.test(key.slice(start.length)));
      check(children.length === count, `Expected ${count} ${lang} ${kind} pages`);
      for (const key of children) add(key.slice(0, -'index.html'.length), lang, kind);
    }
  }
  const byURL = new Map([...pages.values()].map(page => [page.url, page]));
  const documents = new Map();
  for (const key of files.keys()) {
    if (!/\.html?$/i.test(key)) continue;
    if (!check(pages.has(key) || key === '404.html' || key === 'app/index.html',
      'Unexpected HTML file')) continue;
    context = `HTML ${documents.size + 1}`;
    const url = pages.get(key)?.url ?? new URL(key.replace(/index\.html$/, ''), base).href;
    // Default jsdom settings disable script execution and subresource fetching.
    const { document } = new JSDOM(read(key), { url, virtualConsole }).window;
    documents.set(key, document);
  }
  for (const key of ['404.html', 'app/index.html']) check(documents.has(key), `Missing ${key}`);

  function target(url) {
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname) ||
        url.username || url.password) return;
    const key = decodeURIComponent(url.pathname.slice(base.pathname.length));
    const file = key.endsWith('/') || !key ? `${key}index.html` : key;
    return files.has(file) ? file : undefined;
  }
  function resource(raw, from, type = 'resource') {
    if (/^data:(?:image|font)\/|^data:application\/(?:font-|x-font-)/i.test(raw)) return;
    const url = URL.parse(raw, from);
    check(raw && url && target(url), `Missing or non-local ${type}`);
  }
  function css(text, from) {
    const refs = /(?:url\(\s*|@import\s+)(?:"([^"]*)"|'([^']*)'|([^'")\s;]+))/gi;
    for (const [, a, b, c] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(refs)) {
      const raw = a ?? b ?? c;
      if (!raw.startsWith('#')) resource(raw, from, 'CSS asset');
    }
  }
  function assets(doc) {
    const from = doc.baseURI;
    for (const node of all(doc, '[src], [poster], object[data], svg [href], svg [xlink\\:href]')) {
      for (const name of ['src', 'poster', 'data', 'href', 'xlink:href']) {
        if (node.hasAttribute(name)) resource(attr(node, name), from);
      }
    }
    for (const link of all(doc, 'link[href]')) {
      if (!link.relList.contains('canonical') && !link.relList.contains('alternate')) {
        resource(attr(link, 'href'), from, 'linked asset');
      }
    }
    for (const node of all(doc, '[srcset], [imagesrcset]')) {
      const set = attr(node, 'srcset') || attr(node, 'imagesrcset');
      for (const [, raw] of set.matchAll(/(?:^|,)\s*(data:\S+|[^,\s]+)(?:\s+[^,]*)?(?=,|$)/gi)) {
        resource(raw, from, 'responsive image');
      }
    }
    for (const node of all(doc, 'style')) css(node.textContent, from);
    for (const node of all(doc, '[style]')) css(attr(node, 'style'), from);
    check(!doc.querySelector('iframe[srcdoc],meta[http-equiv="refresh" i]'), 'Unexpected embedded HTML or redirect');
  }

  function anchors(doc, page) {
    let repo = false;
    for (const anchor of all(doc, 'a[href],area[href]')) {
      const raw = attr(anchor, 'href');
      const url = URL.parse(raw, doc.baseURI);
      if (!check(raw && url && !url.username && !url.password, 'Invalid link')) continue;
      if (url.origin !== base.origin) {
        check(['https:', 'mailto:', 'tel:'].includes(url.protocol), 'Unsafe external link');
        if (/^https:\/\/github\.com\/Davide-Aristipini\/rigalens\/?$/i.test(raw)) repo = true;
        continue;
      }
      const file = target(url);
      if (!check(file, 'Broken link or missing site prefix')) continue;
      if (pages.has(file)) page?.links.add(file);
      if (url.hash && documents.has(file) && !(file === 'app/index.html' && url.hash.startsWith('#/'))) {
        check(documents.get(file).getElementById(decodeURIComponent(url.hash.slice(1))), 'Missing fragment ID');
      }
    }
    if (page) {
      check(repo, 'Missing repository link');
      check([...page.links].some(key => key !== page.file), 'Missing internal navigation');
    }
  }

  function alternates(nodes, page) {
    const result = {};
    check(nodes.length === locales.length, 'Expected three language alternates');
    for (const lang of locales) {
      const matches = nodes.filter(node => attr(node, 'hreflang') === lang);
      const href = attr(matches[0], 'href');
      const peer = byURL.get(href);
      check(matches.length === 1 && peer?.lang === (lang === 'x-default' ? 'en' : lang) &&
        peer.kind === page.kind, `Invalid ${lang} alternate`);
      result[lang] = href;
    }
    check(result[page.lang] === page.url && result['x-default'] === result.en, 'Invalid self or default alternate');
    return result;
  }
  function graph(doc, page) {
    const scripts = all(doc, 'script[type="application/ld+json"]');
    const types = new Set();
    for (const script of scripts) {
      const data = JSON.parse(script.textContent);
      if (!check(data?.['@context'] === 'https://schema.org' && Array.isArray(data['@graph']),
        'Invalid JSON-LD graph')) continue;
      for (const item of data['@graph']) {
        for (const type of [item?.['@type']].flat()) types.add(type);
        if (item?.['@type'] === 'WebPage' && item.url !== undefined) {
          check(item.url === page.url, 'Incorrect WebPage URL');
        }
      }
    }
    for (const type of ['WebPage', 'WebSite', page.kind === 'home' ? 'SoftwareApplication' : 'BreadcrumbList']) {
      check(types.has(type), `Missing JSON-LD ${type}`);
    }
  }
  const titles = new Set();
  const descriptions = new Set();
  function inspect(file, doc) {
    const page = pages.get(file);
    const one = (selector, label) => {
      const nodes = all(doc.head, selector);
      check(nodes.length === 1, `Expected one ${label}`);
      return nodes[0];
    };
    const meta = name => {
      const value = attr(one(`meta[name="${name}" i],meta[property="${name}" i]`, name), 'content');
      check(value, `Empty ${name}`);
      return value;
    };
    const robots = meta('robots').toLowerCase().split(/[\s,]+/);
    if (page && live) {
      check(!robots.some(token => ['none', 'noindex', 'nofollow'].includes(token)), 'Public page blocks indexing or following');
    } else {
      check(robots.includes('noindex') && !robots.includes('index'), 'Expected noindex');
    }
    if (file === 'app/index.html') {
      check(robots.includes('nofollow'), 'Expected app nofollow');
      check(attr(doc.querySelector('base'), 'href') === './' && meta('review-site') === '../', 'Invalid app base or marker');
    }
    assets(doc);
    anchors(doc, page);
    if (!page) return;
    const policy = attr(one('meta[http-equiv="Content-Security-Policy" i]', 'content security policy'), 'content');
    const allowed = policy.split(';').map(d => d.trim()).find(d => d.startsWith('connect-src '))?.split(/\s+/).slice(1) ?? [];
    const discovery = new Set(['/robots.txt', 'robots.txt', 'sitemap.xml'].map(name => new URL(name, base).href));
    check(allowed.length === discovery.size && [...discovery].every(url => allowed.includes(url)),
      'Expected connections restricted to same-origin robots and sitemap files');
    check(doc.documentElement.lang === page.lang, 'Incorrect document language');
    const headings = all(doc.body, 'h1');
    check(headings.length === 1 && clean(headings[0].textContent) &&
      !headings[0].closest('[hidden],[aria-hidden="true"]'), 'Expected one visible H1');
    const ids = all(doc, '[id]').map(node => node.id);
    check(ids.every(Boolean) && new Set(ids).size === ids.length, 'Empty or duplicate ID');
    const title = clean(one('title', 'title')?.textContent);
    const description = clean(meta('description'));
    check(title && !titles.has(title), 'Missing or duplicate title');
    check([...description].length >= 70 && [...description].length <= 180 &&
      !descriptions.has(description), 'Duplicate description or length outside 70–180');
    titles.add(title);
    descriptions.add(description);
    check(attr(one('link[rel~="canonical"]', 'canonical'), 'href') === page.url, 'Incorrect canonical URL');
    page.alternates = alternates(all(doc.head, 'link[rel~="alternate"][hreflang]'), page);
    check(meta('og:url') === page.url, 'Incorrect Open Graph URL');
    for (const name of ['og:title', 'og:description', 'og:type']) meta(name);
    check(meta('og:locale').split('_')[0] === page.lang, 'Incorrect Open Graph language');
    check(['summary', 'summary_large_image'].includes(meta('twitter:card')), 'Invalid Twitter card');
    for (const name of ['og:image', 'twitter:image']) {
      const image = URL.parse(meta(name));
      check(image && /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(target(image) ?? ''), `Invalid ${name}`);
    }
    graph(doc, page);
  }
  let number = 0;
  for (const [file, doc] of documents) {
    context = `HTML ${++number}`;
    inspect(file, doc);
  }
  context = 'styles';
  for (const key of files.keys()) {
    if (key.endsWith('.css')) css(read(key), new URL(key, base));
  }
  context = 'navigation';
  const reached = new Set(['index.html']);
  for (const key of reached) {
    for (const link of pages.get(key)?.links ?? []) reached.add(link);
  }
  for (const page of pages.values()) {
    check(reached.has(page.file), `Unreachable ${page.lang} ${page.kind}`);
    const peer = byURL.get(page.alternates[page.lang === 'en' ? 'it' : 'en']);
    check(locales.every(lang => peer?.alternates[lang] === page.alternates[lang]), 'Non-reciprocal alternates');
  }

  context = 'sitemap';
  const xml = read('sitemap.xml');
  if (/<!DOCTYPE/i.test(xml)) throw new Error();
  const tree = new JSDOM(xml, { contentType: 'application/xml', virtualConsole }).window.document.documentElement;
  check(tree.namespaceURI === sitemapNS && tree.localName === 'urlset', 'Invalid sitemap root');
  const seen = new Set();
  for (const entry of tree.children) {
    const loc = entry.getElementsByTagNameNS(sitemapNS, 'loc');
    const page = byURL.get(loc[0]?.textContent.trim());
    if (!check(entry.namespaceURI === sitemapNS && entry.localName === 'url' &&
      loc.length === 1 && page && !seen.has(page), 'Unknown, invalid or duplicate sitemap URL')) continue;
    seen.add(page);
    const links = [...entry.getElementsByTagNameNS(htmlNS, 'link')].filter(node => attr(node, 'rel') === 'alternate');
    const values = alternates(links, page);
    check(locales.every(lang => values[lang] === page.alternates[lang]), 'HTML and sitemap alternates differ');
  }
  check(seen.size === 26 && seen.size === pages.size, 'Expected all 26 content pages');

  context = 'robots.txt';
  const lines = read('robots.txt').split(/\r?\n/).map(line => line.split('#')[0].trim());
  check(lines.some(line => /^user-agent:\s*\*$/i.test(line)), 'Missing wildcard user agent');
  const blocked = lines.some(line => /^disallow:\s*\/$/i.test(line));
  check(blocked === !live, 'Unexpected site-wide crawling policy');
  const maps = lines.filter(line => /^sitemap:/i.test(line));
  check((!live || maps.length === 1) &&
    maps.every(line => line.slice(8).trim() === new URL('sitemap.xml', base).href), 'Invalid sitemap directive');
}

try {
  const settings = options();
  audit(settings);
  if (!errors) console.log(`Site audit passed (${settings.live ? 'public' : 'preview'}, 26 content pages).`);
} catch {
  check(false, 'Cannot read or parse required input');
}
if (errors) {
  console.error(`Site audit failed: ${errors} error(s).`);
  process.exitCode = 1;
}
