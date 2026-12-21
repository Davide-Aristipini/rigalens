const compose = `docker compose up -d
docker compose ps`;
const ollamaOrigin = 'OLLAMA_URL=http://host.docker.internal:11434';
const studioOrigin = 'LMSTUDIO_URL=http://host.docker.internal:1234';
const last = `function last(items) {
  return items[items.length];
}`;
const port = `function port(value) {
  return value || 8080;
}`;
const tags = 'https://docs.ollama.com/api/tags';
const ollamaApi = 'https://docs.ollama.com/api/introduction';
const server = 'https://lmstudio.ai/docs/developer/core/server';
const models = 'https://lmstudio.ai/docs/developer/openai-compat/models';
const webllm = 'https://webllm.mlc.ai/docs/user/get_started.html';
const cache = 'https://webllm.mlc.ai/docs/user/advanced_usage.html#using-indexeddb-cache';
const json = 'https://www.rfc-editor.org/rfc/rfc8259.html';

export const guides = [
  {
    id: 'ollama', icon: 'server', destination: 'setup', related: ['lmstudio', 'webgpu'],
    en: {
      slug: 'docker-ollama-code-review',
      title: 'Connect Docker to Ollama for local code review',
      description: 'Check the Compose stack, connect its backend to Ollama on your machine and diagnose an empty model list without opening a public port.',
      heading: 'Connect a Docker installation to Ollama on the host',
      label: 'Docker and Ollama',
      intro: 'A working app at port 8080 tells you the browser can reach the interface. The backend still needs a route to Ollama. Check each connection separately to find where a review gets stuck.',
      sections: [
        {
          heading: 'Start the local app',
          paragraphs: ['Use a local checkout and Docker Desktop with Linux containers or Docker Engine with Compose v2. Run these commands from the project root. The first build needs internet access for packages and images.'],
          code: compose,
          note: 'Wait for both services to be healthy. Open http://127.0.0.1:8080/api/health to check the backend, then http://127.0.0.1:8080 for the app. If Local is missing, check whether the static variant is using that port.'
        },
        {
          heading: 'Trace the route to the model',
          paragraphs: ['Start Ollama separately on the host. The default backend setting below points to the host gateway. Inside the backend container, localhost refers to the container itself.'],
          steps: [
            'Check that Ollama has a locally installed text model. With the default host setup, open http://127.0.0.1:11434/api/tags and look for its name in models.',
            'Choose Local, open Settings, select Ollama and load the models. This requests the catalog without sending the editor contents.',
            'If the host lists models but the app cannot connect, check the gateway name, port and firewall. A host service listening only on loopback can be unreachable from a Linux Docker bridge. Restrict any additional access to the trusted Docker subnet.'
          ],
          code: ollamaOrigin,
          note: 'The default needs no configuration file. For a different port, set the origin in .env beside compose.yaml, omit /api and recreate the containers with docker compose up -d. Keep the port private.'
        },
        {
          heading: 'Check a review against a known result',
          paragraphs: ['Select a local model and request a JavaScript review of this function. For a plain array containing 4 and 9, the last element is at index 1. The function reads index 2 and returns undefined.'],
          code: last,
          note: 'Check that a proposed edit returns 9 and decide what an empty array should return. If listing succeeds but generation fails, check structured output support and the default 60-second backend timeout. Stop the app with docker compose down. Ollama runs separately.'
        }
      ],
      references: [{ label: 'Ollama API overview', url: ollamaApi }, { label: 'Ollama: list models', url: tags }]
    },
    it: {
      slug: 'collegare-docker-ollama-revisione-codice',
      title: 'Docker e Ollama per la revisione del codice',
      description: 'Collega il backend in Docker a Ollama sul computer e verifica perché la lista dei modelli è vuota, senza esporre porte pubbliche.',
      heading: 'Come collegare il backend in Docker a Ollama sul computer',
      label: 'Docker e Ollama',
      intro: 'Se la pagina sulla porta 8080 si apre, il browser raggiunge l’interfaccia. Per avviare una revisione serve anche un collegamento tra il backend e Ollama. Verifica i due passaggi separatamente.',
      sections: [
        {
          heading: 'Avvia l’app in locale',
          paragraphs: ['Servono una copia locale del progetto e Docker Desktop con container Linux oppure Docker Engine con Compose v2. Esegui i comandi dalla radice del progetto. Al primo avvio occorre una connessione per scaricare immagini e pacchetti.'],
          code: compose,
          note: 'Attendi che entrambi i servizi risultino healthy. Apri http://127.0.0.1:8080/api/health per verificare il backend, poi http://127.0.0.1:8080 per entrare nell’app. Se manca la modalità locale, controlla se la versione statica occupa la porta.'
        },
        {
          heading: 'Verifica il collegamento con il modello',
          paragraphs: ['Avvia Ollama separatamente sul computer. Il backend usa l’indirizzo predefinito qui sotto per raggiungere il sistema che ospita Docker. All’interno del container, localhost indica il container stesso.'],
          steps: [
            'Verifica di aver installato in Ollama un modello locale per la generazione di testo. Con la configurazione standard, apri http://127.0.0.1:11434/api/tags e cerca il nome nell’elenco models.',
            'Passa alla modalità locale, apri le impostazioni, scegli Ollama e carica i modelli. La richiesta dell’elenco lascia il contenuto dell’editor sul dispositivo.',
            'Se il browser vede i modelli ma l’app non si collega, controlla il nome del gateway, la porta e il firewall. Su Linux, un servizio in ascolto solo su loopback può risultare irraggiungibile dalla rete bridge. Limita eventuali accessi aggiuntivi alla sottorete Docker fidata.'
          ],
          code: ollamaOrigin,
          note: 'Con i valori predefiniti non serve alcun file. Per cambiare porta, imposta l’indirizzo in .env accanto a compose.yaml, ometti /api e ricrea i container con docker compose up -d. Mantieni privata la porta.'
        },
        {
          heading: 'Valuta la revisione con un risultato noto',
          paragraphs: ['Seleziona un modello locale e chiedi una revisione di questa funzione JavaScript. In un normale array con i valori 4 e 9, l’ultimo elemento ha indice 1. La funzione legge l’indice 2 e restituisce undefined.'],
          code: last,
          note: 'Verifica che la modifica proposta restituisca 9 e decidi cosa restituire per un array vuoto. Se carichi l’elenco ma la revisione fallisce, verifica il supporto per le risposte strutturate e il timeout del backend, di norma 60 secondi. docker compose down arresta l’app. Ollama resta indipendente.'
        }
      ],
      references: [{ label: 'Ollama: introduzione alle API', url: ollamaApi }, { label: 'Ollama: elenco dei modelli', url: tags }]
    }
  },
  {
    id: 'lmstudio', icon: 'laptop', destination: 'setup', related: ['ollama', 'reports'],
    en: {
      slug: 'lm-studio-local-server-models',
      title: 'LM Studio local server: select and test a model',
      description: 'Start the LM Studio server, match its model IDs to the app and use a short Python example to check whether a model can produce a useful review.',
      heading: 'Choose a model from the LM Studio local server',
      label: 'LM Studio server',
      intro: 'A model can appear in the server catalog before you know whether it can generate a structured review. Use a short Python function to check that the selected model understands the behavior you want to preserve.',
      sections: [
        {
          heading: 'Find the server port and model ID',
          paragraphs: ['Use a trusted private installation. This connection accepts no provider key. Check how the server handles requests and logs, especially if your code must stay on the machine.'],
          steps: [
            'In LM Studio, load a local text generation model. Open the Developer tab, start the server and note the port.',
            'On the same machine, open http://127.0.0.1:1234/v1/models using the actual port. Find the model’s id in the data array. An empty array means the server responded but offered no models.',
            'Keep that identifier handy. A display name in the desktop app may differ from the ID exposed to clients.'
          ]
        },
        {
          heading: 'Match the app to the server',
          paragraphs: ['The backend adds /v1 to the server address. The setting below shows the default. If your port differs, change it in .env beside compose.yaml in your local checkout before starting the stack.'],
          code: studioOrigin,
          steps: [
            'Run docker compose up -d from the project root. Once both services are healthy, open http://127.0.0.1:8080 and switch to Local. The static edition has no provider connection.',
            'Open Settings, choose LM Studio and load the model list. Select the ID you recorded. Refresh the list if you change models on the server.'
          ],
          note: 'If only the host can read the list, check that the server permits connections from the private Docker network. Keep the service off the public internet.'
        },
        {
          heading: 'Test the meaning of a missing value',
          paragraphs: ['Request a Python review. Suppose the discount should default to 10 only when the caller passes None. Trace the function with None, 0 and 5. The current results are 10, 10 and 5. The desired results are 10, 0 and 5.'],
          code: `def discount(value):
    return value or 10`,
          note: 'An explicit check for None preserves zero. If the review fails before you get an answer, check that the selected model can generate structured text and fits in memory. A successful catalog request tests neither capability.'
        }
      ],
      references: [{ label: 'LM Studio: start the server', url: server }, { label: 'LM Studio: list visible models', url: models }]
    },
    it: {
      slug: 'server-locale-lm-studio-scelta-modello',
      title: 'Server locale LM Studio: scegli e prova un modello',
      description: 'Avvia il server di LM Studio, identifica il modello corretto nell’app e valuta la revisione con una funzione Python che distingue zero da None.',
      heading: 'Come scegliere un modello sul server locale di LM Studio',
      label: 'Server LM Studio',
      intro: 'Un modello visibile nell’elenco del server potrebbe avere difficoltà a produrre una revisione strutturata. Con una breve funzione Python puoi valutare anche se la proposta rispetta il comportamento che vuoi ottenere.',
      sections: [
        {
          heading: 'Individua la porta e l’identificativo del modello',
          paragraphs: ['Usa un’installazione privata e fidata. Questa connessione non accetta chiavi del fornitore. Controlla dove il server inoltra le richieste e quali dati registra, soprattutto se il codice deve restare sul computer.'],
          steps: [
            'Carica in LM Studio un modello locale per generare testo. Apri la scheda Developer, avvia il server e annota la porta.',
            'Dallo stesso computer apri http://127.0.0.1:1234/v1/models adattando la porta. Cerca il campo id del modello nell’array data. Se l’array è vuoto, il server ha risposto ma non ha reso disponibile alcun modello.',
            'Annota l’identificativo. Il nome mostrato nell’app desktop può differire da quello che il server comunica ai client.'
          ]
        },
        {
          heading: 'Imposta lo stesso server nell’app',
          paragraphs: ['Il backend aggiunge /v1 all’indirizzo del server. Qui sotto trovi il valore predefinito. Se usi una porta diversa, modificala nel file .env accanto a compose.yaml nella copia locale del progetto prima di avviare i servizi.'],
          code: studioOrigin,
          steps: [
            'Esegui docker compose up -d dalla radice del progetto. Quando entrambi i servizi risultano healthy, apri http://127.0.0.1:8080 e passa alla modalità locale. La versione statica non offre questo collegamento.',
            'Apri le impostazioni, scegli LM Studio e carica i modelli. Seleziona l’identificativo annotato. Se cambi modello sul server, aggiorna l’elenco.'
          ],
          note: 'Se riesci a leggere l’elenco solo dal computer che ospita il server, verifica che il servizio accetti connessioni dalla rete privata di Docker. Evita di esporlo su Internet.'
        },
        {
          heading: 'Distingui uno sconto pari a zero da un valore assente',
          paragraphs: ['Chiedi una revisione Python. Lo sconto predefinito deve essere 10 solo quando il chiamante passa None. Segui la funzione con None, 0 e 5. Oggi restituisce 10, 10 e 5. I valori attesi sono 10, 0 e 5.'],
          code: `def discount(value):
    return value or 10`,
          note: 'Un controllo esplicito su None conserva lo zero. Se la revisione fallisce prima della risposta, verifica il supporto per il testo strutturato e la memoria disponibile per il modello. La lettura dell’elenco non verifica questi requisiti.'
        }
      ],
      references: [{ label: 'LM Studio: avvio del server', url: server }, { label: 'LM Studio: modelli visibili', url: models }]
    }
  },
  {
    id: 'webgpu', icon: 'cpu', destination: 'browser', related: ['reports', 'ollama'],
    en: {
      slug: 'explain-code-browser-webllm-webgpu',
      title: 'Explain code in your browser with WebLLM and WebGPU',
      description: 'Check WebGPU support and memory needs before downloading a browser model. Try a JavaScript example and verify the explanation with three inputs.',
      heading: 'Get a code explanation in the browser with WebLLM',
      label: 'WebLLM and WebGPU',
      intro: 'Browser AI uses WebGPU to run a small model on your device. You can ask about a few lines of code without setting up a model server or opening a provider account.',
      sections: [
        {
          heading: 'Check the cost of the first run',
          paragraphs: ['Save any edits before switching modes: the editor resets to a sample. Choose Browser AI and read the compatibility result. The check covers WebGPU and buffer limits. Available GPU memory can still be too low.'],
          steps: [
            'Budget about 300 MB for the first download and roughly 1.1 GB of GPU memory plus browser overhead for the current model. Check the requirements shown in the app.',
            'Start the download only if you accept the transfer and storage costs. The browser fetches model files from Hugging Face and runtime code from GitHub. Your snippet stays on the device.',
            'Wait for the model to be ready. Keep the example under the 2,400-character ceiling. Dense code may hit the token limit sooner.'
          ]
        },
        {
          heading: 'Ask why zero becomes 8080',
          paragraphs: ['Select JavaScript and the explanation task. Paste the function below. Before reading the response, predict the return values for undefined, 0 and 3000.'],
          code: port,
          note: 'The results are 8080, 8080 and 3000. The logical OR operator treats zero as falsy. If zero is valid and only null or undefined should trigger the default, value ?? 8080 preserves zero. Check the explanation against all three cases.'
        },
        {
          heading: 'Recover from a failed load',
          paragraphs: ['If WebGPU is unavailable, choose Demo for prepared reviews. If the check passes but loading stalls, cancel to stop the worker, close other GPU-heavy tabs and check free storage before retrying.', 'Expect a text response. The app does not execute this example or apply a fix. Export any result you need before closing the tab. Model files can remain cached; clear site data and cache on a shared device. The next session may need another download.']
        }
      ],
      references: [{ label: 'WebLLM: getting started', url: webllm }, { label: 'WebLLM: browser caching', url: cache }]
    },
    it: {
      slug: 'spiegare-codice-browser-webllm-webgpu',
      title: 'Capire il codice nel browser con WebLLM e WebGPU',
      description: 'Verifica WebGPU e memoria prima di scaricare il modello. Prova una funzione JavaScript e controlla la spiegazione con tre valori di ingresso.',
      heading: 'Come ottenere una spiegazione del codice con WebLLM nel browser',
      label: 'WebLLM e WebGPU',
      intro: 'La modalità IA nel browser usa WebGPU per eseguire un piccolo modello sul dispositivo. Puoi chiedere una spiegazione di poche righe di codice senza configurare un server o creare un account.',
      sections: [
        {
          heading: 'Valuta i requisiti del primo avvio',
          paragraphs: ['Salva le modifiche prima di cambiare modalità: l’editor riparte da un esempio. Scegli la modalità IA nel browser e leggi l’esito del controllo di compatibilità. La verifica riguarda WebGPU e i limiti dei buffer. La memoria libera della GPU potrebbe comunque essere insufficiente.'],
          steps: [
            'Per il modello attuale considera circa 300 MB di download iniziale e 1,1 GB di memoria GPU, oltre alle risorse usate dal browser. Controlla i requisiti mostrati nell’app.',
            'Avvia il download solo se accetti il consumo di traffico e spazio. Il browser scarica i file del modello da Hugging Face e il codice necessario per eseguirlo da GitHub. Il frammento di codice resta sul dispositivo.',
            'Attendi che il modello sia pronto. Rispetta il limite di 2.400 caratteri. Il codice molto denso può raggiungere prima il limite di token.'
          ]
        },
        {
          heading: 'Scopri perché lo zero diventa 8080',
          paragraphs: ['Seleziona JavaScript e chiedi una spiegazione della funzione qui sotto. Prima di leggere la risposta prova a prevedere cosa restituisce con undefined, 0 e 3000.'],
          code: port,
          note: 'I risultati sono 8080, 8080 e 3000. L’operatore OR logico considera falso anche lo zero. Se zero è valido e il valore predefinito serve solo per null o undefined, value ?? 8080 conserva lo zero. Confronta la spiegazione con tutti e tre i casi.'
        },
        {
          heading: 'Se il caricamento si interrompe',
          paragraphs: ['Se WebGPU non è disponibile, scegli Demo per consultare le revisioni già pronte. Se il controllo riesce ma il caricamento si blocca, annulla per fermare il processo, chiudi le schede che impegnano la GPU e verifica lo spazio libero prima di riprovare.', 'La risposta è testuale. L’app non esegue l’esempio né applica correzioni. Esporta i risultati che vuoi conservare prima di chiudere la scheda. I file del modello possono restare in cache: su un dispositivo condiviso cancella dati del sito e cache. Al prossimo utilizzo potrebbe servire un nuovo download.']
        }
      ],
      references: [{ label: 'WebLLM: primi passi', url: webllm }, { label: 'WebLLM: cache del browser', url: cache }]
    }
  },
  {
    id: 'reports', icon: 'files', destination: 'reports', related: ['webgpu', 'lmstudio'],
    en: {
      slug: 'compare-code-reviews-export-json-pdf',
      title: 'Compare code reviews and export JSON or PDF',
      description: 'Compare two review reports, check a proposed edit against an edge case and choose JSON for exact text or PDF for a readable handoff.',
      heading: 'Compare two code reviews and choose an export format',
      label: 'Compare and export',
      intro: 'Start with the prepared reports in Demo. You can practice comparing suggestions and checking downloaded files without sending code to a model.',
      sections: [
        {
          heading: 'Choose a meaningful pair',
          paragraphs: ['Open Reports in Demo and compare the Python average example with another prepared report. These examples cover different functions. Use them to learn where to find the reasoning and the proposed changes.'],
          steps: [
            'Find the review for metrics.py. Look for the empty-list case in the summary or suggestions. Read the original and proposed code together.',
            'Decide what an empty list should mean for your caller. Returning zero makes an empty series indistinguishable from a series of zeros. Raising an error requires the caller to handle it.',
            'Check that averaging 2 and 6 still gives 4. Record the expected empty-list behavior alongside that ordinary case before accepting an edit.'
          ],
          note: 'For a controlled comparison of your own reviews, keep the snippet, task and language fixed and vary one thing, such as the model. Reports are grouped by mode. Copy your edits before switching.'
        },
        {
          heading: 'Check the JSON before sharing',
          paragraphs: ['Export the chosen report as JSON. Open it in a local text editor and match these fields to the review on screen. The id and timestamp help distinguish repeated runs. Keep a separate record of the source version because the report has no dedicated input field.'],
          code: `id, created_at
provider, model, language, task
summary
suggestions → title, detail, before, after`,
          note: 'An empty suggestions array can accompany a text explanation. Read the summary before drawing conclusions. A report with no edits does not establish that the code is correct.'
        },
        {
          heading: 'Prepare a PDF for reading',
          paragraphs: ['Export the same report as PDF and check the code excerpts and accents. Standard PDF fonts can cause unsupported characters to appear as escape sequences. Keep JSON for exact text.', 'The interface formats downloads in the browser. The local API also provides export endpoints for API clients. Inspect both formats for quoted source before sharing. Local disk history is off by default. Clearing history leaves downloaded copies in place.']
        }
      ],
      references: [{ label: 'RFC 8259: JSON data interchange format', url: json }]
    },
    it: {
      slug: 'confrontare-revisioni-esportare-json-pdf',
      title: 'Confrontare revisioni ed esportare in JSON o PDF',
      description: 'Confronta due report, verifica una modifica con un caso limite e scegli tra JSON per conservare il testo esatto e PDF per la lettura.',
      heading: 'Come confrontare due revisioni ed esportare i report',
      label: 'Confronto ed esportazione',
      intro: 'Parti dai report già pronti in modalità Demo. Puoi confrontare i suggerimenti e controllare i file scaricati senza inviare codice a un modello.',
      sections: [
        {
          heading: 'Scegli cosa confrontare',
          paragraphs: ['Apri la sezione Report in modalità Demo e confronta l’esempio Python sulla media con un’altra revisione pronta. Le funzioni sono diverse: usa questi esempi per individuare la motivazione e la modifica proposta in ciascun report.'],
          steps: [
            'Individua la revisione di metrics.py. Cerca il caso della lista vuota nel riepilogo o nei suggerimenti. Leggi insieme il codice originale e la proposta.',
            'Decidi cosa rappresenta una lista vuota per chi chiama la funzione. Restituire zero rende indistinguibili una serie vuota e una serie di soli zeri. Sollevare un’eccezione richiede che il chiamante la gestisca.',
            'Controlla che la media di 2 e 6 dia ancora 4. Prima di accettare la modifica, annota il risultato atteso per la lista vuota accanto a questo caso ordinario.'
          ],
          note: 'Per confrontare le tue revisioni, mantieni invariati codice, attività e lingua e cambia un solo elemento, per esempio il modello. Ogni modalità ha i propri report. Copia le modifiche prima di cambiare modalità.'
        },
        {
          heading: 'Controlla il JSON prima di condividerlo',
          paragraphs: ['Esporta il report scelto in JSON. Aprilo con un editor di testo locale e confronta questi campi con la revisione a schermo. L’identificativo e la data aiutano a distinguere esecuzioni ripetute. Annota a parte la versione del sorgente: manca un campo dedicato al codice di partenza.'],
          code: `id, created_at
provider, model, language, task
summary
suggestions → title, detail, before, after`,
          note: 'Una spiegazione testuale può avere un array suggestions vuoto. Leggi il riepilogo prima di trarre conclusioni. L’assenza di modifiche proposte non dimostra che il codice sia corretto.'
        },
        {
          heading: 'Prepara il PDF per la lettura',
          paragraphs: ['Esporta lo stesso report in PDF e verifica gli estratti di codice e gli accenti. I caratteri che i font standard del PDF non supportano possono apparire come sequenze di escape. Conserva il JSON per mantenere il testo esatto.', 'L’interfaccia genera i file nel browser. Il servizio locale offre anche endpoint di esportazione per i client API. Prima della condivisione controlla se i file riportano parti del sorgente. La cronologia locale su disco è disattivata per impostazione predefinita. Cancellarla lascia intatte le copie scaricate.']
        }
      ],
      references: [{ label: 'RFC 8259: formato di scambio dati JSON', url: json }]
    }
  }
];
