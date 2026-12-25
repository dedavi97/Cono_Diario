// Schermate e tocchi. I dati passano sempre da archivio.js, le regole da modello.js.
import {
  FORMATI, formatoDaId, aggiungiGusti, bozzaDaGelato, creaGelato, dataOraLocale, dividiPerMese,
  giorniRimasti, mediaVoti, nomeFormato, ordinaRecenti, suggerisci, testoPrezzo, testoQuando, togliEliminato,
} from './modello.js';
import {
  leggiTutto, salvaGelato, eliminaGelati, svuotaVecchiEliminati, statoPersistenza, chiediPersistenza,
} from './archivio.js';
import {
  accedi, avviaAccount, caricaTutti, eliminaDaQui, esci, lasciaSoloQui, preparaAccesso, sincronizza, statoAccount,
} from './account.js';
import { NOVITA } from './changelog.js';

const $ = (id) => document.getElementById(id);
const PAGINE = ['diario', 'nuovo', 'statistiche', 'account', 'aiuto', 'da-caricare'];
const FILTRI = [
  ['tutti', 'Tutti'], ['cono', 'Coni'], ['coppetta', 'Coppette'], ['confezionato', 'Confezionati'], ['altro', 'Altro'], ['eliminati', 'Eliminati'],
];
const MODIFICA = 'modifica-'; // indirizzo #modifica-<id>: stesso modulo di "nuovo"
const QUANTI = 30;

let gelati = [];
let eliminati = []; // ancora ripristinabili
let filtro = 'tutti';
let navigato = false; // c'è una pagina dell'app a cui tornare
let chiesto = false; // le tre scelte del primo accesso si aprono da sole una volta sola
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
  if (richiesta === 'da-caricare' && !statoAccount().daConfermare.length) {
    location.replace('#diario');
    return;
  }
  let pagina = daModificare ? 'nuovo' : PAGINE.includes(richiesta) ? richiesta : 'diario';
  if (guasto && ['diario', 'nuovo'].includes(pagina)) pagina = 'guasto';
  if (pagina === 'nuovo' && daModificare && !gelati.some((g) => g.id === daModificare)) {
    location.replace('#diario'); // gelato che non esiste più
    return;
  }
  for (const s of document.querySelectorAll('.pagina')) s.hidden = s.id !== pagina;
  const sopra = $(pagina).classList.contains('sopra');
  $('testata').hidden = sopra;
  $('menu').hidden = sopra;
  for (const a of document.querySelectorAll('#menu a')) {
    if (a.hash === `#${pagina}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (pagina === 'diario') disegnaDiario();
  if (pagina === 'nuovo') apriModulo(daModificare);
  if (pagina === 'da-caricare') disegnaDaCaricare();
  if (pagina === 'account') {
    disegnaPersistenza();
    disegnaBackup();
    preparaAccesso();
  }
  scrollTo(0, pagina === 'diario' ? altezzaDiario : 0);
  if (pagina === 'diario') altezzaDiario = 0;
}

// La X fa come il tasto "indietro" del telefono.
function chiudiPagina() {
  if (navigato) history.back();
  else location.replace('#diario');
}

/* ---------- Diario ---------- */

const VUOTI = {
  tutti: ['Ancora nessun gelato', 'Tocca il pulsante + in basso per segnare il primo.'],
  eliminati: ['Nessun gelato eliminato', 'I gelati eliminati restano qui per 30 giorni e si possono ripristinare.'],
};

function disegnaDiario() {
  const adesso = new Date();
  $('filtri').replaceChildren(...FILTRI.map(([id, nome]) => {
    const b = crea('button', 'scelta', nome);
    b.setAttribute('aria-pressed', filtro === id);
    b.onclick = () => { filtro = id; visibili = QUANTI; disegnaDiario(); };
    return b;
  }));

  const lista = filtro === 'eliminati' ? eliminati : filtro === 'tutti' ? gelati : gelati.filter((g) => g.formato === filtro);
  const [titolo, testo] = VUOTI[gelati.length ? filtro : filtro === 'eliminati' ? filtro : 'tutti'] ?? ['Nessun gelato qui', 'Non ne hai ancora segnati di questo formato.'];
  $('diario-vuoto').hidden = lista.length > 0;
  $('vuoto-titolo').textContent = titolo;
  $('vuoto-testo').textContent = testo;
  $('mostra-altri').hidden = lista.length <= visibili;

  if (filtro === 'eliminati') {
    const elenco = crea('ul', 'lista');
    elenco.append(...lista.slice(0, visibili).map((g) => cartaEliminato(g, adesso)));
    $('mesi').replaceChildren(elenco);
    return;
  }
  let posto = visibili;
  const blocchi = [];
  for (const mese of dividiPerMese(lista)) { // i totali contano tutto il mese, anche se la lista è tagliata
    if (posto <= 0) break;
    const testa = crea('div', 'mese');
    testa.append(crea('h2', '', mese.nome), crea('span', '', [
      mese.gelati.length === 1 ? '1 gelato' : `${mese.gelati.length} gelati`,
      mese.spesaCent !== null && `${testoPrezzo(mese.spesaCent) === 'offerto' ? '0,00 €' : testoPrezzo(mese.spesaCent)}`,
    ].filter(Boolean).join(' · ')));
    const elenco = crea('ul', 'lista');
    elenco.append(...mese.gelati.slice(0, posto).map((g) => cartaGelato(g, adesso)));
    posto -= mese.gelati.length;
    blocchi.push(testa, elenco);
  }
  $('mesi').replaceChildren(...blocchi);
}

const nomiGusti = (g) => g.gusti.map((x) => x.nome).join(', ');

function cartaGelato(g, adesso) {
  const voce = crea('li');
  const carta = crea('a', 'gelato');
  carta.href = `#${MODIFICA}${g.id}`;
  carta.onclick = () => { altezzaDiario = scrollY; };
  const corpo = crea('div', 'gelato-corpo');
  const dettagli = crea('div', 'gelato-dettagli');
  dettagli.append(crea('span', '', [testoQuando(g.quando, adesso), testoPrezzo(g.prezzoCent)].filter(Boolean).join(' · ')));
  for (const testo of [nomeFormato(g), g.gelateria]) if (testo) dettagli.append(crea('span', 'etichetta-piccola', testo));
  corpo.append(crea('div', 'gelato-gusti', nomiGusti(g)), dettagli);
  if (g.note) corpo.append(crea('p', 'gelato-note', g.note));
  carta.append(anello(mediaVoti(g)), corpo);
  voce.append(carta);
  return voce;
}

// Anello pieno = 10. Al centro la media dei voti ai gusti.
function anello(media) {
  const GIRO = 2 * Math.PI * 20;
  const contenitore = crea('div', media === null ? 'anello' : 'anello votato', media === null ? '–' : String(media).replace('.', ','));
  contenitore.setAttribute('role', 'img');
  contenitore.setAttribute('aria-label', media === null ? 'Senza voto' : `Media voti ${String(media).replace('.', ',')}`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const parte of media === null ? [1] : [1, media / 10]) {
    const cerchio = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [k, v] of Object.entries({ cx: 24, cy: 24, r: 20, 'stroke-dasharray': `${GIRO * parte} ${GIRO}` })) cerchio.setAttribute(k, v);
    if (!svg.children.length) cerchio.setAttribute('class', 'giro');
    svg.append(cerchio);
  }
  contenitore.append(svg);
  return contenitore;
}

