# Cono_Diario: contesto per Claude Code

PWA privata di Davide, usata da Android (Chrome): registra i gelati e mostra statistiche per anno.
Vanilla HTML/CSS/JS, nessun framework, nessun build step, nessuna dipendenza da installare. GitHub Pages, account dedavi97.

## Struttura

- `js/version.js`: `APP_VERSION`, unico posto. Variabile globale perché la legge anche il service worker
- `js/modello.js`: regole sui dati, solo funzioni pure
- `js/archivio.js`: UNICO modulo che legge e scrive i dati (IndexedDB)
- `js/statistiche.js`: calcoli delle statistiche, solo funzioni pure. `js/pagina-statistiche.js` li disegna (barre e SVG a mano)
- `js/elementi.js`: pezzi di pagina comuni (anello del voto, colore)
- `demo/gelati_finti.js`: gelati inventati per test e prove
- `js/app.js`: schermate. Pagine scelte dall'hash dell'indirizzo
- `js/sincronia.js`: come si uniscono telefono e account, senza sapere nulla di Firebase
- `js/firebase.js`: UNICO modulo che parla con Firebase (progetto `cono-diario`)
- `js/account.js`: quando sincronizzare, stato del backup
- `js/vendor/firebase/`: SDK 13.5.1 scaricato da gstatic.com; unica modifica: l'import di `firebase-app.js` è locale. Sta qui per funzionare offline
- `firestore.rules`: copia delle regole, Davide le pubblica a mano nella console
- `js/changelog.js`: novità mostrate in Informazioni
- `service-worker.js`: copia offline, elenco `FILE` da aggiornare per ogni file nuovo
- `strumenti/`: anteprima locale, guida del browser per i test, creazione icone. Non fa parte dell'app

## Dati (formato 2)

`{ id, quando, formato, tipoAltro, gusti: [{nome, voto}], gelateria, prezzoCent, votoCono, note, creatoIl, modificatoIl }`
- `quando` è ora locale `AAAA-MM-GGTHH:MM`; `creatoIl` e `modificatoIl` sono istanti UTC
- Campo facoltativo non compilato = `null`. Prezzo: `null` = non so, `0` = offerto
- Si votano i singoli gusti (ogni formato) e, a parte, la cialda (`votoCono`, solo cono e confezionato, secondaria nella grafica). Niente voto complessivo: provato nella 0.1.2 e tolto su richiesta di Davide
- `tipoAltro`: cos'è un gelato di formato "altro" ("Frappè"), altrimenti `null`
- Un gelato eliminato resta intero con `eliminatoIl` per 30 giorni (ripristinabile), poi ne resta il segno `{ id, eliminatoIl, modificatoIl }`, che serve a eliminarlo anche altrove. `leggiGelati()` non restituisce gli eliminati, `leggiTutto()` sì
- Online: `utenti/{uid}/gelati/{id}`, stesso gelato più `v` (versione del formato)
- Voti interi 1-10, dati con un cursore (0 = senza voto, si salva `null`). Nei confezionati il gusto è il tipo generico ("Stecco alla panna"), non la marca, che va nelle note: le statistiche devono contarli insieme
- Nomi uguali se coincide `chiaveNome()` (maiuscole, spazi e accenti ignorati)
- **Dalla 0.3.0 l'uso è vero: ogni cambio di formato deve convertire i dati**, sul telefono (`convertiArchivio`) e quelli che arrivano dall'account. I formati sconosciuti si rifiutano senza toccarli

## Backup

- Come in Frigo_Tracker: login Google facoltativo, senza login l'app resta solo locale. Il telefono è l'archivio principale
- Per ogni gelato vince `modificatoIl` più recente. Al primo collegamento, se il dispositivo ha gelati che l'account non ha, si sceglie: carica, lascia solo qui (`soloQui` nell'account), elimina
- Tempo reale con `onSnapshot`. Le risposte `fromCache` si ignorano: senza rete Firebase manda un elenco vuoto che sembrerebbe un account vuoto. Il collegamento si rifà quando torna la rete o dopo più di un minuto in secondo piano
- I test usano `tests/firebase_finto.js`: il login vero si prova solo a mano

## Regole di lavoro

- Tappe piccole: commit, test verdi, versione. Idee e decisioni in `BACKLOG.md`
- SemVer: PATCH fix, MINOR funzione nuova, MAJOR rottura. Si alza solo se cambia codice eseguito, mai per sola documentazione. Tag `vX.Y.Z`
- A ogni versione si aggiornano insieme: `version.js`, `changelog.js`, `CHANGELOG.md`, `README.md`, `STATUS_REPORT.md`, `BACKLOG.md`, l'Aiuto in `index.html` e questo file se serve
- Ogni bug corretto aggiunge il suo test; ogni statistica ha un test su dati finti
- **Push solo dopo conferma esplicita di Davide**, che prima prova in locale. Mai `git add -A`
- Dati di prova solo in `demo/`, mai dati personali su git. Repo pubblico: nei commit si usa l'email noreply di GitHub (già impostata in questo repo; dopo un nuovo clone va reimpostata)
- Davide non è uno sviluppatore: parole semplici ed esempi
- UI nello stile di Frigo_Tracker (verde pistacchio per distinguerle): tema scuro, Baloo 2 per i titoli e Nunito per il resto, colori solo come variabili CSS, un colore un solo significato (verde = azione, rosso-giallo-verde = voto tramite `coloreVoto()`, sempre con il numero accanto; blu = quantità nelle statistiche, rosso = errore ed eliminazione), pulsanti di almeno 44 px
- Testi scritti dall'utente sempre con `textContent`, mai `innerHTML`

## Immagini per Instagram

Non stanno nel repo: immagini e script che le creano (`storie.mjs` con grafica, `schermate.mjs` semplici) sono in `Downloads/Cono_Diario_storie` sul PC di Davide. Si lanciano dalla cartella del progetto: `node <script> <cartella di uscita>`. Solo gelati e gelaterie inventati, 1080×1920.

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
