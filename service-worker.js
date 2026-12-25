// Copia offline dell'app. Contiene solo i file dell'app, mai i gelati.
importScripts('js/version.js');

const PREFISSO = 'cono-diario-';
const COPIA = `${PREFISSO}v${APP_VERSION}`;
const FILE = [
  './',
  'css/style.css',
  'fonts/Baloo2.woff2',
  'fonts/Nunito.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/account.js',
  'js/app.js',
  'js/archivio.js',
  'js/changelog.js',
  'js/elementi.js',
  'js/firebase.js',
  'js/modello.js',
  'js/pagina-statistiche.js',
  'js/sincronia.js',
  'js/statistiche.js',
  'js/vendor/firebase/firebase-app.js',
  'js/vendor/firebase/firebase-auth.js',
  'js/vendor/firebase/firebase-firestore.js',
  'js/version.js',
  'manifest.json',
];

// "reload" salta la memoria del browser: niente file vecchi mescolati ai nuovi.
async function riempi() {
  const copia = await caches.open(COPIA);
  await copia.addAll(FILE.map((f) => new Request(f, { cache: 'reload' })));
}

async function controllaCopia() {
  const copia = await caches.open(COPIA);
  if ((await copia.keys()).length < FILE.length) await riempi();
}

self.addEventListener('install', (e) => e.waitUntil(riempi()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Solo le nostre copie vecchie: le altre app su dedavi97.github.io
  // condividono lo stesso spazio e le loro non vanno toccate.
  for (const nome of await caches.keys()) {
    if (nome.startsWith(PREFISSO) && nome !== COPIA) await caches.delete(nome);
  }
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => {
  if (e.data === 'aggiorna') self.skipWaiting();
  if (e.data === 'controlla-copia') e.waitUntil(controllaCopia().catch(() => {})); // offline: riproverà
});

// Prima la copia, poi la rete: apertura immediata e file tutti della stessa versione.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const copia = await caches.open(COPIA);
    const chiave = e.request.mode === 'navigate' ? './' : e.request;
    return (await copia.match(chiave)) ?? fetch(e.request);
  })());
});
