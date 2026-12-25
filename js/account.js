// Account facoltativo e backup: decide quando sincronizzare e ne tiene lo stato.
// L'archivio del telefono resta quello principale: se la rete manca, l'app funziona uguale.
import { accogliGelati, eliminaGelati, leggiAccount, leggiTutto, scriviAccount } from './archivio.js';
import { dataOraLocale } from './modello.js';
import { unisci } from './sincronia.js';
import * as firebase from './firebase.js';

const ATTESA_MASSIMA = 30000;
const RICOLLEGA_DOPO = 60000; // Android addormenta i collegamenti delle app in secondo piano

let account = null; // { uid, email, nome, foto, collegato, soloQui: [id], ultimaIl }
let fase = 'fermo'; // fermo | in-corso | da-confermare | offline | errore
let daConfermare = []; // gelati che l'account non ha, al primo collegamento
let messaggio = '';
let archivio = null; // collegamento aperto con l'archivio online
let occupato = false;
let ancora = false; // qualcosa è cambiato mentre si sincronizzava
let quandoCambia = () => {};
let quandoArrivano = async () => {};

export const statoAccount = () => ({ account, fase, daConfermare, messaggio });

function passaA(nuova, testo = '') {
  fase = nuova;
  messaggio = testo;
  quandoCambia();
}

const SPIEGAZIONI = {
  'app-vecchia': 'Nell’account ci sono dati di una versione più nuova dell’app. Aggiorna l’app su questo telefono.',
  'accesso-scaduto': 'L’accesso è scaduto. Esci e accedi di nuovo: i gelati restano sul telefono.',
  'permission-denied': 'L’archivio online ha rifiutato l’accesso. Vanno controllate le regole di Firestore.',
  'not-found': 'L’archivio online non esiste ancora: va creato in Firestore.',
  'resource-exhausted': 'Superato il limite gratuito di oggi. Riprova domani.',
  'auth/unauthorized-domain': 'Questo indirizzo non è tra i domini autorizzati di Firebase.',
  'auth/operation-not-allowed': 'Il login Google non è ancora attivato in Firebase.',
  'auth/configuration-not-found': 'Il login Google non è ancora attivato in Firebase.',
  'auth/popup-blocked': 'Il browser ha bloccato la finestra di accesso. Riprova.',
  'auth/network-request-failed': 'Manca la connessione. Riprova più tardi.',
};
const spiega = (e) => SPIEGAZIONI[e.code] ?? `Qualcosa non ha funzionato (${e.code ?? e.message}). Riprova.`;

export async function avviaAccount({ cambia, arrivano }) {
  quandoCambia = cambia;
  quandoArrivano = arrivano;
  account = await leggiAccount();
  quandoCambia();
  addEventListener('online', () => sincronizza());
  addEventListener('offline', () => sincronizza());
  let nascostaIl = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { nascostaIl = Date.now(); return; }
    if (Date.now() - nascostaIl > RICOLLEGA_DOPO) scollega();
    sincronizza();
  });
  await sincronizza();
}

// Le librerie vanno caricate prima del tocco su "Accedi": se il caricamento
// avviene dopo, il browser può bloccare la finestra di Google.
export const preparaAccesso = () => firebase.prepara().catch(console.error);

export async function accedi() {
  let utente;
  try {
    utente = await firebase.accedi();
  } catch (e) {
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return;
    console.error(e);
    passaA('errore', spiega(e));
    return;
  }
  account = { ...utente, collegato: false, soloQui: [], ultimaIl: null };
  await scriviAccount(account);
  await sincronizza();
}

export async function esci() {
  try {
    await firebase.esci();
  } catch (e) {
    console.error(e);
    passaA('errore', spiega(e));
    return;
  }
  scollega();
  account = null;
  daConfermare = [];
  await scriviAccount(null);
  passaA('fermo');
}

/* Le tre scelte per i gelati che stanno solo su questo dispositivo */

export async function caricaTutti() {
  await collegato([]);
}

export async function lasciaSoloQui() {
  await collegato(daConfermare.map((g) => g.id));
}

// Finiscono tra gli eliminati: per 30 giorni si possono ancora ripristinare.
export async function eliminaDaQui() {
  await eliminaGelati(daConfermare);
  await quandoArrivano();
  await collegato([]);
}

async function collegato(soloQui) {
  account = { ...account, collegato: true, soloQui };
  daConfermare = [];
  await scriviAccount(account);
  await sincronizza();
}

/* Sincronizzazione */

function scollega() {
  archivio?.chiudi();
  archivio = null;
}

async function apriArchivio(uid) {
  const utente = await firebase.utenteAttuale();
  if (utente?.uid !== uid) throw Object.assign(new Error('Accesso scaduto'), { code: 'accesso-scaduto' });
  account = { ...account, ...utente };
  return firebase.collegaArchivio(uid, {
    cambia: () => sincronizza({ inSilenzio: true }),
    errore: (e) => { scollega(); fallito(e); },
  });
}

function fallito(e) {
  console.error(e);
  if (['unavailable', 'scaduto'].includes(e.code) || !navigator.onLine) passaA('offline');
  else passaA('errore', spiega(e));
}

// Senza account non fa nulla, quindi si può chiamare dopo ogni modifica.
// inSilenzio: controllo dovuto a una novità online, lo stato cambia solo se serve.
export async function sincronizza({ inSilenzio = false } = {}) {
  if (!account) return;
  if (occupato) { ancora = true; return; }
  if (!navigator.onLine) { scollega(); passaA('offline'); return; }

  const { uid } = account;
  const uscito = () => account?.uid !== uid;
  occupato = true;
  ancora = false;
  if (!inSilenzio) passaA('in-corso');
  try {
    const esito = await entro(ATTESA_MASSIMA, async () => {
      archivio ??= await apriArchivio(uid);
      return unisci({
        locale: { leggi: leggiTutto, accogli: accogliGelati },
        remoto: archivio,
        collegato: account.collegato,
        soloQui: account.soloQui,
      });
    });
    if (uscito()) return;
    if (esito.scaricati) await quandoArrivano();
    daConfermare = esito.daConfermare ?? [];
    if (!esito.daConfermare && (!inSilenzio || esito.scaricati || esito.caricati)) {
      account = { ...account, collegato: true, ultimaIl: dataOraLocale(new Date()) };
      await scriviAccount(account);
    }
    passaA(daConfermare.length ? 'da-confermare' : 'fermo');
  } catch (e) {
    scollega();
    if (!uscito()) fallito(e);
    return;
  } finally {
    occupato = false;
  }
  if (ancora) await sincronizza({ inSilenzio: true });
}

function entro(ms, lavoro) {
  let timer;
  const scadenza = new Promise((_, no) => {
    timer = setTimeout(() => no(Object.assign(new Error('Nessuna risposta'), { code: 'scaduto' })), ms);
  });
  return Promise.race([lavoro(), scadenza]).finally(() => clearTimeout(timer));
}
