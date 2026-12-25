// Prova l'app vera in un browser invisibile: archivio, schermate, uso offline.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  await b.sostituisci('js/firebase.js', null);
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
  await clicca('.aggiungi');
  await visibile('nuovo');
  await clicca('#formati .scelta', 'Cono');
  await scrivi('gusto', 'Pistacchio, Limone');
  await clicca('#aggiungi-gusto');
  await vota('.gusto .cursore', 8.7); // si ferma sull'intero
  await vota('#voto-cono .cursore', 7);
  await scrivi('gusto', '<b>Fragola</b>'); // scritto ma non aggiunto: non va perso
  await scrivi('prezzo', '3,50');
  await scrivi('gelateria', 'La Romana');
  await b.esegui(`{ const s = document.getElementById('salva'); s.click(); s.click(); }`); // doppio tocco
  await b.aspetta(`location.hash === '#diario' && document.querySelectorAll('.gelato').length === 1`);

  await apri();
  await b.aspetta(`document.querySelectorAll('.gelato').length === 1`);
  const testo = await b.esegui(`document.querySelector('.gelato').innerText`);
  for (const atteso of ['Pistacchio, Limone, <b>Fragola</b>', '9', 'Oggi', 'Cono', 'La Romana', '3,50 €']) {
    assert.ok(testo.includes(atteso), `${atteso} in: ${testo}`);
  }
  const [g, ...altri] = await inArchivio();
  assert.equal(altri.length, 0);
  assert.equal(g.votoCono, 7);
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
    await clicca('#formati .scelta', formato);
    assert.equal(await b.esegui(`!document.getElementById('campo-voto-cono').hidden`), atteso, formato);
    const esempio = await b.esegui(`document.getElementById('gusto').placeholder`);
    assert.equal(esempio, formato === 'Confezionato' ? 'Es. Stecco alla panna' : 'Es. Pistacchio');
  }
});

test('cursore tutto a sinistra = senza voto', async () => {
  await apri('#nuovo');
  await clicca('#formati .scelta', 'Coppetta');
  await scrivi('gusto', 'Limone');
  await clicca('#aggiungi-gusto');
  await vota('.gusto .cursore', 6);
  assert.equal(await b.esegui(`document.querySelector('.gusto output').textContent`), '6');
  await vota('.gusto .cursore', 0);
  assert.equal(await b.esegui(`document.querySelector('.gusto output').textContent`), 'senza voto');
  await clicca('#salva');
  await b.aspetta(`document.querySelectorAll('.gelato').length === 1`);
  assert.equal((await inArchivio())[0].gusti[0].voto, null);
});

// Salva dal modulo un gelato semplice e torna al Diario.
const inserisci = async (formato, gusti, altro = {}) => {
  await b.esegui(`location.hash = 'nuovo'`);
  await visibile('nuovo');
  await clicca('#formati .scelta', formato);
  await scrivi('gusto', gusti);
  for (const [id, testo] of Object.entries(altro)) await scrivi(id, testo);
  await clicca('#salva');
  await visibile('diario');
};
const testi = (selettore) => b.esegui(`[...document.querySelectorAll('${selettore}')].map((e) => e.textContent)`);

test('modifica: stesso gelato, dati nuovi, niente doppione', async () => {
  await apri();
  await inserisci('Cono', 'Limone', { prezzo: '3,05', gelateria: 'Prova' });
  const [prima] = await inArchivio();
  await clicca('.gelato');
  await visibile('nuovo');
  assert.equal(await b.esegui(`document.getElementById('modulo-titolo').textContent`), 'Modifica gelato');
  assert.equal(await b.esegui(`document.getElementById('prezzo').value`), '3,05');
  await vota('.gusto .cursore', 10);
  await clicca('#salva');
  await visibile('diario');
  const dopo = await inArchivio();
  assert.equal(dopo.length, 1);
  assert.deepEqual([dopo[0].id, dopo[0].creatoIl, dopo[0].gusti[0].voto], [prima.id, prima.creatoIl, 10]);
  assert.deepEqual(await testi('.anello'), ['10']);
  assert.deepEqual(b.errori, []);
});

