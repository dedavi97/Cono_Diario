// Sostituisce js/firebase.js nei test: stesso contratto, "online" è un localStorage.
const leggiTutti = () => JSON.parse(localStorage.online ?? '{}');
const controlla = () => {
  if (localStorage.guasto) throw Object.assign(new Error('guasto'), { code: localStorage.guasto });
};

export const prepara = async () => {};
export const utenteAttuale = async () => JSON.parse(localStorage.utente ?? 'null');
export async function accedi() {
  localStorage.utente = JSON.stringify({ uid: 'u1', email: 'prova@example.com' });
  return utenteAttuale();
}
export async function esci() { delete localStorage.utente; }
export const archivioRemoto = () => ({
  async leggi() { controlla(); return Object.values(leggiTutti()); },
  async scrivi(documenti) {
    controlla();
    localStorage.online = JSON.stringify({ ...leggiTutti(), ...Object.fromEntries(documenti.map((d) => [d.id, d])) });
  },
});
