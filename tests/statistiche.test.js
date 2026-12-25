import test from 'node:test';
import assert from 'node:assert/strict';
import { anniDisponibili, statisticheAnno } from '../js/statistiche.js';

// Dal più recente, come nell'app. g('quando', 'Gusto 9, Altro gusto', {...})
const g = (quando, gusti, altro = {}) => ({
  quando: quando.length === 10 ? `${quando}T16:00` : quando, formato: 'cono', tipoAltro: null, gelateria: null, prezzoCent: null, votoCono: null,
  gusti: gusti.split(', ').map((t) => { const m = /^(.*?)(?: (\d+))?$/.exec(t); return { nome: m[1], voto: m[2] ? Number(m[2]) : null }; }),
  ...altro,
});
const FINE = new Date(2027, 0, 5);
const ANNO = [
  g('2026-12-31T23:59', 'Caffè 8', { gelateria: 'Uno', prezzoCent: 300, votoCono: 9 }),
  g('2026-07-20', 'caffe 6, Limone 10', { gelateria: 'uno ', prezzoCent: 400, votoCono: 6 }),
  g('2026-07-10', 'Limone 9, Menta', { gelateria: 'Due', prezzoCent: 0, formato: 'coppetta' }),
  g('2026-07-02', 'CAFFÈ 7', { formato: 'altro', tipoAltro: 'Frappè' }),
  g('2026-01-01T00:00', 'Limone 8', { gelateria: 'Due', formato: 'altro' }),
];
const PRIMA = [g('2025-12-31T23:59', 'Limone 1', { gelateria: 'Due', prezzoCent: 999 })];
const s = statisticheAnno([...ANNO, ...PRIMA], 2026, FINE);
const senza = (lista, ...campi) => lista.map((x) => Object.fromEntries(campi.map((c) => [c, x[c]])));

test('anni: quelli con gelati più quello in corso', () => {
  assert.deepEqual(anniDisponibili(PRIMA, new Date(2027, 0, 1)), [2027, 2025]);
  assert.deepEqual(anniDisponibili([], new Date(2027, 0, 1)), [2027]);
});

test('numeri chiave: solo l’anno scelto, la media solo sui gelati con prezzo', () => {
  assert.deepEqual(s.numeri, { gelati: 5, gustiTotali: 7, gustiDiversi: 3, spesaCent: 700, spesaMediaCent: 233, conPrezzo: 3 });
});

test('gusti più mangiati: nomi uniti, pari merito in ordine alfabetico', () => {
  assert.deepEqual(senza(s.gusti.piuMangiati, 'nome', 'volte'), [{ nome: 'Caffè', volte: 3 }, { nome: 'Limone', volte: 3 }, { nome: 'Menta', volte: 1 }]);
  assert.equal(s.gusti.mediaPerGelato, 7 / 5);
});

test('migliori gusti: servono 3 voti', () => {
  assert.deepEqual(senza(s.gusti.migliori, 'nome', 'media', 'voti'), [{ nome: 'Limone', media: 9, voti: 3 }, { nome: 'Caffè', media: 7, voti: 3 }]);
  assert.deepEqual(statisticheAnno(ANNO.slice(0, 2), 2026, FINE).gusti.migliori, []);
});

test('gusti nuovi rispetto agli anni precedenti', () => {
  assert.deepEqual(s.gusti.nuovi, ['Caffè', 'Menta']);
  assert.equal(s.gusti.primoAnno, false);
  const primo = statisticheAnno([...ANNO, ...PRIMA], 2025, FINE).gusti;
  assert.deepEqual([primo.nuovi, primo.primoAnno], [['Limone'], true]);
});

test('gelaterie: visite, voto dai gusti, spesa media con gli offerti', () => {
  assert.deepEqual(senza(s.gelaterie.frequenti, 'nome', 'volte', 'media', 'spesaMediaCent'), [
    { nome: 'Due', volte: 2, media: 8.5, spesaMediaCent: 0 },
    { nome: 'Uno', volte: 2, media: 8, spesaMediaCent: 350 },
  ]);
  assert.equal(s.gelaterie.senzaGelateria, 1);
});

test('migliore gelateria per gusto: almeno 2 voti nella stessa', () => {
  // Limone: "Uno" ha un solo 10, "Due" ha 9 e 8. Vince "Due".
  // Prima i gusti più presi in gelateria: Limone 3 volte, Caffè 2.
  assert.deepEqual(senza(s.gelaterie.perGusto, 'nome', 'gelateria', 'media', 'voti'), [
    { nome: 'Limone', gelateria: 'Due', media: 8.5, voti: 2 },
    { nome: 'Caffè', gelateria: 'Uno', media: 7, voti: 2 },
  ]);
});

