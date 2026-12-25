// Come si uniscono i gelati del telefono e quelli dell'account.
// Non sa nulla di Firebase: riceve i due archivi da fuori, così si prova con archivi finti.
import { VERSIONE_DATI } from './modello.js';

// Per ogni gelato vince la modifica più recente. Un'eliminazione è una modifica
// come le altre: il gelato resta, con la data in eliminatoIl.
// soloQui: id che hai scelto di tenere solo su questo dispositivo.
export function confronta(locali, remoti, soloQui = []) {
  const qui = new Map(locali.map((g) => [g.id, g]));
  const la = new Set(remoti.map((g) => g.id));
  const esclusi = new Set(soloQui);
  const daScaricare = [];
  const daCaricare = [];
  for (const r of remoti) {
    const l = qui.get(r.id);
    if (!l) { if (!r.eliminatoIl || r.gusti) daScaricare.push(r); } // un segno senza gelato qui non serve
    else if (r.modificatoIl > l.modificatoIl) daScaricare.push(r);
    else if (r.modificatoIl < l.modificatoIl) daCaricare.push(l);
  }
  const soloLocali = locali.filter((l) => !la.has(l.id) && !l.eliminatoIl && !esclusi.has(l.id));
  return { daScaricare, daCaricare: [...daCaricare, ...soloLocali], soloLocali };
}

// collegato = false: primo incontro tra questo telefono e questo account. Se ci
// sono gelati che l'account non ha, non si tocca nulla e si chiede conferma.
export async function unisci({ locale, remoto, collegato, soloQui }) {
  const ricevuti = await remoto.leggi();
  if (ricevuti.some((d) => !(d.v <= VERSIONE_DATI))) {
    throw Object.assign(new Error('Dati online più recenti dell’app'), { code: 'app-vecchia' });
  }
  const remoti = ricevuti.map(({ v, ...gelato }) => gelato);
  const { daScaricare, daCaricare, soloLocali } = confronta(await locale.leggi(), remoti, soloQui);
  if (!collegato && soloLocali.length) return { daConfermare: soloLocali };
  if (daScaricare.length) await locale.accogli(daScaricare);
  if (daCaricare.length) await remoto.scrivi(daCaricare.map((g) => ({ ...g, v: VERSIONE_DATI })));
  return { scaricati: daScaricare.length, caricati: daCaricare.length };
}
