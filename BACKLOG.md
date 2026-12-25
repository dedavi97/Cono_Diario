# Backlog

## Tappe

- **0.5.0** statistiche base (numeri chiave, gusti, gelaterie, mesi) e selettore anno
- **0.6.0** statistiche avanzate (combinazioni, orari, serie, curiosità)

## Regole già decise per le statistiche

- Spesa media: solo gelati con prezzo, indicando quanti sono; 0 = offerto e conta
- Voto di una gelateria: media dei voti ai gusti presi lì
- Migliore gelateria per gusto: almeno 2 voti a quel gusto in quella gelateria
- Migliori gusti: almeno 3 voti nell'anno, scritto sotto la classifica
- Combinazioni: da 2 gusti in su, l'ordine non conta
- Gusto nuovo: mai comparso in anni precedenti (nel primo anno lo sono tutti)
- Anno in corso: confronto con lo stesso periodo dell'anno prima
- Un gelato dopo mezzanotte conta per il giorno nuovo
- Formati: gli "altro" si suddividono per tipo (frappè, granita...)

## Scartato con Davide

- Duplicare un gelato (c'è in Frigo_Tracker, qui non serve)
- Conferma prima di eliminare e notifica con "Annulla": basta il filtro Eliminati
- Raggruppare i nomi uguali nel Diario: conta l'ordine delle date

## Idee

- Esporta/importa in un file JSON, come copia in più oltre a Firebase (protegge anche dagli errori, che la sincronizzazione copia online)
- Rinominare un gusto o una gelateria in tutti i gelati insieme
- Capacitor (app Android vera)
