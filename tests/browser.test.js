// Prova l'app vera in un browser invisibile: archivio, schermate, uso offline.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { apriBrowser, avviaServer } from '../strumenti/browser.js';

const PORTA = 8431;
const URL_APP = `http://localhost:${PORTA}/`;
let server;
let b;

before(async () => {
  server = await avviaServer(PORTA);
  b = await apriBrowser();
  await b.schermo(390, 844);
});
after(async () => {
  await b?.chiudi();
  server?.kill();
});
beforeEach(async () => {
  await rete(true);
  await b.vai('about:blank');
  await b.invia('Storage.clearDataForOrigin', { origin: URL_APP.slice(0, -1), storageTypes: 'all' });
  b.errori.length = 0;
});

const rete = (accesa) => b.invia('Network.emulateNetworkConditions', {
  offline: !accesa, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
});
const apri = async (coda = '') => {
  await b.vai(URL_APP + coda);
  await b.aspetta(`!!document.querySelector('.pagina:not([hidden])')`);
};
const clicca = (selettore, testo = '') => b.esegui(`(() => {
  const e = [...document.querySelectorAll(${JSON.stringify(selettore)})].find((x) => x.textContent.includes(${JSON.stringify(testo)}));
  if (!e) throw new Error('Manca ' + ${JSON.stringify(`${selettore} ${testo}`)});
  e.click();
})()`);
const scrivi = (id, testo) => b.esegui(`document.getElementById('${id}').value = ${JSON.stringify(testo)}`);
const vota = (selettore, voto) => b.esegui(`{ const c = document.querySelector('${selettore}'); c.value = ${voto}; c.dispatchEvent(new Event('input')); }`);
const visibile = (id) => b.aspetta(`!document.getElementById('${id}').hidden`);
const inArchivio = () => b.esegui(`import('/js/archivio.js').then((a) => a.leggiGelati())`);

test('inserimento completo, che resta dopo la riapertura', async () => {
  await apri();
  await visibile('diario-vuoto');
  await clicca('a.primario');
  await visibile('nuovo');
  await clicca('.scelta', 'Cono');
  await scrivi('gusto', 'Pistacchio, Limone');
  await clicca('#aggiungi-gusto');
  await vota('.gusto .cursore', 9);
  await vota('#voto .cursore', 8.4); // si ferma sull'intero
  await vota('#voto-cono .cursore', 7);
  await scrivi('gusto', '<b>Fragola</b>'); // scritto ma non aggiunto: non va perso
  await scrivi('prezzo', '3,50');
  await scrivi('gelateria', 'La Romana');
  await b.esegui(`{ const s = document.getElementById('salva'); s.click(); s.click(); }`); // doppio tocco
  await b.aspetta(`location.hash === '#diario' && document.querySelectorAll('.gelato').length === 1`);

  await apri();
  await b.aspetta(`document.querySelectorAll('.gelato').length === 1`);
  const testo = await b.esegui(`document.querySelector('.gelato').innerText`);
  for (const atteso of ['Pistacchio 9', 'Limone', '<b>Fragola</b>', 'Oggi', 'Cono', 'La Romana', '3,50 €', 'cialda 7']) {
    assert.ok(testo.includes(atteso), `${atteso} in: ${testo}`);
  }
  const [g, ...altri] = await inArchivio();
  assert.equal(altri.length, 0);
  assert.equal(g.voto, 8);
  assert.equal(await b.esegui(`document.querySelector('.gelato-voto').textContent`), '8');
  assert.deepEqual(g.gusti, [{ nome: 'Pistacchio', voto: 9 }, { nome: 'Limone', voto: null }, { nome: '<b>Fragola</b>', voto: null }]);
  assert.deepEqual(b.errori, []);
});

test('senza i campi obbligatori non salva e spiega perché', async () => {
  await apri('#nuovo');
  await clicca('#salva');
  const errori = await b.esegui(`[...document.querySelectorAll('.errore')].map((e) => e.textContent).filter(Boolean)`);
  assert.equal(errori.length, 2);
  assert.deepEqual(await inArchivio(), []);
});

test('voto al cono ed esempio di gusto seguono il formato', async () => {
  await apri('#nuovo');
  for (const [formato, atteso] of [['Cono', true], ['Coppetta', false], ['Confezionato', true], ['Altro', false]]) {
    await clicca('.scelta', formato);
    assert.equal(await b.esegui(`!document.getElementById('campo-voto-cono').hidden`), atteso, formato);
    const esempio = await b.esegui(`document.getElementById('gusto').placeholder`);
    assert.equal(esempio, formato === 'Confezionato' ? 'Es. Stecco alla panna' : 'Es. Pistacchio');
  }
});

