// Schermate e tocchi. I dati passano sempre da archivio.js, le regole da modello.js.
import {
  FORMATI, formatoDaId, aggiungiGusti, creaGelato, dataOraLocale,
  ordinaRecenti, testoPrezzo, testoQuando,
} from './modello.js';
import { leggiGelati, salvaGelato, statoPersistenza, chiediPersistenza } from './archivio.js';
import { NOVITA } from './changelog.js';

const $ = (id) => document.getElementById(id);
const PAGINE = ['diario', 'nuovo', 'statistiche', 'impostazioni', 'aiuto', 'informazioni'];
const QUANTI = 30;

let gelati = [];
let visibili = QUANTI;
let bozza = null;
let guasto = false;

// I testi scritti dall'utente passano sempre da textContent, mai da innerHTML.
function crea(tag, classe, testo) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo !== undefined) e.textContent = testo;
  if (tag === 'button') e.type = 'button';
  return e;
}

/* ---------- Avviso in basso ---------- */

let timerAvviso;
function avvisa(testo, azione) {
  clearTimeout(timerAvviso);
  $('avviso-testo').textContent = testo;
  $('avviso-azione').hidden = !azione;
  $('avviso-azione').textContent = azione?.nome ?? '';
  $('avviso-azione').onclick = () => { $('avviso').hidden = true; azione.fai(); };
  $('avviso').hidden = false;
  if (!azione?.resta) timerAvviso = setTimeout(() => { $('avviso').hidden = true; }, 5000);
}

/* ---------- Pagine ---------- */

