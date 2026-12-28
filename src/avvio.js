// Gira prima di disegnare la pagina, così il colore scelto c'è dal primo istante.
import { applica } from './tema.js';
applica();

// Dentro l'APK la finestra non sa condividere, leggere gli appunti e tenere acceso lo schermo: lo fa fare ad Android
const A = window.Android;
if (A) {
  const dai = (k, v) => Object.defineProperty(navigator, k, { configurable: true, value: v });
  dai('clipboard', { readText: async () => A.leggi(), writeText: async (t) => A.copia(String(t)) });
  dai('wakeLock', { request: async () => { A.sveglia(true); return { release: async () => A.sveglia(false) }; } });
  dai('canShare', (d) => !!d?.files?.length);
  dai('share', async ({ files }) => {
    const fatti = [];
    for (const f of files) {
      const id = A.inizio(f.name, f.type || 'application/octet-stream');
      if (!id) throw new Error('Non riesco a salvare il file');
      // A pezzi, e di lunghezza divisibile per 3: un file intero in un colpo solo riempirebbe la memoria
      for (let i = 0; i < f.size; i += 786432) {
        const b = new Uint8Array(await f.slice(i, i + 786432).arrayBuffer());
        let s = '';
        for (let j = 0; j < b.length; j += 32768) s += String.fromCharCode(...b.subarray(j, j + 32768));
        if (!A.pezzo(id, btoa(s))) throw new Error('Non riesco a salvare il file');
      }
      if (!A.fine(id)) throw new Error('Non riesco a salvare il file');
      fatti.push(id);
    }
    A.condividi(fatti.join(','));
  });
}