test('cursore a sinistra = senza voto, e un gelato senza campo voto si vede lo stesso', async () => {
  await apri('#nuovo');
  await vota('#voto .cursore', 6);
  assert.equal(await b.esegui(`document.getElementById('voto-letto').textContent`), '6');
  await vota('#voto .cursore', 0);
  await clicca('.scelta', 'Coppetta');
  await scrivi('gusto', 'Limone');
  await clicca('#salva');
  await b.aspetta(`document.querySelectorAll('.gelato').length === 1`);
  const [g] = await inArchivio();
  assert.equal(g.voto, null);
  delete g.voto; // com'era prima della 0.1.2
  await b.esegui(`import('/js/archivio.js').then((a) => a.salvaGelato(${JSON.stringify(g)}))`);
  await apri();
  await b.aspetta(`document.querySelectorAll('.gelato').length === 1`);
  assert.equal(await b.esegui(`document.querySelectorAll('.gelato-voto').length`), 0);
  assert.deepEqual(b.errori, []);
});

test('uscendo senza salvare la bozza resta', async () => {
  await apri('#nuovo');
  await scrivi('gusto', 'Nocciola');
  await clicca('#aggiungi-gusto');
  await clicca('.menu a', 'Diario');
  await visibile('diario');
  await clicca('a.primario');
  await visibile('nuovo');
  assert.equal(await b.esegui(`document.querySelector('.gusto-nome').textContent`), 'Nocciola');
  await clicca('#avviso-azione', 'Ricomincia');
  assert.equal(await b.esegui(`document.querySelectorAll('.gusto').length`), 0);
});

test('se il salvataggio fallisce lo dice e non perde quello che c’è scritto', async () => {
  await apri('#nuovo');
  await clicca('.scelta', 'Coppetta');
  await scrivi('gusto', 'Limone');
  await b.esegui(`IDBObjectStore.prototype.put = () => { throw new DOMException('pieno', 'QuotaExceededError'); }`);
  await clicca('#salva');
  await b.aspetta(`document.getElementById('avviso-testo').textContent.includes('Non sono riuscito')`);
  assert.equal(await b.esegui(`document.querySelector('.gusto-nome').textContent`), 'Limone');
  assert.equal(await b.esegui(`document.getElementById('salva').disabled`), false);
});

test('un formato dati sconosciuto si rifiuta con un messaggio, senza toccarlo', async () => {
  await b.vai(`${URL_APP}manifest.json`);
  await b.aspetta(`location.pathname === '/manifest.json'`);
  await b.esegui(`new Promise((ok) => {
    const r = indexedDB.open('cono_diario', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('gelati', { keyPath: 'id' }).put({ id: 'vecchio' });
      r.result.createObjectStore('info').put({ tipo: 'cono_diario', versione: 99 }, 'formato');
    };
    r.onsuccess = () => { r.result.close(); ok(); };
  })`);
  await apri();
  await visibile('guasto');
  assert.match(await b.esegui(`document.getElementById('guasto-testo').textContent`), /trovato: 99, atteso: 1/);
});

test('ogni pagina si apre, mostra la versione e non esce dai bordi a 320 px', async () => {
  await b.schermo(320, 640);
  await apri();
  for (const p of ['diario', 'nuovo', 'statistiche', 'impostazioni', 'aiuto', 'informazioni']) {
    await b.esegui(`location.hash = '${p}'`);
    await visibile(p);
    assert.ok(await b.esegui(`document.documentElement.scrollWidth <= innerWidth`), p);
  }
  assert.match(await b.esegui(`document.querySelector('.marchio-versione').textContent`), /^v\d/);
  await b.schermo(390, 844);
  assert.deepEqual(b.errori, []);
});

test('funziona offline e ricostruisce la copia se un’altra app la cancella', async () => {
  const quanti = `(async () => { const n = (await caches.keys()).find((k) => k.startsWith('cono-diario-')); return n ? (await (await caches.open(n)).keys()).length : 0; })()`;
  await apri('?offline=1');
  await b.aspetta(`!!navigator.serviceWorker.controller`);
  await b.esegui(`caches.open('altra-app-v1')`);
  const pieni = await b.esegui(quanti);
  assert.ok(pieni > 5);

  await b.esegui(`caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('cono-diario-')).map((n) => caches.delete(n))))`);
  await apri('?offline=1');
  await b.aspetta(`(${quanti}).then((n) => n === ${pieni})`);
  assert.ok(await b.esegui(`caches.has('altra-app-v1')`), 'la copia dell’altra app non va toccata');

  server.kill(); // rete davvero assente, anche per il service worker
  await new Promise((ok) => server.once('exit', ok));
  try {
    await apri('?offline=1');
    await visibile('diario-vuoto');
    assert.ok(await b.esegui(`document.fonts.load('16px Inter').then((f) => f.length > 0)`));
  } finally {
    server = await avviaServer(PORTA);
  }
});
