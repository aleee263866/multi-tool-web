// Dal link di un video di YouTube al testo di quello che dicono.
import { Annullato, Detto, h } from './parti.js';
import { capoversi, lingue } from './trascrizione.js';

/** Apre la pagina isolata che parla con YouTube e le fa una domanda; `fermo(f)` riceve come interromperla. */
function chiedi(cosa, fermo) {
  const f = h('iframe', { sandbox: 'allow-scripts', src: 'youtube.html', hidden: true, title: 'YouTube' });
  return new Promise((ok, no) => {
    const senti = ({ source, data }) => {
      if (source !== f.contentWindow) return;
      if (data.pronta) f.contentWindow.postMessage({ n: 1, ...cosa }, '*');
      else if (data.errore) no(new Error(data.errore)); else ok(data.esito);
    };
    addEventListener('message', senti);
    const tempo = setTimeout(() => no(new Error('scaduto')), 50000);
    fermo(() => no(new Annullato()));
    f.fine = () => { removeEventListener('message', senti); clearTimeout(tempo); f.remove(); };
    document.body.append(f);
  }).catch((e) => {
    if (e instanceof Annullato) throw e;
    console.warn(e);
    throw new Detto(!navigator.onLine ? 'Per questo serve internet, e adesso non c\'è.' : /429|403/.test(e.message) ? 'YouTube sta limitando le richieste da questa rete. Riprova tra poco, o passa dal Wi-Fi alla rete mobile.' : 'YouTube non mi risponde. Riprova tra poco.');
  }).finally(() => f.fine());
}

function perche({ stato, perche: p }) {
  if (stato === 'OK') return 'Questo video non ha sottotitoli su YouTube, nemmeno automatici. Senza quelli non posso trascriverlo.';
  if (/bot/i.test(p)) return 'YouTube non si fida di questa rete in questo momento. Riprova tra poco, o passa dal Wi-Fi alla rete mobile.';
  if (/privat/i.test(p)) return 'Questo video è privato.';
  if (/\bet[àa]\b|\bage\b/i.test(p)) return 'Questo video è solo per adulti: YouTube lo dà a chi entra col suo account.';
  return p ? `YouTube dice: ${p}` : 'YouTube non mi ha fatto leggere questo video. Riprova più tardi.';
}

/** Il video `id` diventa { titolo, sotto, voci, qui, prendi } per la schermata del testo; `fermo(f)` riceve come interromperlo. */
export async function daYoutube(id, l, fermo) {
  await l.avanza(0.15, 'Guardo che sottotitoli ha');
  const d = await chiedi({ video: id }, fermo), voci = lingue(d.tracce, d.voce).map((x) => ({ ...x, nota: x.auto ? 'Sottotitoli automatici di YouTube: qualche parola può essere sbagliata.' : 'Sottotitoli scritti dall\'autore.' }));
  if (!voci.length) throw new Detto(perche(d));
  await l.avanza(0.6, 'Scarico il testo');
  async function prendi(n) {
    const v = voci[n];
    if (!v.testo) v.testo = capoversi(await chiedi({ testo: v.url }, fermo), v.auto);
    if (!v.testo.length) throw new Detto('In questi sottotitoli non ci sono parole.');
  }
  await prendi(0);
  return { titolo: d.titolo, sotto: d.canale, voci, qui: 0, prendi };
}
