# Test

Dalla cartella del progetto: `npm test`. Nessuna libreria da installare.

- `modello.test.js`: regole sui dati (nomi, prezzi, date, voti, campi obbligatori)
- `progetto.test.js`: versione uguale ovunque, copia offline completa, dati toccati solo da `archivio.js`
- `browser.test.js`: l'app vera in un Chrome invisibile con profilo temporaneo (inserimento, archivio, errori, offline)

Servono Node 22 o successivo, Python e Chrome o Edge. Se il browser è altrove,
indicarne il percorso nella variabile `BROWSER_TEST`.

Non coperti: installazione, tastiera e concessione dello storage persistente su un Android vero.
