import { samples, demoReport } from '../src/app/demo.ts';
import { guides } from './guides.mjs';
import { examples } from './examples.mjs';
import { gettingStarted } from './getting-started.mjs';

export const repo = 'https://github.com/Davide-Aristipini/rigalens';
export const languages = ['en', 'it'];
export const other = lang => lang === 'en' ? 'it' : 'en';
export const translate = lang => (en, it) => lang === 'it' ? it : en;

const indexes = {
  home: {
    en: {
      slug: '', label: 'Overview', heading: 'Smarter code reviews. Safer software.',
      title: 'RigaLens | AI code review in your browser or locally',
      description: 'Try a code review without an API key. Inspect TypeScript, Python and JavaScript examples, then run AI in your browser or with a local model.',
    },
    it: {
      slug: 'it/', label: 'Panoramica', heading: 'Revisioni più intelligenti. Software più sicuro.',
      title: 'RigaLens | Revisione del codice con AI nel browser o in locale',
      description: 'Prova una code review senza chiavi API. Esplora esempi in Python, TypeScript e JavaScript e scopri come usare l’AI nel browser o in locale.',
    },
  },
  examples: {
    en: {
      slug: 'examples/', label: 'Examples', heading: 'Code review examples',
      title: 'Code review examples: Python, TypeScript & JavaScript',
      description: 'Read three code reviews with the original snippet, a concrete change and test cases. Explore empty lists, numeric sorting and integer money calculations.',
      intro: 'Start with a small function. Follow one unexpected result back to its cause, compare the code before and after the edit, then check the change against a few inputs.',
    },
    it: {
      slug: 'it/esempi/', label: 'Esempi', heading: 'Esempi di code review',
      title: 'Code review in Python, TypeScript e JavaScript',
      description: 'Tre esempi di revisione del codice con modifiche e casi di test. Scopri come gestire liste vuote, ordinamento numerico e prezzi in centesimi.',
      intro: 'Parti da una funzione breve. Risali da un risultato inatteso alla sua causa, confronta il codice prima e dopo la modifica e verifica il comportamento con alcuni dati di prova.',
    },
  },
  guides: {
    en: {
      slug: 'guides/', label: 'Guides', heading: 'AI code review guides',
      title: 'AI code review guides for WebGPU, Ollama & LM Studio',
      description: 'Set up local AI code reviews with Docker, use WebLLM on your device, troubleshoot model discovery and compare exported JSON and PDF reports.',
      intro: 'Choose a guide for your device and privacy needs. Each walkthrough includes a way to check that the result makes sense.',
    },
    it: {
      slug: 'it/guide/', label: 'Guide', heading: 'Guide alla code review con AI',
      title: 'Code review con AI: guide a WebGPU, Ollama e LM Studio',
      description: 'Configura la revisione del codice con Docker e modelli locali, usa WebLLM nel browser e confronta i risultati con report JSON e PDF.',
      intro: 'Scegli una guida in base al tuo dispositivo e alle tue esigenze di privacy. Ogni procedura include un controllo pratico del risultato.',
    },
  },
  privacy: {
    en: {
      slug: 'privacy/', label: 'Privacy', heading: 'Where does your code go?',
      title: 'Code review privacy: local AI, cloud and browser data',
      description: 'See what stays in memory, what the model hosts receive and how to clear reports, cached models and temporary API keys in each RigaLens mode.',
      intro: 'The answer depends on the review mode. Start with a synthetic example and check the destination before pasting code you are allowed to share.',
    },
    it: {
      slug: 'it/privacy/', label: 'Privacy', heading: 'Dove finisce il tuo codice?',
      title: 'Privacy del codice: AI locale, cloud e browser',
      description: 'Scopri quali dati rimangono in memoria, cosa ricevono i fornitori e come eliminare report, modelli nella cache e chiavi API temporanee da RigaLens.',
      intro: 'La risposta dipende dalla modalità di revisione. Prova un esempio sintetico e controlla la destinazione prima di incollare codice che puoi condividere.',
    },
  },
};

const byKey = new Map();
function register(id, lang, parent, data) {
  const key = `${lang}:${id}`;
  const path = parent ? `${indexes[parent][lang].slug}${data.slug}/` : data.slug;
  if (byKey.has(key) || !/^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/.test(path)) {
    throw new Error('Invalid or duplicate page');
  }
  byKey.set(key, {
    ...data, id, lang, parent, path,
    title: id === 'home' ? data.title : `${data.title} | RigaLens`,
  });
}
for (const lang of languages) {
  for (const [name, content] of Object.entries(indexes)) register(name, lang, null, content[lang]);
  for (const guide of [...gettingStarted, ...guides]) {
    register(guide.id, lang, 'guides', {
      ...guide[lang], icon: guide.icon, destination: guide.destination, related: guide.related,
    });
  }
  for (const sample of samples) {
    const example = examples[sample.id];
    register(sample.id, lang, 'examples', {
      ...example[lang], sample, fixed: example.fixed, line: example.line,
      report: demoReport(sample, translate(lang)),
    });
  }
}
export const pages = Array.from(byKey.values());
export function page(lang, id) {
  const entry = byKey.get(`${lang}:${id}`);
  if (!entry) throw new Error('Missing translation or internal page');
  return entry;
}
export function children(lang, parent) {
  return pages.filter(p => p.lang === lang && p.parent === parent);
}
export function crumbs(p) {
  return [page(p.lang, 'home'), ...(p.parent ? [page(p.lang, p.parent)] : []), ...(p.id === 'home' ? [] : [p])];
}
