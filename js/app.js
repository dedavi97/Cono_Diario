// Schermate e tocchi. I dati passano sempre da archivio.js, le regole da modello.js.
import {
  FORMATI, formatoDaId, aggiungiGusti, bozzaDaGelato, creaGelato, dataOraLocale,
  nomeFormato, ordinaRecenti, suggerisci, testoPrezzo, testoQuando,
} from './modello.js';
import { leggiGelati, salvaGelato, eliminaGelato, statoPersistenza, chiediPersistenza } from './archivio.js';
import { accedi, avviaAccount, esci, preparaAccesso, sincronizza, statoAccount } from './account.js';
import { NOVITA } from './changelog.js';

const $ = (id) => document.getElementById(id);
const PAGINE = ['diario', 'nuovo', 'statistiche', 'impostazioni', 'aiuto', 'informazioni'];
const MODIFICA = 'modifica-'; // indirizzo #modifica-<id>: stesso modulo di "nuovo"
const QUANTI = 30;

let gelati = [];
let visibili = QUANTI;
let altezzaDiario = 0; // dove eri nella lista prima di aprire un gelato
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
let avvisoFisso = null; // resta finché non lo si tocca; gli altri lo coprono solo per un po'

function avvisa(testo, azione, secondi = 5) {
  mostraAvviso(testo, azione);
  timerAvviso = setTimeout(chiudiAvviso, secondi * 1000);
}

function avvisaFisso(testo, azione) {
  avvisoFisso = [testo, azione];
  if ($('avviso').hidden) mostraAvviso(testo, azione);
}

function mostraAvviso(testo, azione) {
  clearTimeout(timerAvviso);
  $('avviso-testo').textContent = testo;
  $('avviso-azione').hidden = !azione;
  $('avviso-azione').textContent = azione?.nome ?? '';
  $('avviso-azione').onclick = () => { chiudiAvviso(); azione.fai(); };
  $('avviso').hidden = false;
}

function chiudiAvviso() {
  clearTimeout(timerAvviso);
  $('avviso').hidden = true;
  if (avvisoFisso) mostraAvviso(...avvisoFisso);
}

/* ---------- Pagine ---------- */

function mostraPagina() {
  const richiesta = location.hash.slice(1);
  const daModificare = richiesta.startsWith(MODIFICA) ? richiesta.slice(MODIFICA.length) : null;
  let pagina = daModificare ? 'nuovo' : PAGINE.includes(richiesta) ? richiesta : 'diario';
  if (guasto && ['diario', 'nuovo'].includes(pagina)) pagina = 'guasto';
  if (pagina === 'nuovo' && daModificare && !gelati.some((g) => g.id === daModificare)) {
    location.replace('#diario'); // gelato che non esiste più
    return;
  }
  for (const s of document.querySelectorAll('.pagina')) s.hidden = s.id !== pagina;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === `#${pagina}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (pagina === 'diario') disegnaDiario();
  if (pagina === 'nuovo') apriModulo(daModificare);
  if (pagina === 'impostazioni') {
    disegnaPersistenza();
    disegnaBackup();
    preparaAccesso();
  }
  scrollTo(0, pagina === 'diario' ? altezzaDiario : 0);
  if (pagina === 'diario') altezzaDiario = 0;
}

/* ---------- Diario ---------- */

function disegnaDiario() {
  const adesso = new Date();
  $('conteggio').textContent = [
    gelati.length === 1 ? '1 gelato' : gelati.length > 1 && `${gelati.length} gelati`,
    (gelati.length > 0 || statoAccount().account) && riassuntoBackup(),
  ].filter(Boolean).join(' · ');
  $('diario-vuoto').hidden = gelati.length > 0;
  $('mostra-altri').hidden = gelati.length <= visibili;
  $('lista').replaceChildren(...gelati.slice(0, visibili).map((g) => cartaGelato(g, adesso)));
}

function cartaGelato(g, adesso) {
  const voce = crea('li');
  const carta = crea('a', 'gelato');
  carta.href = `#${MODIFICA}${g.id}`;
  carta.onclick = () => { altezzaDiario = scrollY; };
  voce.append(carta);
  const gusti = crea('div', 'gelato-gusti');
  for (const { nome, voto } of g.gusti) {
    const gusto = crea('span', '', nome);
    if (voto !== null) gusto.append(' ', crea('span', 'voto-letto', voto));
    gusti.append(gusto);
  }
  carta.append(gusti);

  const dettagli = crea('p', 'gelato-dettagli', [
    testoQuando(g.quando, adesso), nomeFormato(g), g.gelateria, testoPrezzo(g.prezzoCent),
  ].filter(Boolean).join(' · '));
  if (g.votoCono !== null) dettagli.append(' · cialda ', crea('span', 'voto-letto', g.votoCono));
  carta.append(dettagli);
  if (g.note) carta.append(crea('p', 'gelato-note', g.note));
  return voce;
}

