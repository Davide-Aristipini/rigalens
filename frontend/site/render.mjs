import { page, repo, children } from './catalog.mjs';
import { badge, breadcrumb, code, context, examplesList, footer, guidesList, header, icon } from './components.mjs';
import { home } from './home.mjs';
import { esc, metadata } from './seo.mjs';

function frame({base,publicPath,fonts}, lang, head, body) {
  // Browser-based crawlers can inspect discovery metadata without opening
  // connections to model providers, APIs or third-party analytics.
  const discovery = [...new Set(['/robots.txt','robots.txt','sitemap.xml']
    .map(path => new URL(path,base).href))].join(' ');
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="color-scheme" content="light dark">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src ${esc(discovery)}; base-uri 'none'; form-action 'none'; object-src 'none'">
  ${head}
  <link rel="icon" href="${publicPath}app/mark.svg" type="image/svg+xml" sizes="any">
  <link rel="preload" href="${fonts.inter}" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${publicPath}assets/site.css">
  <script defer src="${publicPath}assets/controls.js"></script>
</head>
<body>
  ${body}
</body>
</html>\n`;
}

function headline(ctx) {
  const {p} = ctx;
  return `${breadcrumb(ctx)}
    <div class="headline">
      ${p.sample ? `<span class="filename">${badge(p.id)} ${esc(p.sample.name)}</span>` : ''}
      <h1>${esc(p.heading)}</h1>
      <p>${esc(p.intro)}</p>
    </div>`;
}

function index(ctx) {
  const {p,t,app} = ctx;
  const guides = p.id === 'guides';
  return `<div class="wrap inner">
    ${headline(ctx)}
    <section class="library">
      <h2 class="sr">${guides ? t('All guides', 'Tutte le guide') : t('All examples', 'Tutti gli esempi')}</h2>
      ${guides ? guidesList(ctx) : examplesList(ctx)}
    </section>
    <aside class="callout">
      <div><h2>${t('Try a prepared review','Prova una revisione guidata')}</h2>
      <p>${t('Start with a short sample. No provider account or model download required.',
        'Inizia da un esempio breve. Non serve un account presso un fornitore né il download di un modello.')}</p></div>
      <a class="button primary" href="${app()}">${t('Open sandbox','Apri la sandbox')}${icon('ArrowRight',17)}</a>
    </aside>
  </div>`;
}

function reference({url, label}) {
  const source = new URL(url);
  if (source.protocol !== 'https:' || source.username || source.password) throw new Error('Invalid public reference URL');
  return `<li><a href="${esc(source.href)}">${esc(label)} ${icon('ArrowUpRight',15)}</a></li>`;
}

function sectionsForGuide({p,t}) {
  return [
    ...p.sections.map((s, i) => ({
      id:`step-${i+1}`, heading:s.heading, html:`${s.paragraphs.map(text => `<p>${esc(text)}</p>`).join('')}
        ${s.steps ? `<ol>${s.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol>` : ''}
        ${s.code ? `<pre class="command" tabindex="0" role="region" aria-label="${esc(s.heading)}"><code>${esc(s.code)}</code></pre>` : ''}
        ${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}`,
    })),
    { id:'references', heading:t('Further reading','Riferimenti'), html:`<ul class="references">${p.references.map(reference).join('')}</ul>` },
  ];
}

function sectionsForExample({p,t}) {
  return [
    {
      id:'before', heading:t('Before the review','Prima della revisione'),
      html:`${code(p.sample.code,p.sample.name,p.line)}<p>${esc(p.why)}</p>`,
    },
    {
      id:'review', heading:t('What to change','Cosa modificare'),
      html:`<p>${esc(p.report.summary)}</p>${p.report.suggestions.map(item =>
        `<h3>${esc(item.title)}</h3><p>${esc(item.detail)}</p>`).join('')}`,
    },
    {
      id:'after', heading:t('One possible implementation','Una possibile soluzione'),
      html:`${code(p.fixed,t('Revised code','Codice aggiornato'))}<p>${esc(p.tradeoff)}</p>`,
    },
    {
      id:'tests', heading:t('Test the behavior','Verifica il comportamento'),
      html:`<table><thead><tr><th scope="col">${t('Input','Ingresso')}</th><th scope="col">${t('Expected result','Risultato atteso')}</th></tr></thead>
      <tbody>${p.cases.map(([input,output]) => `<tr><td><code>${esc(input)}</code></td><td>${esc(output)}</td></tr>`).join('')}</tbody></table>
      <p>${esc(p.next)}</p>`,
    },
  ];
}

function privacySections({t,href}) {
  return [
    {id:'demo', heading:t('The site and sample reviews', 'Il sito e le revisioni di esempio'), html:`
      <p>${t('The website and sandbox load static files from GitHub Pages. Like other web hosts, GitHub can receive your IP address, browser headers and the requested URL. RigaLens adds no tracking scripts, cookies or external fonts.',
        'Il sito e la sandbox caricano file statici da GitHub Pages. Come altri fornitori di hosting, GitHub può ricevere indirizzo IP, intestazioni del browser e URL richiesto. RigaLens non aggiunge script di tracciamento, cookie o font esterni.')}</p>
      <p>${t('The three prepared reviews are synthetic. Selecting a file or exporting a demo report runs in the browser. The demo has no place to enter a provider key.',
        'Le tre revisioni dimostrative usano dati sintetici. La scelta del file e l’esportazione del report avvengono nel browser. La demo non prevede campi per le chiavi API.')}</p>`},
    {id:'browser', heading:t('Browser AI and model downloads', 'AI nel browser e download dei modelli'), html:`
      <p>${t('WebLLM uses WebGPU to process your snippet on this device. The compatibility check does not download the model. After you agree, the browser requests model and runtime files from Hugging Face and GitHub, which can receive ordinary network metadata. RigaLens does not send the snippet to those hosts.',
        'WebLLM usa WebGPU per elaborare il codice sul dispositivo. Il controllo di compatibilità non scarica il modello. Dopo il consenso, il browser richiede i file a Hugging Face e GitHub, che possono ricevere i normali metadati di rete. RigaLens non invia il codice a questi servizi.')}</p>
      <p>${t('Model files can remain cached after you close the tab. Clear site data and the browser cache to remove those files. Check the effect on other sites sharing the same host first.',
        'I file del modello possono restare nella cache dopo la chiusura della scheda. Per rimuoverli elimina i dati del sito e la cache del browser. Verifica prima l’effetto sugli altri siti dello stesso host.')}</p>
      <a href="${href('webgpu')}">${t('Check browser AI requirements','Verifica i requisiti dell’AI nel browser')}</a>`},
    {id:'local', heading:t('Your local installation', 'La tua installazione locale'), html:`
      <p>${t('A Docker installation adds a local API. It sends a review to the model server or provider you choose. Verify that a local model server does not forward data to another service or store requests unexpectedly.',
        'L’installazione con Docker aggiunge un’API locale. La revisione viene inviata al server del modello o al fornitore che scegli. Controlla se il server locale inoltra i dati ad altri servizi o conserva le richieste.')}</p>
      <p>${t('Only the local UI accepts cloud keys. A key stays in page memory for up to ten minutes. Model discovery and review requests pass it through the local companion to the selected cloud provider. Use Forget API Key to clear it sooner. Revocation must be done at the provider. Charges and retention depend on the provider and account.',
        'Solo l’interfaccia locale accetta chiavi cloud. Una chiave resta nella memoria della pagina per un massimo di dieci minuti. Le richieste di modelli e revisioni la inviano al fornitore scelto tramite il servizio locale. Usa Dimentica chiave API per rimuoverla prima. Per revocarla intervieni presso il fornitore. Costi e conservazione dipendono dal servizio e dall’account.')}</p>`},
    {id:'reports', heading:t('Reports and deletion','Report ed eliminazione'), html:`
      <p>${t('Review results stay in the current page by mode. Switching modes resets the editor. Closing the tab ends the session. A self-hosted user can explicitly enable disk history, which is off by default. Reports may include excerpts of source code.',
        'Le revisioni rimangono nella pagina, separate per modalità. Cambiare modalità ripristina l’editor. Chiudendo la scheda si termina la sessione. Nell’installazione locale puoi attivare lo storico su disco, disattivato per impostazione predefinita. I report possono contenere frammenti di codice.')}</p>
      <p>${t('Clear local history while it is enabled. Disabling storage alone leaves existing files in place. Delete downloaded PDFs, JSON files and backups separately.',
        'Cancella lo storico locale mentre è attivo. La sola disattivazione lascia i file già salvati sul disco. Elimina separatamente PDF, file JSON e copie di backup.')}</p>
      <ul class="references">${[
        {url:`${repo}/blob/main/PRIVACY.md`, label:t('Project privacy notice','Informativa del progetto')},
        {url:`${repo}/blob/main/SECURITY.md`, label:t('Report a security issue','Segnala un problema di sicurezza')},
        {url:'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',label:t('GitHub privacy statement','Informativa privacy di GitHub')},
      ].map(reference).join('')}</ul>`},
  ];
}

function article(ctx) {
  const {p,t,app} = ctx;
  const example = p.parent === 'examples';
  const sections = example ? sectionsForExample(ctx) : p.id === 'privacy' ? privacySections(ctx) : sectionsForGuide(ctx);
  const action = {
    setup:t('Local setup','Installazione locale'), browser:t('Check WebGPU','Verifica WebGPU'),
    reports:t('Compare reports','Confronta i report'), workspace:t('Try the sandbox','Prova la sandbox'),
  };
  const related = example ? examplesList(ctx, children(p.lang, 'examples').filter(x => x.id !== p.id)) :
    guidesList(ctx, (p.related ?? ['webgpu', 'ollama']).map(id => page(p.lang, id)));
  return `<div class="wrap inner">
    ${headline(ctx)}
    <div class="reading">
      <aside class="toc">
        <nav aria-label="${t('On this page','In questa pagina')}">
          <strong>${t('On this page','In questa pagina')}</strong>
          ${sections.map(s => `<a href="#${s.id}">${esc(s.heading)}</a>`).join('')}
        </nav>
        <a class="button primary" href="${app(p.destination, p.sample?.id)}">${action[p.destination ?? 'workspace']} ${icon('ArrowUpRight',16)}</a>
      </aside>
      <article>${sections.map(s => `<section id="${s.id}"><h2>${esc(s.heading)}</h2>${s.html}</section>`).join('')}</article>
    </div>
    <section class="related"><h2>${example ? t('More code review examples','Altri esempi di code review') : t('Related guides','Guide correlate')}</h2>${related}</section>
  </div>`;
}

export function documentFor(settings, p) {
  const ctx = context(settings, p);
  const content = p.id === 'home' ? home(ctx) : p.parent || p.id === 'privacy' ? article(ctx) : index(ctx);
  return frame(settings,p.lang,metadata(settings,p),
    `${header(ctx)}<main id="content" tabindex="-1">${content}</main>${footer(ctx)}`);
}

export function missingPage(settings) {
  const root = settings.publicPath;
  return frame(settings,'en','<title>Page not found | RigaLens</title><meta name="robots" content="noindex, nofollow">',
    `<main class="wrap missing"><img src="${root}app/mark.svg" alt="" width="44" height="44">
      <h1>Page not found</h1><p lang="it">Pagina non trovata.</p>
      <div class="actions"><a class="button primary" href="${root}">RigaLens · English</a>
      <a class="button" lang="it" href="${root}it/">RigaLens · Italiano</a></div>
    </main>`);
}
