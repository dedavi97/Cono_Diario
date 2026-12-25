// Guida Chrome (o Edge) invisibile senza librerie esterne, con un profilo
// temporaneo: non tocca il browser personale. Usato da test e icone.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = fileURLToPath(new URL('../', import.meta.url));
const BROWSER = [
  process.env.BROWSER_TEST,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && existsSync(p));

export const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function avviaServer(porta) {
  const processo = spawn('python', ['strumenti/anteprima.py', String(porta)], { cwd: RADICE });
  return new Promise((ok, no) => {
    processo.stdout.once('data', () => ok(processo));
    processo.once('error', no);
    processo.once('exit', (c) => no(new Error(`Il server si è chiuso (codice ${c}).`)));
  });
}

export async function apriBrowser() {
  if (!BROWSER) throw new Error('Chrome o Edge non trovati: indica il percorso in BROWSER_TEST.');
  const profilo = mkdtempSync(join(tmpdir(), 'cono-test-'));
  const processo = spawn(BROWSER, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profilo}`,
    '--no-first-run', '--no-default-browser-check', 'about:blank',
  ]);
  const indirizzo = await new Promise((ok, no) => {
    let testo = '';
    processo.stderr.on('data', (d) => {
      testo += d;
      const m = /DevTools listening on (ws:\S+)/.exec(testo);
      if (m) ok(m[1]);
    });
    processo.once('exit', () => no(new Error(`Il browser non parte: ${testo}`)));
  });

  const ws = new WebSocket(indirizzo);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let numero = 0;
  let sostituto = '';
  const attese = new Map();
  const errori = []; // errori JavaScript avvenuti nella pagina
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errori.push(m.params.exceptionDetails.exception?.description);
    if (m.method === 'Fetch.requestPaused') {
      comando('Fetch.fulfillRequest', {
        requestId: m.params.requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }],
        body: Buffer.from(sostituto).toString('base64'),
      }, m.sessionId).catch(() => {});
      return;
    }
    const attesa = attese.get(m.id);
    if (!attesa) return;
    attese.delete(m.id);
    if (m.error) attesa.no(new Error(m.error.message));
    else attesa.ok(m.result);
  };
  const comando = (method, params = {}, sessionId) => new Promise((ok, no) => {
    attese.set(++numero, { ok, no });
    ws.send(JSON.stringify({ id: numero, method, params, sessionId }));
  });

  const { targetId } = await comando('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await comando('Target.attachToTarget', { targetId, flatten: true });
  const invia = (metodo, parametri) => comando(metodo, parametri, sessionId);
  await invia('Runtime.enable');
  await invia('Page.enable');
  await invia('Network.enable');

  const esegui = async (codice) => {
    const r = await invia('Runtime.evaluate', { expression: codice, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    invia,
    esegui,
    errori,
    // Ripete finché la condizione è vera: durante un ricaricamento può fallire per un attimo.
    async aspetta(condizione, ms = 8000) {
      const fine = Date.now() + ms;
      let ultimo;
      while (Date.now() < fine) {
        try { if (await esegui(condizione)) return; } catch (e) { ultimo = e; }
        await pausa(40);
      }
      throw new Error(`Tempo scaduto aspettando: ${condizione} ${ultimo?.message ?? ''}`);
    },
    async vai(url) {
      await invia('Page.navigate', { url: 'about:blank' });
      await invia('Page.navigate', { url });
    },
    // Al posto del file indicato la pagina riceve questo testo; null = tutto normale.
    async sostituisci(file, testo) {
      sostituto = testo;
      await (testo === null ? invia('Fetch.disable') : invia('Fetch.enable', { patterns: [{ urlPattern: `*/${file}` }] }));
    },
    schermo: (larghezza, altezza, mobile = true) => invia('Emulation.setDeviceMetricsOverride', {
      width: larghezza, height: altezza, deviceScaleFactor: mobile ? 2 : 1, mobile,
    }),
    async foto() {
      return Buffer.from((await invia('Page.captureScreenshot', { format: 'png' })).data, 'base64');
    },
    async chiudi() {
      const uscita = new Promise((ok) => processo.once('exit', ok));
      await comando('Browser.close').catch(() => {});
      await uscita;
      try { rmSync(profilo, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* resta nei temporanei */ }
    },
  };
}
