// UNICO modulo che parla con Firebase: login Google e copia online dei gelati.
// Le librerie si caricano solo quando servono: senza account l'app non le usa.

// Non è un segreto: identifica il progetto. A proteggere i dati sono le regole
// di accesso (firestore.rules), pubblicate a mano nella console Firebase.
const CONFIGURAZIONE = {
  apiKey: 'AIzaSyD3kVfMdyeflsb8n4EiUPHT5AnTnLN15Gk',
  authDomain: 'cono-diario.firebaseapp.com',
  projectId: 'cono-diario',
  storageBucket: 'cono-diario.firebasestorage.app',
  messagingSenderId: '693335394346',
  appId: '1:693335394346:web:3dd3b95e7e8e513bd31b53',
};
const PER_VOLTA = 400; // Firestore accetta al massimo 500 scritture insieme

let caricamento = null;

export function prepara() {
  caricamento ??= (async () => {
    const [app, auth, archivio] = await Promise.all([
      import('./vendor/firebase/firebase-app.js'),
      import('./vendor/firebase/firebase-auth.js'),
      import('./vendor/firebase/firebase-firestore.js'),
    ]);
    const progetto = app.initializeApp(CONFIGURAZIONE);
    return { auth, archivio, accesso: auth.getAuth(progetto), db: archivio.getFirestore(progetto) };
  })().catch((e) => { caricamento = null; throw e; });
  return caricamento;
}

const essenziale = (utente) => (utente ? {
  uid: utente.uid, email: utente.email, nome: utente.displayName, foto: utente.photoURL,
} : null);

export async function utenteAttuale() {
  const { accesso } = await prepara();
  await accesso.authStateReady();
  return essenziale(accesso.currentUser);
}

// Finestra sopra la pagina e non cambio di pagina: più affidabile, come in Frigo_Tracker.
export async function accedi() {
  const { auth, accesso } = await prepara();
  const fornitore = new auth.GoogleAuthProvider();
  fornitore.setCustomParameters({ prompt: 'select_account' });
  return essenziale((await auth.signInWithPopup(accesso, fornitore)).user);
}

export async function esci() {
  const { auth, accesso } = await prepara();
  await auth.signOut(accesso);
}

// Collegamento in tempo reale. "cambia" arriva a ogni novità dopo il primo elenco;
// "errore" vuol dire che il collegamento è caduto e va rifatto.
export async function collegaArchivio(uid, { cambia, errore }) {
  const { archivio, db } = await prepara();
  const raccolta = archivio.collection(db, 'utenti', uid, 'gelati');
  let ultimi = null;
  let avvisa;
  const primo = new Promise((ok, no) => { avvisa = { ok, no }; });
  primo.catch(() => {}); // l'errore arriva comunque a chi chiama leggi()
  const chiudi = archivio.onSnapshot(raccolta, { includeMetadataChanges: true }, (foto) => {
    // Senza rete Firebase manda un elenco parziale o vuoto: preso per buono,
    // sembrerebbe che nell'account non ci sia nulla.
    if (foto.metadata.fromCache) return;
    const eraPrimo = ultimi === null;
    ultimi = foto.docs.map((d) => d.data());
    if (eraPrimo) avvisa.ok();
    else cambia();
  }, (e) => { avvisa.no(e); errore(e); });
  return {
    chiudi,
    async leggi() { await primo; return ultimi; },
    async scrivi(documenti) {
      for (let i = 0; i < documenti.length; i += PER_VOLTA) {
        const gruppo = archivio.writeBatch(db);
        for (const d of documenti.slice(i, i + PER_VOLTA)) {
          gruppo.set(archivio.doc(db, 'utenti', uid, 'gelati', d.id), d);
        }
        await gruppo.commit();
      }
    },
  };
}
