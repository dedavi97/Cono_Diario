import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggiungiGusti, bozzaDaGelato, chiaveNome, coloreVoto, convertiDaFormato1, creaGelato, dataOraLocale, dataOraValida,
  dividiPerMese, giorniRimasti, mediaVoti, segnaEliminato, soloSegno, togliEliminato,
  leggiPrezzo, nomeFormato, ordinaRecenti, pulisciNome, suggerisci, testoPrezzo, testoQuando,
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
  const { gelato, errori } = crea({ gelateria: ' La  Romana ', prezzo: '3,50', votoCono: 8, note: ' buono ' });
  assert.deepEqual(errori, []);
  assert.deepEqual(gelato, {
    id: 'x', quando: '2026-07-10T16:30', formato: 'cono', tipoAltro: null, gusti: [{ nome: 'Pistacchio', voto: 9 }],
    gelateria: 'La Romana', prezzoCent: 350, votoCono: 8, note: 'buono',
    creatoIl: adesso.toISOString(), modificatoIl: adesso.toISOString(),
  });
});

test('bastano i campi obbligatori', () => {
  const { gelato } = crea({ gusti: [{ nome: 'Limone' }] });
  assert.equal(gelato.gusti[0].voto, null);
  for (const c of ['gelateria', 'prezzoCent', 'votoCono', 'note']) assert.equal(gelato[c], null, c);
});

test('gli errori indicano il campo giusto', () => {
  assert.deepEqual(campi({ formato: null, gusti: [], quando: '' }), ['formato', 'gusti', 'quando']);
  assert.deepEqual(campi({ gusti: [{ nome: 'Caffè' }, { nome: 'caffe' }] }), ['gusti']);
  assert.deepEqual(campi({ quando: '2026-07-10T16:31' }), ['quando']);
  assert.deepEqual(campi({ prezzo: 'tre' }), ['prezzo']);
  for (const voto of [0, 11, 7.5, '8']) {
    assert.deepEqual(campi({ gusti: [{ nome: 'Limone', voto }] }), ['gusti'], String(voto));
    assert.deepEqual(campi({ votoCono: voto }), ['votoCono'], String(voto));
  }
});

test('il voto al cono resta solo per cono e confezionato', () => {
  assert.equal(crea({ formato: 'confezionato', votoCono: 6 }).gelato.votoCono, 6);
  assert.equal(crea({ formato: 'coppetta', votoCono: 6 }).gelato.votoCono, null);
  assert.equal(crea({ formato: 'altro', votoCono: 6 }).gelato.votoCono, null);
});

test('il tipo si conserva solo per "altro", ed è facoltativo', () => {
  const frappe = crea({ formato: 'altro', tipoAltro: ' Frappè ' }).gelato;
  assert.equal(frappe.tipoAltro, 'Frappè');
  assert.equal(nomeFormato(frappe), 'Frappè');
  assert.equal(nomeFormato(crea({ formato: 'altro', tipoAltro: ' ' }).gelato), 'Altro');
  assert.equal(crea({ formato: 'cono', tipoAltro: 'Frappè' }).gelato.tipoAltro, null);
  assert.equal(nomeFormato({ formato: 'altro' }), 'Altro'); // salvato prima della 0.2.0
});

test('riaprire e salvare senza cambiare nulla lascia il gelato uguale', () => {
  const casi = [{}, { prezzo: '3,05', votoCono: 8, gelateria: 'A', note: 'x\ny' }, { prezzo: '0' }, { formato: 'altro', tipoAltro: 'Granita' }];
  for (const caso of casi) {
    const { gelato } = crea(caso);
    const dopo = creaGelato(bozzaDaGelato(gelato), { id: 'x', creatoIl: gelato.creatoIl, adesso: new Date(2026, 7, 1) }).gelato;
    assert.notEqual(dopo.modificatoIl, gelato.modificatoIl);
    assert.deepEqual({ ...dopo, modificatoIl: gelato.modificatoIl }, gelato);
  }
});

