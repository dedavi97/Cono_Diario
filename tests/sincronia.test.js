import test from 'node:test';
import assert from 'node:assert/strict';
import { confronta, unisci } from '../js/sincronia.js';

const g = (id, modificatoIl, altro = {}) => ({ id, modificatoIl, ...altro });
const via = (id, quando) => g(id, quando, { eliminatoIl: quando });
const id = (lista) => lista.map((x) => x.id);

function archivi(locali, remoti) {
  const a = new Map(locali.map((x) => [x.id, x]));
  const b = new Map(remoti.map((x) => [x.id, { v: 2, ...x }]));
  const metti = (mappa) => async (lista) => { for (const x of lista) mappa.set(x.id, x); };
  return {
    a, b,
    locale: { leggi: async () => [...a.values()], accogli: metti(a) },
    remoto: { leggi: async () => [...b.values()], scrivi: metti(b) },
  };
}

test('vince la modifica più recente, in entrambe le direzioni', () => {
  const r = confronta([g('a', '2'), g('b', '1'), g('c', '1')], [g('a', '1'), g('b', '2'), g('c', '1')]);
  assert.deepEqual(id(r.daCaricare), ['a']);
  assert.deepEqual(id(r.daScaricare), ['b']);
});

test('eliminazioni: valgono se più recenti, e i segni inutili non viaggiano', () => {
  const r = confronta([via('a', '2'), g('b', '1'), g('c', '3'), via('solo-qui', '1')], [g('a', '1'), via('b', '2'), via('c', '2'), via('solo-la', '1')]);
  assert.deepEqual(id(r.daCaricare), ['a', 'c']);
  assert.deepEqual(id(r.daScaricare), ['b']);
});

test('al primo collegamento chiede conferma e non tocca nulla', async () => {
  const x = archivi([g('a', '1')], [g('b', '1')]);
  assert.deepEqual(await unisci({ ...x, collegato: false }), { daConfermare: [g('a', '1')] });
  assert.deepEqual([x.a.size, x.b.size], [1, 1]);
  assert.deepEqual(await unisci({ ...x, collegato: true }), { scaricati: 1, caricati: 1 });
  assert.deepEqual([x.a.size, x.b.size], [2, 2]);
  assert.equal(x.b.get('a').v, 2);
  assert.ok(!('v' in x.a.get('b')));
  assert.deepEqual(await unisci({ ...x, collegato: true }), { scaricati: 0, caricati: 0 });
});

test('telefono vuoto: scarica senza chiedere', async () => {
  const x = archivi([], [g('a', '1'), via('b', '1')]);
  assert.deepEqual(await unisci({ ...x, collegato: false }), { scaricati: 1, caricati: 0 });
});

test('dati online di un’app più nuova o senza versione: si ferma senza toccare nulla', async () => {
  for (const v of [3, undefined]) {
    const x = archivi([g('a', '1')], [g('b', '1', { v })]);
    await assert.rejects(unisci({ ...x, collegato: true }), { code: 'app-vecchia' });
    assert.deepEqual([x.a.size, x.b.size], [1, 1]);
  }
});

test('i gelati tenuti solo qui non partono, gli altri sì', async () => {
  const x = archivi([g('a', '1'), g('b', '1')], []);
  assert.deepEqual(await unisci({ ...x, collegato: true, soloQui: ['a'] }), { scaricati: 0, caricati: 1 });
  assert.deepEqual([...x.b.keys()], ['b']);
});

test('un eliminato ancora ripristinabile arriva anche su un telefono nuovo', () => {
  const intero = { ...via('a', '1'), gusti: [] };
  assert.deepEqual(id(confronta([], [intero, via('b', '1')]).daScaricare), ['a']);
});
