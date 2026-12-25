import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggiungiGusti, chiaveNome, creaGelato, dataOraLocale, dataOraValida,
  leggiPrezzo, ordinaRecenti, pulisciNome, testoPrezzo, testoQuando,
} from '../js/modello.js';

const adesso = new Date(2026, 6, 10, 16, 30);
const bozza = (altro = {}) => ({
  quando: '2026-07-10T16:30', formato: 'cono', gusti: [{ nome: 'Pistacchio', voto: 9 }], ...altro,
});
const crea = (altro) => creaGelato(bozza(altro), { id: 'x', adesso });
const campi = (altro) => crea(altro).errori.map((e) => e.campo);

test('i nomi si confrontano senza maiuscole, spazi e accenti', () => {
  assert.equal(chiaveNome('Pistacchio'), chiaveNome(' pistacchio '));
  assert.equal(chiaveNome('Caffè'), chiaveNome('CAFFE'));
  assert.notEqual(chiaveNome('Pistacchio'), chiaveNome('Pistacchio di Bronte'));
  assert.equal(pulisciNome('  Pistacchio   di Bronte '), 'Pistacchio di Bronte');
});

test('si aggiungono più gusti con la virgola e i doppioni si segnalano', () => {
  const r = aggiungiGusti([{ nome: 'Limone', voto: 7 }], 'Fragola, limone , ,Fior di latte');
  assert.deepEqual(r.gusti.map((g) => g.nome), ['Limone', 'Fragola', 'Fior di latte']);
  assert.equal(r.gusti[0].voto, 7);
  assert.deepEqual(r.doppioni, ['limone']);
});

test('prezzo: vuoto, offerto, virgola, punto, non valido', () => {
  assert.equal(leggiPrezzo(' '), null);
  assert.equal(leggiPrezzo('0'), 0);
  assert.equal(leggiPrezzo('3,50'), 350);
  assert.equal(leggiPrezzo('€ 4.1'), 410);
  assert.equal(leggiPrezzo('19,99'), 1999);
  for (const no of ['abc', '-1', '3,505', '1.000,50', '3,']) assert.ok(Number.isNaN(leggiPrezzo(no)), no);
  assert.equal(testoPrezzo(null), '');
  assert.equal(testoPrezzo(0), 'offerto');
  assert.equal(testoPrezzo(305), '3,05 €');
});

test('date: ora locale e giorni che non esistono', () => {
  assert.equal(dataOraLocale(new Date(2026, 0, 2, 0, 5)), '2026-01-02T00:05');
  assert.ok(dataOraValida('2028-02-29T12:00'));
  for (const no of ['2026-02-29T12:00', '2026-13-01T12:00', '2026-01-01T24:00', '2026-01-01', '', null]) {
    assert.ok(!dataOraValida(no), String(no));
  }
});

test('un gelato completo si salva pulito', () => {
  const { gelato, errori } = crea({ gelateria: ' La  Romana ', prezzo: '3,50', voto: 9, votoCono: 8, note: ' buono ' });
  assert.deepEqual(errori, []);
  assert.deepEqual(gelato, {
    id: 'x', quando: '2026-07-10T16:30', formato: 'cono', gusti: [{ nome: 'Pistacchio', voto: 9 }],
    gelateria: 'La Romana', prezzoCent: 350, voto: 9, votoCono: 8, note: 'buono',
    creatoIl: adesso.toISOString(), modificatoIl: adesso.toISOString(),
  });
});

test('bastano i campi obbligatori', () => {
  const { gelato } = crea({ gusti: [{ nome: 'Limone' }] });
  assert.equal(gelato.gusti[0].voto, null);
  for (const c of ['gelateria', 'prezzoCent', 'voto', 'votoCono', 'note']) assert.equal(gelato[c], null, c);
});

test('gli errori indicano il campo giusto', () => {
  assert.deepEqual(campi({ formato: null, gusti: [], quando: '' }), ['formato', 'gusti', 'quando']);
  assert.deepEqual(campi({ gusti: [{ nome: 'Caffè' }, { nome: 'caffe' }] }), ['gusti']);
  assert.deepEqual(campi({ quando: '2026-07-10T16:31' }), ['quando']);
  assert.deepEqual(campi({ prezzo: 'tre' }), ['prezzo']);
  for (const voto of [0, 11, 7.5, '8']) {
    assert.deepEqual(campi({ gusti: [{ nome: 'Limone', voto }] }), ['gusti'], String(voto));
    assert.deepEqual(campi({ voto }), ['voto'], String(voto));
    assert.deepEqual(campi({ votoCono: voto }), ['votoCono'], String(voto));
  }
});

test('il voto al cono resta solo per cono e confezionato', () => {
  assert.equal(crea({ formato: 'confezionato', votoCono: 6 }).gelato.votoCono, 6);
  assert.equal(crea({ formato: 'coppetta', votoCono: 6 }).gelato.votoCono, null);
  assert.equal(crea({ formato: 'altro', votoCono: 6 }).gelato.votoCono, null);
});

test('il voto al gelato vale per ogni formato', () => {
  for (const formato of ['cono', 'coppetta', 'confezionato', 'altro']) assert.equal(crea({ formato, voto: 8 }).gelato.voto, 8);
});

test('la lista va dal più recente', () => {
  const g = (id, quando, creatoIl) => ({ id, quando, creatoIl });
  const lista = [g('a', '2026-01-01T10:00', '1'), g('b', '2026-05-01T10:00', '2'), g('c', '2026-05-01T10:00', '3')];
  assert.deepEqual(ordinaRecenti(lista).map((x) => x.id), ['c', 'b', 'a']);
});

test('date leggibili, anche a cavallo dell’anno', () => {
  assert.equal(testoQuando('2026-07-10T09:05', adesso), 'Oggi, 09:05');
  assert.equal(testoQuando('2026-07-09T23:59', adesso), 'Ieri, 23:59');
  assert.equal(testoQuando('2026-07-03T18:00', adesso), 'ven 3 lug, 18:00');
  assert.equal(testoQuando('2025-07-03T18:00', adesso), 'gio 3 lug 2025, 18:00');
  assert.equal(testoQuando('2025-12-31T22:00', new Date(2026, 0, 1, 1)), 'Ieri, 22:00');
});
