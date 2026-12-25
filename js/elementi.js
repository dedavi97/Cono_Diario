// Piccoli pezzi di pagina usati da più schermate.
import { coloreVoto, testoDecimale } from './modello.js';

// I testi scritti dall'utente passano sempre da textContent, mai da innerHTML.
export function crea(tag, classe, testo) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (testo !== undefined) e.textContent = testo;
  if (tag === 'button') e.type = 'button';
  return e;
}

export function creaSvg(tag, attributi = {}) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [nome, valore] of Object.entries(attributi)) e.setAttribute(nome, valore);
  return e;
}

// Da qui in giù ogni elemento usa il colore di questo voto. null = colore neutro.
export function coloraVoto(elemento, voto) {
  if (voto === null) elemento.style.removeProperty('--voto');
  else elemento.style.setProperty('--voto', coloreVoto(voto));
}

// Anello pieno = 10. Al centro la media dei voti.
export function anello(media) {
  const GIRO = 2 * Math.PI * 20;
  const contenitore = crea('div', media === null ? 'anello' : 'anello votato', media === null ? '–' : testoDecimale(media));
  contenitore.setAttribute('role', 'img');
  contenitore.setAttribute('aria-label', media === null ? 'Senza voto' : `Media voti ${testoDecimale(media)}`);
  coloraVoto(contenitore, media);
  const svg = creaSvg('svg', { viewBox: '0 0 48 48' });
  svg.append(creaSvg('circle', { cx: 24, cy: 24, r: 20, class: 'giro' }));
  if (media !== null) svg.append(creaSvg('circle', { cx: 24, cy: 24, r: 20, 'stroke-dasharray': `${(GIRO * media) / 10} ${GIRO}` }));
  contenitore.append(svg);
  return contenitore;
}
