// Rigenera i PNG da icons/icona.svg:  node strumenti/crea_icone.js
import { readFileSync, writeFileSync } from 'node:fs';
import { apriBrowser } from './browser.js';

const cartella = new URL('../icons/', import.meta.url);
const svg = readFileSync(new URL('icona.svg', cartella), 'utf8');
const b = await apriBrowser();
// La "maskable" ha più margine: Android ne ritaglia i bordi.
for (const [nome, lato, scala] of [['icon-192', 192, 1.18], ['icon-512', 512, 1.18], ['icon-maskable-512', 512, 0.95]]) {
  await b.schermo(lato, lato, false);
  await b.esegui(`document.documentElement.innerHTML = ${JSON.stringify(
    `<body style="margin:0;background:#1e1b26;overflow:hidden"><div style="width:${lato}px;height:${lato}px;transform:scale(${scala})">${svg}</div></body>`,
  )}`);
  writeFileSync(new URL(`${nome}.png`, cartella), await b.foto());
}
await b.chiudi();
