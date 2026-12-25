// UNICO modulo che legge e scrive i dati (IndexedDB).
// Il resto dell'app usa solo le funzioni esportate qui: per cambiare tipo di
// archivio un domani basta riscrivere questo file.
import { TIPO_DATI, VERSIONE_DATI } from './modello.js';

// Nome proprio dell'app: le altre app su dedavi97.github.io condividono
// lo stesso spazio del browser.
const NOME_DB = 'cono_diario';
const NOME_DB_VERSIONE = 1; // struttura delle tabelle, da non confondere con VERSIONE_DATI

let apertura = null;

const attendi = (richiesta) => new Promise((ok, no) => {
  richiesta.onsuccess = () => ok(richiesta.result);
  richiesta.onerror = () => no(richiesta.error);
});

async function apri() {
  const richiesta = indexedDB.open(NOME_DB, NOME_DB_VERSIONE);
  richiesta.onupgradeneeded = () => {
    const db = richiesta.result;
    db.createObjectStore('gelati', { keyPath: 'id' });
    db.createObjectStore('info').put({ tipo: TIPO_DATI, versione: VERSIONE_DATI }, 'formato');
  };
  const db = await attendi(richiesta);
  // Se un'altra scheda deve aggiornare o cancellare l'archivio, non la blocchiamo.
  db.onversionchange = () => { db.close(); apertura = null; };
  db.onclose = () => { apertura = null; };

  const formato = await attendi(db.transaction('info').objectStore('info').get('formato'));
  if (formato?.tipo !== TIPO_DATI || formato?.versione !== VERSIONE_DATI) {
    db.close();
    throw new Error(
      `I dati su questo telefono hanno un formato che questa versione dell’app non sa leggere `
      + `(trovato: ${formato?.versione ?? 'sconosciuto'}, atteso: ${VERSIONE_DATI}). Non ho modificato nulla.`,
    );
  }
  return db;
}

function database() {
  // Se l'apertura fallisce, al tentativo dopo si riprova da capo.
  apertura ??= apri().catch((e) => { apertura = null; throw e; });
  return apertura;
}

export async function leggiGelati() {
  const db = await database();
  return attendi(db.transaction('gelati').objectStore('gelati').getAll());
}

// Nuovo o modificato: a parità di id sostituisce quello esistente.
export const salvaGelato = (gelato) => scrivi((tabella) => tabella.put(gelato));

export const eliminaGelato = (id) => scrivi((tabella) => tabella.delete(id));

// Termina solo quando la modifica è davvero scritta.
async function scrivi(operazione) {
  const db = await database();
  await new Promise((ok, no) => {
    const t = db.transaction('gelati', 'readwrite', { durability: 'strict' });
    t.oncomplete = ok;
    t.onabort = () => no(t.error ?? new Error('Scrittura annullata dal browser.'));
    operazione(t.objectStore('gelati'));
  });
}

// true = concesso, false = non concesso, null = il browser non lo supporta
export async function statoPersistenza() {
  return navigator.storage?.persisted ? navigator.storage.persisted() : null;
}

export async function chiediPersistenza() {
  return navigator.storage?.persist ? navigator.storage.persist() : null;
}
