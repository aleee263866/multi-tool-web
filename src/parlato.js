// Quello che si dice in un video diventa testo: la schermata del risultato, e lo strumento per i video del telefono.
import { Annullato, Detto, avviso, h, interruttore } from './parti.js';
import { tronco } from './file.js';
import { bozze, risultato, strumento } from './schermate.js';
import { capoversi, inTesto, minuto, nomeLingua } from './trascrizione.js';

/**
 * Mostra `v` = { titolo, sotto, voci: [{ testo: capoversi, nota, lingua }], qui }. Con più voci si cambia lingua:
 * `prendi(n)` procura il testo che manca. Uscendo si ritrova, finché non si ricomincia.
 */
export function mostraParlato(main, strumento, v, { prendi, daCapo }) {
  bozze.set(strumento, v);
  let minuti = false;
  const nota = h('p.nota', { role: 'status' });
  const lingua = v.voci.length > 1 && h('select', { id: 'lingua', onchange: async () => {
    const n = Number(lingua.value);
    lingua.disabled = true;
    try { await prendi(n); v.qui = n; riempi(); } catch (e) { lingua.value = v.qui; if (!(e instanceof Annullato)) avviso(e instanceof Detto ? e.message : 'Non riesco a cambiare lingua. Riprova.', true); } finally { lingua.disabled = false; }
  } }, v.voci.map((x, i) => h('option', { value: i }, nomeLingua(x.lingua) + (x.originale ? ' (originale)' : ''))));
  const sopra = [h('div.testi.video', null, h('b', null, v.titolo), v.sotto && h('small', null, v.sotto)), nota,
    lingua && h('div.campo', null, h('label', { for: 'lingua' }, 'Lingua'), lingua),
    interruttore('Con i minuti', 'Scrive quando comincia ogni capoverso', minuti, (x) => { minuti = x; riempi(); })];
  const nome = `${v.titolo.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'trascrizione'}.txt`;
  const area = risultato(main, strumento, { testo: '', nome, sopra }, () => { bozze.delete(strumento); daCapo(); });
  function riempi() {
    const { testo, nota: dice } = v.voci[v.qui];
    if (lingua) lingua.value = v.qui;
    area.value = inTesto(testo, minuti);
    nota.textContent = `${testo.reduce((s, x) => s + x.testo.split(' ').length, 0).toLocaleString('it')} parole. ${dice}`;
  }
  riempi();
}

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

const TITOLO = 'Trascrivi', MEDIA = 'video/*,audio/*,.mov,.mp4,.m4v,.m4a,.mp3,.wav,.aac,.ogg,.opus,.webm,.mkv,.flac';
const eMedia = (f) => /^(video|audio)\//.test(f.type) || /\.(mov|mp4|m4[av]|mp3|wav|aac|og[ga]|opus|webm|mkv|flac)$/i.test(f.name);

export function trascrivi() {
  let chi;
  const main = strumento({
    titolo: TITOLO, sotto: 'Da un video o da un audio', accetta: MEDIA, va: eMedia, molti: false, ico: 'parlato', invito: 'Scegli un video o un audio', azione: 'Trascrivi',
    opzioni: () => {
      const n = h('p.nota', null, 'Riconosce italiano, inglese, spagnolo, francese e tedesco. Lascia l\'app aperta finché non ha finito.');
      const prima = h('p.nota', { hidden: true }, 'La prima volta scarica circa 150 MB: meglio col Wi-Fi. Poi va anche senza internet.');
      globalThis.caches?.match('voce/indice.json').then((r) => { prima.hidden = !!r; }).catch(() => {});
      return [n, prima];
    },
    annulla: () => chi?.spegni(),
    fai: async (s, l) => {
      const f = s.file[0], [{ apriAudio }, { affetta }] = await Promise.all([import('./audio.js'), import('./suoni.js')]);
      const a = await apriAudio(f), taglia = affetta(), dette = [];
      if (!a.durata) throw new Detto('In questo file non c\'è audio.');
      let scarica = true;
      chi = orecchio((q, mega) => { if (scarica) l.avanza(q, q < 1 ? `Preparo l'ascolto: ${Math.round(q * mega)} di ${mega} MB` : 'Preparo l\'ascolto').catch(() => {}); });
      const veglia = await navigator.wakeLock?.request('screen').catch(() => {}); // se lo schermo si spegne, l'iPhone ferma tutto
      try {
        navigator.storage?.persist?.().catch(() => {}); // chiede al telefono di non buttare via il modello
        await chi.apri().catch((e) => { if (e instanceof Annullato) throw e; console.warn(e); throw new Detto(navigator.onLine ? 'Non riesco a preparare l\'ascolto. Chiudi le altre app e riprova.' : 'La prima volta serve internet, e adesso non c\'è.'); });
        scarica = false;
        const senti = async (nuovo, fine) => {
          for (const p of taglia(nuovo, fine)) {
            await l.avanza(p.da / a.durata, `Ascolto: ${minuto(Math.floor(p.da))} di ${di(a.durata)}`);
            dette.push(...await chi.ascolta(p.audio, p.da));
          }
        };
        for await (const { audio } of a.pezzi()) await senti(audio, false);
        await senti(new Float32Array(0), true);
      } finally { veglia?.release().catch(() => {}); chi.spegni(); chi = null; }
      const testo = capoversi({ events: dette.map((p) => ({ tStartMs: p.da * 1000, segs: [{ utf8: p.testo }] })) }, true).map((c) => ({ ...c, testo: maiuscole(c.testo) }));
      if (!testo.length) throw new Detto('Non ho sentito parole in questo file.');
      return { parlato: { titolo: tronco(f), sotto: `Durata ${di(a.durata)}`, voci: [{ testo, nota: 'Scritto ad ascolto: qualche parola può essere sbagliata.' }], qui: 0 } };
    },
    mostra: (r, daCapo) => mostraParlato(main, TITOLO, r.parlato, { daCapo }),
  });
  main.chiudi = () => chi?.spegni();
  const v = bozze.get(TITOLO);
  if (v) mostraParlato(main, TITOLO, v, { daCapo: () => main.replaceWith(trascrivi()) });
  return main;
}
const di = (s) => minuto(Math.round(s));
/** Il modello a volte dimentica la maiuscola dopo il punto. */
const maiuscole = (t) => t.replace(/(^|[.?!] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
