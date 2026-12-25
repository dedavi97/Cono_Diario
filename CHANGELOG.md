# Changelog

## 1.0.0 "Cono completo" (2026-12-25)

- Prima versione completa rispetto al documento di avvio
- Statistiche: coppie e combinazioni ripetute, giorno della settimana, momento della giornata, giorno record, serie e pausa più lunghe
- Curiosità: primo, ultimo e più caro dell'anno; confronto con l'anno prima, a parità di periodo per l'anno in corso

## 0.5.0 "Tirare le somme" (2026-12-25)

- Statistiche per anno: numeri chiave, gusti (più mangiati, migliori, nuovi), gelaterie (più frequentate, migliore per gusto), gelati e spesa per mese, formati e voto alla cialda
- Colore dei voti sfumato dal rosso al verde passando per il giallo

## 0.4.1 "Silenzio" (2026-12-25)

- Tolta la notifica con "Annulla" dopo l'eliminazione: si ripristina dal filtro Eliminati

## 0.4.0 "Aria di frigo" (2026-12-25)

- Interfaccia nello stile di Frigo_Tracker: testata con stato del backup e account, anello con la media dei voti, filtri per formato, pulsante "+" centrale, aiuto a sezioni; font Baloo 2 e Nunito
- Diario diviso per mese con numero di gelati e spesa
- Eliminati ripristinabili per 30 giorni
- Sincronizzazione in tempo reale tra dispositivi
- Primo accesso: elenco dei gelati solo locali e tre scelte (carica, lascia solo qui, elimina)

## 0.3.0 "Scorta" (2026-12-25)

- Backup facoltativo: login Google e sincronizzazione con Firebase
- Conferma prima di caricare i gelati già presenti sul telefono
- Formato dati 2, con conversione automatica dal formato 1

## 0.2.0 "Ripensamento" (2026-12-25)

- Modifica di un gelato toccandolo nel Diario
- Eliminazione annullabile entro 10 secondi
- Suggerimenti da gusti, gelaterie e tipi di "altro" già usati
- Formato "Altro": campo facoltativo "Che cos'è?" (frappè, granita...)
- L'avviso di versione nuova non viene più perso se ne compare un altro

## 0.1.3 "Pistacchio" (2026-12-25)

- Palette e icona verdi
- Note nel modulo: un gusto alla volta, ognuno con il suo voto, poi la cialda
- Rimosso il voto complessivo al gelato introdotto nella 0.1.2, mai pubblicata

## 0.1.2 "Cursore" (2026-12-25)

- Voto complessivo al gelato, per tutti i formati
- Voti con cursore da 1 a 10 a passi interi; tutto a sinistra = senza voto
- Voto alla cialda in secondo piano, solo per cono e confezionato

## 0.1.1 "Stecco alla panna" (2026-12-25)

- Confezionati: Aiuto ed esempio nel modulo suggeriscono il tipo generico ("Stecco alla panna"), non la marca

## 0.1.0 "Prima pallina" (2026-12-25)

- Inserimento di un gelato: formato, gusti con voto, voto al cono, data e ora, gelateria, prezzo, note
- Diario con i gelati dal più recente
- Archivio IndexedDB con tipo e versione del formato, richiesta di storage persistente
- App installabile e utilizzabile offline, con avviso quando esce una versione nuova
- Impostazioni, Aiuto e Informazioni
