// Apre un file nell'anteprima a schermo intero: un'immagine, oppure tutte le pagine di un PDF.
import { Detto, avviso } from './parti.js';
import { apriImmagine, ePdf, inBlob, libera, suTela } from './file.js';
import { visore } from './visore.js';

/** Un'immagine grande quanto basta per ingrandirla; `ritocca` la cambia prima di mostrarla. */
export async function grande(f, ritocca) {
  const i = await apriImmagine(f), [c, x] = suTela(i, 2400);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
  ritocca?.(c, x);
  const b = await inBlob(c, 'image/jpeg', 0.88);
  libera(c);
  return b;
}
export async function paginaGrande(L, d, n, lato = 2200) {
  const [c] = await L.disegna(d, n, lato), b = await inBlob(c, 'image/jpeg', 0.88);
  libera(c);
  return b;
}

let aprendo = false;
export async function guarda(f) {
  if (aprendo) return;
  if (!ePdf(f)) return visore({ voci: ((v) => () => v)([{ nome: () => f.name, giro: 0, grande: () => grande(f) }]) });
  aprendo = true;
  try {
    const L = await import('./lettore.js'), d = await L.apriPagine(f);
    const v = Array.from({ length: d.numPages }, (_, n) => ({ nome: () => f.name, giro: 0, grande: () => paginaGrande(L, d, n + 1) }));
    visore({ voci: () => v, chiuso: () => d.loadingTask.destroy() });
  } catch (e) { avviso(e instanceof Detto ? e.message : 'Non riesco ad aprire questo PDF.', true); } finally { aprendo = false; }
}
