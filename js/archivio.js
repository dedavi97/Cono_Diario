// UNICO modulo che legge e scrive i dati (IndexedDB).
// Il resto dell'app usa solo le funzioni esportate qui: per cambiare tipo di
// archivio un domani basta riscrivere questo file.
import { TIPO_DATI, VERSIONE_DATI, convertiDaFormato1, giorniRimasti, segnaEliminato, soloSegno } from './modello.js';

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

  let formato = await attendi(db.transaction('info').objectStore('info').get('formato'));
  if (formato?.tipo === TIPO_DATI && formato.versione === 1) formato = await convertiArchivio(db);
  if (formato?.tipo !== TIPO_DATI || formato?.versione !== VERSIONE_DATI) {
    db.close();
    throw new Error(
      `I dati su questo telefono hanno un formato che questa versione dell’app non sa leggere `
      + `(trovato: ${formato?.versione ?? 'sconosciuto'}, atteso: ${VERSIONE_DATI}). Non ho modificato nulla.`,
    );
  }
  return db;
}

// Tutto in un'unica operazione: o si converte ogni gelato, o non cambia nulla.
function convertiArchivio(db) {
  const formato = { tipo: TIPO_DATI, versione: VERSIONE_DATI };
  return new Promise((ok, no) => {
    const t = db.transaction(['gelati', 'info'], 'readwrite', { durability: 'strict' });
    t.oncomplete = () => ok(formato);
    t.onabort = () => { db.close(); no(t.error ?? new Error('Conversione dei dati non riuscita. Non ho modificato nulla.')); };
    const gelati = t.objectStore('gelati');
    gelati.getAll().onsuccess = (e) => {
      for (const g of e.target.result) gelati.put(convertiDaFormato1(g));
      t.objectStore('info').put(formato, 'formato');
    };
  });
}

function database() {
  // Se l'apertura fallisce, al tentativo dopo si riprova da capo.
  apertura ??= apri().catch((e) => { apertura = null; throw e; });
  return apertura;
}

export async function leggiGelati() {
  return (await leggiTutto()).filter((g) => !g.eliminatoIl);
}

// Compresi gli eliminati: quelli recenti interi, degli altri solo il segno.
export async function leggiTutto() {
  const db = await database();
  return attendi(db.transaction('gelati').objectStore('gelati').getAll());
}

// Nuovo o modificato: a parità di id sostituisce quello esistente.
export const salvaGelato = (gelato) => scrivi((tabella) => tabella.put(gelato));

export const eliminaGelati = (gelati) => scrivi((tabella) => {
  for (const g of gelati) tabella.put(segnaEliminato(g, new Date()));
});

// Degli eliminati da più di 30 giorni tiene solo il segno.
export async function svuotaVecchiEliminati(adesso = new Date()) {
  const vecchi = (await leggiTutto()).filter((g) => g.eliminatoIl && g.gusti && giorniRimasti(g, adesso) <= 0);
  if (vecchi.length) await scrivi((tabella) => { for (const g of vecchi) tabella.put(soloSegno(g)); });
}

// Gelati arrivati dall'account. Il confronto si rifà qui, al momento di scrivere:
// una modifica fatta sul telefono durante la sincronizzazione non va persa.
export const accogliGelati = (gelati) => scrivi((tabella) => {
  for (const g of gelati) {
    tabella.get(g.id).onsuccess = (e) => {
      const qui = e.target.result;
      if (!qui || g.modificatoIl > qui.modificatoIl) tabella.put(g);
    };
  }
});

// { uid, email, nome, foto, collegato, soloQui, ultimaIl } oppure null
export async function leggiAccount() {
  const db = await database();
  return (await attendi(db.transaction('info').objectStore('info').get('account'))) ?? null;
}

export const scriviAccount = (account) => scrivi((tabella) => tabella.put(account, 'account'), 'info');

// Termina solo quando la modifica è davvero scritta.
async function scrivi(operazione, nome = 'gelati') {
  const db = await database();
  await new Promise((ok, no) => {
    const t = db.transaction(nome, 'readwrite', { durability: 'strict' });
    t.oncomplete = ok;
    t.onabort = () => no(t.error ?? new Error('Scrittura annullata dal browser.'));
    operazione(t.objectStore(nome));
  });
}

// true = concesso, false = non concesso, null = il browser non lo supporta
export async function statoPersistenza() {
  return navigator.storage?.persisted ? navigator.storage.persisted() : null;
}

export async function chiediPersistenza() {
  return navigator.storage?.persist ? navigator.storage.persist() : null;
}
