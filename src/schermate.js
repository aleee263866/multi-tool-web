// La forma comune degli strumenti: file scelti, opzioni, un pulsante in basso, il risultato.
import { icona } from './icone.js';
import { trascina } from './trascina.js';
import { guarda } from './guarda.js';
import { Annullato, Detto, avviso, bottone, campo, h, lavoro, tasto } from './parti.js';
import { apriImmagine, condividi, copia, eImmagine, ePdf, inBlob, libera, peso, quanti, scegli, tela } from './file.js';

const vai = (p) => { location.hash = p; };
let inMano = [];
/** Lavori lasciati a metà, per nome dello strumento: chi esce per sbaglio li ritrova. */
export const bozze = new Map();
/** Passa dei file alla schermata successiva. */
export const porta = (file, dove) => { inMano = file; if (location.hash === '#/' + dove) dispatchEvent(new HashChangeEvent('hashchange')); else vai('/' + dove); };
export const prendi = () => { const f = inMano; inMano = []; return f; };

/** Fa partire un lavoro lungo tenendo acceso lo schermo; gli errori diventano un avviso. */
export async function lavora(posto, fai, annulla) {
  const l = lavoro(annulla), prima = [...posto.childNodes];
  let luce;
  posto.replaceChildren(l.nodo);
  try {
    luce = await navigator.wakeLock?.request('screen').catch(() => null);
    return await fai(l);
  } catch (e) {
    if (l.fermo || e instanceof Annullato) avviso('Annullato');
    else { if (!(e instanceof Detto)) console.error(e); avviso(e instanceof Detto ? e.message : 'Qualcosa è andato storto. Riprova, magari con meno file.', true); }
    posto.replaceChildren(...prima);
    return null;
  } finally { luce?.release?.().catch(() => {}); }
}

export function testata(titolo, sotto, indietro = true) {
  return h('header.testata', null, indietro && tasto('Indietro', 'freccia', () => (history.state?.dentro ? history.back() : vai('/')), { misura: 24 }),
    h('div', null, h('h1', { tabindex: -1 }, titolo), sotto && h('p', null, sotto)));
}

// Le miniature si fanno una alla volta: venti foto intere insieme riempirebbero la memoria
let coda = Promise.resolve();
function miniatura(f, posto) {
  coda = coda.then(async () => {
    if (!posto.isConnected) return;
    const i = await apriImmagine(f), [c, x] = tela(112, 112), k = Math.max(112 / i.naturalWidth, 112 / i.naturalHeight);
    x.drawImage(i, (112 - i.naturalWidth * k) / 2, (112 - i.naturalHeight * k) / 2, i.naturalWidth * k, i.naturalHeight * k);
    const u = URL.createObjectURL(await inBlob(c, 'image/jpeg', 0.8));
    libera(c);
    posto.replaceChildren(h('img', { src: u, alt: '', onload: () => URL.revokeObjectURL(u) }));
  }).catch(() => {});
}
/** La miniatura di un file: toccandola si vede intero. */
function segno(f) {
  const vede = eImmagine(f) || ePdf(f), s = h(vede ? 'button.segno' : 'span.segno', vede ? { type: 'button', 'aria-label': `Guarda ${f.name}`, onclick: () => guarda(f) } : null, icona(eImmagine(f) ? 'immagine' : 'file'));
  if (eImmagine(f)) miniatura(f, s);
  return s;
}

