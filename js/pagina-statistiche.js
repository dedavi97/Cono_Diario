// Disegna la pagina Statistiche. I numeri arrivano da statistiche.js.
import { MESI, MESI_INTERI, testoDecimale, testoEuro } from './modello.js';
import { FASCE, VOTI_MINIMI_GELATERIA, VOTI_MINIMI_GUSTO, anniDisponibili, statisticheAnno } from './statistiche.js';
import { anello, crea, creaSvg } from './elementi.js';

const PRIMI = 5;
const quanti = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

let anno = null; // null = quello in corso
const scelte = new Map(); // colonna toccata in ogni grafico; se manca, la più alta
const aperti = new Set(); // classifiche mostrate per intero

export function disegnaStatistiche(contenitore, gelati, adesso) {
  const ridisegna = () => disegnaStatistiche(contenitore, gelati, adesso);
  const anni = anniDisponibili(gelati, adesso);
  if (!anni.includes(anno)) anno = adesso.getFullYear();
  const s = statisticheAnno(gelati, anno, adesso);

  const pezzi = [sceltaAnno(anni, (nuovo) => { anno = nuovo; scelte.clear(); aperti.clear(); ridisegna(); })];
  if (s.numeri.gelati === 0) {
    const vuoto = crea('div', 'vuoto');
    vuoto.append(crea('p', 'vuoto-icona', '📊'), crea('h2', '', `Nessun gelato nel ${anno}`), crea('p', '', 'Le statistiche compaiono appena ne segni uno.'));
    pezzi.push(vuoto);
  } else {
    pezzi.push(riquadri(s), ...[
      sezioneConfronto, sezioneGusti, sezioneCombinazioni, sezioneGelaterie, sezioneFormati, sezioneTempo, sezioneCuriosita,
    ].map((f) => f(s, ridisegna)));
  }
  contenitore.replaceChildren(...pezzi);
}

function sceltaAnno(anni, scegli) {
  const barra = crea('div', 'anno');
  const posto = anni.indexOf(anno);
  const freccia = (testo, nome, altro) => {
    const b = crea('button', 'tondo', testo);
    b.setAttribute('aria-label', nome);
    b.disabled = altro === undefined;
    b.onclick = () => scegli(altro);
    return b;
  };
  barra.append(freccia('‹', 'Anno precedente', anni[posto + 1]), crea('h1', '', anno), freccia('›', 'Anno successivo', anni[posto - 1]));
  return barra;
}

/* ---------- Pezzi comuni ---------- */

function sezione(titolo, ...contenuto) {
  const e = crea('section', 'scheda');
  e.append(crea('h2', '', titolo), ...contenuto);
  return e;
}

const vuota = (testo) => crea('p', 'nota', testo);

function parte(titolo, spiegazione, ...contenuto) {
  const e = crea('div', 'parte');
  e.append(crea('h3', '', titolo), ...contenuto);
  if (spiegazione) e.append(crea('p', 'nota', spiegazione));
  return e;
}

// I primi 5, con un pulsante per vedere gli altri.
function classifica(id, voci, riga, ridisegna) {
  const e = crea('div');
  const lista = crea('ol', 'classifica');
  lista.append(...(aperti.has(id) ? voci : voci.slice(0, PRIMI)).map(riga));
  e.append(lista);
  if (voci.length > PRIMI) {
    const b = crea('button', 'altri', aperti.has(id) ? 'Mostra meno' : `Mostra tutti (${voci.length})`);
    b.onclick = () => { if (!aperti.delete(id)) aperti.add(id); ridisegna(); };
    e.append(b);
  }
  return e;
}

// Nome, quante volte e una barra lunga in proporzione al primo.
function rigaBarra(voce, massimo, dettagli = []) {
  const riga = crea('li', 'voce-barra');
  const testa = crea('div', 'voce-testa');
  testa.append(crea('span', 'voce-nome', voce.nome), crea('span', 'voce-valore', voce.volte));
  const binario = crea('div', 'binario');
  const barra = crea('div', 'barra');
  barra.style.width = `${(voce.volte / massimo) * 100}%`;
  binario.append(barra);
  riga.append(testa, binario);
  const testo = dettagli.filter(Boolean).join(' · ');
  if (testo) riga.append(crea('p', 'voce-dettagli', testo));
  return riga;
}

function rigaVoto(nome, media, dettagli) {
  const riga = crea('li', 'voce-voto');
  const corpo = crea('div');
  corpo.append(crea('span', 'voce-nome', nome), crea('p', 'voce-dettagli', dettagli));
  riga.append(anello(media), corpo);
  return riga;
}

