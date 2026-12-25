// Regole sui dati di un gelato. Solo calcoli: niente schermo, niente archivio,
// così ogni regola si può provare con i test di Node.

export const TIPO_DATI = 'cono_diario';
export const VERSIONE_DATI = 1;

export const FORMATI = [
  { id: 'cono', nome: 'Cono', conVotoCono: true },
  { id: 'coppetta', nome: 'Coppetta', conVotoCono: false },
  { id: 'confezionato', nome: 'Confezionato', conVotoCono: true },
  { id: 'altro', nome: 'Altro', conVotoCono: false },
];

export function formatoDaId(id) {
  return FORMATI.find((f) => f.id === id) ?? null;
}

// "  Pistacchio   di Bronte " -> "Pistacchio di Bronte"
export function pulisciNome(testo) {
  return String(testo ?? '').trim().replace(/\s+/g, ' ');
}

// Chiave di confronto: "Caffè", "caffe" e " CAFFÈ " sono lo stesso nome.
export function chiaveNome(testo) {
  return pulisciNome(testo).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// "Fragola, limone" -> aggiunge due gusti. I doppioni non entrano e vengono segnalati.
export function aggiungiGusti(gusti, testo) {
  const risultato = [...gusti];
  const doppioni = [];
  for (const pezzo of String(testo ?? '').split(',')) {
    const nome = pulisciNome(pezzo);
    if (!nome) continue;
    if (risultato.some((g) => chiaveNome(g.nome) === chiaveNome(nome))) doppioni.push(nome);
    else risultato.push({ nome, voto: null });
  }
  return { gusti: risultato, doppioni };
}

// Il prezzo si conserva in centesimi interi, per non avere errori di arrotondamento.
// "" -> null (non so), "0" -> 0 (offerto), "3,50" -> 350, testo non valido -> NaN
export function leggiPrezzo(testo) {
  const pulito = String(testo ?? '').replace(/[€\s]/g, '').replace(',', '.');
  if (pulito === '') return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(pulito)) return NaN;
  return Math.round(Number(pulito) * 100);
}

const due = (n) => String(n).padStart(2, '0');

// Ora del telefono, "2026-07-10T16:30". Mai toISOString(): è in ora di Greenwich
// e di notte sposterebbe il gelato al giorno prima.
export function dataOraLocale(d) {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}T${due(d.getHours())}:${due(d.getMinutes())}`;
}

export function dataOraValida(testo) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(testo ?? '');
  if (!m) return false;
  const [anno, mese, giorno, ora, minuti] = m.slice(1).map(Number);
  // Il calcolo è in UTC solo per verificare che il giorno esista (no 31 febbraio),
  // senza inciampare nel cambio dell'ora legale.
  const d = new Date(Date.UTC(anno, mese - 1, giorno));
  return d.getUTCMonth() === mese - 1 && d.getUTCDate() === giorno && ora < 24 && minuti < 60;
}

const votoValido = (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 10);

// Dalla bozza del modulo al gelato da salvare.
// Restituisce { gelato, errori }: se c'è almeno un errore, gelato è null.
export function creaGelato(bozza, { id, adesso }) {
  const errori = [];
  const errore = (campo, messaggio) => errori.push({ campo, messaggio });

  const formato = formatoDaId(bozza.formato);
  if (!formato) errore('formato', 'Scegli il formato: cono, coppetta, confezionato o altro.');

  const gusti = (bozza.gusti ?? []).map((g) => ({ nome: pulisciNome(g.nome), voto: g.voto ?? null }));
  if (gusti.length === 0) errore('gusti', 'Aggiungi almeno un gusto.');
  else if (gusti.some((g) => !g.nome)) errore('gusti', 'C’è un gusto senza nome.');
  else if (new Set(gusti.map((g) => chiaveNome(g.nome))).size !== gusti.length) {
    errore('gusti', 'Lo stesso gusto compare due volte.');
  }
  if (gusti.some((g) => !votoValido(g.voto))) errore('gusti', 'I voti vanno da 1 a 10, senza decimali.');

  if (!dataOraValida(bozza.quando)) errore('quando', 'Controlla data e ora.');
  else if (bozza.quando > dataOraLocale(adesso)) errore('quando', 'La data è nel futuro.');

  const prezzoCent = leggiPrezzo(bozza.prezzo);
  if (Number.isNaN(prezzoCent)) errore('prezzo', 'Prezzo non valido. Esempio: 3,50');

  const voto = bozza.voto ?? null;
  if (!votoValido(voto)) errore('voto', 'Il voto va da 1 a 10, senza decimali.');

  const votoCono = formato?.conVotoCono ? bozza.votoCono ?? null : null;
  if (!votoValido(votoCono)) errore('votoCono', 'Il voto va da 1 a 10, senza decimali.');

  if (errori.length) return { gelato: null, errori };
  const momento = adesso.toISOString();
  return {
    errori,
    gelato: {
      id,
      quando: bozza.quando,
      formato: formato.id,
      gusti,
      gelateria: pulisciNome(bozza.gelateria) || null,
      prezzoCent,
      voto,
      votoCono,
      note: String(bozza.note ?? '').trim() || null,
      creatoIl: momento,
      modificatoIl: momento,
    },
  };
}

// Dal più recente al più vecchio; a parità di minuto, prima l'ultimo inserito.
export function ordinaRecenti(gelati) {
  const confronta = (a, b) => (a < b ? 1 : a > b ? -1 : 0);
  return [...gelati].sort((a, b) => confronta(a.quando, b.quando) || confronta(a.creatoIl, b.creatoIl));
}

export function testoPrezzo(cent) {
  if (cent === null) return '';
  return cent === 0 ? 'offerto' : `${Math.floor(cent / 100)},${due(cent % 100)} €`;
}

const GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

// "2026-07-10T16:30" -> "Oggi, 16:30" / "Ieri, 16:30" / "ven 10 lug, 16:30"
export function testoQuando(quando, adesso) {
  const [giorno, ora] = quando.split('T');
  const ieri = new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() - 1);
  if (giorno === dataOraLocale(adesso).slice(0, 10)) return `Oggi, ${ora}`;
  if (giorno === dataOraLocale(ieri).slice(0, 10)) return `Ieri, ${ora}`;
  const [a, m, g] = giorno.split('-').map(Number);
  const nome = GIORNI[new Date(Date.UTC(a, m - 1, g)).getUTCDay()];
  return `${nome} ${g} ${MESI[m - 1]}${a === adesso.getFullYear() ? '' : ` ${a}`}, ${ora}`;
}
