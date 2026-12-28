// Sette tocchi sul logo e arriva Simba: morde la home, se ne porta via i pezzi e rimette a posto quando lo accarezzi.
// I pezzi sono i pulsanti veri, solo spostati: chiudendo tornano dov'erano, e l'app sotto non cambia mai.
import { h } from './parti.js';

const FOTO = ['seduto', 'felice', 'fermo', 'corsa'], LATO = 323 / 440, BOCCA = [0.91, 0.52];
const ORMA = '<svg viewBox="0 0 32 32" width="22" height="22"><g fill="currentColor"><ellipse cx="16" cy="21" rx="7" ry="6"/><ellipse cx="6.5" cy="14" rx="2.8" ry="3.8"/><ellipse cx="12.5" cy="8" rx="2.8" ry="4"/><ellipse cx="19.5" cy="8" rx="2.8" ry="4"/><ellipse cx="25.5" cy="14" rx="2.8" ry="3.8"/></g></svg>';
const CUORE = '<svg viewBox="0 0 24 24" width="30" height="30"><path fill="currentColor" d="M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.5-10 13z"/></svg>';
const disegno = (classe, svg) => { const n = h('i.' + classe); n.innerHTML = svg; return n; };
const caso = (a, b) => a + Math.random() * (b - a);
const morbido = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
const PROPRI = ['transform', 'transform-origin', 'mask', '-webkit-mask', 'visibility'];

let aperta = false;
export async function sorpresa(schermo) {
  if (aperta) return;
  aperta = true;
  try {
    const foto = Object.fromEntries(FOTO.map((n) => [n, h('img', { src: `simba/${n}.webp`, alt: '', draggable: 'false' })]));
    await Promise.all(Object.values(foto).map((i) => i.decode()));
    if (schermo.isConnected && !document.querySelector('dialog[open]')) await scena(schermo, foto);
  } finally { aperta = false; }
}