test('bozza del nuovo gelato e modifica di un altro non si mescolano', async () => {
  await apri();
  await inserisci('Cono', 'Limone');
  await b.esegui(`location.hash = 'nuovo'`);
  await visibile('nuovo');
  await scrivi('note', 'bozza nuova');
  await clicca('#nuovo [data-chiudi]');
  await visibile('diario');
  await clicca('.gelato');
  await visibile('nuovo');
  assert.equal(await b.esegui(`document.getElementById('note').value`), '');
  await scrivi('note', 'bozza modifica');
  await clicca('#nuovo [data-chiudi]');
  await visibile('diario');
  await clicca('.aggiungi');
  await visibile('nuovo');
  assert.equal(await b.esegui(`document.getElementById('note').value`), 'bozza nuova');
  assert.equal((await inArchivio())[0].note, null);
});

test('elimina e ripristina: torna identico', async () => {
  await apri();
  await inserisci('Coppetta', 'Limone, Fragola', { note: 'ciao' });
  const prima = await inArchivio();
  await clicca('.gelato');
  await visibile('nuovo');
  await clicca('#elimina');
  await visibile('diario-vuoto');
  assert.deepEqual(await inArchivio(), []);
  assert.equal(await b.esegui(`document.getElementById('avviso-testo').textContent.includes('eliminato')`), false, 'nessuna notifica');
  await clicca('#filtri .scelta', 'Eliminati');
  assert.match((await testi('.gelato')).join(), /Limone, Fragola.*ancora 30 giorni/);
  await clicca('.gelato button', 'Ripristina');
  await visibile('diario-vuoto');
  await clicca('#filtri .scelta', 'Tutti');
  await b.aspetta(`document.querySelectorAll('a.gelato').length === 1`);
  const senzaData = (lista) => lista.map(({ modificatoIl, ...g }) => g);
  const dopo = await inArchivio();
  assert.deepEqual(senzaData(dopo), senzaData(prima));
  assert.ok(dopo[0].modificatoIl > prima[0].modificatoIl);
});

test('se l’eliminazione fallisce il gelato resta', async () => {
  await apri();
  await inserisci('Cono', 'Limone');
  await clicca('.gelato');
  await visibile('nuovo');
  await b.esegui(`IDBObjectStore.prototype.put = () => { throw new Error('no'); }`);
  await clicca('#elimina');
  await b.aspetta(`document.getElementById('avviso-testo').textContent.includes('Non sono riuscito a eliminare')`);
  assert.equal((await inArchivio()).length, 1);
});

test('"altro" si può specificare, e i nomi usati si ripropongono', async () => {
  await apri();
  await inserisci('Altro', 'Fragola', { tipoAltro: 'Frappè', gelateria: 'La Romana' });
  await inserisci('Confezionato', 'Stecco alla panna');
  assert.match((await testi('.gelato-dettagli')).join(), /Frappè/);
  await clicca('.aggiungi');
  await visibile('nuovo');
  await clicca('#formati .scelta', 'Confezionato');
  assert.deepEqual(await testi('#sugg-gusto button'), ['Stecco alla panna']);
  assert.equal(await b.esegui(`document.getElementById('campo-tipo-altro').hidden`), true);
  await clicca('#formati .scelta', 'Altro');
  assert.deepEqual(await testi('#sugg-gusto button'), ['Fragola']);
  await clicca('#sugg-tipoAltro button', 'Frappè');
  assert.equal(await b.esegui(`document.getElementById('tipoAltro').value`), 'Frappè');
  await b.esegui(`{ const g = document.getElementById('gusto'); g.value = 'Menta, fra'; g.dispatchEvent(new Event('input')); }`);
  await clicca('#sugg-gusto button', 'Fragola');
  assert.deepEqual(await testi('.gusto-nome'), ['Menta', 'Fragola']);
  await clicca('#sugg-gelateria button', 'La Romana');
  await clicca('#salva');
  await visibile('diario');
  const g = (await inArchivio()).find((x) => x.gusti.length === 2);
  assert.deepEqual([g.tipoAltro, g.gelateria], ['Frappè', 'La Romana']);
  assert.deepEqual(b.errori, []);
});

