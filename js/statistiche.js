// Calcoli delle statistiche. Solo funzioni pure: ricevono i gelati (senza gli
// eliminati, dal più recente) e restituiscono numeri. Niente schermo.
import { chiaveNome, dataOraLocale, formatoDaId } from './modello.js';

export const VOTI_MINIMI_GUSTO = 3;
export const VOTI_MINIMI_GELATERIA = 2;

const annoDi = (g) => Number(g.quando.slice(0, 4));
const media = (numeri) => (numeri.length ? numeri.reduce((a, n) => a + n, 0) / numeri.length : null);
const perNome = (a, b) => a.nome.localeCompare(b.nome, 'it');
const voti = (g) => g.gusti.map((x) => x.voto).filter((v) => v !== null);

// Anni con almeno un gelato, più quello in corso. Dal più recente.
export function anniDisponibili(gelati, adesso) {
  return [...new Set([adesso.getFullYear(), ...gelati.map(annoDi)])].sort((a, b) => b - a);
}

// Raccoglie per nome ignorando maiuscole, spazi e accenti. Si mostra la forma più recente.
function raccogli(voci) {
  const gruppi = new Map();
  for (const { nome, ...dati } of voci) {
    if (!nome) continue;
    const chiave = chiaveNome(nome);
    if (!gruppi.has(chiave)) gruppi.set(chiave, { chiave, nome, voci: [] });
    gruppi.get(chiave).voci.push(dati);
  }
  return [...gruppi.values()];
}

export function statisticheAnno(tutti, anno, adesso) {
  const gelati = tutti.filter((g) => annoDi(g) === anno);
  return {
    anno,
    numeri: numeri(gelati),
    gusti: gusti(gelati, tutti.filter((g) => annoDi(g) < anno)),
    gelaterie: gelaterie(gelati),
    formati: formati(gelati),
    combinazioni: combinazioni(gelati),
    mesi: mesi(gelati),
    settimana: settimana(gelati),
    fasce: fasce(gelati),
    giorni: giorni(gelati),
    curiosita: curiosita(gelati),
    confronto: confronto(tutti, gelati, anno, adesso),
  };
}

// Senza nemmeno un prezzo la spesa è null (non si sa), non zero. "Offerto" conta come 0.
function spesa(gelati) {
  const prezzi = gelati.map((g) => g.prezzoCent).filter((p) => p !== null);
  return {
    spesaCent: prezzi.length ? prezzi.reduce((a, p) => a + p, 0) : null,
    spesaMediaCent: prezzi.length ? Math.round(media(prezzi)) : null,
    conPrezzo: prezzi.length,
  };
}

function numeri(gelati) {
  const nomi = gelati.flatMap((g) => g.gusti.map((x) => x.nome));
  return { gelati: gelati.length, gustiTotali: nomi.length, gustiDiversi: new Set(nomi.map(chiaveNome)).size, ...spesa(gelati) };
}

function gusti(gelati, precedenti) {
  const tutti = raccogli(gelati.flatMap((g) => g.gusti)).map(({ chiave, nome, voci }) => {
    const dati = voci.map((v) => v.voto).filter((v) => v !== null);
    return { chiave, nome, volte: voci.length, media: media(dati), voti: dati.length };
  });
  const giaProvati = new Set(precedenti.flatMap((g) => g.gusti.map((x) => chiaveNome(x.nome))));
  return {
    piuMangiati: [...tutti].sort((a, b) => b.volte - a.volte || perNome(a, b)),
    migliori: tutti.filter((x) => x.voti >= VOTI_MINIMI_GUSTO).sort((a, b) => b.media - a.media || b.voti - a.voti || perNome(a, b)),
    nuovi: tutti.filter((x) => !giaProvati.has(x.chiave)).sort(perNome).map((x) => x.nome),
    primoAnno: precedenti.length === 0,
    mediaPerGelato: media(gelati.map((g) => g.gusti.length)),
  };
}

function gelaterie(gelati) {
  const frequenti = raccogli(gelati.map((g) => ({ nome: g.gelateria, g }))).map(({ nome, voci }) => {
    const suoi = voci.map((v) => v.g);
    return { nome, volte: suoi.length, media: media(suoi.flatMap(voti)), ...spesa(suoi) };
  }).sort((a, b) => b.volte - a.volte || perNome(a, b));

  const conGelateria = gelati.filter((g) => g.gelateria);
  const perGusto = raccogli(conGelateria.flatMap((g) => g.gusti.map((x) => ({ ...x, gelateria: g.gelateria }))))
    .map(({ nome, voci }) => {
      const [migliore] = raccogli(voci.filter((v) => v.voto !== null).map((v) => ({ nome: v.gelateria, voto: v.voto })))
        .map((x) => ({ nome: x.nome, voti: x.voci.length, media: media(x.voci.map((v) => v.voto)) }))
        .filter((x) => x.voti >= VOTI_MINIMI_GELATERIA)
        .sort((a, b) => b.media - a.media || b.voti - a.voti || perNome(a, b));
      return migliore && { nome, gelateria: migliore.nome, media: migliore.media, voti: migliore.voti, volte: voci.length };
    })
    .filter(Boolean)
    .sort((a, b) => b.volte - a.volte || perNome(a, b));
  return { frequenti, perGusto, senzaGelateria: gelati.length - conGelateria.length };
}