/* ---------- Modulo: nuovo gelato o modifica ---------- */

const CAMPI_TESTO = ['gusto', 'tipoAltro', 'quando', 'gelateria', 'prezzo', 'note'];

// Una bozza per il gelato nuovo e una per ogni gelato aperto in modifica, così
// uscendo per sbaglio non si perde nulla. "chiave" è l'id, oppure "nuovo".
const bozze = new Map();
let modulo = null; // { chiave, originale, bozza, iniziale }
let bozza = null; // scorciatoia per modulo.bozza

function apriModulo(id) {
  const chiave = id ?? 'nuovo';
  const ripresa = bozze.has(chiave);
  if (!ripresa) bozze.set(chiave, preparaModulo(chiave));
  usaModulo(bozze.get(chiave));
  if (ripresa) {
    avvisa(id ? 'Ho ripreso le modifiche non salvate.' : 'Ho ripreso il gelato che stavi scrivendo.', {
      nome: 'Ricomincia',
      fai: () => {
        bozze.delete(chiave);
        if (modulo?.chiave !== chiave) return;
        bozze.set(chiave, preparaModulo(chiave));
        usaModulo(bozze.get(chiave));
      },
    });
  }
}

function preparaModulo(chiave) {
  const originale = gelati.find((g) => g.id === chiave) ?? null;
  const vuota = {
    formato: null, gusti: [], votoCono: null, tipoAltro: '', quando: dataOraLocale(new Date()), gelateria: '', prezzo: '', note: '',
  };
  const nuova = { gusto: '', ...(originale ? bozzaDaGelato(originale) : vuota) };
  return { chiave, originale, bozza: nuova, iniziale: JSON.stringify(nuova) };
}

function usaModulo(m) {
  modulo = m;
  bozza = m.bozza;
  for (const id of CAMPI_TESTO) $(id).value = bozza[id];
  $('modulo-titolo').textContent = m.originale ? 'Modifica gelato' : 'Nuovo gelato';
  $('salva').textContent = m.originale ? 'Salva modifiche' : 'Salva gelato';
  $('elimina').hidden = !m.originale;
  mostraErrori([]);
  disegnaModulo();
}

// Porta nella bozza quello che è scritto nei campi.
function leggiCampi() {
  for (const id of CAMPI_TESTO) bozza[id] = id === 'quando' ? $(id).value.slice(0, 16) : $(id).value;
}

// Le bozze non toccate si buttano. Restituisce quante ne restano.
function riordinaBozze() {
  if (modulo) leggiCampi();
  for (const [chiave, m] of bozze) if (JSON.stringify(m.bozza) === m.iniziale) bozze.delete(chiave);
  return bozze.size;
}

function chiudiModulo(chiave) {
  bozze.delete(chiave);
  if (modulo?.chiave === chiave) { modulo = null; bozza = null; }
  // "indietro" non riporta al modulo appena chiuso
  if (['#nuovo', `#${MODIFICA}${chiave}`].includes(location.hash)) location.replace('#diario');
  else mostraPagina();
}

