// L'anteprima a schermo intero: pizzica o tocca due volte per ingrandire, scorri di lato per cambiare, giù per chiudere.
// L'immagine segue le dita, quindi qui la muove JavaScript; quando si lascia ci pensa una transizione CSS.
import { avviso, Detto, h, tasto } from './parti.js';

/**
 * `voci()`: l'elenco com'è adesso, ogni voce { nome(i), giro, u, grande() } dove `u` è la miniatura già pronta, se c'è, e
 * `grande()` dà l'immagine intera come Blob. `gira(voce)` e `togli(voce)` sono facoltativi; `chiuso` arriva alla fine.
 * Restituisce una funzione che porta su una voce, per quando l'elenco cambia da fuori.
 */
export function visore({ voci, i = 0, gira, togli, ultima = false, chiuso }) {
  let s = 1, x = 0, y = 0, fit = 1, volta = 0, u = null, tocco = 0;
  const dita = new Map();
  let presa = null;
  const img = h('img', { alt: '', draggable: 'false' }), campo = h('div.campoVisivo', null, img);
  const titolo = h('p', { role: 'status' }), conta = h('span');
  const prima = tasto('Precedente', 'freccia', () => vai(-1), { misura: 24 }), dopo = tasto('Successiva', 'destra', () => vai(1), { misura: 24 });
  const via = togli && tasto('Togli', 'cestino', () => { togli(voci()[i]); if (!voci().length) return d.close(); i = Math.min(i, voci().length - 1); mostra(); }, { misura: 24 });
  const d = h('dialog.visore', { 'aria-label': 'Anteprima' },
    h('header', null, tasto('Chiudi', 'x', () => d.close(), { misura: 26 }), titolo),
    campo,
    h('footer', null, prima, conta, dopo, h('span.molla'), gira && tasto('Gira', 'gira', () => { gira(voci()[i]); intera(); misura(true); }, { misura: 24 }), via));

  const muovi = (dolce) => { img.style.transition = dolce ? 'transform .22s cubic-bezier(.2, .8, .2, 1)' : 'none'; img.style.transform = `translate(${x}px, ${y}px) scale(${s}) rotate(${voci()[i]?.giro ?? 0}deg) scale(${fit})`; };
  const intera = () => { s = 1; x = y = 0; };
  let W = 0, H = 0;
  function misura(dolce) {
    const w = img.naturalWidth, a = img.naturalHeight, storto = (voci()[i]?.giro ?? 0) % 180 !== 0;
    if (!w || !W) return;
    // Il quadro è già grande quanto serve da dritto; di lato lo si riduce o ingrandisce con `fit`
    const k = Math.min(W / w, H / a);
    img.style.width = `${w * k}px`; img.style.height = `${a * k}px`;
    fit = storto ? Math.min(W / a, H / w) / k : 1;
    ferma(); muovi(dolce);
  }
  /** Non si può trascinare l'immagine fuori dalla vista. */
  function ferma() {
    const storto = (voci()[i]?.giro ?? 0) % 180 !== 0, l = parseFloat(img.style.width) * fit, a = parseFloat(img.style.height) * fit;
    const mx = Math.max(0, ((storto ? a : l) * s - W) / 2), my = Math.max(0, ((storto ? l : a) * s - H) / 2);
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
  }
  const guarda = new ResizeObserver(([e]) => { W = e.contentRect.width; H = e.contentRect.height; misura(); });

  async function mostra(verso = 0) {
    const v = voci()[i], n = ++volta, vecchia = u;
    u = null; intera(); fit = 1;
    titolo.textContent = v.nome(i);
    conta.textContent = `${i + 1} di ${voci().length}`;
    prima.disabled = i === 0; dopo.disabled = i === voci().length - 1;
    if (via) via.disabled = ultima && voci().length === 1;
    campo.setAttribute('aria-busy', 'true');
    const metti = async (src) => { const t = new Image(); t.src = src; await t.decode().catch(() => {}); if (n !== volta || !d.isConnected) return false; img.src = src; img.hidden = false; await img.decode().catch(() => {}); if (n === volta) misura(); return true; };
    img.hidden = !v.u;
    if (v.u && await metti(v.u) && verso && !matchMedia('(prefers-reduced-motion: reduce)').matches) campo.animate([{ opacity: 0, transform: `translateX(${verso * 60}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    try {
      const b = await v.grande();
      if (n !== volta || !d.isConnected) return;
      const nuova = URL.createObjectURL(b);
      if (await metti(nuova)) u = nuova; else URL.revokeObjectURL(nuova);
    } catch (e) { if (n === volta) avviso(e instanceof Detto ? e.message : 'Non riesco a mostrarla intera.', true); } finally {
      if (vecchia) URL.revokeObjectURL(vecchia);
      if (n === volta) campo.removeAttribute('aria-busy');
    }
  }
  function vai(verso) { if (!voci()[i + verso]) { intera(); return muovi(true); } i += verso; mostra(verso); }

  /** Ingrandisce tenendo fermo il punto sotto le dita. */
  function zoom(ns, cx, cy, da = { s, x, y, cx, cy }) {
    ns = Math.max(1, Math.min(6, ns));
    x = cx - (da.cx - da.x) / da.s * ns; y = cy - (da.cy - da.y) / da.s * ns; s = ns;
    ferma();
  }
  const centro = (e) => [e.clientX - r.left - W / 2, e.clientY - r.top - H / 2];
  let r = { left: 0, top: 0 };
  function inizia() {
    const v = [...dita.values()];
    if (v.length === 1) presa = { x, y, px: v[0][0], py: v[0][1], t: performance.now(), mosso: presa?.due };
    else { const [a, b] = v; presa = { due: true, s, x, y, d: Math.hypot(a[0] - b[0], a[1] - b[1]), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; }
  }
  campo.onpointerdown = (e) => {
    if (e.button || dita.size > 1) return;
    if (!dita.size) { const q = campo.getBoundingClientRect(); r = { left: q.left, top: q.top }; presa = null; }
    dita.set(e.pointerId, centro(e));
    try { campo.setPointerCapture(e.pointerId); } catch { /* il dito si è già alzato */ }
    inizia();
  };
  campo.onpointermove = (e) => {
    if (!dita.has(e.pointerId)) return;
    dita.set(e.pointerId, centro(e));
    const [a, b] = [...dita.values()];
    if (presa.due && b) zoom(presa.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, presa.d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, presa);
    else {
      const dx = a[0] - presa.px, dy = a[1] - presa.py;
      if (Math.hypot(dx, dy) > 8) presa.mosso = true;
      if (s > 1) { x = presa.x + dx; y = presa.y + dy; ferma(); } else if (Math.abs(dx) > Math.abs(dy)) { x = dx; y = 0; } else { x = 0; y = Math.max(0, dy); }
    }
    muovi();
  };
  campo.onpointerup = campo.onpointercancel = (e) => {
    if (!dita.delete(e.pointerId)) return;
    if (dita.size) return inizia();
    if (s <= 1.02 && !presa.due) {
      const svelto = performance.now() - presa.t < 250 ? 30 : 80;
      if (e.type === 'pointerup' && Math.abs(x) > svelto) return vai(x < 0 ? 1 : -1);
      if (e.type === 'pointerup' && y > svelto + 40) return d.close();
    }
    if (s <= 1.02) intera();
    if (!presa.mosso && !presa.due && e.type === 'pointerup') {
      const ora = performance.now();
      if (ora - tocco < 320) { tocco = 0; if (s > 1) intera(); else zoom(2.5, ...centro(e)); } else tocco = ora;
    }
    muovi(true);
  };
  campo.addEventListener('wheel', (e) => { e.preventDefault(); const q = campo.getBoundingClientRect(); r = { left: q.left, top: q.top }; zoom(s * Math.exp(-e.deltaY / 300), ...centro(e)); muovi(); }, { passive: false });
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') vai(-1); else if (e.key === 'ArrowRight') vai(1); });
  d.addEventListener('close', () => {
    volta++; guarda.disconnect();
    if (u) URL.revokeObjectURL(u);
    document.body.append(document.getElementById('avviso')); // era salito qui dentro per farsi vedere
    d.remove();
    chiuso?.(voci()[i]);
  });
  document.body.append(d);
  d.showModal();
  guarda.observe(campo);
  mostra();
  return (voce) => { i = Math.max(0, voci().indexOf(voce)); mostra(); };
}
