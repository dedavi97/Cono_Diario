// Calcoli delle statistiche. Solo funzioni pure: ricevono i gelati (senza gli
// eliminati, dal più recente) e restituiscono numeri. Niente schermo.
import { chiaveNome, formatoDaId } from './modello.js';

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

export function statisticheAnno(tutti, anno) {
  const gelati = tutti.filter((g) => annoDi(g) === anno);
  return {
    anno,
    numeri: numeri(gelati),
    gusti: gusti(gelati, tutti.filter((g) => annoDi(g) < anno)),
    gelaterie: gelaterie(gelati),
    formati: formati(gelati),
    mesi: mesi(gelati),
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

function mesi(gelati) {
  return Array.from({ length: 12 }, (_, i) => {
    const suoi = gelati.filter((g) => Number(g.quando.slice(5, 7)) === i + 1);
    return { gelati: suoi.length, spesaCent: spesa(suoi).spesaCent };
  });
}