function disegnaModulo() {
  $('formati').replaceChildren(...FORMATI.map((f) => {
    const b = crea('button', 'scelta', f.nome);
    b.setAttribute('aria-pressed', bozza.formato === f.id);
    b.onclick = () => { bozza.formato = f.id; togliErrore('formato'); disegnaModulo(); };
    return b;
  }));
  $('campo-tipo-altro').hidden = bozza.formato !== 'altro';
  $('gusto').placeholder = bozza.formato === 'confezionato' ? 'Es. Stecco alla panna' : 'Es. Pistacchio';
  $('campo-voto-cono').hidden = !formatoDaId(bozza.formato)?.conVotoCono;
  $('voto-cono').replaceChildren(cursoreVoto('Voto alla cialda', bozza.votoCono, $('voto-cono-letto'), (v) => { bozza.votoCono = v; }));
  $('gusti').replaceChildren(...bozza.gusti.map(rigaGusto));
  disegnaSuggerimenti();
}

/* Nomi già usati, da toccare invece di scrivere */
function disegnaSuggerimenti() {
  // Dopo una virgola si suggerisce per l'ultimo gusto scritto.
  const pezzi = $('gusto').value.split(',');
  const testoGusto = pezzi.pop();
  // Senza testo propongo i più usati dello stesso tipo: stecchi per i confezionati, gusti per il resto.
  const simili = testoGusto.trim() ? gelati
    : gelati.filter((g) => (g.formato === 'confezionato') === (bozza.formato === 'confezionato'));
  riempiSuggerimenti('gusto', suggerisci(simili.flatMap((g) => g.gusti.map((x) => x.nome)), testoGusto, {
    esclusi: [...bozza.gusti.map((x) => x.nome), ...pezzi],
  }), (nome) => { $('gusto').value = [...pezzi, nome].join(','); prendiGustoScritto(); });

  for (const id of ['gelateria', 'tipoAltro']) {
    const testo = $(id).value;
    riempiSuggerimenti(id, suggerisci(gelati.map((g) => g[id]), testo, { esclusi: [testo], quanti: 4 }), (nome) => {
      $(id).value = nome;
      disegnaSuggerimenti();
    });
  }
}

function riempiSuggerimenti(id, nomi, scegli) {
  $(`sugg-${id}`).replaceChildren(...nomi.map((nome) => {
    const b = crea('button', 'suggerimento', nome);
    b.onclick = () => scegli(nome);
    return b;
  }));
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
  leggiCampi();
  const { chiave, originale } = modulo;
  const { gelato, errori } = creaGelato(bozza, {
    id: originale?.id ?? crypto.randomUUID(),
    creatoIl: originale?.creatoIl,
    adesso: new Date(),
  });
  mostraErrori(errori);
  if (!gelato) return;
  if (!await scriviDati(() => salvaGelato(gelato), 'Non sono riuscito a salvare. Quello che hai scritto è ancora qui: riprova.')) return;
  gelati = ordinaRecenti([...gelati.filter((g) => g.id !== gelato.id), gelato]);
  chiudiModulo(chiave);
  avvisa(originale ? 'Modifiche salvate.' : 'Gelato salvato.');
  sincronizza();
  chiediPersistenza().catch(console.error);
}

async function elimina() {
  const { chiave, originale } = modulo;
  if (!await scriviDati(() => eliminaGelato(originale.id), 'Non sono riuscito a eliminare. Il gelato è ancora qui: riprova.')) return;
  gelati = gelati.filter((g) => g.id !== originale.id);
  chiudiModulo(chiave);
  avvisa('Gelato eliminato.', { nome: 'Annulla', fai: () => ripristina(originale) }, 10);
  sincronizza();
}

async function ripristina(originale) {
  // Nuova data di modifica: deve vincere sull'eliminazione, anche nell'account.
  const gelato = { ...originale, modificatoIl: new Date().toISOString() };
  const riprova = { nome: 'Riprova', fai: () => ripristina(originale) };
  if (!await scriviDati(() => salvaGelato(gelato), 'Non sono riuscito a ripristinare il gelato.', riprova)) return;
  gelati = ordinaRecenti([...gelati.filter((g) => g.id !== gelato.id), gelato]);
  if (!$('diario').hidden) disegnaDiario();
  avvisa('Gelato ripristinato.');
  sincronizza();
}

// Mentre scrive i pulsanti sono spenti: un doppio tocco non fa due volte la stessa cosa.
async function scriviDati(operazione, seFallisce, azione) {
  $('salva').disabled = true;
  $('elimina').disabled = true;
  try {
    await operazione();
    return true;
  } catch (e) {
    console.error(e);
    avvisa(seFallisce, azione, azione ? 30 : 5);
    return false;
  } finally {
    $('salva').disabled = false;
    $('elimina').disabled = false;
  }
}

