// La griglia di fogli con le anteprime: si trascinano per l'ordine, si toccano per vederli grandi, si scelgono per girarli o toglierli.
import { icona } from './icone.js';
import { avviso, h, tasto } from './parti.js';
import { trascina } from './trascina.js';
import { visore } from './visore.js';

/**
 * Un foglio è { nome, giro, dipingi, grande }: `dipingi()` dà la miniatura come Blob, `grande()` il foglio intero. `pulsanti(scelti, tutti)` dà i comandi
 * grandi in basso, `cambia()` avvisa a ogni modifica. `svuotabile`: si possono togliere tutti.
 */
export function fogli({ uno, tanti, fondo, pulsanti, aggiungi, svuotabile, tolti, tolto, cambia = () => {} }) {
  const viste = [];
  let voci = [], vista = null, finito = false, coda = Promise.resolve();
  const conta = h('p.nota', { role: 'status' });
  const inverti = h('button.piatto', { type: 'button', 'aria-label': 'Inverti ordine', onclick: () => { voci.reverse(); mostra(); } }, 'Inverti');
  const griglia = h('div.fogli'), nodo = h('div.corpo', null, h('div.sopra', null, conta, inverti), griglia);
  const piu = aggiungi && h('button.foglio.nuovo', { type: 'button', onclick: aggiungi }, icona('piu', 28), h('span', null, 'Aggiungi'));
  const scelti = () => voci.filter((v) => v.scelto);

  // Si disegna solo quello che si sta per vedere, un foglio alla volta
  const guarda = new IntersectionObserver((e) => { for (const { isIntersecting, target } of e) if (isIntersecting) { guarda.unobserve(target); const v = voci.find((q) => q.b === target); if (v) coda = coda.then(() => dipingi(v)).catch(() => {}); } }, { rootMargin: '400px' });
  async function dipingi(v) {
    if (!voci.includes(v)) return;
    const n = v.volta, b = await v.dipingi();
    if (n !== v.volta || !voci.includes(v)) return; // intanto è cambiato l'aspetto, o il foglio non c'è più
    const vecchio = v.u;
    v.u = URL.createObjectURL(b);
    const i = h('img', { src: v.u, alt: '', draggable: 'false' });
    await i.decode().catch(() => {});
    v.carta.replaceChildren(i);
    if (vecchio) URL.revokeObjectURL(vecchio);
    gira(v);
  }
  const gira = (v) => { const i = v.carta.firstChild; if (i) i.style.transform = `rotate(${v.giro}deg) scale(${v.giro % 180 ? 0.75 : 1})`; };
  const giraVoce = (v) => { v.giro = (v.giro + 90) % 360; gira(v); };
  /** Tolti, ma ripescabili: le miniature restano finché la schermata è aperta. */
  function via(quali) {
    const prima = [...voci];
    voci = voci.filter((v) => !quali.includes(v));
    quali.forEach((v) => { v.scelto = false; });
    mostra();
    avviso(quali.length === 1 ? tolto : `${quali.length} ${tolti}`, false, () => {
      if (finito) return; // intanto si è usciti: non c'è più dove rimetterli
      voci = [...prima, ...voci.filter((v) => !prima.includes(v))];
      quali.forEach((v) => { v.volta++; guarda.observe(v.b); }); // l'aspetto può essere cambiato
      mostra();
      vista?.(quali[0]);
    });
  }
  function apri(v) {
    if (scelti().length) { v.scelto = !v.scelto; return comandi(); }
    vista = visore({ voci: () => voci, i: voci.indexOf(v), gira: (x) => { giraVoce(x); mostra(); }, togli: (x) => via([x]), ultima: !svuotabile, chiuso: (x) => { vista = null; x?.apri.focus({ preventScroll: true }); x?.b.scrollIntoView({ block: 'nearest' }); } });
  }

  function nuova(v) {
    v.giro ??= 0; v.volta = 0; v.scelto = false;
    v.carta = h('span.carta'); v.num = h('span.num', { 'aria-hidden': 'true' });
    v.apri = h('button.apri', { type: 'button', onclick: () => apri(v) }, v.carta, v.num);
    v.spunta = h('button.spunta', { type: 'button', onclick: () => { v.scelto = !v.scelto; comandi(); } }, h('span', null, icona('fatto', 16)));
    v.b = h('div.foglio', null, v.apri, v.spunta);
    viste.push(v);
    return v;
  }
  function mostra() {
    // Solo se l'ordine è diverso: ricollocare un pezzo gli farebbe perdere il fuoco
    const v = [...voci.map((x) => x.b), piu].filter(Boolean);
    if (v.length !== griglia.children.length || v.some((x, i) => x !== griglia.children[i])) griglia.replaceChildren(...v);
    voci.forEach((x, i) => { x.num.textContent = i + 1; x.apri.setAttribute('aria-label', x.nome(i) + (x.giro ? `, girata di ${x.giro} gradi` : '')); x.spunta.setAttribute('aria-label', `Scegli ${x.nome(i).toLowerCase()}`); });
    comandi();
    cambia();
  }
  function sposta(d) {
    const v = voci;
    for (let k = 0; k < v.length; k++) { const i = d < 0 ? k : v.length - 1 - k, j = i + d; if (v[i].scelto && v[j] && !v[j].scelto) [v[i], v[j]] = [v[j], v[i]]; }
    mostra();
    scelti()[0].b.scrollIntoView({ block: 'nearest' });
  }
  function comandi() {
    const s = scelti(), n = s.length, attivo = document.activeElement?.closest('.fondo') && document.activeElement.getAttribute('aria-label');
    voci.forEach((v) => { v.spunta.setAttribute('aria-pressed', v.scelto); v.b.dataset.scelto = v.scelto ? 'si' : 'no'; });
    conta.textContent = n ? `${n} ${n === 1 ? `${uno} scelta` : `${tanti} scelte`}` : voci.length > 1 ? 'Tocca per vederla grande, tieni premuto per spostarla.' : 'Tocca per vederla grande.';
    inverti.hidden = n > 0 || voci.length < 3;
    fondo.replaceChildren(...(n ? [h('div.attrezzi', null,
      tasto('Sposta prima', 'freccia', () => sposta(-1), { spento: s.every((v, i) => voci[i] === v), misura: 22 }),
      tasto('Sposta dopo', 'destra', () => sposta(1), { spento: s.every((v, i) => voci[voci.length - n + i] === v), misura: 22 }),
      tasto('Gira', 'gira', () => { s.forEach(giraVoce); mostra(); }, { misura: 22 }),
      tasto('Togli', 'cestino', () => via(s), { spento: !svuotabile && n === voci.length, misura: 22 }),
      tasto('Lascia la scelta', 'x', () => { s.forEach((v) => { v.scelto = false; }); comandi(); }, { misura: 22 }))] : []), ...pulsanti(s, voci));
    if (attivo) fondo.querySelector(`[aria-label="${attivo}"]:not(:disabled)`)?.focus();
  }
  trascina(griglia, { voci: '.foglio:not(.nuovo)', fine: (da, a) => { voci.splice(a, 0, ...voci.splice(da, 1)); mostra(); } });

  return {
    nodo,
    get voci() { return voci; },
    aggiungi(v) { v.map(nuova).forEach((x) => { voci.push(x); }); mostra(); v.forEach((x) => guarda.observe(x.b)); },
    /** Rifà le anteprime, per esempio dopo aver cambiato l'aspetto. */
    ridipingi() { voci.forEach((v) => { v.volta++; guarda.unobserve(v.b); guarda.observe(v.b); }); },
    comandi,
    chiudi() { finito = true; guarda.disconnect(); viste.forEach((v) => { if (v.u) URL.revokeObjectURL(v.u); v.u = null; }); voci = []; },
  };
}
