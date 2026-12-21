import { children, page } from './catalog.mjs';
import { badge, code, icon, examplesList, guidesList } from './components.mjs';
import { esc } from './seo.mjs';

function samplePanel({p, app, href, t}) {
  const items = children(p.lang, 'examples');
  const tabs = items.map((item, i) => `<a href="${href(item.id)}" data-example="${item.id}" class="file${i === 0 ? ' current' : ''}">${badge(item.id)} ${item.sample.name}</a>`);
  const views = items.map((item, i) => {
    const finding = item.report.suggestions[0];
    return `<section id="file-${item.id}" aria-label="${item.sample.name}"${i ? ' hidden' : ''}>
      ${code(item.sample.code, item.sample.name, item.line, true)}
      <div class="annotation">
        ${icon('TriangleAlert',17)}
        <div><h2>${esc(finding.title)}</h2>
        <p>${esc(finding.detail)}</p>
        <a href="${href(item.id)}">${t('Inspect the fix','Esamina la modifica')} ${icon('ArrowRight',15)}</a></div>
      </div>
      <div class="panel-end"><span>${icon('CircleCheck',15)}${t('Prepared example','Esempio precalcolato')}</span>
        <a href="${app('workspace',item.id)}">${t('Open in sandbox','Apri nella sandbox')}${icon('ArrowUpRight',15)}</a>
      </div>
    </section>`;
  });
  return `<div class="showcase">
    <div class="review-card">
      <div class="files" aria-label="${t('Review examples','Esempi di revisione')}">${tabs.join('')}</div>
      ${views.join('')}
    </div>
  </div>`;
}

export function home(ctx) {
  const {p, app, href, t} = ctx;
  const modes = [
    ['CodeXml', 'Demo', t('Explore three prepared reviews with before-and-after code and test cases. The loaded demo works offline.',
      'Esplora tre revisioni precalcolate con codice prima e dopo e casi di test. La demo funziona offline dopo il caricamento.'),
      href('examples'), t('Explore examples','Sfoglia gli esempi')],
    ['cpu', t('Browser AI','AI nel browser'), t('Run a small language model on your device with WebGPU. Check support and download size before you choose to load it.',
      'Esegui un modello leggero con WebGPU sul tuo dispositivo. Controlla compatibilità e dimensioni prima di scegliere se scaricarlo.'),
      href('webgpu'), t('Check requirements','Verifica i requisiti')],
    ['Terminal', t('Self-hosted','In locale'), t('Start the full workspace with Docker. Connect Ollama or LM Studio, or use your own cloud account through the local companion.',
      'Avvia l’app con Docker. Collega Ollama o LM Studio, oppure usa il tuo account cloud tramite il servizio locale.'),
      href('install'), t('Install with Docker','Installa con Docker')],
  ];
  const questions = [
    [t('Do I need an API key to try a code review?', 'Mi serve una chiave API per provare una revisione?'),
      t('No. The demo has three prepared examples. To review your own snippet without a cloud key, use Browser AI on a compatible device or connect a local model. Cloud usage is optional and may incur charges.',
        'No. La demo include tre esempi già pronti. Per rivedere il tuo codice senza una chiave cloud usa l’AI nel browser su un dispositivo compatibile o collega un modello locale. I servizi cloud sono facoltativi e possono avere costi.')],
    [t('Does RigaLens send my code to GitHub?', 'RigaLens invia il codice a GitHub?'),
      t('GitHub Pages serves the site. Browser AI processes your snippet on the device. It requests model files only after consent. In a self-hosted installation you choose a provider and see the destination before submitting.',
        'GitHub Pages ospita il sito. L’AI nel browser elabora il codice sul dispositivo e richiede i file del modello solo dopo il consenso. Nell’installazione locale scegli il fornitore e vedi la destinazione prima dell’invio.')],
    [t('Will the review edit my files?', 'La revisione modifica i miei file?'),
      t('RigaLens displays suggestions as text. It never runs your snippet or writes to your repository. Check each suggestion against the behavior you expect and run your own tests before applying it.',
        'RigaLens mostra suggerimenti testuali. Non esegue il codice e non scrive nella tua repository. Confronta le modifiche con il comportamento atteso e verifica il risultato con i tuoi test.')],
    [t('Can I compare two reviews?', 'Posso confrontare due revisioni?'),
      t('Yes. In Reports, choose Compare and select the two results. Each mode shows its own reports. Export JSON to keep the data or a PDF to share a readable copy.',
        'Sì. In Report scegli Confronta e seleziona i due risultati. Ogni modalità ha i propri report. Esporta il JSON per conservare i dati o il PDF per condividere una copia leggibile.')],
  ];
  return `<section class="hero"><div class="wrap hero-grid">
      <div class="lead">
        <div class="eyebrow">${icon('Sparkles',16)}${t('AI code review','Revisione del codice con AI')}</div>
        <h1>${t('Smarter code reviews.', 'Revisioni più intelligenti.')} <em>${t('Safer software.', 'Software più sicuro.')}</em></h1>
        <p>${t('See what to change and why. Explore a code review, compare suggestions and run AI in your browser or on your own machine.',
          'Scopri cosa cambiare e perché. Esplora una code review, confronta i suggerimenti e usa l’AI nel browser o sul tuo computer.')}</p>
        <div class="actions">
          <a class="button primary launch" href="${app('workspace','total')}">${t('Try the sandbox','Prova la sandbox')} ${icon('ArrowRight')}</a>
          <a class="button" href="${href('install')}">${icon('Terminal',17)}${t('Install locally','Installa in locale')}</a>
        </div>
        <div class="fine">${icon('LockKeyhole',15)}${t('No sign-up or API key','Senza account o chiave API')} <span>·</span> <a href="${href('use')}">${t('How to use it','Come si usa')}</a></div>
      </div>
      ${samplePanel(ctx)}
    </div></section>
    <section class="wrap band">
      <div class="section-label"><h2>${t('Where should your review run?', 'Dove vuoi eseguire la revisione?')}</h2>
        <a class="text-link" href="${href('privacy')}">${t('How privacy works','Come funziona la privacy')}${icon('ArrowRight',16)}</a></div>
      <div class="modes">${modes.map(([glyph,title,text,url,label]) =>
        `<a class="mode" href="${url}"><div class="mini">${icon(glyph,22)}</div><h3>${title}</h3><p>${text}</p>
          <span class="text-link">${label} ${icon('ArrowRight',15)}</span></a>`).join('')}</div>
    </section>
    <section class="wrap band split">
      <div><h2>${esc(page(p.lang, 'examples').heading)}</h2>
        <p>${t('Follow a change from the original snippet to a testable fix. Start with TypeScript, Python or JavaScript.',
          'Segui una modifica dal codice originale a una correzione verificabile. Scegli un esempio in TypeScript, Python o JavaScript.')}</p>
        <a class="text-link" href="${href('examples')}">${t('All examples','Tutti gli esempi')} ${icon('ArrowRight',16)}</a>
      </div>
      ${examplesList(ctx)}
    </section>
    <section class="wrap band">
      <div class="section-label"><h2>${t('Guides for your setup','Guide per la tua configurazione')}</h2>
        <a class="text-link" href="${href('guides')}">${t('All guides','Tutte le guide')}${icon('ArrowRight',16)}</a></div>
      ${guidesList(ctx)}
    </section>
    <section class="wrap band split">
      <h2>${t('Common questions','Domande frequenti')}</h2>
      <div class="questions">${questions.map(([q,a]) => `<details><summary>${q} ${icon('ChevronDown')}</summary><p>${a}</p></details>`).join('')}</div>
    </section>`;
}