/* ---------- Sezioni ---------- */

function riquadri({ numeri: n }) {
  const e = crea('div', 'riquadri');
  const riquadro = (valore, nome, nota) => {
    const r = crea('div', 'riquadro');
    r.append(crea('span', 'riquadro-valore', valore), crea('span', 'riquadro-nome', nome));
    if (nota) r.append(crea('span', 'riquadro-nota', nota));
    e.append(r);
  };
  const senza = n.conPrezzo === 0 && 'nessun prezzo segnato';
  const base = n.conPrezzo < n.gelati && `su ${n.conPrezzo} con il prezzo`;
  riquadro(n.gelati, n.gelati === 1 ? 'gelato' : 'gelati');
  riquadro(n.gustiTotali, n.gustiTotali === 1 ? 'gusto' : 'gusti', quanti(n.gustiDiversi, 'diverso', 'diversi'));
  riquadro(n.spesaCent === null ? '–' : testoEuro(n.spesaCent), 'spesa totale', senza || base);
  riquadro(n.spesaMediaCent === null ? '–' : testoEuro(n.spesaMediaCent), 'in media a gelato', senza || base);
  return e;
}

function sezioneGusti({ gusti: g }, ridisegna) {
  const nuovi = crea('div', 'gettoni');
  nuovi.append(...g.nuovi.map((nome) => crea('span', 'etichetta-piccola', nome)));
  return sezione('Gusti',
    parte('Più mangiati', `In media ${testoDecimale(g.mediaPerGelato)} gusti a gelato.`,
      classifica('mangiati', g.piuMangiati, (v) => rigaBarra(v, g.piuMangiati[0].volte), ridisegna)),
    parte('Migliori', g.migliori.length ? `Voto medio, solo gusti con almeno ${VOTI_MINIMI_GUSTO} voti nell’anno.` : null,
      g.migliori.length
        ? classifica('migliori', g.migliori, (v) => rigaVoto(v.nome, v.media, quanti(v.voti, 'voto', 'voti')), ridisegna)
        : vuota(`Serve un gusto con almeno ${VOTI_MINIMI_GUSTO} voti nell’anno.`)),
    parte(g.nuovi.length ? `Nuovi (${g.nuovi.length})` : 'Nuovi',
      g.primoAnno ? 'È il primo anno del diario, quindi risultano tutti nuovi.' : g.nuovi.length ? 'Mai segnati negli anni precedenti.' : null,
      g.nuovi.length ? nuovi : vuota('Solo gusti già segnati negli anni precedenti.')));
}

function sezioneGelaterie({ gelaterie: g }, ridisegna) {
  if (!g.frequenti.length) return sezione('Gelaterie', vuota('Nessun gelato dell’anno ha il nome della gelateria.'));
  return sezione('Gelaterie',
    parte('Più frequentate', g.senzaGelateria ? `${quanti(g.senzaGelateria, 'gelato', 'gelati')} senza gelateria non ${g.senzaGelateria === 1 ? 'è contato' : 'sono contati'}.` : null,
      classifica('gelaterie', g.frequenti, (v) => rigaBarra(v, g.frequenti[0].volte, [
        v.media === null ? 'senza voti' : `voto medio ${testoDecimale(v.media)}`,
        v.spesaMediaCent !== null && `${testoEuro(v.spesaMediaCent)} in media`,
      ]), ridisegna)),
    parte('La migliore per ogni gusto', g.perGusto.length ? `Solo con almeno ${VOTI_MINIMI_GELATERIA} voti a quel gusto nella stessa gelateria.` : null,
      g.perGusto.length
        ? classifica('perGusto', g.perGusto, (v) => rigaVoto(v.nome, v.media, `${v.gelateria} · ${quanti(v.voti, 'voto', 'voti')}`), ridisegna)
        : vuota(`Serve un gusto votato almeno ${VOTI_MINIMI_GELATERIA} volte nella stessa gelateria.`)));
}

function sezioneFormati({ formati: f }, ridisegna) {
  return sezione('Formati',
    parte('Quanti per formato', null, classifica('formati', f.elenco, (v) => rigaBarra(v, f.elenco[0].volte), ridisegna)),
    parte('Voto medio alla cialda', null, f.mediaCialda === null
      ? vuota('Nessuna cialda votata nell’anno.')
      : (() => { const l = crea('ol', 'classifica'); l.append(rigaVoto('Cialda', f.mediaCialda, quanti(f.votiCialda, 'voto', 'voti'))); return l; })()));
}