// Gli "altro" si dividono per tipo: frappè, granita...
function formati(gelati) {
  const cialde = gelati.map((g) => g.votoCono).filter((v) => v !== null);
  return {
    elenco: raccogli(gelati.map((g) => ({ nome: g.tipoAltro ?? formatoDaId(g.formato).nome })))
      .map(({ nome, voci }) => ({ nome, volte: voci.length }))
      .sort((a, b) => b.volte - a.volte || perNome(a, b)),
    mediaCialda: media(cialde),
    votiCialda: cialde.length,
  };
}

const conteggio = (gelati) => ({ gelati: gelati.length, spesaCent: spesa(gelati).spesaCent });

function mesi(gelati) {
  return Array.from({ length: 12 }, (_, i) => conteggio(gelati.filter((g) => Number(g.quando.slice(5, 7)) === i + 1)));
}

/* ---------- Combinazioni ---------- */

// Pistacchio + limone è uguale a limone + pistacchio. Si tengono solo quelle ripetute.
function combinazioni(gelati) {
  const coppie = [];
  const complete = [];
  for (const g of gelati) {
    const suoi = [...g.gusti].sort((a, b) => (chiaveNome(a.nome) < chiaveNome(b.nome) ? -1 : 1)).map((x) => x.nome);
    if (suoi.length < 2) continue;
    complete.push({ nome: suoi.join(' + ') });
    suoi.forEach((primo, i) => { for (const secondo of suoi.slice(i + 1)) coppie.push({ nome: `${primo} + ${secondo}` }); });
  }
  const ripetute = (voci) => raccogli(voci).map((x) => ({ nome: x.nome, volte: x.voci.length }))
    .filter((x) => x.volte > 1).sort((a, b) => b.volte - a.volte || perNome(a, b));
  return { coppie: ripetute(coppie), complete: ripetute(complete) };
}

/* ---------- Giorni e orari ---------- */

// Numero progressivo del giorno. In UTC, così il cambio dell'ora legale non conta.
const UN_GIORNO = 24 * 60 * 60 * 1000;
const numeroGiorno = (g) => Date.UTC(g.quando.slice(0, 4), g.quando.slice(5, 7) - 1, g.quando.slice(8, 10)) / UN_GIORNO;
const dataDaNumero = (n) => new Date(n * UN_GIORNO).toISOString().slice(0, 10);

// Da lunedì (0) a domenica (6). Il giorno 0, 1 gennaio 1970, era giovedì.
function settimana(gelati) {
  return Array.from({ length: 7 }, (_, i) => conteggio(gelati.filter((g) => (numeroGiorno(g) + 3) % 7 === i)));
}

export const FASCE = [
  { nome: 'Mattina', da: 5, a: 12 },
  { nome: 'Pranzo', da: 12, a: 15 },
  { nome: 'Pomeriggio', da: 15, a: 19 },
  { nome: 'Sera', da: 19, a: 23 },
  { nome: 'Notte', da: 23, a: 5 },
];

function fasce(gelati) {
  const dentro = (ora, { da, a }) => (da < a ? ora >= da && ora < a : ora >= da || ora < a);
  return FASCE.map((f) => conteggio(gelati.filter((g) => dentro(Number(g.quando.slice(11, 13)), f))));
}

// Record, serie e pausa dentro l'anno. A pari merito vale la più recente.
function giorni(gelati) {
  const perGiorno = new Map();
  for (const g of gelati) perGiorno.set(numeroGiorno(g), (perGiorno.get(numeroGiorno(g)) ?? 0) + 1);
  const ordinati = [...perGiorno.keys()].sort((a, b) => a - b);
  if (!ordinati.length) return { record: null, serie: null, pausa: null };

  const massimo = Math.max(...perGiorno.values());
  const giorniRecord = ordinati.filter((n) => perGiorno.get(n) === massimo);
  let serie = { giorni: 0 };
  let pausa = null; // giorni senza gelato tra due gelati
  let inizio = ordinati[0];
  ordinati.forEach((n, i) => {
    const prima = ordinati[i - 1];
    if (i && n - prima > 1) {
      inizio = n;
      if (!pausa || n - prima - 1 >= pausa.giorni) pausa = { giorni: n - prima - 1, da: dataDaNumero(prima), a: dataDaNumero(n) };
    }
    if (n - inizio + 1 >= serie.giorni) serie = { giorni: n - inizio + 1, da: dataDaNumero(inizio), a: dataDaNumero(n) };
  });
  return { record: { gelati: massimo, giorno: dataDaNumero(giorniRecord.at(-1)), volte: giorniRecord.length }, serie, pausa };
}

/* ---------- Curiosità ---------- */

function curiosita(gelati) {
  const ordinati = [...gelati].sort((a, b) => (a.quando < b.quando ? -1 : a.quando > b.quando ? 1 : 0));
  const pagati = ordinati.filter((g) => g.prezzoCent > 0);
  return {
    primo: ordinati[0] ?? null,
    ultimo: ordinati.at(-1) ?? null,
    piuCaro: pagati.reduce((caro, g) => (!caro || g.prezzoCent >= caro.prezzoCent ? g : caro), null),
  };
}

// L'anno in corso si confronta con lo stesso periodo di quello prima, fino a quest'ora.
function confronto(tutti, gelati, anno, adesso) {
  const inCorso = anno === adesso.getFullYear();
  const limite = dataOraLocale(adesso).slice(4);
  const prima = tutti.filter((g) => annoDi(g) === anno - 1);
  if (!prima.length) return null;
  return { inCorso, ora: numeri(gelati), prima: numeri(inCorso ? prima.filter((g) => g.quando.slice(4) <= limite) : prima) };
}