function cartaEliminato(g, adesso) {
  const voce = crea('li', 'gelato');
  const corpo = crea('div', 'gelato-corpo');
  const giorni = giorniRimasti(g, adesso);
  const dettagli = crea('div', 'gelato-dettagli');
  dettagli.append(crea('span', '', testoQuando(g.quando, adesso)), crea('span', 'etichetta-piccola', giorni === 1 ? 'ancora 1 giorno' : `ancora ${giorni} giorni`));
  corpo.append(crea('div', 'gelato-gusti', nomiGusti(g)), dettagli);
  const b = crea('button', 'pulsante secondario', 'Ripristina');
  b.onclick = () => ripristina(g);
  voce.append(corpo, b);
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
  if (filtro !== gelato.formato) filtro = 'tutti'; // quello che hai salvato si deve vedere
  chiudiModulo(chiave);
  avvisa(originale ? 'Modifiche salvate.' : 'Gelato salvato.');
  sincronizza();
  chiediPersistenza().catch(console.error);
}

async function elimina() {
  const { chiave, originale } = modulo;
  if (!await scriviDati(() => eliminaGelati([originale]), 'Non sono riuscito a eliminare. Il gelato è ancora qui: riprova.')) return;
  await rileggi();
  chiudiModulo(chiave);
  avvisa('Gelato eliminato.', { nome: 'Annulla', fai: () => ripristina(originale) }, 10);
  sincronizza();
}