function mostraPagina() {
  const richiesta = location.hash.slice(1);
  let pagina = PAGINE.includes(richiesta) ? richiesta : 'diario';
  if (guasto && ['diario', 'nuovo'].includes(pagina)) pagina = 'guasto';
  for (const s of document.querySelectorAll('.pagina')) s.hidden = s.id !== pagina;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === `#${pagina}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (pagina === 'diario') disegnaDiario();
  if (pagina === 'nuovo') apriModulo();
  if (pagina === 'impostazioni') disegnaPersistenza();
  scrollTo(0, 0);
}

/* ---------- Diario ---------- */

function disegnaDiario() {
  const adesso = new Date();
  $('conteggio').textContent = gelati.length === 0 ? '' : gelati.length === 1 ? '1 gelato' : `${gelati.length} gelati`;
  $('diario-vuoto').hidden = gelati.length > 0;
  $('mostra-altri').hidden = gelati.length <= visibili;
  $('lista').replaceChildren(...gelati.slice(0, visibili).map((g) => cartaGelato(g, adesso)));
}

function cartaGelato(g, adesso) {
  const carta = crea('li', 'gelato');
  // I gelati salvati prima della 0.1.2 non hanno il campo voto.
  if (g.voto != null) carta.append(crea('span', 'gelato-voto', g.voto));
  const gusti = crea('div', 'gelato-gusti');
  for (const { nome, voto } of g.gusti) {
    const gusto = crea('span', '', nome);
    if (voto !== null) gusto.append(' ', crea('span', 'voto-letto', voto));
    gusti.append(gusto);
  }
  carta.append(gusti);

  const dettagli = crea('p', 'gelato-dettagli', [
    testoQuando(g.quando, adesso), formatoDaId(g.formato).nome, g.gelateria, testoPrezzo(g.prezzoCent),
  ].filter(Boolean).join(' · '));
  if (g.votoCono !== null) dettagli.append(' · cialda ', crea('span', 'voto-letto', g.votoCono));
  carta.append(dettagli);
  if (g.note) carta.append(crea('p', 'gelato-note', g.note));
  return carta;
}

/* ---------- Nuovo gelato ---------- */

function apriModulo() {
  if (bozza) {
    avvisa('Ho ripreso il gelato che stavi scrivendo.', { nome: 'Ricomincia', fai: nuovaBozza });
    return;
  }
  nuovaBozza();
}

function nuovaBozza() {
  bozza = { formato: null, gusti: [], voto: null, votoCono: null };
  for (const id of ['gusto', 'gelateria', 'prezzo', 'note']) $(id).value = '';
  $('quando').value = dataOraLocale(new Date());
  mostraErrori([]);
  disegnaModulo();
}

// La bozza si conserva solo se c'è scritto qualcosa.
function bozzaVuota() {
  return !bozza || (!bozza.formato && bozza.voto === null && bozza.gusti.length === 0
    && ['gusto', 'gelateria', 'prezzo', 'note'].every((id) => !$(id).value.trim()));
}

function disegnaModulo() {
  $('formati').replaceChildren(...FORMATI.map((f) => {
    const b = crea('button', 'scelta', f.nome);
    b.setAttribute('aria-pressed', bozza.formato === f.id);
    b.onclick = () => { bozza.formato = f.id; togliErrore('formato'); disegnaModulo(); };
    return b;
  }));
  $('gusto').placeholder = bozza.formato === 'confezionato' ? 'Es. Stecco alla panna' : 'Es. Pistacchio';
  $('campo-voto-cono').hidden = !formatoDaId(bozza.formato)?.conVotoCono;
  $('voto').replaceChildren(cursoreVoto('Voto al gelato', bozza.voto, $('voto-letto'), (v) => { bozza.voto = v; }));
  $('voto-cono').replaceChildren(cursoreVoto('Voto alla cialda', bozza.votoCono, $('voto-cono-letto'), (v) => { bozza.votoCono = v; }));
  $('gusti').replaceChildren(...bozza.gusti.map(rigaGusto));
}

function rigaGusto(gusto, indice) {
  const voce = crea('li', 'gusto');
  const riga = crea('div', 'gusto-riga');
  const letto = crea('output');
  const togli = crea('button', 'gusto-togli', '×');
  togli.setAttribute('aria-label', `Togli ${gusto.nome}`);
  togli.onclick = () => { bozza.gusti.splice(indice, 1); disegnaModulo(); };
  riga.append(crea('span', 'gusto-nome', gusto.nome), letto, togli);
  voce.append(riga, cursoreVoto(`Voto a ${gusto.nome}`, gusto.voto, letto, (v) => { gusto.voto = v; }));
  return voce;
}

// Cursore che si ferma solo sugli interi. La posizione 0 vuol dire "senza voto".
// Mentre si trascina non si ridisegna il modulo: il dito perderebbe il cursore.
function cursoreVoto(nome, valore, letto, cambia) {
  const cursore = crea('input', 'cursore');
  Object.assign(cursore, { type: 'range', min: 0, max: 10, step: 1, value: valore ?? 0 });
  cursore.setAttribute('aria-label', nome);
  const mostra = () => {
    const voto = Number(cursore.value) || null;
    letto.textContent = voto ?? 'senza voto';
    letto.classList.toggle('votato', voto !== null);
    cursore.classList.toggle('votato', voto !== null);
    cursore.setAttribute('aria-valuetext', voto ?? 'senza voto');
    cursore.style.setProperty('--pieno', `${cursore.value * 10}%`);
    return voto;
  };
  cursore.oninput = () => cambia(mostra());
  mostra();
  return cursore;
}

// Restituisce false se il testo conteneva un doppione.
function prendiGustoScritto() {
  const { gusti, doppioni } = aggiungiGusti(bozza.gusti, $('gusto').value);
  bozza.gusti = gusti;
  $('gusto').value = '';
  mostraErrore('gusti', doppioni.length ? `Già presente: ${doppioni.join(', ')}.` : '');
  disegnaModulo();
  return doppioni.length === 0;
}

function mostraErrore(campo, messaggio) {
  document.querySelector(`[data-campo="${campo}"] .errore`).textContent = messaggio;
}
const togliErrore = (campo) => mostraErrore(campo, '');

function mostraErrori(errori) {
  for (const c of document.querySelectorAll('[data-campo]')) togliErrore(c.dataset.campo);
  for (const { campo, messaggio } of [...errori].reverse()) mostraErrore(campo, messaggio);
  if (errori.length) {
    document.querySelector(`[data-campo="${errori[0].campo}"]`).scrollIntoView({ block: 'center' });
  }
}

async function salva() {
  if (!prendiGustoScritto()) return; // un gusto scritto ma non ancora aggiunto non va perso
  const { gelato, errori } = creaGelato({
    ...bozza,
    quando: $('quando').value.slice(0, 16),
    gelateria: $('gelateria').value,
    prezzo: $('prezzo').value,
    note: $('note').value,
  }, { id: crypto.randomUUID(), adesso: new Date() });
  mostraErrori(errori);
  if (!gelato) return;

  $('salva').disabled = true; // un doppio tocco non salva due volte
  try {
    await salvaGelato(gelato);
  } catch (e) {
    console.error(e);
    avvisa('Non sono riuscito a salvare. Quello che hai scritto è ancora qui: riprova.');
    return;
  } finally {
    $('salva').disabled = false;
  }
  gelati = ordinaRecenti([...gelati, gelato]);
  bozza = null;
  location.replace('#diario'); // "indietro" non riporta al modulo appena salvato
  avvisa('Gelato salvato.');
  chiediPersistenza().catch(console.error);
}

/* ---------- Impostazioni e Informazioni ---------- */

async function disegnaPersistenza() {
  const stato = await statoPersistenza().catch(() => null);
  $('stato-persistenza').textContent = stato === null ? 'Non supportata' : stato ? 'Attiva' : 'Non attiva';
  $('stato-persistenza').classList.toggle('attiva', stato === true);
  $('chiedi-persistenza').hidden = stato !== false;
  if (stato) $('esito-persistenza').textContent = '';
}

async function attivaPersistenza() {
  const concessa = await chiediPersistenza().catch(() => false);
  $('esito-persistenza').textContent = concessa ? '' : 'Il browser per ora ha detto di no. Installa l’app sulla home, usala qualche giorno e riprova.';
  disegnaPersistenza();
}

function disegnaInformazioni() {
  for (const e of document.querySelectorAll('[data-versione]')) e.textContent = `v${APP_VERSION}`;
  $('data-release').textContent = `“${NOVITA[0].nome}”, ${NOVITA[0].data}`;
  for (const n of NOVITA) {
    const elenco = crea('ul');
    elenco.append(...n.voci.map((v) => crea('li', '', v)));
    $('novita').append(crea('p', '', `v${n.versione} “${n.nome}”, ${n.data}`), elenco);
  }
}

/* ---------- Uso offline e aggiornamenti ---------- */

async function avviaOffline() {
  if (!('serviceWorker' in navigator)) return;
  // In anteprima sul PC la copia offline nasconderebbe le modifiche appena fatte:
  // lì si attiva solo aprendo http://localhost:8430/?offline=1
  const locale = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (locale && !new URLSearchParams(location.search).has('offline')) return;

  const registrazione = await navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' });
  let richiesto = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (richiesto) location.reload(); });

  const proponi = () => {
    if (!registrazione.waiting || !navigator.serviceWorker.controller) return;
    avvisa('C’è una versione nuova.', {
      nome: 'Aggiorna',
      resta: true,
      fai: () => {
        if (!bozzaVuota() && !confirm('C’è un gelato non salvato: aggiornando lo perdi. Aggiorno?')) return;
        richiesto = true;
        registrazione.waiting?.postMessage('aggiorna');
      },
    });
  };
  proponi();
  registrazione.addEventListener('updatefound', () => {
    registrazione.installing?.addEventListener('statechange', proponi);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) registrazione.update().catch(() => {}); // offline: riproverà
  });
  // Un'altra app sullo stesso indirizzo può aver cancellato la nostra copia offline.
  (await navigator.serviceWorker.ready).active.postMessage('controlla-copia');
}

/* ---------- Avvio ---------- */

async function caricaDati() {
  try {
    gelati = ordinaRecenti(await leggiGelati());
    guasto = false;
  } catch (e) {
    console.error(e);
    guasto = true;
    $('guasto-testo').textContent = e.message;
  }
  mostraPagina();
}

$('aggiungi-gusto').onclick = () => { prendiGustoScritto(); $('gusto').focus(); };
$('gusto').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); prendiGustoScritto(); }
});
$('salva').onclick = salva;
$('mostra-altri').onclick = () => { visibili += QUANTI; disegnaDiario(); };
$('chiedi-persistenza').onclick = attivaPersistenza;
$('riprova').onclick = caricaDati;
addEventListener('hashchange', () => {
  if (location.hash !== '#nuovo' && bozzaVuota()) bozza = null;
  mostraPagina();
});

disegnaInformazioni();
await caricaDati();
avviaOffline().catch(console.error);
