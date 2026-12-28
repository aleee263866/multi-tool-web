// Dai sottotitoli di YouTube al testo da leggere: stesse regole del programma per Windows. Qui non si parla con la rete.

const base = (l) => l.split(/[-_]/)[0].toLowerCase();

/** L'id del video da un link, anche in mezzo ad altro testo. */
export function idVideo(t) {
  const u = /(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\/[^\s<>"]*/i.exec(t)?.[0];
  if (!u) return null;
  const [, dove] = /^(?:https?:\/\/)?[^/]+(\/.*)$/i.exec(u);
  const id = /youtu\.be\//i.test(u) ? /^\/([\w-]+)/.exec(dove) : /[?&]v=([\w-]+)/.exec(dove) ?? /^\/(?:shorts|live|embed|v)\/([\w-]+)/.exec(dove);
  return id?.[1].length === 11 ? id[1] : null;
}

/**
 * I sottotitoli tra cui scegliere, col migliore per primo: quelli dell'autore nella lingua parlata, poi quelli automatici.
 * `voce` è la lingua della traccia audio originale, se YouTube la dice: un video doppiato ne ha più d'una.
 */
export function lingue(tracce, voce = '') {
  const auto = tracce.filter((t) => t.auto), mano = tracce.filter((t) => !t.auto);
  if (!voce && auto.length) voce = (auto.length > 1 && auto.filter((t) => !t.lingua.includes('-')).length === 1 ? auto.find((t) => !t.lingua.includes('-')) : auto[0]).lingua;
  const sua = (v) => v.find((t) => t.lingua.toLowerCase() === voce.toLowerCase()) ?? v.find((t) => voce && base(t.lingua) === base(voce));
  const prima = sua(mano) ?? (!voce && mano.length === 1 ? mano[0] : null) ?? sua(auto) ?? auto[0] ?? mano.find((t) => base(t.lingua) === 'it') ?? mano.find((t) => base(t.lingua) === 'en') ?? mano[0];
  if (!prima) return [];
  const peso = (t) => ({ it: 0, en: 1 })[base(t.lingua)] ?? 2, viste = new Set();
  return [prima, ...[...mano, ...auto].sort((a, b) => peso(a) - peso(b))].filter((t) => !viste.has(t.lingua) && viste.add(t.lingua))
    .map((t) => ({ ...t, originale: !!voce && base(t.lingua) === base(voce) }));
}

export function nomeLingua(codice) {
  // "en-nP7-2PuUl7o": dopo la lingua a volte c'è una sigla di YouTube
  const c = codice.split('-').filter((x, i) => !i || /^([A-Z]{2}|[A-Z][a-z]{3}|\d{3})$/.test(x)).join('-');
  try { const n = new Intl.DisplayNames('it', { type: 'language' }).of(c); return n[0].toUpperCase() + n.slice(1); } catch { return codice; }
}

/** Via i caratteri che non si vedono e le note delle canzoni; ogni spazio, a capo compresi, diventa uno solo. */
const pulito = (t) => t.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff♪♫♩♬]/gu, '').split(/\s+/).filter((w) => w && w !== '[]' && w !== '()').join(' ');
/** "[Musica]", "[Applausi]". "[ __ ]" è una parola coperta, e resta. */
const rumore = (t) => /^\s*\[[\p{L} ]*\p{L}[\p{L} ]*\]\s*$/u.test(t);

/** I pezzi di parlato, in millesimi; `riga` vuol dire che comincia una riga nuova. */
function pezzi(json, auto) {
  const v = [];
  let ultima = '';
  for (const { tStartMs: da = 0, dDurationMs: dura = 0, segs = [] } of json?.events ?? []) {
    if (auto) {
      let riga = true;
      for (const { utf8: testo = '', tOffsetMs = 0 } of segs) {
        if (!testo.trim() || rumore(testo)) continue;
        // La durata delle righe automatiche copre anche quella dopo: conta quando si dice ogni parola
        v.push({ da: da + tOffsetMs, a: da + tOffsetMs + 300 + 45 * testo.length, testo, riga });
        riga = false;
      }
    } else {
      const testo = pulito(segs.map((s) => s.utf8 ?? '').join(''));
      if (!testo || testo === ultima) continue; // certi sottotitoli ripetono la riga per tenerla sullo schermo
      ultima = testo;
      v.push({ da, a: da + dura, testo, riga: true });
    }
  }
  return v;
}

/** Cinese, giapponese e simili non mettono spazi tra le parole. */
const FITTO = '[\\u2e80-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef\\u{20000}-\\u{3ffff}]';
const fineFitta = new RegExp(`${FITTO}\\s*$`, 'u'), inizioFitto = new RegExp(`^\\s*${FITTO}`, 'u');

/** Le righe ricucite in capoversi [{ da: secondi, testo }]: si va a capo a una pausa, a fine frase o se cambia chi parla. */
export function capoversi(json, auto) {
  const v = [];
  let ora = '', da = 0, a = 0;
  const chiudi = () => { const t = pulito(ora); if (t) v.push({ da, testo: t }); ora = ''; };
  for (const p of pezzi(json, auto)) {
    const altro = /^\s*>>/.test(p.testo), testo = altro ? p.testo.replace(/^\s*>+/, '') : p.testo;
    if (!testo.trim() && !altro) continue;
    const n = ora.length, pausa = p.da - a, finita = /[.?!…。？！]\s*$/.test(ora);
    // Un pezzo attaccato al precedente, come "l'" e "acqua", non si separa
    if (altro || ((p.riga || testo.startsWith(' ')) && ((n > 160 && pausa > (finita ? 1500 : 5000)) || (n > 420 && finita) || (n > 700 && pausa > 500) || n > 1100))) chiudi();
    if (!ora) da = Math.floor(p.da / 1000); else if (p.riga && !(fineFitta.test(ora) && inizioFitto.test(testo))) ora += ' ';
    ora += testo;
    a = p.a;
  }
  chiudi();
  return v;
}

const due = (n) => String(n).padStart(2, '0');
export const minuto = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${due(Math.floor(s / 60) % 60)}:${due(s % 60)}` : `${Math.floor(s / 60)}:${due(s % 60)}`);
export const inTesto = (v, minuti) => v.map((c) => (minuti ? `[${minuto(c.da)}] ${c.testo}` : c.testo)).join('\n\n');