function sezioneCombinazioni({ combinazioni: c }, ridisegna) {
  const elenco = (id, voci, seVuoto) => (voci.length
    ? classifica(id, voci, (v) => rigaBarra(v, voci[0].volte), ridisegna) : vuota(seVuoto));
  return sezione('Combinazioni',
    parte('Coppie più frequenti', c.coppie.length ? 'Due gusti nello stesso gelato, anche insieme ad altri. L’ordine non conta.' : null,
      elenco('coppie', c.coppie, 'Nessuna coppia di gusti si è ripetuta nell’anno.')),
    parte('Gelati ripetuti uguali', c.complete.length ? 'Esattamente gli stessi gusti, da due in su.' : null,
      elenco('complete', c.complete, 'Nessuna combinazione completa si è ripetuta nell’anno.')));
}

function sezioneConfronto({ confronto: c, anno: a }) {
  const titolo = `Rispetto al ${a - 1}`;
  if (!c) return sezione(titolo, vuota(`Nessun gelato nel ${a - 1}: non c’è ancora un confronto da fare.`));
  const riga = (nome, ora, prima, testo) => {
    const e = crea('li', 'fatto');
    const nota = prima === null || ora === null ? 'manca il prezzo in uno dei due anni'
      : ora === prima ? 'uguale' : `${testo(Math.abs(ora - prima))} in ${ora > prima ? 'più' : 'meno'} (erano ${testo(prima)})`;
    e.append(crea('span', 'voce-nome', `${nome}: ${ora === null ? '–' : testo(ora)}`), crea('p', 'voce-dettagli', nota));
    return e;
  };
  const lista = crea('ul', 'classifica');
  lista.append(
    riga('Gelati', c.ora.gelati, c.prima.gelati, String),
    riga('Gusti diversi', c.ora.gustiDiversi, c.prima.gustiDiversi, String),
    riga('Spesa', c.ora.spesaCent, c.prima.gelati ? c.prima.spesaCent : 0, testoEuro),
  );
  return sezione(titolo, lista, ...(c.inCorso ? [vuota(`Stesso periodo: dal 1 gennaio a oggi, in entrambi gli anni.`)] : []));
}

const GIORNI_INTERI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

// "2026-07-10" -> "10 lug"
function giornoBreve(data) {
  const [, m, g] = data.split('-').map(Number);
  return `${g} ${MESI[m - 1]}`;
}
const periodo = ({ da, a }) => (da === a ? giornoBreve(da) : `dal ${giornoBreve(da)} al ${giornoBreve(a)}`);

function sezioneTempo({ mesi, settimana, fasce, giorni: g }, ridisegna) {
  const quantiGelati = (x) => quanti(x.gelati, 'gelato', 'gelati');
  const conSpesa = (x) => [quantiGelati(x), x.spesaCent !== null && testoEuro(x.spesaCent)].filter(Boolean).join(' · ');
  const iniziali = (nomi) => nomi.map((n) => n[0]);
  const orari = ({ da, a }) => `dalle ${da} alle ${a}`;
  const fatti = crea('ul', 'classifica');
  fatti.append(
    fatto('Giorno record', g.record.gelati === 1 ? 'Mai più di un gelato al giorno'
      : `${g.record.gelati} gelati il ${giornoBreve(g.record.giorno)}`, g.record.gelati > 1 && g.record.volte > 1 && `È successo in ${g.record.volte} giorni: questo è l’ultimo.`),
    fatto('Serie più lunga', g.serie.giorni === 1 ? 'Mai due giorni di fila' : `${g.serie.giorni} giorni di fila`, g.serie.giorni > 1 && periodo(g.serie)),
    fatto('Pausa più lunga', g.pausa ? `${quanti(g.pausa.giorni, 'giorno', 'giorni')} senza gelato` : 'Nessuna pausa',
      g.pausa ? `Tra il ${giornoBreve(g.pausa.da)} e il ${giornoBreve(g.pausa.a)}` : 'Serve almeno un giorno vuoto tra due gelati.'),
  );
  return sezione('Tempo',
    parte('Gelati per mese', null, colonne('mesi', mesi.map((m) => m.gelati), iniziali(MESI_INTERI), MESI_INTERI, mesi.map(quantiGelati), ridisegna)),
    parte('Spesa per mese', null, mesi.every((m) => m.spesaCent === null)
      ? vuota('Nessun gelato dell’anno ha il prezzo.')
      : colonne('mesi', mesi.map((m) => m.spesaCent ?? 0), iniziali(MESI_INTERI), MESI_INTERI, mesi.map((m) => (m.spesaCent === null ? 'nessun prezzo' : testoEuro(m.spesaCent))), ridisegna)),
    parte('Giorno della settimana', null, colonne('settimana', settimana.map((x) => x.gelati), iniziali(GIORNI_INTERI), GIORNI_INTERI, settimana.map(conSpesa), ridisegna)),
    parte('Momento della giornata', null, colonne('fasce', fasce.map((x) => x.gelati), FASCE.map((f) => f.nome), FASCE.map((f) => `${f.nome}, ${orari(f)}`), fasce.map(conSpesa), ridisegna)),
    parte('Record', null, fatti));
}