test('uscendo senza salvare la bozza resta', async () => {
  await apri('#nuovo');
  await scrivi('gusto', 'Nocciola');
  await clicca('#aggiungi-gusto');
  await clicca('#nuovo [data-chiudi]');
  await visibile('diario');
  await clicca('.aggiungi');
  await visibile('nuovo');
  assert.equal(await b.esegui(`document.querySelector('.gusto-nome').textContent`), 'Nocciola');
  await clicca('#avviso-azione', 'Ricomincia');
  assert.equal(await b.esegui(`document.querySelectorAll('.gusto').length`), 0);
});

test('se il salvataggio fallisce lo dice e non perde quello che c’è scritto', async () => {
  await apri('#nuovo');
  await clicca('#formati .scelta', 'Coppetta');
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
  assert.match(await b.esegui(`document.getElementById('guasto-testo').textContent`), /trovato: 99, atteso: 2/);
});

test('un archivio del formato 1 si converte da solo', async () => {
  await b.vai(`${URL_APP}manifest.json`);
  await b.aspetta(`location.pathname === '/manifest.json'`);
  await b.esegui(`new Promise((ok) => {
    const r = indexedDB.open('cono_diario', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('gelati', { keyPath: 'id' }).put({ id: 'a', quando: '2026-07-10T16:30', formato: 'cono',
        gusti: [{ nome: 'Limone', voto: 7 }], gelateria: null, prezzoCent: null, votoCono: null, voto: 8, note: null,
        creatoIl: '2026-07-10T14:30:00.000Z', modificatoIl: '2026-07-10T14:30:00.000Z' });
      r.result.createObjectStore('info').put({ tipo: 'cono_diario', versione: 1 }, 'formato');
    };
    r.onsuccess = () => { r.result.close(); ok(); };
  })`);
  for (let volta = 0; volta < 2; volta += 1) {
    await apri();
    await b.aspetta(`document.querySelectorAll('.gelato').length === 1`);
  }
  const [g] = await inArchivio();
  assert.equal(g.tipoAltro, null);
  assert.ok(!('voto' in g));
  assert.equal(g.gusti[0].voto, 7);
  assert.deepEqual(b.errori, []);
});

const FINTO = readFileSync(new URL('firebase_finto.js', import.meta.url), 'utf8');
const online = () => b.esegui(`Object.values(JSON.parse(localStorage.online ?? '{}'))`);
const statoBackup = (testo) => b.aspetta(`document.getElementById('stato-backup').textContent.includes('${testo}')`);
const riassunto = (testo) => b.aspetta(`document.getElementById('stato-breve').textContent === '${testo}'`);
const vaiA = async (pagina) => { await b.esegui(`location.hash = '${pagina}'`); await visibile(pagina); };

const aspettaOnline = (condizione) => b.aspetta(`Object.values(JSON.parse(localStorage.online ?? '{}')).${condizione}`);
const accediDaAccount = async () => { await vaiA('account'); await clicca('#backup-accedi'); };

test('backup: scelta iniziale, modifiche, eliminazione e telefono nuovo', async () => {
  await b.sostituisci('js/firebase.js', FINTO);
  await apri();
  await inserisci('Cono', 'Limone');
  await riassunto('senza backup');
  await accediDaAccount();
  await visibile('da-caricare'); // si apre da sola
  assert.match((await testi('#elenco-da-caricare li')).join(), /Limone/);
  assert.deepEqual(await online(), [], 'prima della scelta non parte nulla');
  await clicca('#scelta-carica');
  await visibile('diario');
  await riassunto('backup aggiornato');
  assert.equal((await online()).length, 1);

  await inserisci('Altro', 'Menta', { tipoAltro: 'Granita' });
  await aspettaOnline('length === 2');
  await clicca('.gelato', 'Limone');
  await visibile('nuovo');
  await clicca('#elimina');
  await visibile('diario');
  await aspettaOnline('some((g) => g.eliminatoIl)');

  // Telefono nuovo: archivio vuoto, stesso account
  await b.vai('about:blank');
  await b.invia('Storage.clearDataForOrigin', { origin: URL_APP.slice(0, -1), storageTypes: 'indexeddb' });
  await apri();
  await accediDaAccount();
  await statoBackup('Aggiornato');
  await vaiA('diario');
  assert.deepEqual(await testi('.gelato-gusti'), ['Menta']);
  assert.match((await testi('.gelato-dettagli'))[0], /Granita/);
  await clicca('#filtri .scelta', 'Eliminati');
  assert.deepEqual(await testi('.gelato-gusti'), ['Limone']);
  assert.deepEqual(b.errori, []);
});

