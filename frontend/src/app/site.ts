import { DefaultUrlSerializer } from '@angular/router';

export function isReviewSite(): boolean {
  return document.head.querySelector('meta[name="review-site"]')?.getAttribute('content') === '../';
}

// HashLocationStrategy passes the part after "#" to the router.
export function siteEntry(url: string) {
  const route = url.split('#', 1)[0];
  const separator = route.indexOf('?');
  const path = separator < 0 ? route : route.slice(0, separator);
  const params = new URLSearchParams(separator < 0 ? '' : route.slice(separator + 1));
  const single = (name: string) => {
    const values = params.getAll(name);
    return values.length === 1 ? values[0] : null;
  };
  const lang = single('lang');
  const mode = single('mode');
  const sample = single('sample');
  const known = ['/', '/dashboard', '/workspace', '/reports', '/settings', '/setup'].includes(path);
  return {
    path: known ? path : '/',
    lang: known && (lang === 'it' || lang === 'en') ? lang : null,
    mode: path === '/workspace' && (mode === 'demo' || mode === 'browser') ? mode : null,
    sample: path === '/workspace' && (sample === 'total' || sample === 'average' || sample === 'sort') ? sample : null,
  } as const;
}

// Keep arbitrary input out of Angular's URL tree, including on back/forward.
export class SiteUrlSerializer extends DefaultUrlSerializer {
  override parse(url: string) {
    const { path, lang, mode, sample } = siteEntry(url);
    const tree = super.parse(path);
    if (lang) tree.queryParams['lang'] = lang;
    if (mode) tree.queryParams['mode'] = mode;
    if (sample) tree.queryParams['sample'] = sample;
    return tree;
  }
}
