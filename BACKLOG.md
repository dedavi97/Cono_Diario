# Backlog

## Tappe

- **0.2.0** modifica, eliminazione annullabile, autocompletamento di gusti e gelaterie
- **0.3.0** backup. Inizio dell'uso vero
- **0.4.0** statistiche base (numeri chiave, gusti, gelaterie, mesi) e selettore anno
- **0.5.0** statistiche avanzate (combinazioni, orari, serie, curiosità)

## Da decidere prima della 0.3.0

Davide ha chiesto "la stessa strategia di Frigo_Tracker". Lì è la sincronizzazione
con Firebase e login Google facoltativo, non un file. Da confermare:
- i gelati starebbero anche su un server Google: cambia la regola iniziale "niente online, niente Firebase"
- se tenere anche esporta/importa in un file JSON (proposta: sì, protegge anche dagli errori
  che la sincronizzazione copierebbe ovunque)
- progetto Firebase nuovo, separato da quello di Frigo_Tracker

## Regole già decise per le statistiche

- Spesa media: solo gelati con prezzo, indicando quanti sono; 0 = offerto e conta
- Voto di una gelateria: media dei voti ai gusti presi lì
- Migliore gelateria per gusto: almeno 2 voti a quel gusto in quella gelateria
- Migliori gusti: almeno 3 voti nell'anno, scritto sotto la classifica
- Combinazioni: da 2 gusti in su, l'ordine non conta
- Gusto nuovo: mai comparso in anni precedenti (nel primo anno lo sono tutti)
- Anno in corso: confronto con lo stesso periodo dell'anno prima
- Un gelato dopo mezzanotte conta per il giorno nuovo

## Idee

- Rinominare un gusto o una gelateria in tutti i gelati insieme
- Capacitor (app Android vera)
