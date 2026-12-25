// Disegna la pagina Statistiche. I numeri arrivano da statistiche.js.
import { MESI_INTERI, testoDecimale, testoEuro } from './modello.js';
import { VOTI_MINIMI_GELATERIA, VOTI_MINIMI_GUSTO, anniDisponibili, statisticheAnno } from './statistiche.js';
import { anello, crea, creaSvg } from './elementi.js';

const PRIMI = 5;
const quanti = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

let anno = null; // null = quello in corso
let mese = null; // colonna toccata nei grafici; null = il mese più alto
const aperti = new Set(); // classifiche mostrate per intero

export function disegnaStatistiche(contenitore, gelati, adesso) {
  const ridisegna = () => disegnaStatistiche(contenitore, gelati, adesso);
  const anni = anniDisponibili(gelati, adesso);
  if (!anni.includes(anno)) anno = adesso.getFullYear();
  const s = statisticheAnno(gelati, anno);

  const pezzi = [sceltaAnno(anni, (nuovo) => { anno = nuovo; mese = null; aperti.clear(); ridisegna(); })];
  if (s.numeri.gelati === 0) {
    const vuoto = crea('div', 'vuoto');
    vuoto.append(crea('p', 'vuoto-icona', '📊'), crea('h2', '', `Nessun gelato nel ${anno}`), crea('p', '', 'Le statistiche compaiono appena ne segni uno.'));
    pezzi.push(vuoto);
  } else {
    pezzi.push(riquadri(s), sezioneGusti(s, ridisegna), sezioneGelaterie(s, ridisegna), sezioneMesi(s, ridisegna), sezioneFormati(s, ridisegna));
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

function sezioneMesi({ mesi }, ridisegna) {
  const tocca = (i) => { mese = i; ridisegna(); };
  const spese = mesi.map((m) => m.spesaCent);
  return sezione('Mesi',
    parte('Gelati per mese', null, colonne(mesi.map((m) => m.gelati), (n) => quanti(n, 'gelato', 'gelati'), tocca)),
    parte('Spesa per mese', null, spese.every((x) => x === null)
      ? vuota('Nessun gelato dell’anno ha il prezzo.')
      : colonne(spese, (c) => (c === null ? 'nessun prezzo' : testoEuro(c)), tocca)));
}

function sezioneFormati({ formati: f }, ridisegna) {
  return sezione('Formati',
    parte('Quanti per formato', null, classifica('formati', f.elenco, (v) => rigaBarra(v, f.elenco[0].volte), ridisegna)),
    parte('Voto medio alla cialda', null, f.mediaCialda === null
      ? vuota('Nessuna cialda votata nell’anno.')
      : (() => { const l = crea('ol', 'classifica'); l.append(rigaVoto('Cialda', f.mediaCialda, quanti(f.votiCialda, 'voto', 'voti'))); return l; })()));
}

// Dodici colonne. Toccando un mese se ne legge il valore sopra il grafico.
function colonne(valori, testo, tocca) {
  const ALTEZZA = 110;
  const PASSO = 28;
  const LARGA = 20;
  const massimo = Math.max(...valori.map((v) => v ?? 0));
  const scelto = mese ?? valori.indexOf(massimo);
  const e = crea('div');
  const lettura = crea('p', 'lettura');
  lettura.append(`${MESI_INTERI[scelto]}: `, crea('strong', '', testo(valori[scelto])));
  const svg = creaSvg('svg', { viewBox: `0 0 ${PASSO * 12} ${ALTEZZA + 24}`, class: 'colonne', role: 'group' });
  svg.append(creaSvg('line', { x1: 0, x2: PASSO * 12, y1: ALTEZZA, y2: ALTEZZA, class: 'base' }));
  valori.forEach((v, i) => {
    const x = i * PASSO + (PASSO - LARGA) / 2;
    const h = massimo ? ((v ?? 0) / massimo) * (ALTEZZA - 6) : 0;
    const colonna = creaSvg('g', { class: i === scelto ? 'colonna scelta-ora' : 'colonna', role: 'button', tabindex: 0, 'aria-label': `${MESI_INTERI[i]}: ${testo(v)}` });
    if (h > 0) {
      const r = Math.min(4, h);
      colonna.append(creaSvg('path', { d: `M${x} ${ALTEZZA}v${-(h - r)}q0 ${-r} ${r} ${-r}h${LARGA - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }));
    }
    const lettera = creaSvg('text', { x: x + LARGA / 2, y: ALTEZZA + 17 });
    lettera.textContent = MESI_INTERI[i][0];
    // Si tocca tutta la striscia del mese, non solo la colonna.
    colonna.append(lettera, creaSvg('rect', { x: i * PASSO, y: 0, width: PASSO, height: ALTEZZA + 24, class: 'tocco' }));
    colonna.onclick = () => tocca(i);
    colonna.onkeydown = (ev) => { if (['Enter', ' '].includes(ev.key)) { ev.preventDefault(); tocca(i); } };
    svg.append(colonna);
  });
  e.append(lettura, svg);
  return e;
}
