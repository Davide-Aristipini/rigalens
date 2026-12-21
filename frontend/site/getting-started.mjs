const source = 'https://github.com/Davide-Aristipini/rigalens';
const requirements = `git --version
docker version
docker compose version`;
const install = `git clone ${source}.git
cd rigalens
docker compose up -d
docker compose ps`;
const update = `git pull --ff-only
docker compose up -d --build --wait`;
const stop = 'docker compose down';
const example = `def average(values):
    total = sum(values)
    return total / len(values)`;

export const gettingStarted = [
  {
    id:'install', icon:'Terminal', destination:'setup', related:['use','ollama'],
    en:{
      slug:'install-rigalens-docker', title:'Install RigaLens with Docker Compose',
      label:'Install RigaLens', heading:'Install RigaLens with Docker Compose',
      description:'Install RigaLens on Windows, macOS or Linux. Start the UI and FastAPI companion, check both containers, update the app and stop it safely.',
      intro:'Use the online demo for prepared reviews. Install the local version to connect a model server or bring your own cloud key. The local workspace starts without an API key.',
      sections:[
        {
          heading:'Check Git and Docker',
          paragraphs:['Install Git. On Windows or macOS, start Docker Desktop with Linux containers. On Linux, use Docker Engine with the Compose plugin. Open PowerShell or a terminal and check the tools.'],
          code:requirements,
          note:'Docker must show both a client and a server. If only the client appears, start the Docker engine. Use Compose v2 or newer. The first build needs internet access to download public dependencies.',
        },
        {
          heading:'Download the project and start both services',
          paragraphs:['Choose a directory for the project. If you already have a checkout, open its root directory and run just the two Docker commands. Leave the default settings in place for your first run.'],
          code:install,
          note:'Wait for frontend and backend to show healthy. If port 8080 is already in use, stop the other service or the static preview and try again. Keep the binding on loopback.',
        },
        {
          heading:'Check your installation',
          paragraphs:['Open http://127.0.0.1:8080 in your browser. The address http://127.0.0.1:8080/api/health should return {"status":"ok"}.'],
          steps:[
            'Choose Try the sandbox. The checkout.ts example opens with two prepared suggestions.',
            'Open Settings. Demo, Browser AI and Local should be available on the Docker installation. Only the first two appear on the website.',
            'For a local model, start Ollama or LM Studio separately. Select Local, choose the provider, load the model list and select a text model. The Compose stack does not install a model for you.',
          ],
        },
        {
          heading:'Update an existing checkout',
          paragraphs:['First export important reports and review local edits. From the project directory, update the source and rebuild. If Git reports conflicting changes, stop and resolve them before proceeding.'],
          code:update,
        },
        {
          heading:'Stop the app without deleting reports',
          paragraphs:['Run the command below in the same project directory. Start again with docker compose up -d. Disk history is off by default. When enabled, its named volume survives a normal shutdown. Use the Reports view to clear saved results while history is enabled.'],
          code:stop,
        },
      ],
      references:[
        {label:'RigaLens source on GitHub',url:source},
        {label:'Install Git',url:'https://git-scm.com/downloads'},
        {label:'Install Docker Compose',url:'https://docs.docker.com/compose/install/'},
      ],
    },
    it:{
      slug:'installare-rigalens-docker', title:'Come installare RigaLens con Docker Compose',
      label:'Installazione', heading:'Come installare RigaLens con Docker Compose',
      description:'Installa RigaLens su Windows, macOS o Linux. Avvia interfaccia e backend, verifica i container e scopri come aggiornare e arrestare il progetto.',
      intro:'Per provare gli esempi basta il sito. Installa la versione locale per collegare un server di modelli o usare la tua chiave cloud. Per avviare il progetto non serve alcuna chiave API.',
      sections:[
        {
          heading:'Verifica Git e Docker',
          paragraphs:['Installa Git. Su Windows o macOS avvia Docker Desktop con container Linux. Su Linux puoi usare Docker Engine con il plugin Compose. Apri PowerShell o il terminale e verifica gli strumenti.'],
          code:requirements,
          note:'Docker deve mostrare sia il client sia il server. Se compare solo il client, avvia il motore Docker. Usa Compose v2 o successivo. La prima build richiede Internet per scaricare le dipendenze pubbliche.',
        },
        {
          heading:'Scarica il progetto e avvia i servizi',
          paragraphs:['Scegli una cartella dove scaricare il progetto. Se hai già una copia del repository, entra nella sua cartella principale ed esegui solo i due comandi Docker. Per il primo avvio mantieni le impostazioni predefinite.'],
          code:install,
          note:'Attendi che frontend e backend mostrino lo stato healthy. Se la porta 8080 è occupata, arresta il servizio in conflitto o la demo statica e riprova. Mantieni l’accesso limitato al computer locale.',
        },
        {
          heading:'Controlla che l’installazione funzioni',
          paragraphs:['Apri http://127.0.0.1:8080 nel browser. L’indirizzo http://127.0.0.1:8080/api/health dovrebbe restituire {"status":"ok"}.'],
          steps:[
            'Premi EN nell’intestazione per passare all’italiano. Seleziona Prova la sandbox. Si apre checkout.ts con due suggerimenti già pronti.',
            'Apri Impostazioni. L’installazione Docker offre Demo, IA nel browser e Locale. Sul sito web trovi solo le prime due modalità.',
            'Per usare un modello locale avvia separatamente Ollama o LM Studio. Seleziona Locale, scegli il fornitore, carica l’elenco e seleziona un modello di testo. Docker Compose non installa il modello.',
          ],
        },
        {
          heading:'Aggiorna una copia esistente',
          paragraphs:['Esporta i report importanti e controlla le modifiche locali. Nella cartella del progetto aggiorna il codice e ricostruisci i container. Se Git segnala conflitti, fermati e risolvili prima di proseguire.'],
          code:update,
        },
        {
          heading:'Arresta l’app senza eliminare i report',
          paragraphs:['Esegui il comando qui sotto nella stessa cartella. Per riavviare usa docker compose up -d. Lo storico su disco è disattivato di default. Se lo abiliti, il volume Docker sopravvive al normale arresto. Per eliminare i report salvati usa la sezione Report mentre lo storico è attivo.'],
          code:stop,
        },
      ],
      references:[
        {label:'Codice di RigaLens su GitHub',url:source},
        {label:'Installare Git',url:'https://git-scm.com/downloads'},
        {label:'Installare Docker Compose',url:'https://docs.docker.com/compose/install/'},
      ],
    },
  },
  {
    id:'use', icon:'BookOpen', destination:'workspace', related:['reports','webgpu'],
    en:{
      slug:'how-to-use-rigalens', title:'How to use RigaLens for your first code review',
      label:'First review', heading:'Your first code review with RigaLens',
      description:'Follow a Python review in the free sandbox. Understand the suggestion, compare two reports and choose how to review a snippet of your own.',
      intro:'Try the whole workflow without installing anything. The exercise uses a prepared Python report. It does not send your code to a provider or download a model.',
      sections:[
        {
          heading:'Open a sample in the sandbox',
          paragraphs:['Select Try the sandbox and keep Demo selected. In the file menu above the editor, choose metrics.py. You should see this read-only function.'],
          code:example,
          note:'Predict the result for [2, 4], then for []. The first answer is 3. The second call divides by zero.',
        },
        {
          heading:'Read the proposed change',
          paragraphs:['Select Run demo. The prepared report appears beside the editor or below it on a phone. Open the first suggestion to compare Before and After.'],
          steps:[
            'Read the summary to find the assumption: the list contains at least one observation.',
            'Check that the proposed guard raises ValueError for empty input. Ask whether the caller can handle that exception.',
            'Check that [2, 4] still returns 3. The app displays code as text. Run your own tests separately before using a change.',
          ],
        },
        {
          heading:'Compare and save reports',
          paragraphs:['Open Reports and choose Compare. Choose two different results in the A and B selectors. The demo has three examples; your dashboard shows counts for the current mode only.'],
          note:'Use JSON for the complete report text and PDF for reading. Check for source excerpts before sharing. Closing the tab ends the session; keep an export if you need it.',
        },
        {
          heading:'Review your own code',
          paragraphs:['Copy your work before switching modes, as the editor resets. Choose Browser AI to run on a WebGPU device or install the local companion to select another provider. Remove all sensitive data before submitting.'],
          steps:[
            'In Browser AI, read the download size and requirements. Opt in only if you want to load the model. If the browser is unsupported, the demo remains available.',
            'In a local installation, open Settings → Local. Choose a provider and load its models. Cloud keys stay in page memory for up to ten minutes and usage may be billed by the provider.',
            'Open Workspace, paste a small snippet, set the programming language and select a task. Check the destination. Select Run analysis or press Ctrl+Enter (Command+Enter on macOS).',
          ],
        },
      ],
      references:[{label:'Provider configuration',url:`${source}/blob/main/docs/providers.md`}],
    },
    it:{
      slug:'come-usare-rigalens', title:'Come usare RigaLens per la prima code review',
      label:'Primo utilizzo', heading:'La tua prima code review con RigaLens',
      description:'Segui una revisione Python nella sandbox gratuita. Leggi i suggerimenti, confronta due report e scegli come analizzare un tuo frammento di codice.',
      intro:'Puoi provare l’intero percorso senza installare nulla. L’esercizio usa un report Python precalcolato. Non invia il codice a un fornitore e non scarica modelli.',
      sections:[
        {
          heading:'Apri un esempio nella sandbox',
          paragraphs:['Seleziona Prova la sandbox e lascia attiva la modalità Demo. Dal menu dei file sopra l’editor scegli metrics.py. Vedrai questa funzione in sola lettura.'],
          code:example,
          note:'Prevedi il risultato con [2, 4] e poi con []. Nel primo caso la media è 3. Nel secondo la funzione divide per zero.',
        },
        {
          heading:'Leggi la modifica proposta',
          paragraphs:['Seleziona Avvia demo. Il report precalcolato compare accanto all’editor, oppure più in basso su uno smartphone. Apri il primo suggerimento per confrontare Prima e Dopo.'],
          steps:[
            'Leggi la sintesi e individua il presupposto: la lista contiene almeno un’osservazione.',
            'Verifica che il controllo proposto sollevi ValueError se la lista è vuota. Chiediti se il codice che chiama la funzione gestisce l’eccezione.',
            'Verifica che [2, 4] dia ancora 3. L’app mostra il codice come testo. Esegui i test nel tuo ambiente prima di adottare una modifica.',
          ],
        },
        {
          heading:'Confronta e salva i report',
          paragraphs:['Apri Report e scegli Confronta. Seleziona due risultati diversi nei menu A e B. La demo contiene tre esempi. La dashboard mostra solo i conteggi della modalità attiva.'],
          note:'Usa il JSON per il testo completo e il PDF per la lettura. Prima della condivisione controlla gli estratti di codice. La chiusura della scheda termina la sessione: esporta i risultati che vuoi conservare.',
        },
        {
          heading:'Analizza il tuo codice',
          paragraphs:['Copia il lavoro prima di cambiare modalità: l’editor viene ripristinato. Scegli IA nel browser per usare un dispositivo WebGPU oppure installa il servizio locale per scegliere un altro fornitore. Rimuovi i dati sensibili prima dell’invio.'],
          steps:[
            'In IA nel browser controlla dimensioni e requisiti. Dai il consenso solo se desideri scaricare il modello. Se il dispositivo è incompatibile, la demo rimane disponibile.',
            'Nell’installazione locale apri Impostazioni → Locale. Scegli un fornitore e carica i modelli. Una chiave cloud resta nella memoria della pagina per un massimo di dieci minuti. Il fornitore può addebitare i costi sul tuo account.',
            'Apri Area di lavoro, incolla un breve frammento, indica il linguaggio e scegli un’attività. Controlla la destinazione. Premi Avvia analisi o Ctrl+Invio (Comando+Invio su macOS).',
          ],
        },
      ],
      references:[{label:'Configurazione dei fornitori',url:`${source}/blob/main/docs/providers.md`}],
    },
  },
];