function scena(schermo, foto) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cane = h('div.cane', null, foto.fermo, foto.corsa), palco = h('dialog.simba', { 'aria-label': 'Simba' }, cane);
  document.body.append(palco);
  palco.showModal();
  scrollTo({ top: 0, behavior: 'instant' });
  const W = innerWidth, H = innerHeight, L = Math.min(230, W * 0.5), toccati = new Set();
  cane.style.inlineSize = L + 'px';
  let vivo = true;

  /** Un movimento: `passo` riceve da 0 a 1. Se la scena si chiude, si ferma lì. */
  const muovi = (ms, passo) => new Promise((ok) => {
    const via = performance.now();
    const f = (t) => { if (!vivo) return; const k = Math.min(1, Math.max(0, (t - via) / ms)); passo(k); if (k < 1) requestAnimationFrame(f); else ok(); };
    requestAnimationFrame(f);
  });
  const metti = (e, x, y, giro = 0, scala = 1) => { toccati.add(e); e.style.transform = `translate(${x}px, ${y}px) rotate(${giro}deg) scale(${scala})`; };

  // Simba si guida dalla bocca: x e y sono il punto che morde, verso è 1 se guarda a destra
  const s = { x: W + L * 1.2, y: H * 0.4, verso: -1, giro: 0, strada: 0, orma: 0 };
  const posa = (corre) => {
    foto.corsa.hidden = !corre; foto.fermo.hidden = corre;
    cane.style.transform = `translate(${s.x - L * BOCCA[0]}px, ${s.y - L * LATO * BOCCA[1]}px) scaleX(${s.verso}) rotate(${s.giro}deg)`;
  };
  posa(true);
  async function vai(x, y, preso) {
    const da = { x: s.x, y: s.y }, d = Math.hypot(x - da.x, y - da.y);
    if (Math.abs(x - da.x) > 2) s.verso = x > da.x ? 1 : -1;
    s.giro = 0;
    await muovi(Math.max(160, d / 0.95), (k) => {
      const nx = da.x + (x - da.x) * k, su = Math.abs(Math.sin((s.strada + d * k) / 38));
      s.x = nx; s.y = da.y + (y - da.y) * morbido(k) - su * 12;
      posa(Math.floor((s.strada + d * k) / 60) % 2 === 0);
      preso?.();
      if (s.strada + d * k > s.orma && nx > 0 && nx < W) {
        s.orma = s.strada + d * k + 62;
        const o = disegno('orma', ORMA);
        o.style.transform = `translate(${nx - s.verso * L * 0.5}px, ${da.y + (y - da.y) * k + L * 0.36}px) rotate(${s.verso * 90 + caso(-15, 15)}deg)`;
        palco.prepend(o);
      }
    });
    s.strada += d; s.y = y;
  }
  function briciole(x, y, quante = 9) {
    for (let i = 0; i < quante; i++) {
      const b = h('i.briciola'), a = caso(0, 6.3), r = caso(30, 90);
      b.style.cssText = `inline-size:${caso(5, 12)}px;block-size:${caso(5, 12)}px;left:${x}px;top:${y}px`;
      palco.append(b);
      b.animate([{ transform: 'none' }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r - 25}px) rotate(200deg)`, offset: 0.4 }, { transform: `translate(${Math.cos(a) * r * 1.3}px, ${caso(120, 220)}px) rotate(500deg)`, opacity: 0 }], { duration: caso(500, 900), easing: 'ease-out' }).finished.then(() => b.remove(), () => {});
    }
  }
  /** Tre morsi veri: buchi tondi nel bordo, dal lato indicato. */
  function morso(e, verso) {
    const r = e.getBoundingClientRect(), x = verso < 0 ? r.width : 0, y = r.height * caso(0.45, 0.7), g = Math.min(20, r.height * 0.26);
    const m = [[x, y - g], [x + verso * g * 0.5, y], [x, y + g]].map(([a, b]) => `radial-gradient(circle ${g}px at ${a}px ${b}px, #0000 96%, #000)`).join(',');
    toccati.add(e);
    for (const p of ['-webkit-mask', 'mask']) e.style.setProperty(p, m);
    e.style.setProperty('-webkit-mask-composite', 'source-in'); e.style.setProperty('mask-composite', 'intersect');
  }
  const visibile = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top > -5 && r.top + r.height / 2 < H; };
  const dentro = (sel) => [...schermo.querySelectorAll(sel)].filter(visibile);

  const tessere = dentro('.mattonella'), bottino = [];
  for (const [i, e] of tessere.entries()) if (i % 5 === 0 || i % 5 === 3) bottino.push(e);
  bottino.splice(4);
  const pulsante = dentro('.riquadro .b')[0];
  if (pulsante) bottino.splice(1, 0, pulsante);
  const restano = [...dentro('h1, h2, .riquadro, .marchio b, .marchio .tasto, .invito'), ...tessere].filter((e) => !bottino.includes(e));

  /** Quello che resta finisce storto; qualcuno appeso per un angolo, qualcuno morsicato. */
  function scombina(e, i, ms = 420) {
    const largo = e.offsetWidth > W * 0.6, giro = (i % 2 ? 1 : -1) * (e.matches('h1') ? caso(5, 7) : largo ? caso(2.5, 5) : caso(8, 22)), giu = caso(6, largo ? 14 : 30);
    e.style.transformOrigin = i % 2 ? '0 0' : '100% 0';
    if (e.matches('.riquadro, .invito') || (i % 2 === 0 && e.matches('.mattonella'))) morso(e, i % 2 ? -1 : 1);
    if (calmo) return metti(e, 0, giu, giro);
    muovi(ms, (k) => { const o = 1 - Math.exp(-5 * k) * Math.cos(11 * k) * (1 - k); metti(e, 0, giu * o, giro * o); });
  }

  async function strappa(e, n) {
    const r = e.getBoundingClientRect(), verso = n % 2 ? 1 : -1; // da che parte guarda mentre morde
    const px = verso < 0 ? r.right - 8 : r.left + 8, py = r.top + r.height * 0.5;
    if ((s.x < W / 2) !== (verso > 0)) { s.x = verso > 0 ? -L * 1.2 : W + L * 1.2; }
    if (n) s.y = py;
    await vai(px, py);
    e.style.transformOrigin = `${px - r.left}px ${py - r.top}px`;
    await muovi(620 - n * 60, (k) => {
      const t = Math.sin(k * Math.PI * 6), tira = -verso * 12 * k;
      s.giro = t * 9; s.x = px + tira + t * 3; posa(false);
      metti(e, tira + t * 3, 0, t * 5);
    });
    briciole(px, py);
    morso(e, verso);
    if (navigator.vibrate) navigator.vibrate(20);
    // Si gira e scappa da dove è venuto, con il pezzo in bocca; passando scombina i vicini
    const vicini = restano.splice(0, Math.ceil(restano.length / Math.max(1, bottino.length - n)));
    vicini.forEach((v, i) => scombina(v, i + n));
    await vai(verso < 0 ? W + L * 1.3 : -L * 1.3, py - 20, () => metti(e, s.x - px, s.y - py, s.verso * (12 + Math.sin(s.x / 22) * 9), 0.85));
    e.style.visibility = 'hidden';
  }

  let coccole = 0, finito;
  const fine = new Promise((ok) => { finito = ok; });
  const siede = () => {
    const testo = h('p', { role: 'status' }, 'Simba ha distrutto l\'app. Accarezzalo!');
    const b = h('button.accarezza', { type: 'button', 'aria-label': 'Accarezza Simba' }, foto.seduto, foto.felice);
    foto.felice.hidden = true;
    let torna, ultimo, corsa = 0;
    const carezza = (x, y) => {
      if (coccole >= 4) return;
      coccole++;
      foto.felice.hidden = false; foto.seduto.hidden = true;
      clearTimeout(torna);
      if (!calmo) b.animate([{ transform: 'none' }, { transform: 'rotate(-4deg) scale(1.04, .97)' }, { transform: 'rotate(4deg) scale(.98, 1.03)' }, { transform: 'none' }], { duration: 380, easing: 'ease-in-out' });
      const c = disegno('cuore', CUORE);
      c.style.left = x + 'px'; c.style.top = y + 'px';
      c.style.setProperty('--dx', caso(-40, 40) + 'px');
      palco.append(c);
      setTimeout(() => c.remove(), 1000);
      if (coccole === 4) { testo.textContent = 'Bravo Simba. Tutto a posto!'; aPosto(b); } else torna = setTimeout(() => { if (coccole < 4) { foto.felice.hidden = true; foto.seduto.hidden = false; } }, 900);
    };
    // Vale il dito che va avanti e indietro, e vale anche il tocco semplice
    b.onpointermove = (e) => { if (ultimo) corsa += Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y); ultimo = { x: e.clientX, y: e.clientY }; if (corsa > 110) { corsa = 0; carezza(e.clientX, e.clientY); } };
    b.onpointerleave = () => { ultimo = null; };
    b.onclick = (e) => { const r = b.getBoundingClientRect(); carezza(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height * 0.3); };
    palco.append(h('div.seduta', null, testo, b));
    cane.hidden = true;
  };
  async function aPosto(b) {
    await muovi(calmo ? 700 : 650, () => {});
    palco.querySelectorAll('.orma').forEach((o) => { o.style.opacity = 0; });
    if (!calmo) {
      await Promise.all([...toccati].map((e, i) => {
        const da = getComputedStyle(e).transform;
        for (const p of PROPRI) if (p !== 'transform-origin') e.style.removeProperty(p);
        return e.animate([{ transform: da }, { transform: 'none' }], { duration: 620, delay: i * 35, easing: 'cubic-bezier(.3, 1.45, .5, 1)', fill: 'backwards' }).finished.catch(() => {});
      }));
      await muovi(500, () => {});
      await b.parentNode.animate([{ transform: 'none' }, { transform: 'translateY(110%)' }], { duration: 320, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'forwards' }).finished.catch(() => {});
    } else { pulisci(); await muovi(900, () => {}); }
    palco.close();
  }
  const pulisci = () => { for (const e of toccati) for (const p of [...PROPRI, 'mask-composite', '-webkit-mask-composite']) e.style.removeProperty(p); };
  // Esc, il gesto Indietro o un'altra schermata: si chiude subito e tutto è già a posto
  palco.addEventListener('close', () => { vivo = false; toccati.forEach((e) => e.getAnimations().forEach((a) => a.cancel())); pulisci(); palco.remove(); finito(); });

  (async () => {
    if (calmo) { for (const e of bottino) { toccati.add(e); e.style.visibility = 'hidden'; } restano.forEach((e, i) => scombina(e, i)); return siede(); }
    for (const [n, e] of bottino.entries()) await strappa(e, n);
    restano.splice(0).forEach((e, i) => scombina(e, i));
    await muovi(350, () => {});
    siede();
  })();
  return fine;
}