test('backup: lasciare solo qui, ricordarselo, poi caricare', async () => {
  await b.sostituisci('js/firebase.js', FINTO);
  await apri();
  await inserisci('Cono', 'Limone');
  await accediDaAccount();
  await visibile('da-caricare');
  await clicca('#scelta-lascia');
  await riassunto('backup aggiornato');
  await inserisci('Cono', 'Menta');
  await aspettaOnline('length === 1');
  await apri();
  await riassunto('backup aggiornato');
  assert.equal(await b.esegui(`document.getElementById('da-caricare').hidden`), true, 'non lo richiede ogni volta');
  assert.equal((await online()).length, 1);
  await vaiA('account');
  await clicca('#backup-solo-qui');
  await aspettaOnline('length === 2');
});

test('backup: eliminare quelli solo qui li mette tra gli eliminati, non online', async () => {
  await b.sostituisci('js/firebase.js', FINTO);
  await apri();
  await inserisci('Cono', 'Limone');
  await accediDaAccount();
  await visibile('da-caricare');
  await clicca('#scelta-elimina');
  await visibile('diario-vuoto');
  await riassunto('backup aggiornato');
  assert.deepEqual(await online(), []);
  await clicca('#filtri .scelta', 'Eliminati');
  await clicca('.gelato button', 'Ripristina');
  await aspettaOnline('length === 1');
});

test('backup in tempo reale: le novità di un altro dispositivo compaiono da sole', async () => {
  await b.sostituisci('js/firebase.js', FINTO);
  await apri();
  await accediDaAccount();
  await statoBackup('Aggiornato');
  await inserisci('Cono', 'Limone');
  await aspettaOnline('length === 1');
  await b.esegui(`{
    const tutti = JSON.parse(localStorage.online);
    const g = Object.values(tutti)[0];
    tutti.altro = { ...g, id: 'altro', gusti: [{ nome: 'Nocciola', voto: 6 }] };
    tutti[g.id] = { ...g, gusti: [{ nome: 'Limone', voto: 3 }], modificatoIl: '2999-01-01T00:00:00.000Z' };
    localStorage.online = JSON.stringify(tutti);
    dispatchEvent(new Event('novita-online'));
  }`);
  await b.aspetta(`document.querySelectorAll('a.gelato').length === 2`);
  assert.deepEqual((await testi('.anello')).sort(), ['3', '6']);
});

test('backup: offline si continua, poi si mette in pari; uscendo i gelati restano', async () => {
  await b.sostituisci('js/firebase.js', FINTO);
  await apri();
  await accediDaAccount();
  await statoBackup('Aggiornato');
  await rete(false);
  await inserisci('Cono', 'Limone');
  await riassunto('backup in attesa di rete');
  assert.deepEqual(await online(), []);
  await rete(true);
  await riassunto('backup aggiornato');
  assert.equal((await online()).length, 1);

  await b.esegui(`localStorage.guasto = 'permission-denied'`);
  await vaiA('account');
  await clicca('#backup-ora');
  await statoBackup('Fermo');
  assert.match(await b.esegui(`document.getElementById('testo-backup').textContent`), /regole di Firestore/);
  await clicca('#backup-esci');
  await statoBackup('Non attivo');
  assert.equal((await inArchivio()).length, 1);
});

