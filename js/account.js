// Account facoltativo e backup: decide quando sincronizzare e ne tiene lo stato.
// L'archivio del telefono resta quello principale: se la rete manca, l'app funziona uguale.
import { accogliGelati, leggiAccount, leggiTutto, scriviAccount } from './archivio.js';
import { dataOraLocale } from './modello.js';
import { unisci } from './sincronia.js';
import * as firebase from './firebase.js';

const ATTESA_MASSIMA = 30000;

let account = null; // { uid, email, collegato, ultimaIl }
let fase = 'fermo'; // fermo | in-corso | da-confermare | offline | errore
let daConfermare = 0;
let messaggio = '';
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizza(); });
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
  account = { ...utente, collegato: false, ultimaIl: null };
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
  account = null;
  await scriviAccount(null);
  passaA('fermo');
}

// Senza account non fa nulla, quindi si può chiamare dopo ogni modifica.
export async function sincronizza({ confermato = false } = {}) {
  if (!account) return;
  if (fase === 'in-corso') { ancora = true; return; }
  if (!navigator.onLine) { passaA('offline'); return; }

  const usato = account;
  ancora = false;
  passaA('in-corso');
  let esito;
  try {
    esito = await entro(ATTESA_MASSIMA, async () => {
      const utente = await firebase.utenteAttuale();
      if (utente?.uid !== usato.uid) throw Object.assign(new Error('Accesso scaduto'), { code: 'accesso-scaduto' });
      return unisci({
        locale: { leggi: leggiTutto, accogli: accogliGelati },
        remoto: firebase.archivioRemoto(usato.uid),
        collegato: usato.collegato || confermato,
      });
    });
    if (account !== usato) return; // nel frattempo sei uscito
    if (esito.scaricati) await quandoArrivano();
    if (!esito.daConfermare) {
      account = { ...usato, collegato: true, ultimaIl: dataOraLocale(new Date()) };
      await scriviAccount(account);
    }
  } catch (e) {
    if (account !== usato) return;
    console.error(e);
    if (['unavailable', 'scaduto'].includes(e.code) || !navigator.onLine) passaA('offline');
    else passaA('errore', spiega(e));
    return;
  }
  daConfermare = esito.daConfermare ?? 0;
  passaA(daConfermare ? 'da-confermare' : 'fermo');
  if (ancora) await sincronizza();
}

function entro(ms, lavoro) {
  let timer;
  const scadenza = new Promise((_, no) => {
    timer = setTimeout(() => no(Object.assign(new Error('Nessuna risposta'), { code: 'scaduto' })), ms);
  });
  return Promise.race([lavoro(), scadenza]).finally(() => clearTimeout(timer));
}