/** L'elenco dei file, con le frecce quando l'ordine conta. */
export function elenco(stato, { ordina, cambia }) {
  const lista = h('ul.elenco'), righe = new Map();
  const sposta = (f, d) => { const v = stato.file, i = v.indexOf(f); if (!v[i + d]) return; [v[i], v[i + d]] = [v[i + d], v[i]]; cambia(); righe.get(f).querySelector(`[data-d="${d}"]:not(:disabled), [data-d]:not(:disabled)`)?.focus(); };
  if (ordina) trascina(lista, { voci: 'li', maniglia: '.presa', fine: (da, a) => { stato.file.splice(a, 0, ...stato.file.splice(da, 1)); cambia(); } });
  const riga = (f) => {
    const li = h('li', null, segno(f), h('span.testi', null, h('b', null, f.name), h('small', null, peso(f.size))));
    // La maniglia si trascina; toccandola, per chi non può trascinare, compaiono le frecce
    if (ordina) {
      const frecce = [[-1, 'su', 'Sposta su'], [1, 'giu', 'Sposta giù']].map(([d, ico, t]) => { const b = tasto(`${t} ${f.name}`, ico, () => sposta(f, d)); b.dataset.d = d; return b; });
      const presa = tasto(`Cambia posto a ${f.name}`, 'presa', () => { const su = li.dataset.aperta !== 'si'; li.dataset.aperta = su ? 'si' : 'no'; presa.setAttribute('aria-expanded', su); }, { classe: 'presa' });
      presa.setAttribute('aria-expanded', 'false');
      li.append(...frecce, presa);
    }
    li.append(tasto(`Togli ${f.name}`, 'x', () => { const i = stato.file.indexOf(f); stato.file.splice(i, 1); cambia(); (lista.children[Math.min(i, lista.children.length - 1)]?.lastChild ?? document.querySelector('.scegli'))?.focus(); }));
    return li;
  };
  lista.aggiorna = () => {
    for (const f of righe.keys()) if (!stato.file.includes(f)) righe.delete(f);
    const v = stato.file.map((f) => { if (!righe.has(f)) righe.set(f, riga(f)); return righe.get(f); });
    if (v.length !== lista.children.length || v.some((x, i) => x !== lista.children[i])) lista.replaceChildren(...v);
    lista.dataset.tanti = v.length > 1 ? 'si' : 'no';
    v.forEach((li, i) => li.querySelectorAll('[data-d]').forEach((b) => { b.disabled = b.dataset.d < 0 ? i === 0 : i === v.length - 1; }));
  };
  return lista;
}

/**
 * Uno strumento che parte da file. `opzioni(stato, aggiorna)` dà i comandi, `pronto(stato)` dice se si può partire
 * (true oppure il perché no), `fai(stato, lavoro)` restituisce { file, nota } o { testo, nome }; `mostra` se il risultato ha una schermata sua.
 */
export function strumento({ titolo, sotto, accetta, va, invito, molti = true, ordina, opzioni, azione, ico, pronto = () => true, fai, annulla, mostra }) {
  const stato = { file: (ordina && bozze.get(titolo)) || [] }, ritrovati = stato.file.length;
  const vuoto = h('button.scegli', { type: 'button', onclick: () => prendine() }, h('span.tondo', null, icona(ico, 26)), h('b', null, invito), h('small', null, 'Resta tutto sul tuo telefono'));
  const lista = elenco(stato, { ordina, cambia: aggiorna });
  const altri = bottone('Aggiungi', 'piu', () => prendine());
  const via = bottone(azione, ico, parti, { principale: true }), perche = h('p.nota', { role: 'status' });
  const pannello = h('div.opzioni'), fondo = h('div.fondo', null, perche, via);
  const corpo = h('div.corpo', null, vuoto, lista, altri, pannello);
  const main = h('main.schermo', null, testata(titolo, sotto), corpo, fondo);

  async function prendine() { metti(await scegli(accetta, molti)); }
  function metti(f) {
    const buoni = f.filter(va);
    if (buoni.length < f.length) avviso(buoni.length ? 'Ho lasciato fuori i file che qui non servono.' : 'Questo file qui non va bene.', true);
    if (!buoni.length) return;
    if (molti) stato.file.push(...buoni); else stato.file = [buoni[0]];
    aggiorna();
  }
  function aggiorna() {
    const n = stato.file.length, p = pronto(stato);
    vuoto.hidden = n > 0; altri.hidden = !n || !molti; pannello.hidden = !n; fondo.hidden = !n;
    if (ordina) { if (n) bozze.set(titolo, stato.file); else bozze.delete(titolo); }
    lista.aggiorna();
    via.disabled = p !== true;
    const t = p === true ? '' : p;
    if (perche.textContent !== t) perche.textContent = t;
  }
  async function parti() {
    const r = await lavora(fondo, (l) => fai(stato, l), annulla);
    if (r) bozze.delete(titolo);
    if (r && main.isConnected) {
      const daCapo = () => { main.replaceChildren(testata(titolo, sotto), corpo, fondo); fondo.replaceChildren(perche, via); stato.file = []; aggiorna(); };
      if (mostra) mostra(r, daCapo); else risultato(main, titolo, r, daCapo);
    }
  }
  pannello.append(...(opzioni?.(stato, aggiorna) ?? []));
  const portati = prendi();
  metti(portati);
  if (ritrovati && !portati.length) avviso('Ho ritrovato i tuoi file');
  aggiorna();
  return main;
}