test('statistiche: anno vuoto, dati finti, cambio anno, colonne', async () => {
  await apri('#statistiche');
  await visibile('statistiche');
  assert.match(await b.esegui(`document.getElementById('statistiche').textContent`), /Nessun gelato nel/);
  const attesi = await b.esegui(`(async () => {
    const [{ gelatiFinti }, a, s] = await Promise.all([import('/demo/gelati_finti.js'), import('/js/archivio.js'), import('/js/statistiche.js')]);
    const finti = gelatiFinti(new Date());
    for (const g of finti) await a.salvaGelato(g);
    const anno = new Date().getFullYear();
    return [anno, anno - 1].map((x) => String(s.statisticheAnno(finti, x, new Date()).numeri.gelati));
  })()`);
  await b.schermo(320, 640);
  await apri('#statistiche');
  await visibile('statistiche');
  const primo = `document.querySelector('.riquadro-valore').textContent`;
  assert.equal(await b.esegui(primo), attesi[0]);
  assert.ok(await b.esegui(`document.documentElement.scrollWidth <= innerWidth`));
  await b.schermo(390, 844);
  await b.esegui(`document.querySelector('[aria-label="Anno precedente"]').click()`);
  assert.equal(await b.esegui(primo), attesi[1]);
  await b.esegui(`document.querySelectorAll('.colonna')[2].dispatchEvent(new MouseEvent('click'))`);
  assert.match((await testi('.lettura'))[0], /^Marzo: /);
  await b.esegui(`document.querySelectorAll('.colonne')[2].querySelectorAll('.colonna')[6].dispatchEvent(new MouseEvent('click'))`);
  assert.match((await testi('.lettura'))[2], /^Domenica: /);
  assert.match((await testi('.lettura'))[0], /^Marzo: /);
  assert.deepEqual(b.errori, []);
});

test('statistiche con un solo gelato: ogni sezione regge e spiega cosa manca', async () => {
  await apri();
  await inserisci('Coppetta', 'Limone');
  await vaiA('statistiche');
  const testo = (await testi('#statistiche'))[0];
  for (const atteso of ['Mai più di un gelato al giorno', 'Mai due giorni di fila', 'Nessuna pausa', 'Non si sa', 'non c’è ancora un confronto', 'Nessuna coppia']) {
    assert.ok(testo.includes(atteso), atteso);
  }
  assert.doesNotMatch(testo, /undefined|NaN|null/);
  assert.deepEqual(b.errori, []);
});

test('filtri e mesi', async () => {
  await apri();
  await inserisci('Cono', 'Limone', { prezzo: '3,50' });
  await inserisci('Coppetta', 'Menta', { prezzo: '2,50' });
  assert.match((await testi('.mese'))[0], /2 gelati · 6,00 €/);
  await clicca('#filtri .scelta', 'Coppette');
  assert.deepEqual(await testi('.gelato-gusti'), ['Menta']);
  assert.match((await testi('.mese'))[0], /1 gelato · 2,50 €/);
  await clicca('#filtri .scelta', 'Confezionati');
  await visibile('diario-vuoto');
});

test('dopo 30 giorni degli eliminati resta solo il segno', async () => {
  await apri();
  await inserisci('Cono', 'Limone');
  await b.esegui(`import('/js/archivio.js').then(async (a) => {
    const [g] = await a.leggiGelati();
    await a.salvaGelato({ ...g, eliminatoIl: '2020-01-01T00:00:00.000Z', modificatoIl: '2020-01-01T00:00:00.000Z' });
  })`);
  await apri();
  const [segno] = await b.esegui(`import('/js/archivio.js').then((a) => a.leggiTutto())`);
  assert.deepEqual(Object.keys(segno).sort(), ['eliminatoIl', 'id', 'modificatoIl']);
});

test('le librerie Firebase vere si caricano senza errori', async () => {
  await apri();
  assert.equal(await b.esegui(`import('/js/firebase.js').then((f) => f.utenteAttuale())`), null);
  assert.deepEqual(b.errori, []);
});

test('ogni pagina si apre, mostra la versione e non esce dai bordi a 320 px', async () => {
  await b.schermo(320, 640);
  await apri();
  for (const p of ['diario', 'nuovo', 'statistiche', 'account', 'aiuto']) {
    await b.esegui(`location.hash = '${p}'`);
    await visibile(p);
    assert.ok(await b.esegui(`document.documentElement.scrollWidth <= innerWidth`), p);
  }
  assert.match(await b.esegui(`document.querySelector('.marchio-stato').textContent`), /^v\d+\.\d+\.\d+ · senza backup/);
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
    assert.ok(await b.esegui(`document.fonts.load('16px Nunito').then((f) => f.length > 0)`));
  } finally {
    server = await avviaServer(PORTA);
  }
});