async function ripristina(gelato) {
  const riprova = { nome: 'Riprova', fai: () => ripristina(gelato) };
  if (!await scriviDati(() => salvaGelato(togliEliminato(gelato, new Date())), 'Non sono riuscito a ripristinare il gelato.', riprova)) return;
  await rileggi();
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

// Sotto il nome dell'app: si vede subito se la copia online è a posto.
function disegnaTestata() {
  const { account, fase } = statoAccount();
  $('stato-breve').textContent = !account ? 'senza backup'
    : { 'in-corso': 'backup in corso', 'da-confermare': 'backup da confermare', offline: 'backup in attesa di rete', errore: 'backup fermo' }[fase] ?? 'backup aggiornato';

  const cerchio = $('apri-account');
  cerchio.classList.toggle('iniziale', !!account);
  if (!account) {
    cerchio.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/></svg>';
    return;
  }
  const iniziale = (account.nome || account.email || '?').charAt(0).toUpperCase();
  if (!account.foto || !navigator.onLine) { cerchio.textContent = iniziale; return; }
  if (cerchio.querySelector('img')?.src === account.foto) return;
  const foto = crea('img');
  foto.alt = '';
  foto.referrerPolicy = 'no-referrer';
  foto.onerror = () => { cerchio.textContent = iniziale; };
  foto.src = account.foto;
  cerchio.replaceChildren(foto);
}

function disegnaBackup() {
  const { account, fase, daConfermare, messaggio } = statoAccount();
  const stato = $('stato-backup');
  stato.textContent = !account ? 'Non attivo'
    : { 'in-corso': 'In corso', 'da-confermare': 'Da confermare', offline: 'In attesa di rete', errore: 'Fermo' }[fase] ?? '✓ Aggiornato';
  stato.classList.toggle('attiva', !!account && fase === 'fermo');

  const soloQui = gelati.filter((g) => account?.soloQui?.includes(g.id)).length;
  $('testo-backup').textContent = [
    account && `Account: ${account.email}.`,
    account?.ultimaIl && `Ultima copia: ${testoQuando(account.ultimaIl, new Date())}.`,
    daConfermare.length > 0 && `Gelati non ancora nel tuo account: ${daConfermare.length}.`,
    soloQui > 0 && `Gelati tenuti solo qui: ${soloQui}.`,
    messaggio,
  ].filter(Boolean).join(' ');

  $('backup-accedi').hidden = !!account;
  $('backup-esci').hidden = !account;
  $('backup-scegli').hidden = fase !== 'da-confermare';
  $('backup-solo-qui').hidden = !soloQui;
  $('backup-ora').hidden = !account || ['in-corso', 'da-confermare'].includes(fase);
}

function disegnaDaCaricare() {
  const adesso = new Date();
  $('elenco-da-caricare').replaceChildren(...statoAccount().daConfermare.map((g) => {
    const voce = crea('li', '', nomiGusti(g));
    voce.append(crea('span', '', testoQuando(g.quando, adesso).split(',')[0]));
    return voce;
  }));
}

async function scegli(operazione, fatto) {
  const pulsanti = ['scelta-carica', 'scelta-lascia', 'scelta-elimina'].map($);
  for (const b of pulsanti) b.disabled = true;
  try {
    await operazione();
    if (location.hash === '#da-caricare') location.replace('#diario');
    avvisa(typeof fatto === 'function' ? fatto() : fatto);
  } catch (e) {
    console.error(e);
    avvisa('Non ci sono riuscito. Riprova.');
  } finally {
    for (const b of pulsanti) b.disabled = false;
  }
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

async function rileggi() {
  const tutti = await leggiTutto();
  gelati = ordinaRecenti(tutti.filter((g) => !g.eliminatoIl));
  eliminati = tutti.filter((g) => g.eliminatoIl && g.gusti && giorniRimasti(g, new Date()) > 0)
    .sort((a, b) => (a.eliminatoIl < b.eliminatoIl ? 1 : -1));
}

async function caricaDati() {
  try {
    await svuotaVecchiEliminati();
    await rileggi();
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
$('backup-scegli').onclick = () => { location.hash = 'da-caricare'; };
$('backup-solo-qui').onclick = caricaTutti;
$('scelta-carica').onclick = () => scegli(caricaTutti, () => (statoAccount().fase === 'fermo' ? 'Gelati caricati nel tuo account.' : 'Li carico appena possibile.'));
$('scelta-lascia').onclick = () => scegli(lasciaSoloQui, 'Restano solo su questo dispositivo.');
$('scelta-elimina').onclick = () => scegli(eliminaDaQui, 'Eliminati. Li trovi nel filtro Eliminati.');
for (const b of document.querySelectorAll('[data-chiudi]')) b.onclick = chiudiPagina;
$('backup-ora').onclick = () => sincronizza();
addEventListener('hashchange', () => {
  navigato = true;
  riordinaBozze();
  modulo = null;
  bozza = null;
  mostraPagina();
});

disegnaInformazioni();
disegnaTestata();
await caricaDati();
avviaOffline().catch(console.error);
const ridisegna = () => {
  if (!$('diario').hidden) disegnaDiario();
  if (!$('account').hidden) disegnaBackup();
  disegnaTestata();
  const daScegliere = statoAccount().fase === 'da-confermare';
  // Si apre da sola, ma mai sopra un gelato che stai scrivendo.
  if (daScegliere && !chiesto && $('nuovo').hidden) { chiesto = true; location.hash = 'da-caricare'; }
  if (!statoAccount().account) chiesto = false;
};
avviaAccount({
  cambia: ridisegna,
  arrivano: async () => { await rileggi(); ridisegna(); },
}).catch(console.error);