test('modificare la bozza non tocca il gelato originale', () => {
  const { gelato } = crea();
  bozzaDaGelato(gelato).gusti[0].voto = 1;
  assert.equal(gelato.gusti[0].voto, 9);
});

test('suggerimenti: posizione, frequenza, esclusi, forma più recente', () => {
  const nomi = ['Caffè', 'Fior di latte', 'Latte di mandorla', 'caffe', 'Limone', 'Cioccolatte', 'Limone', 'Limone', null, undefined];
  assert.deepEqual(suggerisci(nomi, 'LATTE'), ['Latte di mandorla', 'Fior di latte', 'Cioccolatte']);
  assert.deepEqual(suggerisci(nomi, '', { quanti: 2 }), ['Limone', 'Caffè']);
  assert.deepEqual(suggerisci(nomi, 'caf'), ['Caffè']);
  assert.deepEqual(suggerisci(nomi, '', { esclusi: ['limone'], quanti: 1 }), ['Caffè']);
  assert.deepEqual(suggerisci(nomi, 'zenzero'), []);
});

test('i gelati del formato 1 si convertono', () => {
  const { tipoAltro, ...vecchio } = crea().gelato;
  assert.deepEqual(convertiDaFormato1({ ...vecchio, voto: 8 }), { ...vecchio, tipoAltro: null });
  assert.equal(convertiDaFormato1({ ...vecchio, tipoAltro: 'Frappè' }).tipoAltro, 'Frappè');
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

test('media dei voti: solo i gusti votati, un decimale', () => {
  const m = (...voti) => mediaVoti({ gusti: voti.map((voto) => ({ nome: 'x', voto })) });
  assert.equal(m(9, 8), 8.5);
  assert.equal(m(9, null), 9);
  assert.equal(m(7, 7, 8), 7.3);
  assert.equal(m(null), null);
});

test('mesi: ordine, conteggio e spesa', () => {
  const g = (quando, prezzoCent) => ({ quando, prezzoCent });
  const mesi = dividiPerMese([g('2026-07-10T10:00', 350), g('2026-07-01T00:00', null), g('2026-06-30T23:59', null), g('2025-07-01T10:00', 0)]);
  assert.deepEqual(mesi.map((m) => [m.nome, m.gelati.length, m.spesaCent]), [['Luglio 2026', 2, 350], ['Giugno 2026', 1, null], ['Luglio 2025', 1, 0]]);
});

test('eliminazione: resta intero, si ripristina, dopo 30 giorni solo il segno', () => {
  const { gelato } = crea();
  const via = segnaEliminato(gelato, new Date(2026, 6, 11));
  assert.deepEqual(via.gusti, gelato.gusti);
  assert.equal(giorniRimasti(via, new Date(2026, 6, 11)), 30);
  assert.ok(giorniRimasti(via, new Date(2026, 7, 9)) > 0);
  assert.ok(giorniRimasti(via, new Date(2026, 7, 10)) <= 0);
  const tornato = togliEliminato(via, new Date(2026, 6, 12));
  assert.ok(!('eliminatoIl' in tornato));
  assert.ok(tornato.modificatoIl > via.modificatoIl);
  const segno = soloSegno(via);
  assert.deepEqual(Object.keys(segno), ['id', 'eliminatoIl', 'modificatoIl']);
  assert.ok(segno.modificatoIl > via.modificatoIl && segno.modificatoIl < tornato.modificatoIl);
});

test('colore del voto: rosso, giallo a metà, verde, e ogni voto ha il suo', () => {
  assert.equal(coloreVoto(1), 'rgb(240, 96, 77)');
  assert.equal(coloreVoto(5.5), 'rgb(245, 196, 81)');
  assert.equal(coloreVoto(10), 'rgb(95, 207, 106)');
  assert.equal(new Set(Array.from({ length: 10 }, (_, i) => coloreVoto(i + 1))).size, 10);
});