test('formati: gli "altro" divisi per tipo, media della cialda', () => {
  assert.deepEqual(s.formati.elenco, [{ nome: 'Cono', volte: 2 }, { nome: 'Altro', volte: 1 }, { nome: 'Coppetta', volte: 1 }, { nome: 'Frappè', volte: 1 }]);
  assert.deepEqual([s.formati.mediaCialda, s.formati.votiCialda], [7.5, 2]);
});

test('mesi: dodici, compresi i bordi dell’anno; spesa ignota diversa da zero', () => {
  assert.equal(s.mesi.length, 12);
  assert.deepEqual(s.mesi[0], { gelati: 1, spesaCent: null });
  assert.deepEqual(s.mesi[6], { gelati: 3, spesaCent: 400 });
  assert.deepEqual(s.mesi[11], { gelati: 1, spesaCent: 300 });
});

test('anno senza gelati: nessun errore', () => {
  const v = statisticheAnno([], 2026, FINE);
  assert.equal(v.numeri.gelati, 0);
  assert.deepEqual(v.giorni, { record: null, serie: null, pausa: null });
  assert.deepEqual([v.curiosita.primo, v.curiosita.piuCaro, v.confronto], [null, null, null]);
  assert.deepEqual([v.numeri.spesaCent, v.gusti.mediaPerGelato, v.formati.mediaCialda], [null, null, null]);
});

const anno = (lista, quale = 2026, adesso = FINE) => statisticheAnno(lista, quale, adesso);

test('combinazioni: l’ordine non conta, si mostrano solo quelle ripetute', () => {
  const { coppie, complete } = anno([
    g('2026-05-04', 'Menta, Limone'), g('2026-05-03', 'limone, Menta, Caffè'), g('2026-05-02', 'Limone, menta'), g('2026-05-01', 'Limone'),
  ]).combinazioni;
  assert.deepEqual(coppie, [{ nome: 'Limone + Menta', volte: 3 }]);
  assert.deepEqual(complete, [{ nome: 'Limone + Menta', volte: 2 }]);
});

test('giorno della settimana: da lunedì, anche nel cambio dell’ora legale', () => {
  // 2026-03-29 è domenica (e cambia l'ora), 2026-03-30 lunedì
  const s2 = anno([g('2026-03-30T00:10', 'A', { prezzoCent: 200 }), g('2026-03-29T23:50', 'A'), g('2026-03-29T02:30', 'A')]).settimana;
  assert.deepEqual(s2.map((x) => x.gelati), [1, 0, 0, 0, 0, 0, 2]);
  assert.deepEqual([s2[0].spesaCent, s2[6].spesaCent], [200, null]);
});

test('fasce orarie: bordi e notte a cavallo della mezzanotte', () => {
  const ore = ['04:59', '05:00', '11:59', '12:00', '15:00', '18:59', '19:00', '22:59', '23:00', '00:00'];
  assert.deepEqual(anno(ore.map((o) => g(`2026-05-01T${o}`, 'A'))).fasce.map((x) => x.gelati), [2, 1, 2, 2, 3]);
});

test('record, serie e pausa', () => {
  const giorni = ['2026-07-20', '2026-07-12', '2026-07-11', '2026-07-11', '2026-07-10', '2026-03-01', '2026-02-28', '2026-02-28'];
  assert.deepEqual(anno(giorni.map((d) => g(d, 'A'))).giorni, {
    record: { gelati: 2, giorno: '2026-07-11', volte: 2 },
    serie: { giorni: 3, da: '2026-07-10', a: '2026-07-12' },
    pausa: { giorni: 130, da: '2026-03-01', a: '2026-07-10' },
  });
  assert.deepEqual(anno([g('2026-07-11', 'A'), g('2026-07-10', 'A')]).giorni.pausa, null);
  assert.equal(anno([g('2026-07-13', 'A'), g('2026-07-10', 'A')]).giorni.serie.giorni, 1);
});

test('curiosità: primo, ultimo, più caro; gli offerti non sono i più cari', () => {
  assert.deepEqual([s.curiosita.primo, s.curiosita.ultimo, s.curiosita.piuCaro], [ANNO[4], ANNO[0], ANNO[1]]);
  assert.equal(anno([g('2026-07-10', 'A', { prezzoCent: 0 })]).curiosita.piuCaro, null);
});

test('confronto: stesso periodo per l’anno in corso, anno intero per quelli passati', () => {
  const lista = [g('2026-07-01', 'A'), g('2025-07-10T16:31', 'A'), g('2025-07-10T16:30', 'A', { prezzoCent: 300 }), g('2025-01-01', 'B')];
  const inCorso = anno(lista, 2026, new Date(2026, 6, 10, 16, 30)).confronto;
  assert.deepEqual([inCorso.inCorso, inCorso.ora.gelati, inCorso.prima.gelati, inCorso.prima.spesaCent], [true, 1, 2, 300]);
  const passato = anno(lista, 2026, FINE).confronto;
  assert.deepEqual([passato.inCorso, passato.prima.gelati], [false, 3]);
  assert.equal(anno(lista, 2025).confronto, null);
});
