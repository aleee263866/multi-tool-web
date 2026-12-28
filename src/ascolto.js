// Lavora a parte, così la pagina resta sveglia: scarica il modello la prima volta, poi scrive quello che sente.
import { apriOrecchio } from './orecchio.js';

const INDICE = 'voce/indice.json';
let ascolta;
/** I file del modello, uno dopo l'altro, tenuti nella memoria del telefono per le volte dopo. */
async function modello() {
  const indice = await fetch(INDICE).then((r) => r.json()).catch(async (e) => { const r = await caches.match(INDICE); if (!r) throw e; return r.json(); }), nome = `voce-${indice.firma}`;
  const casa = await caches.open(nome).catch(() => null);
  for (const k of await caches.keys().catch(() => [])) if (k.startsWith('voce-') && k !== nome) await caches.delete(k);
  const v = Object.fromEntries(Object.entries(indice.parti).map(([k, n]) => [k, new Uint8Array(n)])), coda = Object.values(v);
  const totale = coda.reduce((s, x) => s + x.length, 0);
  let fatti = 0, q = 0, dove = 0, detto = 0, tutto = !!casa;
  // I pezzi si versano subito al loro posto: tenerli tutti insieme due volte sarebbe troppo per un telefono
  const versa = (b) => {
    fatti += b.length;
    while (b.length) {
      const n = Math.min(b.length, coda[q].length - dove);
      coda[q].set(b.subarray(0, n), dove);
      b = b.subarray(n); dove += n;
      if (dove === coda[q].length) { q++; dove = 0; }
    }
  };
  for (let i = 0; i < indice.pezzi; i++) {
    const u = `voce/${i}.bin?${indice.firma}`;
    let r = await casa?.match(u);
    const nuovo = !r;
    let messo;
    if (nuovo) {
      r = await fetch(u);
      if (!r.ok) throw new Error(`modello ${r.status}`);
      if (casa) { const copia = r.clone(); messo = casa.put(u, copia).catch((e) => { console.warn(e); tutto = false; }); }
    }
    for (const l = r.body.getReader(); ;) {
      const { done, value } = await l.read();
      if (done) break;
      versa(value);
      if (nuovo && Date.now() - detto > 200) { detto = Date.now(); postMessage({ scarico: fatti / totale, mega: Math.round(totale / 1e6) }); }
    }
    await messo;
  }
  if (fatti !== totale) throw new Error('modello incompleto');
  // L'indice si mette per ultimo: se c'è, sul telefono c'è tutto
  if (tutto) await casa.put(INDICE, new Response(JSON.stringify(indice))).catch(() => {});
  const { motore, ...parti } = v;
  return { parti, motore: motore.buffer, vocaboli: indice.vocaboli };
}

onmessage = async ({ data: { n, audio, da } }) => {
  try {
    if (!audio) { const m = await modello(); postMessage({ scarico: 1 }); ascolta = await apriOrecchio(m); postMessage({ n }); } else postMessage({ n, esito: await ascolta(audio, da) });
  } catch (e) { postMessage({ n, errore: String(e?.message ?? e) }); }
};
