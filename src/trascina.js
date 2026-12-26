// Riordinare trascinando, uguale per griglie ed elenchi. Il dito sposta in tempo reale, quindi qui serve JavaScript;
// gli altri pezzi scivolano al loro posto con un'animazione che si può interrompere.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * `voci`: selettore dei pezzi spostabili dentro `posto`. `maniglia`: se c'è, si trascina subito da lì; altrimenti si tiene
 * premuto (col mouse basta muoversi), così lo scorrimento della pagina resta libero. `fine(daDove, aDove)` alla posa.
 */
export function trascina(posto, { voci, maniglia, fine }) {
  let p = null; // la presa in corso
  const pezzi = () => [...posto.querySelectorAll(`:scope > ${voci}`)];

  posto.addEventListener('pointerdown', (e) => {
    const el = e.target.closest(voci);
    if (p || e.button !== 0 || !e.isPrimary || !el || el.parentNode !== posto || (maniglia && !e.target.closest(maniglia)) || pezzi().length < 2) return;
    p = { el, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, su: false };
    addEventListener('pointermove', muovi);
    addEventListener('pointerup', lascia);
    addEventListener('pointercancel', lascia);
    if (!maniglia && e.pointerType !== 'mouse') p.attesa = setTimeout(alza, 230);
  });
  // Con il pezzo in mano la pagina non deve scorrere: iOS lo decide al primo movimento, perciò l'ascolto c'è da subito
  posto.addEventListener('touchmove', (e) => { if (p?.su || (p && maniglia)) e.preventDefault(); }, { passive: false });
  posto.addEventListener('contextmenu', (e) => { if (p) e.preventDefault(); });
  posto.addEventListener('dragstart', (e) => e.preventDefault());

  function alza() {
    clearTimeout(p.attesa);
    p.su = true;
    p.da = p.a = pezzi().indexOf(p.el);
    p.scroll = scrollY; p.sx = p.x; p.sy = p.y;
    p.bx = p.el.offsetLeft; p.by = p.el.offsetTop;
    misura();
    p.el.dataset.inMano = 'si';
    segui();
    p.giro = requestAnimationFrame(bordi);
  }
  // offsetLeft e offsetTop non risentono delle animazioni in corso; si rileggono solo quando l'ordine cambia
  function misura() { p.box = pezzi().map((e) => ({ e, x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })); }
  function muovi(e) {
    if (e.pointerId !== p?.id) return;
    p.x = e.clientX; p.y = e.clientY;
    if (p.su) return segui();
    const d = Math.hypot(p.x - p.x0, p.y - p.y0);
    if (maniglia ? d > 3 : e.pointerType === 'mouse' && d > 5) alza();
    else if (!maniglia && d > 9) molla(); // sta scorrendo la pagina
  }
  /** Vicino ai bordi la pagina scorre da sola, anche col dito fermo. Il resto non aspetta i fotogrammi: Safari può rallentarli. */
  function bordi() {
    const alto = 90, basso = innerHeight - 170, v = p.y < alto ? p.y - alto : p.y > basso ? p.y - basso : 0;
    if (v) { scrollBy(0, Math.max(-14, Math.min(14, v / 5))); segui(); }
    p.giro = requestAnimationFrame(bordi);
  }
  function segui() {
    const dx = p.x - p.sx, dy = p.y - p.sy + scrollY - p.scroll, me = p.box[p.a];
    const cx = p.bx + dx + me.w / 2, cy = p.by + dy + me.h / 2;
    const n = p.box.findIndex((b) => cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h);
    if (n >= 0 && n !== p.a) porta(n);
    const { x, y } = p.box[p.a];
    p.el.style.transform = `translate(${p.bx + dx - x}px, ${p.by + dy - y}px) scale(1.05)`;
  }
  function porta(n) {
    const altri = p.box.slice(Math.min(n, p.a), Math.max(n, p.a) + 1).map((b) => b.e).filter((e) => e !== p.el);
    const prima = altri.map((e) => e.getBoundingClientRect());
    // Il pezzo in mano non si stacca mai dalla pagina, altrimenti iOS perde il dito: si spostano gli altri attorno
    if (n > p.a) p.el.before(...altri); else p.el.after(...altri);
    p.a = n;
    misura();
    if (!calmo()) altri.forEach((e, i) => {
      e.getAnimations().forEach((a) => a.id === 'scivola' && a.cancel());
      const r = e.getBoundingClientRect();
      e.animate([{ transform: `translate(${prima[i].left - r.left}px, ${prima[i].top - r.top}px)` }, { transform: 'none' }], { id: 'scivola', duration: 200, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    });
  }
  function molla() {
    clearTimeout(p.attesa);
    cancelAnimationFrame(p.giro);
    removeEventListener('pointermove', muovi);
    removeEventListener('pointerup', lascia);
    removeEventListener('pointercancel', lascia);
    p = null;
  }
  function lascia(e) {
    if (e.pointerId !== p?.id) return;
    const { su, el, da, a } = p;
    molla();
    if (!su) return;
    const t = el.style.transform;
    el.style.transform = '';
    delete el.dataset.inMano;
    if (!calmo()) el.animate([{ transform: t, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 200, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    // Il tocco che finisce qui era un trascinamento, non una scelta
    const zitto = (c) => { c.stopPropagation(); c.preventDefault(); };
    posto.addEventListener('click', zitto, { capture: true, once: true });
    setTimeout(() => posto.removeEventListener('click', zitto, { capture: true }), 60);
    if (a !== da) fine(da, a);
  }
}
