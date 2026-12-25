# Backlog

## Tappe

- **0.2.0** modifica, eliminazione annullabile, autocompletamento di gusti e gelaterie
- **0.3.0** backup con Firebase. Inizio dell'uso vero
- **0.4.0** statistiche base (numeri chiave, gusti, gelaterie, mesi) e selettore anno
- **0.5.0** statistiche avanzate (combinazioni, orari, serie, curiosità)

## Backup: deciso con Davide

Fino alla 0.2.x nessun backup. Poi Firebase come in Frigo_Tracker: login Google facoltativo
e sincronizzazione; senza login l'app resta solo locale. Sostituisce esporta/importa in JSON
previsto nel documento iniziale. Il momento lo sceglie Claude: 0.3.0, dopo modifica ed
eliminazione (anche le eliminazioni vanno sincronizzate) e prima dell'uso vero.
- Progetto Firebase nuovo, separato da quello di Frigo_Tracker: lo crea Davide, con istruzioni
- Regole Firestore: ognuno legge e scrive solo i propri gelati
- Aggiornare Aiuto e Impostazioni: con il login i dati stanno anche sui server Google

## Regole già decise per le statistiche

- Spesa media: solo gelati con prezzo, indicando quanti sono; 0 = offerto e conta
- Voto di una gelateria: media dei voti ai gusti presi lì. Da riconfermare nella 0.4.0: ora esiste il voto complessivo al gelato (proposta: usare quello)
- Migliore gelateria per gusto: almeno 2 voti a quel gusto in quella gelateria
- Migliori gusti: almeno 3 voti nell'anno, scritto sotto la classifica
- Combinazioni: da 2 gusti in su, l'ordine non conta
- Gusto nuovo: mai comparso in anni precedenti (nel primo anno lo sono tutti)
- Anno in corso: confronto con lo stesso periodo dell'anno prima
- Un gelato dopo mezzanotte conta per il giorno nuovo

## Idee

- Esporta/importa in un file JSON, come copia in più oltre a Firebase
- Rinominare un gusto o una gelateria in tutti i gelati insieme
- Capacitor (app Android vera)
