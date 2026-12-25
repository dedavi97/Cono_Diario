// Sostituisce js/firebase.js nei test: stesso contratto, "online" è un localStorage.
const leggiTutti = () => JSON.parse(localStorage.online ?? '{}');
const controlla = () => {
  if (localStorage.guasto) throw Object.assign(new Error('guasto'), { code: localStorage.guasto });
};

export const prepara = async () => {};
export const utenteAttuale = async () => JSON.parse(localStorage.utente ?? 'null');
export async function accedi() {
  localStorage.utente = JSON.stringify({ uid: 'u1', email: 'prova@example.com', nome: 'Prova', foto: null });
  return utenteAttuale();
}
export async function esci() { delete localStorage.utente; }
// Un altro dispositivo si simula scrivendo in localStorage.online e lanciando "novita-online".
export async function collegaArchivio(uid, { cambia }) {
  addEventListener('novita-online', cambia);
  return {
    chiudi: () => removeEventListener('novita-online', cambia),
    async leggi() { controlla(); return Object.values(leggiTutti()); },
    async scrivi(documenti) {
      controlla();
      localStorage.online = JSON.stringify({ ...leggiTutti(), ...Object.fromEntries(documenti.map((d) => [d.id, d])) });
      cambia();
    },
  };
}