const PULITO = /[\\/:*?"<>|\u0000-\u001f]/g;
/** La schermata finale: i file pronti da condividere o salvare, oppure il testo da copiare. `sopra` prende il posto di "Fatto". */
export function risultato(main, titolo, { file = [], testo, nome, nota, chiuso, sopra }, daCapo) {
  const pezzi = sopra?.filter(Boolean) ?? [h('div.fatto', { role: 'status' }, h('span.tondo', null, icona('fatto', 26)), h('b', null, file.length || testo ? 'Fatto' : 'Niente da fare'), nota && h('p', null, nota))];
  const fondo = h('div.fondo');
  let area;
  if (testo !== undefined) {
    const t = campo('Testo', { area: true, value: testo, rows: 14, spellcheck: 'true', autocapitalize: 'sentences' });
    area = t.input;
    pezzi.push(t.nodo);
    const comeFile = () => [new File([t.input.value], nome, { type: 'text/plain' })];
    fondo.append(bottone('Copia', 'copia', async () => { if (await copia(t.input.value)) avviso('Copiato'); else { t.input.select(); avviso('Tieni premuto sul testo per copiarlo', true); } }, { principale: true }),
      bottone('Condividi', 'condividi', () => condividi(comeFile())));
  } else if (file.length) {
    let pronti = file;
    if (file.length === 1) {
      const [, base, coda] = /^(.*?)(\.[^.]+)?$/.exec(file[0].name);
      const c = campo('Nome', { value: base, enterkeyhint: 'done', onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }, peso(file[0].size));
      c.input.onchange = () => { const n = c.input.value.replace(PULITO, ' ').replace(/\s+/g, ' ').trim() || base; c.input.value = n; pronti = [new File([file[0]], n + (coda ?? ''), { type: file[0].type })]; };
      pezzi.push(c.nodo);
      if (eImmagine(file[0]) || (ePdf(file[0]) && !chiuso)) pezzi.push(bottone(ePdf(file[0]) ? 'Guarda il PDF' : 'Guarda l\'immagine', 'occhio', () => guarda(file[0])));
    } else {
      pezzi.push(h('p.nota', null, `${quanti(file.length, 'file', 'file')}, ${peso(file.reduce((s, f) => s + f.size, 0))} in tutto`),
        h('ul.elenco', null, file.slice(0, 60).map((f) => h('li', null, segno(f), h('span.testi', null, h('b', null, f.name), h('small', null, peso(f.size))), tasto(`Condividi ${f.name}`, 'condividi', () => condividi([f]))))),
        file.length > 60 && h('p.nota', null, `e altri ${file.length - 60}`));
    }
    fondo.append(bottone(file.length > 1 ? 'Salva o condividi tutti' : 'Salva o condividi', 'condividi', () => condividi(pronti), { principale: true }),
      bottone('Usa in un altro strumento', 'destra', () => porta(pronti, 'file')));
  }
  fondo.append(bottone('Ricomincia', 'gira', daCapo));
  main.replaceChildren(testata(titolo), h('div.corpo', null, pezzi), fondo);
  scrollTo(0, 0);
  main.querySelector('h1').focus({ preventScroll: true });
  return area;
}
