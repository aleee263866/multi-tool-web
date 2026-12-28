// Lo strumento YouTube: dal link di un video al testo di quello che dicono.
import { Annullato, Detto, avviso, bottone, campo, h, interruttore } from './parti.js';
import { bozze, lavora, risultato, testata } from './schermate.js';
import { capoversi, idVideo, inTesto, lingue, nomeLingua } from './trascrizione.js';

const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const TITOLO = 'YouTube', SOTTO = 'Il testo di quello che dicono in un video';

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

let chiesti = null;
/**
 * Da chiamare al tocco che apre lo strumento. iOS lascia leggere gli appunti solo con la sua nuvoletta Incolla: farla uscire
 * subito evita di dover toccare prima un pulsante nostro. Un attimo dopo, perché mentre aspetta la risposta la pagina è ferma;
 * entro un secondo Safari la considera ancora chiesta da quel tocco. Se non esce, resta il pulsante.
 */
export function chiediAppunti() {
  if (!iphone || !navigator.clipboard?.readText || bozze.has(TITOLO)) return;
  chiesti = new Promise((ok, no) => setTimeout(() => navigator.clipboard.readText().then(ok, no), 350));
  chiesti.catch(() => {});
}

/** `link`: arriva da fuori, dal Comando Rapido, e si trascrive subito. */
export function youtube(link) {
  let ferma, v = link ? null : bozze.get(TITOLO) ?? null, minuti = false;
  const annulla = () => ferma?.(), attesa = (f) => { ferma = f; };
  const c = campo('Link del video', { type: 'url', inputmode: 'url', enterkeyhint: 'go', placeholder: 'https://youtu.be/...', oninput: segna, onpaste: () => setTimeout(() => { if (!via.disabled) { c.input.blur(); parti(); } }), onkeydown: (e) => { if (e.key === 'Enter') { e.target.blur(); if (!via.disabled) parti(); } } }, 'Nell\'app di YouTube: Condividi, poi Copia link.');
  // Un pulsante solo: con la casella vuota prende il link copiato, altrimenti usa quello scritto
  const leggibili = !!navigator.clipboard?.readText;
  const daCopia = bottone('Incolla e trascrivi', 'incolla', () => usa(navigator.clipboard.readText(), true), { principale: true });
  const via = bottone('Trascrivi il video', 'sottotitoli', parti, { principale: true }), fondo = h('div.fondo', null, daCopia, via);
  async function usa(appunti, chiesto) {
    let t;
    try { t = await appunti; } catch { if (chiesto) avviso(iphone ? 'Quando esce la nuvoletta Incolla, tocca anche quella.' : 'Non posso leggere gli appunti: incolla il link nella casella.', true); return; }
    if (!main.isConnected || c.input.value) return;
    if (!idVideo(t)) return avviso('Non hai copiato un link di YouTube.', true);
    c.input.value = t.trim(); segna(); parti();
  }
  const corpo = h('div.corpo', null, c.nodo, h('p.nota', null, 'Prendo i sottotitoli scritti dall\'autore. Se non ci sono, quelli automatici di YouTube ripuliti.'));
  const main = h('main.schermo', null, testata(TITOLO, SOTTO), corpo, fondo);
  function segna() { const vuota = leggibili && !c.input.value; daCopia.hidden = !vuota; via.hidden = vuota; via.disabled = !idVideo(c.input.value); }

  async function scarica(l, n) {
    if (!l[n].testo) l[n].testo = capoversi(await chiedi({ testo: l[n].url }, attesa), l[n].auto);
    if (!l[n].testo.length) throw new Detto('In questi sottotitoli non ci sono parole.');
  }
  async function parti() {
    const id = idVideo(c.input.value);
    const r = await lavora(fondo, async (l) => {
      await l.avanza(0.15, 'Guardo che sottotitoli ha');
      const d = await chiedi({ video: id }, attesa), voci = lingue(d.tracce, d.voce);
      if (!voci.length) throw new Detto(perche(d));
      await l.avanza(0.6, 'Scarico il testo');
      await scarica(voci, 0);
      return { titolo: d.titolo, canale: d.canale, voci, qui: 0 };
    }, annulla);
    if (!r || !main.isConnected) return;
    v = r;
    bozze.set(TITOLO, v);
    mostra();
  }
  function mostra() {
    const l = () => v.voci[v.qui];
    const nota = h('p.nota', { role: 'status' });
    const lingua = v.voci.length > 1 && h('select', { id: 'lingua', onchange: async () => {
      const n = Number(lingua.value);
      lingua.disabled = true;
      try { await scarica(v.voci, n); v.qui = n; riempi(); } catch (e) { lingua.value = v.qui; if (!(e instanceof Annullato)) avviso(e instanceof Detto ? e.message : 'Non riesco a cambiare lingua. Riprova.', true); } finally { lingua.disabled = false; }
    } }, v.voci.map((x, i) => h('option', { value: i }, nomeLingua(x.lingua) + (x.originale ? ' (originale)' : ''))));
    const sopra = [h('div.testi.video', null, h('b', null, v.titolo), h('small', null, v.canale)), nota,
      lingua && h('div.campo', null, h('label', { for: 'lingua' }, 'Lingua'), lingua),
      interruttore('Con i minuti', 'Scrive quando comincia ogni capoverso', minuti, (x) => { minuti = x; riempi(); })];
    const area = risultato(main, TITOLO, { testo: '', nome: `${v.titolo.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'trascrizione'}.txt`, sopra }, () => {
      v = null; bozze.delete(TITOLO); c.input.value = ''; segna();
      fondo.replaceChildren(daCopia, via);
      main.replaceChildren(testata(TITOLO, SOTTO), corpo, fondo);
    });
    function riempi() {
      if (lingua) lingua.value = v.qui;
      area.value = inTesto(l().testo, minuti);
      const n = l().testo.reduce((s, x) => s + x.testo.split(' ').length, 0);
      nota.textContent = `${n.toLocaleString('it')} parole. ${l().auto ? 'Sottotitoli automatici di YouTube: qualche parola può essere sbagliata.' : 'Sottotitoli scritti dall\'autore.'}`;
    }
    riempi();
  }
  if (link) c.input.value = link;
  segna();
  if (v) mostra();
  else if (link) { if (via.disabled) avviso('Questo non è un link di YouTube.', true); else parti(); }
  else if (chiesti) usa(chiesti);
  chiesti = null;
  main.chiudi = annulla;
  return main;
}
