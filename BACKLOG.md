# Backlog

## Tappe

Tutte concluse con la 1.0.0. Da qui si parte dalle idee in fondo o da ciò che emerge usando l'app.

## Proposta per la 1.1.0 (Davide non ha ancora deciso)

Nata il 25/12/2026, quando Davide ha pensato di far conoscere l'app su Instagram. Da fare prima di un annuncio pubblico; tra pochi amici si può aspettare.

- **Meno letture da Firebase:** oggi ogni apertura, e ogni ritorno dopo più di un minuto, rilegge tutti i gelati dell'account. Scaricare solo quelli cambiati. Attenzione: `modificatoIl` viene dall'orologio del telefono, che può essere sbagliato; per sapere cosa è cambiato serve un'ora scritta dal server
- **Pagina sulla privacy:** chi accede salva email e gelati nel progetto Firebase di Davide, che dalla console può vederli. Correggere anche l'Aiuto in `index.html`, che dice "solo il tuo account può leggerli"
- **"Cancella i miei dati online":** oggi manca. Esci lascia i dati nell'account
- **iPhone:** mai provato, l'app è provata solo su Android. Provarla o dirlo

### Quante persone regge il piano gratuito (Spark)

Limiti controllati il 25/12/2026: 50.000 letture, 20.000 scritture e 20.000 eliminazioni al giorno, 1 GiB di dati, 10 GiB di traffico al mese; login fino a 50.000 utenti al mese. Il conteggio giornaliero riparte a mezzanotte del Pacifico, le 9 circa in Italia. Fonti: https://firebase.google.com/docs/firestore/quotas e https://firebase.google.com/docs/firestore/pricing

Il limite vero sono le letture: gelati nell'account × aperture al giorno. Con 100 gelati e 4 aperture (stima) sono 400 letture a persona, cioè circa 125 persone attive al giorno. Con 50 gelati e 3 aperture circa 330, con 300 e 5 circa 33. Chi non fa il login non consuma nulla.

## Regole delle statistiche

- Spesa media: solo gelati con prezzo, indicando quanti sono; 0 = offerto e conta
- Voto di una gelateria: media dei voti ai gusti presi lì
- Migliore gelateria per gusto: almeno 2 voti a quel gusto in quella gelateria
- Migliori gusti: almeno 3 voti nell'anno, scritto sotto la classifica
- Combinazioni: da 2 gusti in su, l'ordine non conta
- Gusto nuovo: mai comparso in anni precedenti (nel primo anno lo sono tutti)
- Anno in corso: confronto con lo stesso periodo dell'anno prima
- Un gelato dopo mezzanotte conta per il giorno nuovo
- Fasce: mattina 5-12, pranzo 12-15, pomeriggio 15-19, sera 19-23, notte 23-5
- Combinazioni: si mostrano solo quelle ripetute almeno 2 volte
- Serie, pause e record: dentro l'anno; a pari merito la più recente
- Formati: gli "altro" si suddividono per tipo (frappè, granita...)

## Scartato con Davide

- Duplicare un gelato (c'è in Frigo_Tracker, qui non serve)
- Conferma prima di eliminare e notifica con "Annulla": basta il filtro Eliminati
- Raggruppare i nomi uguali nel Diario: conta l'ordine delle date

## Idee

- Esporta/importa in un file JSON, come copia in più oltre a Firebase (protegge anche dagli errori, che la sincronizzazione copia online)
- Rinominare un gusto o una gelateria in tutti i gelati insieme
- Capacitor (app Android vera)