function fatto(nome, valore, nota) {
  const e = crea('li', 'fatto');
  e.append(crea('span', 'fatto-nome', nome), crea('span', 'voce-nome', valore));
  if (nota) e.append(crea('p', 'voce-dettagli', nota));
  return e;
}

function sezioneCuriosita({ curiosita: c }) {
  const lista = crea('ul', 'classifica');
  const descrivi = (g) => [`${giornoBreve(g.quando.slice(0, 10))}, ${g.quando.slice(11)}`, g.gelateria].filter(Boolean).join(' · ');
  const nomi = (g) => g.gusti.map((x) => x.nome).join(', ');
  lista.append(
    fatto('Primo dell’anno', nomi(c.primo), descrivi(c.primo)),
    fatto('Ultimo dell’anno', nomi(c.ultimo), descrivi(c.ultimo)),
    c.piuCaro ? fatto('Il più caro', `${testoEuro(c.piuCaro.prezzoCent)}: ${nomi(c.piuCaro)}`, descrivi(c.piuCaro))
      : fatto('Il più caro', 'Non si sa', 'Nessun gelato dell’anno ha un prezzo.'),
  );
  return sezione('Curiosità', lista);
}

// Un grafico a colonne. Toccando una colonna se ne legge il valore sopra il
// grafico. Grafici con lo stesso id condividono la colonna scelta.
function colonne(id, valori, etichette, nomi, testi, ridisegna) {
  const ALTEZZA = 110;
  const LARGHEZZA = 336;
  const passo = LARGHEZZA / valori.length;
  const larga = Math.min(24, passo - 8);
  const massimo = Math.max(...valori);
  const scelto = scelte.get(id) ?? valori.indexOf(massimo);
  const tocca = (i) => { scelte.set(id, i); ridisegna(); };
  const e = crea('div');
  const lettura = crea('p', 'lettura');
  lettura.append(`${nomi[scelto]}: `, crea('strong', '', testi[scelto]));
  const svg = creaSvg('svg', { viewBox: `0 0 ${LARGHEZZA} ${ALTEZZA + 24}`, class: 'colonne', role: 'group' });
  svg.append(creaSvg('line', { x1: 0, x2: LARGHEZZA, y1: ALTEZZA, y2: ALTEZZA, class: 'base' }));
  valori.forEach((v, i) => {
    const x = i * passo + (passo - larga) / 2;
    const h = massimo ? (v / massimo) * (ALTEZZA - 6) : 0;
    const colonna = creaSvg('g', { class: i === scelto ? 'colonna scelta-ora' : 'colonna', role: 'button', tabindex: 0, 'aria-label': `${nomi[i]}: ${testi[i]}` });
    if (h > 0) {
      const r = Math.min(4, h);
      colonna.append(creaSvg('path', { d: `M${x} ${ALTEZZA}v${-(h - r)}q0 ${-r} ${r} ${-r}h${larga - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }));
    }
    const lettera = creaSvg('text', { x: x + larga / 2, y: ALTEZZA + 17 });
    lettera.textContent = etichette[i];
    // Si tocca tutta la striscia, non solo la colonna.
    colonna.append(lettera, creaSvg('rect', { x: i * passo, y: 0, width: passo, height: ALTEZZA + 24, class: 'tocco' }));
    colonna.onclick = () => tocca(i);
    colonna.onkeydown = (ev) => { if (['Enter', ' '].includes(ev.key)) { ev.preventDefault(); tocca(i); } };
    svg.append(colonna);
  });
  e.append(lettura, svg);
  return e;
}
