# Cono_Diario: contesto per Claude Code

PWA privata di Davide, usata da Android (Chrome): registra i gelati e mostra statistiche per anno.
Vanilla HTML/CSS/JS, nessun framework, nessun build step, nessuna dipendenza. GitHub Pages, account dedavi97.

## Struttura

- `js/version.js`: `APP_VERSION`, unico posto. Variabile globale perché la legge anche il service worker
- `js/modello.js`: regole sui dati, solo funzioni pure
- `js/archivio.js`: UNICO modulo che legge e scrive i dati (IndexedDB)
- `js/app.js`: schermate. Pagine scelte dall'hash dell'indirizzo
- `js/changelog.js`: novità mostrate in Informazioni
- `service-worker.js`: copia offline, elenco `FILE` da aggiornare per ogni file nuovo
- `strumenti/`: anteprima locale, guida del browser per i test, creazione icone. Non fa parte dell'app

## Dati (formato 1)

`{ id, quando, formato, tipoAltro, gusti: [{nome, voto}], gelateria, prezzoCent, votoCono, note, creatoIl, modificatoIl }`
- `quando` è ora locale `AAAA-MM-GGTHH:MM`; `creatoIl` e `modificatoIl` sono istanti UTC
- Campo facoltativo non compilato = `null`. Prezzo: `null` = non so, `0` = offerto
- Si votano i singoli gusti (ogni formato) e, a parte, la cialda (`votoCono`, solo cono e confezionato, secondaria nella grafica). Niente voto complessivo: provato nella 0.1.2 e tolto su richiesta di Davide
- `tipoAltro`: cos'è un gelato di formato "altro" ("Frappè"), altrimenti `null`; manca nei gelati salvati prima della 0.2.0
- L'eliminazione cancella davvero il gelato; "Annulla" lo riscrive identico
- Voti interi 1-10, dati con un cursore (0 = senza voto, si salva `null`). Nei confezionati il gusto è il tipo generico ("Stecco alla panna"), non la marca, che va nelle note: le statistiche devono contarli insieme
- Nomi uguali se coincide `chiaveNome()` (maiuscole, spazi e accenti ignorati)
- Fino alla 0.2.x i formati vecchi si rifiutano con un messaggio. **Dalla 0.3.0 l'uso è vero: ogni cambio di formato deve convertire i dati**

## Regole di lavoro

- Tappe piccole: commit, test verdi, versione. Tappe e decisioni aperte in `BACKLOG.md`
- SemVer: PATCH fix, MINOR funzione nuova, MAJOR rottura. Si alza solo se cambia codice eseguito, mai per sola documentazione. Tag `vX.Y.Z`
- A ogni versione si aggiornano insieme: `version.js`, `changelog.js`, `CHANGELOG.md`, `README.md`, `STATUS_REPORT.md`, `BACKLOG.md`, l'Aiuto in `index.html` e questo file se serve
- Ogni bug corretto aggiunge il suo test; ogni statistica ha un test su dati finti
- **Push solo dopo conferma esplicita di Davide**, che prima prova in locale. Mai `git add -A`
- Dati di prova solo in `demo/`, mai dati personali su git. Repo pubblico: nei commit si usa l'email noreply di GitHub (già impostata in questo repo; dopo un nuovo clone va reimpostata)
- Davide non è uno sviluppatore: parole semplici ed esempi
- UI: tema scuro, Inter, colori solo come variabili CSS, un colore un solo significato (verde = azione, giallo = voto, rosso = errore), pulsanti di almeno 44 px
- Testi scritti dall'utente sempre con `textContent`, mai `innerHTML`

## Ambiente

- Windows 11, Node 24, Python 3.12, Chrome ed Edge. `gh` non installato
- Anteprima: `run.bat`, porta 8430 (Frigo_Tracker usa 8420). Test: `npm test`, porta 8431

## Trappole

- **Indirizzo condiviso:** le app su dedavi97.github.io usano lo stesso spazio del browser. Archivio `cono_diario` e cache `cono-diario-*` hanno nomi propri. Il service worker di Frigo_Tracker (v2.3.0) cancella le cache di tutte le app quando si aggiorna: per questo all'avvio la nostra copia si controlla e si ricostruisce
- **Cambiare indirizzo o passare a Capacitor = archivio vuoto:** i dati vanno trasferiti con il backup
- **Copia offline:** i file si leggono prima dalla copia. Senza alzare `APP_VERSION` i telefoni non vedono le modifiche. In localhost è spenta; si accende con `/?offline=1`
- **`python -m http.server`** su Windows può servire i `.js` con il tipo sbagliato: usare `strumenti/anteprima.py`
- **Mai `toISOString()`** per la data di un gelato: è in UTC, di notte cambia giorno
- GitHub Pages distingue maiuscole e minuscole nei nomi dei file, Windows no
