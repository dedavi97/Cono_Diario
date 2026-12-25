import test from 'node:test';
import assert from 'node:assert/strict';
import { anniDisponibili, statisticheAnno } from '../js/statistiche.js';

// Dal più recente, come nell'app. g('quando', 'Gusto 9, Altro gusto', {...})
const g = (quando, gusti, altro = {}) => ({
  quando: quando.length === 10 ? `${quando}T16:00` : quando, formato: 'cono', tipoAltro: null, gelateria: null, prezzoCent: null, votoCono: null,
  gusti: gusti.split(', ').map((t) => { const m = /^(.*?)(?: (\d+))?$/.exec(t); return { nome: m[1], voto: m[2] ? Number(m[2]) : null }; }),
  ...altro,
});
const ANNO = [
  g('2026-12-31T23:59', 'Caffè 8', { gelateria: 'Uno', prezzoCent: 300, votoCono: 9 }),
  g('2026-07-20', 'caffe 6, Limone 10', { gelateria: 'uno ', prezzoCent: 400, votoCono: 6 }),
  g('2026-07-10', 'Limone 9, Menta', { gelateria: 'Due', prezzoCent: 0, formato: 'coppetta' }),
  g('2026-07-02', 'CAFFÈ 7', { formato: 'altro', tipoAltro: 'Frappè' }),
  g('2026-01-01T00:00', 'Limone 8', { gelateria: 'Due', formato: 'altro' }),
];
const PRIMA = [g('2025-12-31T23:59', 'Limone 1', { gelateria: 'Due', prezzoCent: 999 })];
const s = statisticheAnno([...ANNO, ...PRIMA], 2026);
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
  assert.deepEqual(statisticheAnno(ANNO.slice(0, 2), 2026).gusti.migliori, []);
});

test('gusti nuovi rispetto agli anni precedenti', () => {
  assert.deepEqual(s.gusti.nuovi, ['Caffè', 'Menta']);
  assert.equal(s.gusti.primoAnno, false);
  const primo = statisticheAnno([...ANNO, ...PRIMA], 2025).gusti;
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
  const v = statisticheAnno([], 2026);
  assert.equal(v.numeri.gelati, 0);
  assert.deepEqual([v.numeri.spesaCent, v.gusti.mediaPerGelato, v.formati.mediaCialda], [null, null, null]);
});
