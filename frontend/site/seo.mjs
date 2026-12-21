import { crumbs, languages, page, pages, repo } from './catalog.mjs';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = text => String(text).replace(/[&<>"']/g, char => entities[char]);
const json = value => JSON.stringify(value).replace(/[<>&]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4,'0')}`);
const absolute = (base, path) => new URL(path, base).href;
const locale = {en: 'en_US', it: 'it_IT'};

function alternates(base, p) {
  return [...languages, 'x-default'].map(lang => [
    lang, absolute(base, page(lang === 'x-default' ? 'en' : lang, p.id).path),
  ]);
}

export function sitemap(base) {
  const entries = pages.map(p => `  <url>
    <loc>${esc(absolute(base, p.path))}</loc>
${alternates(base, p).map(([lang, url]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${esc(url)}"/>`).join('\n')}
  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>\n`;
}

function graph(base, p, url, image) {
  const website = {
    '@type': 'WebSite', '@id': `${base.href}#website`, url: base.href,
    name: 'RigaLens', inLanguage: languages, sameAs: repo,
  };
  const webpage = {
    '@type': 'WebPage', '@id': `${url}#webpage`, url,
    name: p.title, description: p.description, inLanguage: p.lang,
    isPartOf: { '@id': website['@id'] }, image,
  };
  const nodes = [website, webpage];
  if (p.id === 'home') {
    webpage.mainEntity = { '@id': `${base.href}#application` };
    nodes.push({
      '@type': 'SoftwareApplication', '@id': webpage.mainEntity['@id'],
      name: 'RigaLens', url: base.href, sameAs: repo, description: p.description,
      applicationCategory: 'DeveloperApplication', operatingSystem: 'Web browser',
      inLanguage: languages, image, isAccessibleForFree: true,
      featureList: p.lang === 'it'
        ? ['Esempi di revisione del codice', 'Confronto di report', 'Esportazione JSON e PDF', 'AI nel browser con WebGPU']
        : ['Code review examples', 'Report comparison', 'JSON and PDF export', 'Browser AI with WebGPU'],
    });
  } else {
    webpage.breadcrumb = { '@id': `${url}#breadcrumb` };
    nodes.push({
      '@type': 'BreadcrumbList', '@id': webpage.breadcrumb['@id'],
      itemListElement: crumbs(p).map((part, i) => ({
        '@type': 'ListItem', position: i + 1, name: part.id === 'home' ? 'RigaLens' : part.label,
        item: absolute(base, part.path),
      })),
    });
    if (p.parent) {
      webpage.mainEntity = { '@id': `${url}#article` };
      nodes.push({
        '@type': 'TechArticle', '@id': webpage.mainEntity['@id'], headline: p.heading,
        description: p.description, inLanguage: p.lang, image, url,
        mainEntityOfPage: { '@id': webpage['@id'] },
      });
    }
  }
  return json({ '@context': 'https://schema.org', '@graph': nodes });
}

export function metadata({base, live}, p) {
  const url = absolute(base, p.path);
  const image = absolute(base, `assets/social-${p.lang}.png`);
  const alt = p.lang === 'it' ? 'RigaLens · Revisioni più intelligenti. Software più sicuro.' :
    'RigaLens · Smarter code reviews. Safer software.';
  const links = alternates(base, p).map(([lang, href]) =>
    `<link rel="alternate" hreflang="${lang}" href="${esc(href)}">`);
  const og = {
    title: p.title, description: p.description, url, type: p.parent ? 'article' : 'website',
    site_name: 'RigaLens', locale: locale[p.lang], 'locale:alternate': locale[p.lang === 'it' ? 'en' : 'it'],
    image, 'image:alt': alt, 'image:type': 'image/png', 'image:width': 1280, 'image:height': 640,
  };
  const social = {card:'summary_large_image', title:p.title, description:p.description, image, 'image:alt': alt};
  return [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}">`,
    `<meta name="robots" content="${live ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    ...links,
    ...Object.entries(og).map(([name,value]) => `<meta property="og:${name}" content="${esc(value)}">`),
    ...Object.entries(social).map(([name,value]) => `<meta name="twitter:${name}" content="${esc(value)}">`),
    `<script type="application/ld+json">${graph(base, p, url, image)}</script>`,
  ].join('\n  ');
}