/* ---------- Impostazioni e Informazioni ---------- */

async function disegnaPersistenza() {
  const stato = await statoPersistenza().catch(() => null);
  $('stato-persistenza').textContent = stato === null ? 'Non supportata' : stato ? '✓ Attiva' : 'Non attiva';
  $('stato-persistenza').classList.toggle('attiva', stato === true);
  $('chiedi-persistenza').hidden = stato !== false;
  if (stato) $('esito-persistenza').textContent = '';
}

async function attivaPersistenza() {
  const concessa = await chiediPersistenza().catch(() => false);
  $('esito-persistenza').textContent = concessa ? '' : 'Il browser per ora ha detto di no. Installa l’app sulla home, usala qualche giorno e riprova.';
  disegnaPersistenza();
}

// Poche parole in cima al Diario: si vede subito se la copia online è a posto.
function riassuntoBackup() {
  const { account, fase } = statoAccount();
  if (!account) return 'senza backup';
  return { 'in-corso': 'backup in corso', 'da-confermare': 'backup da confermare', offline: 'backup in attesa di rete', errore: 'backup fermo' }[fase]
    ?? 'backup aggiornato';
}

function disegnaBackup() {
  const { account, fase, daConfermare, messaggio } = statoAccount();
  const stato = $('stato-backup');
  stato.textContent = !account ? 'Non attivo'
    : { 'in-corso': 'In corso', 'da-confermare': 'Da confermare', offline: 'In attesa di rete', errore: 'Fermo' }[fase] ?? '✓ Aggiornato';
  stato.classList.toggle('attiva', !!account && fase === 'fermo');

  const righe = [];
  if (account) righe.push(`Account: ${account.email}.`);
  if (account?.ultimaIl) righe.push(`Ultima copia: ${testoQuando(account.ultimaIl, new Date())}.`);
  if (fase === 'da-confermare') {
    righe.push(daConfermare === 1 ? 'Su questo telefono c’è 1 gelato che non è nel tuo account.' : `Su questo telefono ci sono ${daConfermare} gelati che non sono nel tuo account.`);
    righe.push('Se sono prove, eliminali dal Diario prima di caricare.');
  }
  if (messaggio) righe.push(messaggio);
  $('testo-backup').textContent = righe.join(' ');

  $('backup-accedi').hidden = !!account;
  $('backup-esci').hidden = !account;
  $('backup-carica').hidden = fase !== 'da-confermare';
  $('backup-ora').hidden = !account || ['in-corso', 'da-confermare'].includes(fase);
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
    avvisaFisso('C’è una versione nuova.', {
      nome: 'Aggiorna',
      fai: () => {
        if (riordinaBozze() && !confirm('Hai scritto qualcosa che non è salvato: aggiornando lo perdi. Aggiorno?')) return;
        avvisoFisso = null;
        chiudiAvviso();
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
for (const id of ['gusto', 'gelateria', 'tipoAltro']) $(id).addEventListener('input', disegnaSuggerimenti);
$('salva').onclick = salva;
$('elimina').onclick = elimina;
$('mostra-altri').onclick = () => { visibili += QUANTI; disegnaDiario(); };
$('chiedi-persistenza').onclick = attivaPersistenza;
$('riprova').onclick = caricaDati;
$('backup-accedi').onclick = accedi;
$('backup-esci').onclick = esci;
$('backup-carica').onclick = () => sincronizza({ confermato: true });
$('backup-ora').onclick = () => sincronizza();
addEventListener('hashchange', () => {
  riordinaBozze();
  modulo = null;
  bozza = null;
  mostraPagina();
});

disegnaInformazioni();
await caricaDati();
avviaOffline().catch(console.error);
const ridisegna = () => {
  if (!$('diario').hidden) disegnaDiario();
  if (!$('impostazioni').hidden) disegnaBackup();
};
avviaAccount({
  cambia: ridisegna,
  arrivano: async () => { gelati = ordinaRecenti(await leggiGelati()); ridisegna(); },
}).catch(console.error);
