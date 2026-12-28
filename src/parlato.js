// Quello che si dice in un video o in un audio del telefono diventa testo, ascoltandolo sul telefono stesso.
import { Annullato, Detto } from './parti.js';
import { tronco } from './file.js';
import { capoversi, minuto } from './trascrizione.js';

/** Chi ascolta, in un lavoro a parte. `scarico(quanto, mega)` arriva solo quando il modello non è ancora sul telefono. */
function orecchio(scarico) {
  const w = new Worker('ascolto.js', { type: 'module' }), attese = new Map();
  let n = 0, rotto;
  const cade = (e) => { rotto = e; for (const [, no] of attese.values()) no(e); attese.clear(); };
  w.onmessage = ({ data }) => {
    if (data.scarico !== undefined) return scarico(data.scarico, data.mega);
    const a = attese.get(data.n);
    attese.delete(data.n);
    if (data.errore) a?.[1](new Error(data.errore)); else a?.[0](data.esito);
  };
  w.onerror = (e) => { e.preventDefault?.(); cade(new Error(e.message || 'worker')); };
  const chiedi = (dati, trasferisci = []) => new Promise((ok, no) => { if (rotto) return no(rotto); attese.set(++n, [ok, no]); w.postMessage({ n, ...dati }, trasferisci); });
  return { apri: () => chiedi({}), ascolta: (audio, da) => chiedi({ audio, da }, [audio.buffer]), spegni() { w.terminate(); cade(new Annullato()); } };
}

/** Il file `f` diventa { titolo, sotto, voci, qui } per la schermata del testo; `fermo(f)` riceve come interromperlo. */
export async function daFile(f, l, fermo) {
  const [{ apriAudio }, { affetta }] = await Promise.all([import('./audio.js'), import('./suoni.js')]);
  const a = await apriAudio(f), taglia = affetta(), dette = [];
  if (!a.durata) throw new Detto('In questo file non c\'è audio.');
  let scarica = true;
  const chi = orecchio((q, mega) => { if (scarica) l.avanza(q, q < 1 ? `Preparo l'ascolto: ${Math.round(q * mega)} di ${mega} MB` : 'Preparo l\'ascolto').catch(() => {}); });
  fermo(chi.spegni);
  try {
    navigator.storage?.persist?.().catch(() => {}); // chiede al telefono di non buttare via il modello
    await chi.apri().catch((e) => { if (e instanceof Annullato) throw e; console.warn(e); throw new Detto(navigator.onLine ? 'Non riesco a preparare l\'ascolto. Chiudi le altre app e riprova.' : 'La prima volta serve internet, e adesso non c\'è.'); });
    scarica = false;
    const senti = async (nuovo, fine) => {
      for (const p of taglia(nuovo, fine)) {
        await l.avanza(p.da / a.durata, `Ascolto: ${minuto(Math.floor(p.da))} di ${di(a.durata)}. Lascia l'app aperta`);
        dette.push(...await chi.ascolta(p.audio, p.da));
      }
    };
    for await (const { audio } of a.pezzi()) await senti(audio, false);
    await senti(new Float32Array(0), true);
  } finally { chi.spegni(); }
  const testo = capoversi({ events: dette.map((p) => ({ tStartMs: p.da * 1000, segs: [{ utf8: p.testo }] })) }, true).map((c) => ({ ...c, testo: maiuscole(c.testo) }));
  if (!testo.length) throw new Detto('Non ho sentito parole in questo file.');
  return { titolo: tronco(f), sotto: `Durata ${di(a.durata)}`, voci: [{ testo, nota: 'Scritto ad ascolto: qualche parola può essere sbagliata.' }], qui: 0 };
}
const di = (s) => minuto(Math.round(s));
/** Il modello a volte dimentica la maiuscola dopo il punto. */
const maiuscole = (t) => t.replace(/(^|[.?!] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
