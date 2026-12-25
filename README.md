# Cono Diario

Diario personale dei gelati: gusti, voti, gelaterie e statistiche per anno.
Web app per il telefono (PWA), funziona anche offline.

Versione attuale: **1.0.0**. Cosa c'è e cosa manca: [STATUS_REPORT.md](STATUS_REPORT.md).

## Uso

- **Sul telefono:** apri https://dedavi97.github.io/Cono_Diario/ con Chrome, poi menu → "Aggiungi a schermata Home" o "Installa app".
- **Sul PC:** doppio clic su `run.bat` (serve Python).

L'anteprima sul PC e il telefono hanno archivi separati.

## Dati

I gelati restano nel browser del dispositivo. Con il login Google, facoltativo, se ne tiene una copia su Firebase: gli altri utenti non possono leggerla (`firestore.rules`), chi gestisce il progetto Firebase sì. In questo repository ci sono solo il codice e nessun dato personale.

## Test

`npm test`: vedi [tests/README.md](tests/README.md).

## Licenze

Caratteri Baloo 2 e Nunito: SIL Open Font License 1.1, testi in `fonts/`.
Firebase JS SDK: Apache 2.0, testo in `js/vendor/firebase/LICENSE`.
