// Trascrivi: da un link di YouTube, o da un video o un audio del telefono, al testo di quello che dicono.
import { icona } from './icone.js';
import { Annullato, Detto, avviso, bottone, campo, h, interruttore } from './parti.js';
import { scegli } from './file.js';
import { daFile } from './parlato.js';
import { bozze, lavora, risultato, testata } from './schermate.js';
import { idVideo, inTesto, nomeLingua } from './trascrizione.js';
import { daYoutube } from './youtube.js';

const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const TITOLO = 'Trascrivi', SOTTO = 'Il testo di quello che dicono', MEDIA = 'video/*,audio/*,.mov,.mp4,.m4v,.m4a,.mp3,.wav,.aac,.ogg,.opus,.webm,.mkv,.flac';
const eMedia = (f) => /^(video|audio)\//.test(f.type) || /\.(mov|mp4|m4[av]|mp3|wav|aac|og[ga]|opus|webm|mkv|flac)$/i.test(f.name);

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
export function trascrivi(link) {
  let ferma;
  const c = campo('Link di YouTube', { type: 'url', inputmode: 'url', enterkeyhint: 'go', placeholder: 'https://youtu.be/...', oninput: segna, onpaste: () => setTimeout(() => { if (!via.disabled) { c.input.blur(); daLink(); } }), onkeydown: (e) => { if (e.key === 'Enter') { e.target.blur(); if (!via.disabled) daLink(); } } }, 'Nell\'app di YouTube: Condividi, poi Copia link.');
  // Un pulsante solo: con la casella vuota prende il link copiato, altrimenti usa quello scritto
  const leggibili = !!navigator.clipboard?.readText;
  const daCopia = bottone('Incolla e trascrivi', 'incolla', () => usa(navigator.clipboard.readText(), true), { principale: true });
  const via = bottone('Trascrivi il video', 'parlato', daLink, { principale: true });
  const file = h('button.scegli', { type: 'button', onclick: async () => {
    const [f] = await scegli(MEDIA, false);
    if (!f) return;
    if (eMedia(f)) parti((l) => daFile(f, l, attesa)); else avviso('Qui va un video o un audio.', true);
  } }, h('span.tondo', null, icona('parlato', 26)), h('b', null, 'Scegli un video o un audio'), h('small', null, 'Resta tutto sul tuo telefono'));
  const prima = h('p.nota', { hidden: true }, 'Per i tuoi video, la prima volta scarica circa 150 MB: meglio col Wi-Fi. Poi va anche senza internet.');
  const corpo = h('div.corpo', null, c.nodo, daCopia, via, h('p.oppure', null, 'oppure'), file, prima), fondo = h('div.fondo', { hidden: true });
  const main = h('main.schermo', null, testata(TITOLO, SOTTO), corpo, fondo);
  const attesa = (f) => { ferma = f; }, annulla = () => ferma?.();

  async function usa(appunti, chiesto) {
    let t;
    try { t = await appunti; } catch { if (chiesto) avviso(iphone ? 'Quando esce la nuvoletta Incolla, tocca anche quella.' : 'Non posso leggere gli appunti: incolla il link nella casella.', true); return; }
    if (!main.isConnected || c.input.value || corpo.inert) return;
    if (!idVideo(t)) return avviso('Non hai copiato un link di YouTube.', true);
    c.input.value = t.trim(); segna(); daLink();
  }
  function segna() { const vuota = leggibili && !c.input.value; daCopia.hidden = !vuota; via.hidden = vuota; via.disabled = !idVideo(c.input.value); }
  function daLink() { parti((l) => daYoutube(idVideo(c.input.value), l, attesa)); }
  async function parti(fai) {
    corpo.inert = true; fondo.hidden = false;
    const v = await lavora(fondo, fai, annulla);
    corpo.inert = false; fondo.hidden = true; ferma = null;
    fondo.replaceChildren();
    if (v && main.isConnected) mostra(v); else pronto();
  }
  /** Dopo il primo ascolto il modello è già sul telefono, e l'avviso non serve più. */
  function pronto() { globalThis.caches?.match('voce/indice.json').then((r) => { prima.hidden = !!r; }).catch(() => {}); }

  /** `v` = { titolo, sotto, voci: [{ testo: capoversi, nota, lingua }], qui, prendi }: con più voci si cambia lingua, e `prendi(n)` procura il testo che manca. */
  function mostra(v) {
    bozze.set(TITOLO, v); // uscendo si ritrova, finché non si ricomincia
    let minuti = false;
    const nota = h('p.nota', { role: 'status' });
    const lingua = v.voci.length > 1 && h('select', { id: 'lingua', onchange: async () => {
      const n = Number(lingua.value);
      lingua.disabled = true;
      try { await v.prendi(n); v.qui = n; riempi(); } catch (e) { lingua.value = v.qui; if (!(e instanceof Annullato)) avviso(e instanceof Detto ? e.message : 'Non riesco a cambiare lingua. Riprova.', true); } finally { lingua.disabled = false; }
    } }, v.voci.map((x, i) => h('option', { value: i }, nomeLingua(x.lingua) + (x.originale ? ' (originale)' : ''))));
    const sopra = [h('div.testi.video', null, h('b', null, v.titolo), v.sotto && h('small', null, v.sotto)), nota,
      lingua && h('div.campo', null, h('label', { for: 'lingua' }, 'Lingua'), lingua),
      interruttore('Con i minuti', 'Scrive quando comincia ogni capoverso', minuti, (x) => { minuti = x; riempi(); })];
    const nome = `${v.titolo.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'trascrizione'}.txt`;
    const area = risultato(main, TITOLO, { testo: '', nome, sopra }, () => {
      bozze.delete(TITOLO); c.input.value = ''; segna(); pronto();
      main.replaceChildren(testata(TITOLO, SOTTO), corpo, fondo);
    });
    function riempi() {
      const { testo, nota: dice } = v.voci[v.qui];
      if (lingua) lingua.value = v.qui;
      area.value = inTesto(testo, minuti);
      nota.textContent = `${testo.reduce((s, x) => s + x.testo.split(' ').length, 0).toLocaleString('it')} parole. ${dice}`;
    }
    riempi();
  }

  if (link) c.input.value = link;
  segna(); pronto();
  const v = !link && bozze.get(TITOLO);
  if (v) queueMicrotask(() => mostra(v)); // quando la schermata è già nella pagina
  else if (link) { if (via.disabled) avviso('Questo non è un link di YouTube.', true); else queueMicrotask(daLink); }
  else if (chiesti) usa(chiesti);
  chiesti = null;
  main.chiudi = annulla;
  return main;
}
