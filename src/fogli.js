// La griglia di fogli con le anteprime: si trascinano per l'ordine, si toccano per girarli o toglierli.
import { icona } from './icone.js';
import { avviso, h, tasto } from './parti.js';
import { trascina } from './trascina.js';

/**
 * Un foglio è { nome, giro, dipingi } dove `dipingi()` dà l'anteprima come Blob. `pulsanti(scelti, tutti)` dà i comandi
 * grandi in basso, `cambia()` avvisa a ogni modifica. `svuotabile`: si possono togliere tutti.
 */
export function fogli({ uno, tanti, fondo, pulsanti, aggiungi, svuotabile, tolti, tolto, cambia = () => {} }) {
  let voci = [], coda = Promise.resolve();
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
  const butta = (v) => { guarda.unobserve(v.b); if (v.u) URL.revokeObjectURL(v.u); v.u = null; };

  function nuova(v) {
    v.giro = 0; v.volta = 0; v.scelto = false;
    v.carta = h('span.carta'); v.num = h('span.num', { 'aria-hidden': 'true' });
    v.b = h('button.foglio', { type: 'button', 'aria-pressed': 'false', onclick: () => { v.scelto = !v.scelto; comandi(); } }, v.carta, v.num);
    return v;
  }
  function mostra() {
    // Solo se l'ordine è diverso: ricollocare un pezzo gli farebbe perdere il fuoco
    const v = [...voci.map((x) => x.b), piu].filter(Boolean);
    if (v.length !== griglia.children.length || v.some((x, i) => x !== griglia.children[i])) griglia.replaceChildren(...v);
    voci.forEach((x, i) => { x.num.textContent = i + 1; x.b.setAttribute('aria-label', x.nome(i) + (x.giro ? `, girata di ${x.giro} gradi` : '')); });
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
    voci.forEach((v) => v.b.setAttribute('aria-pressed', v.scelto));
    conta.textContent = n ? `${n} ${n === 1 ? `${uno} scelta` : `${tanti} scelte`}` : voci.length > 1 ? `Tieni premuto per spostare, tocca per girare o togliere.` : 'Tocca per girare o togliere.';
    inverti.hidden = n > 0 || voci.length < 3;
    fondo.replaceChildren(...(n ? [h('div.attrezzi', null,
      tasto('Sposta prima', 'freccia', () => sposta(-1), { spento: s.every((v, i) => voci[i] === v), misura: 22 }),
      tasto('Sposta dopo', 'destra', () => sposta(1), { spento: s.every((v, i) => voci[voci.length - n + i] === v), misura: 22 }),
      tasto('Gira', 'gira', () => { s.forEach((v) => { v.giro = (v.giro + 90) % 360; gira(v); }); mostra(); }, { misura: 22 }),
      tasto('Togli', 'cestino', () => { s.forEach(butta); voci = voci.filter((v) => !v.scelto); mostra(); avviso(n === 1 ? tolto : `${n} ${tolti}`); }, { spento: !svuotabile && n === voci.length, misura: 22 }),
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
    chiudi() { guarda.disconnect(); voci.forEach(butta); voci = []; },
  };
}
