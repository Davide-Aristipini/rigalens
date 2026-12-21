# RigaLens · Installazione e primo utilizzo

[Sito italiano](https://davide-aristipini.github.io/rigalens/it/) · [Prova la sandbox](https://davide-aristipini.github.io/rigalens/app/#/workspace?lang=it) · [Guide](https://davide-aristipini.github.io/rigalens/it/guide/) · [English](usage.md)

## Provalo senza installare nulla

Apri la sandbox, lascia attiva **Demo** e seleziona `metrics.py` dal menu sopra l’editor. Premi **Avvia demo**. La revisione è precalcolata e non consuma credito API.

1. Leggi la sintesi. La funzione calcola una media, ma con una lista vuota divide per zero.
2. Espandi il primo suggerimento e confronta **Prima** e **Dopo**. Il controllo proposto solleva `ValueError` se mancano osservazioni.
3. Considera due casi: `[2, 4]` deve dare `3`, mentre `[]` deve seguire la regola scelta per i dati mancanti. Verifica che il chiamante sappia gestire l’eccezione.
4. In **Report** premi **Confronta** e scegli due revisioni dai menu A e B. **JSON** conserva il testo completo; **PDF** è adatto alla lettura. Controlla gli estratti di codice prima di condividerli.

![Esempio dell’area di lavoro](images/workspace.png)

## Installazione locale con Docker

Installa [Git](https://git-scm.com/downloads) e [Docker Compose](https://docs.docker.com/compose/install/). Su Windows e macOS avvia Docker Desktop con container Linux. Su Linux è sufficiente Docker Engine con il plugin Compose v2 o successivo.

Apri PowerShell o il terminale nella cartella in cui vuoi scaricare il progetto:

```sh
git --version
docker version
docker compose version
git clone https://github.com/Davide-Aristipini/rigalens.git
cd rigalens
docker compose up -d
docker compose ps
```

La prima volta Docker scarica immagini e dipendenze pubbliche. Non servono file `.env`, chiavi API o una GPU per l’avvio. Se hai già scaricato il progetto, esegui gli ultimi due comandi nella cartella che contiene `compose.yaml`.

Quando entrambi i servizi risultano `healthy`, visita **[http://127.0.0.1:8080](http://127.0.0.1:8080)**. Premi **EN** nell’intestazione per passare all’italiano. Il [controllo del backend](http://127.0.0.1:8080/api/health) deve restituire `{"status":"ok"}`. Mantieni l’accesso limitato al tuo computer.

## Come analizzare il tuo codice

La modalità Demo contiene esempi in sola lettura. Per scrivere nell’editor scegli una delle seguenti modalità. Copia eventuali modifiche prima di cambiare modalità: l’editor viene ripristinato.

### IA nel browser

1. Seleziona **IA nel browser**. Il controllo di compatibilità WebGPU non scarica il modello.
2. Verifica i requisiti: circa 300 MB di download e 1,1 GB di memoria GPU oltre al consumo del browser. Se vuoi procedere, seleziona la casella di consenso e premi **Scarica modello**. Puoi annullare il caricamento.
3. Quando il modello è pronto, inserisci un esempio breve, indica il linguaggio e scegli l’attività. Il limite è 2.400 caratteri. Il risultato è testuale.

I file del modello possono restare nella cache. Su un dispositivo condiviso controlla e rimuovi i dati del sito quando hai finito.

### Modelli locali

Avvia [Ollama](https://davide-aristipini.github.io/rigalens/it/guide/collegare-docker-ollama-revisione-codice/) o [LM Studio](https://davide-aristipini.github.io/rigalens/it/guide/server-locale-lm-studio-scelta-modello/) con un modello di testo disponibile. RigaLens non installa questi servizi. Dall’app Docker apri **Impostazioni → Locale**, seleziona il fornitore e premi **Carica modelli**. Scegli un modello, poi apri l’area di lavoro. Il server deve supportare risposte strutturate.

### Account cloud personale

Solo dall’installazione locale puoi selezionare OpenAI, Google Gemini o Anthropic. Leggi l’avviso sul destinatario: il servizio locale inoltra la chiave e, per la revisione, il codice al fornitore scelto. Sono possibili costi sul tuo account.

Inserisci la chiave nel campo mascherato e premi Invio. Se esci dal campo prima di confermare, il testo viene eliminato. Carica i modelli, scegline uno e apri l’area di lavoro. Al termine usa **Dimentica chiave API**. La pagina elimina la chiave dalla propria memoria dopo dieci minuti, quando cambi fornitore o modalità e quando la lasci. Per revocarla devi intervenire presso il fornitore.

### Avvio e risultati

Rimuovi segreti e dati personali dal codice. Indica il linguaggio e scegli revisione, spiegazione, documentazione o refactoring. Controlla il destinatario e premi **Avvia analisi** oppure Ctrl+Invio, su macOS Comando+Invio. In locale il limite è 12.000 caratteri. Le proposte non vengono applicate automaticamente. Verificale con i tuoi test.

## Storico, arresto e aggiornamento

Lo storico su disco è disattivato. Per abilitarlo copia `.env.example` in `.env`, imposta `HISTORY_ENABLED=true` e ripeti `docker compose up -d`. I report possono contenere estratti del codice. Per eliminarli scegli **Locale → Report → Cancella cronologia** mentre lo storico è attivo. I file scaricati vanno eliminati separatamente. Non inserire mai le chiavi in `.env`.

Per arrestare i servizi senza cancellare il volume:

```sh
docker compose down
```

Per aggiornare una copia Git dopo aver controllato le modifiche locali:

```sh
git pull --ff-only
docker compose up -d --build --wait
```

## Problemi comuni

| Sintomo | Controllo |
| --- | --- |
| Docker non risponde | Avvia il motore e verifica che `docker version` mostri anche il server. |
| La porta 8080 è occupata | Arresta l’altra istanza locale prima di avviare questa. |
| Manca la modalità Locale | Apri l’indirizzo Docker su `127.0.0.1`, non la sandbox del sito. |
| Non compaiono modelli | Verifica server, porta e connessione dalla rete Docker. Un servizio limitato al loopback dell’host potrebbe essere irraggiungibile dal container. Evita di esporlo su Internet. |
| WebGPU non disponibile | Usa Demo o l’installazione locale. |
| Non trovo un report | Controlla la modalità selezionata. I risultati della sessione terminano alla chiusura della pagina, salvo lo storico locale esplicitamente attivato. |

[Privacy in italiano](https://davide-aristipini.github.io/rigalens/it/privacy/) · [Configurazione dei provider](providers.md) · [Segnalazioni di sicurezza](../SECURITY.md)
