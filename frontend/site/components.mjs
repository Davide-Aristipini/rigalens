import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, CircleCheck, CodeXml,
  Cpu, Files, GitBranch, Globe, Laptop, LockKeyhole, Moon, Server, Sparkles, Sun,
  Terminal, TriangleAlert, BookOpen, Download, FileCode, ShieldCheck, FileText,
} from 'lucide';
import { children, crumbs, other, page, repo, translate } from './catalog.mjs';
import { esc } from './seo.mjs';

const icons = {
  ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, CircleCheck, CodeXml,
  cpu:Cpu, files:Files, GitBranch, Globe, laptop:Laptop, LockKeyhole, Moon,
  server:Server, Sparkles, Sun, Terminal, TriangleAlert, BookOpen, Download,
  FileCode, ShieldCheck, FileText,
};
export function icon(name, size = 18) {
  const shapes = icons[name].map(([tag, props]) => {
    const attrs = Object.entries(props).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
    return `<${tag} ${attrs}/>`;
  });
  return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes.join('')}</svg>`;
}

export function context(settings, p) {
  const {publicPath} = settings;
  const href = (id, lang = p.lang) => publicPath + page(lang, id).path;
  const app = (task = 'workspace', sample) => {
    const params = new URLSearchParams({lang:p.lang});
    if (task === 'browser') params.set('mode', 'browser');
    if (sample) params.set('sample', sample);
    return esc(`${publicPath}app/#/${task === 'browser' ? 'workspace' : task}?${params}`);
  };
  return {p, publicPath, href, app, t:translate(p.lang)};
}

function brand({publicPath, href}) {
  return `<a class="brand" href="${href('home')}"><img src="${publicPath}app/mark.svg" width="32" height="32" alt="">Riga<span>Lens</span></a>`;
}

export function header(ctx) {
  const {p, href, t} = ctx;
  const menu = ['home', 'examples', 'guides', 'privacy'].map(id => {
    const active = (p.parent ?? p.id) === id;
    return `<a href="${href(id)}"${active ? ` aria-current="${p.parent ? 'location' : 'page'}"` : ''}>${esc(page(p.lang, id).label)}</a>`;
  });
  const opposite = other(p.lang);
  return `<a class="skip" href="#content">${t('Skip to content','Vai al contenuto')}</a>
  <header class="mast"><div class="wrap bar">
    ${brand(ctx)}
    <nav aria-label="${t('Main navigation','Navigazione principale')}">${menu.join('')}</nav>
    <div class="tools">
      <a class="language" lang="${opposite}" hreflang="${opposite}" href="${href(p.id,opposite)}" aria-label="${t('IT · Leggi in italiano','EN · Read in English')}">${icon('Globe',16)} ${opposite.toUpperCase()}</a>
      <button hidden class="theme" type="button" aria-label="${t('Dark mode','Tema scuro')}" aria-pressed="false">${icon('Moon')}${icon('Sun')}</button>
      <a class="button dark" href="${repo}">${icon('GitBranch',16)}GitHub${icon('ArrowUpRight',15)}</a>
    </div>
  </div></header>`;
}

export function footer(ctx) {
  const {t,href,app,publicPath} = ctx;
  return `<footer><div class="wrap bottom">
    ${brand(ctx)}
    <nav aria-label="${t('Footer','Piè di pagina')}">
      <a href="${href('guides')}">${t('Guides','Guide')}</a>
      <a href="${href('examples')}">${t('Examples','Esempi')}</a>
      <a href="${app()}">Sandbox</a>
      <a href="${href('privacy')}">Privacy</a>
      <a href="${publicPath}license.txt">${t('License','Licenza')}</a>
      <a href="${publicPath}app/third-party-notices.txt">${t('Notices','Attribuzioni')}</a>
      <a href="${repo}">GitHub ${icon('ArrowUpRight',13)}</a>
    </nav>
    <a class="map" href="${publicPath}sitemap.xml">${t('Sitemap','Mappa del sito')}</a>
  </div></footer>`;
}

export function breadcrumb({p,href,t}) {
  return `<nav class="crumbs" aria-label="${t('Breadcrumb','Percorso')}"><ol>${crumbs(p).map(part =>
    `<li>${part.id === p.id
      ? `<span aria-current="page">${esc(p.label)}</span>`
      : `<a href="${href(part.id)}">${part.id === 'home' ? 'RigaLens' : esc(part.label)}</a>${icon('ChevronRight',13)}`}</li>`).join('')}</ol></nav>`;
}

const tags = {
  total: ['ts', 'TS'], average: ['py', 'PY'], sort: ['js', 'JS'],
};
export function badge(id) {
  const [style, short] = tags[id];
  return `<span aria-hidden="true" class="badge ${style}">${short}</span>`;
}

function tokens(line) {
  const pattern = /(?:"[^"\n]*"|'[^'\n]*'|\b(?:export|const|let|def|function|for|if|of|return|type|new|throw|not|raise|number|Item|RangeError|ValueError|\d+)\b|[a-zA-Z_]\w*(?=\())/g;
  let html = '', start = 0;
  for (const match of line.matchAll(pattern)) {
    html += esc(line.slice(start, match.index));
    const term = match[0];
    const css = /^['"]/.test(term) ? 'str' : (/^(number|Item|RangeError|ValueError|\d+)$/.test(term) ? 'val'
      : (line[match.index + term.length] === '(' ? 'fn' : 'kw'));
    html += `<span class="${css}">${esc(term)}</span>`;
    start = match.index + term.length;
  }
  return html + esc(line.slice(start));
}

export function code(text, label, highlighted = 0, compact = false) {
  const lines = text.split('\n').map((line, i) => {
    const name = i + 1 === highlighted ? 'line marked' : 'line';
    return `<span class="${name}"><span class="ln" aria-hidden="true">${i+1}</span>${tokens(line)}</span>`;
  });
  return `<pre class="source${compact ? ' compact' : ''}" tabindex="0" role="region" aria-label="${esc(label)}"><code>${lines.join('\n')}</code></pre>`;
}

export function examplesList(ctx, items = children(ctx.p.lang,'examples')) {
  return `<div class="examples">${items.map(item => `<a class="example" href="${ctx.href(item.id)}">
      ${badge(item.id)}
      <div><h3>${esc(item.label)}</h3><span>${esc(item.report.suggestions[0].title)}</span></div>
      <code>${esc(item.sample.name)}</code>${icon('ArrowUpRight')}
    </a>`).join('')}</div>`;
}
export function guidesList(ctx, items = children(ctx.p.lang,'guides')) {
  return `<div class="articles">${items.map(item => `<a class="article-link" href="${ctx.href(item.id)}">
    <div class="mini">${icon(item.icon,21)}</div>
    <div><h3>${esc(item.heading)}</h3><p>${esc(item.description)}</p></div>
    ${icon('ArrowUpRight')}
  </a>`).join('')}</div>`;
}
