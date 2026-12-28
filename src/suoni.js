// Dall'audio ai numeri che il modello capisce, e dai suoi numeri alle parole. Solo conti: niente rete e niente pagina.
export const HZ = 16000;
const PASSO = 160, FINESTRA = 400, N = 512, BANDE = 80;

// Le stesse misure con cui il modello NeMo è stato addestrato: finestra di Hann, scala mel di Slaney, logaritmo
const hann = Float32Array.from({ length: FINESTRA }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FINESTRA - 1)));
const inMel = (f) => (f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27));
const inHz = (m) => (m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27));
const filtri = (() => {
  const p = Array.from({ length: BANDE + 2 }, (_, i) => inHz(inMel(HZ / 2) * i / (BANDE + 1)));
  return Array.from({ length: BANDE }, (_, b) => {
    const [a, c, z] = [p[b], p[b + 1], p[b + 2]], da = Math.ceil(a * N / HZ), pesi = [];
    for (let k = da; k * HZ / N < z; k++) { const f = k * HZ / N; pesi.push(Math.max(0, Math.min((f - a) / (c - a), (z - f) / (z - c))) * 2 / (z - a)); }
    return { da, pesi: Float32Array.from(pesi) };
  });
})();

const giri = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 1, k = i; b < N; b <<= 1, k >>= 1) r = (r << 1) | (k & 1); return r; });
const cos = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sen = Float32Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = giri[i]; if (j > i) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let m = 1; m < N; m <<= 1) {
    const s = N / (2 * m);
    for (let i = 0; i < N; i += 2 * m) for (let k = 0; k < m; k++) {
      const a = i + k, b = a + m, c = cos[k * s], d = sen[k * s], x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}

/** Lo spettro in 80 bande, una riga per banda, ogni banda riportata a media 0 e ampiezza 1. */
export function spettro(audio) {
  const t = Math.floor(audio.length / PASSO) + 1, v = new Float32Array(BANDE * t), re = new Float32Array(N), im = new Float32Array(N), forza = new Float32Array(N / 2 + 1);
  for (let q = 0; q < t; q++) {
    re.fill(0); im.fill(0);
    const da = q * PASSO - FINESTRA / 2;
    for (let i = 0; i < FINESTRA; i++) { const k = da + i; if (k >= 0 && k < audio.length) re[i] = (audio[k] - (k ? 0.97 * audio[k - 1] : 0)) * hann[i]; }
    fft(re, im);
    for (let k = 0; k <= N / 2; k++) forza[k] = re[k] * re[k] + im[k] * im[k];
    for (let b = 0; b < BANDE; b++) { const { da: d, pesi } = filtri[b]; let s = 0; for (let k = 0; k < pesi.length; k++) s += forza[d + k] * pesi[k]; v[b * t + q] = Math.log(s + 2 ** -24); }
  }
  for (let b = 0; b < BANDE; b++) {
    const r = v.subarray(b * t, (b + 1) * t);
    let m = 0, d = 0;
    for (const x of r) m += x;
    m /= t;
    for (const x of r) d += (x - m) ** 2;
    d = Math.sqrt(d / Math.max(1, t - 1)) + 1e-5;
    for (let i = 0; i < t; i++) r[i] = (r[i] - m) / d;
  }
  return { dati: v, bande: BANDE, quadri: t };
}

/** Dove tagliare un pezzo lungo: nel punto più silenzioso tra `min` e `max` secondi. Restituisce i campioni. */
export function taglio(audio, min, max) {
  if (audio.length <= max * HZ) return audio.length;
  const largo = HZ * 0.3, passo = HZ * 0.05;
  let dove = max * HZ, meno = Infinity;
  for (let a = min * HZ; a + largo <= max * HZ; a += passo) {
    let s = 0;
    for (let i = 0; i < largo; i += 4) s += audio[a + i] ** 2;
    if (s < meno) { meno = s; dove = a + largo / 2; }
  }
  return Math.round(dove);
}

/** Le parole [{ da, testo }], in secondi, dai segni [{ t, id }] sentiti a ogni istante. */
export function parole(segni, vocaboli, uno) {
  const v = [];
  for (const { t, id } of segni) {
    const s = vocaboli[id];
    if (s === '<unk>') continue;
    if (s.startsWith('▁') || !v.length) v.push({ da: t * uno, testo: s.replace('▁', '') }); else v.at(-1).testo += s;
  }
  return v.filter((p) => p.testo);
}

/** Porta l'audio a 16000 campioni al secondo, un pezzo alla volta: tiene da parte il poco che serve al pezzo dopo. */
export function ricampiona(hz) {
  const k = hz / HZ, largo = Math.ceil(16 * Math.max(1, k)), taglia = Math.min(1, 1 / k);
  // I pesi si calcolano una volta per 64 posizioni tra un campione e l'altro
  const pesi = Array.from({ length: 64 }, (_, f) => {
    const v = Float32Array.from({ length: 2 * largo }, (_, i) => { const x = i - largo + 1 - f / 64, y = Math.PI * x * taglia; return (Math.abs(x) >= largo ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * x / largo)) * (x === 0 ? 1 : Math.sin(y) / y); });
    const s = v.reduce((a, b) => a + b, 0);
    return v.map((x) => x / s);
  });
  let resto = new Float32Array(largo), dove = largo; // `dove`: prossimo punto da calcolare, contato dall'inizio di `resto`
  return (nuovo) => {
    if (hz === HZ) return nuovo;
    const a = new Float32Array(resto.length + nuovo.length);
    a.set(resto); a.set(nuovo, resto.length);
    const n = Math.max(0, Math.ceil((a.length - largo - dove) / k)), v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = dove + i * k, q = Math.floor(p), w = pesi[Math.min(63, Math.round((p - q) * 64))], da = q - largo + 1;
      let s = 0;
      for (let j = 0; j < w.length; j++) s += a[da + j] * w[j];
      v[i] = s;
    }
    dove += n * k;
    const via = Math.max(0, Math.floor(dove) - largo);
    resto = a.slice(via); dove -= via;
    return v;
  };
}

/** Accumula l'audio e lo restituisce a pezzi da ascoltare, [{ da: secondi, audio }], tagliati nei silenzi. */
export function affetta(min = 12, max = 22) {
  let posto = new Float32Array(2 * max * HZ), n = 0, da = 0;
  return (nuovo, fine) => {
    // Il posto si riusa: arrivano pezzetti da pochi millesimi di secondo, e ricopiare tutto ogni volta sarebbe lento
    if (n + nuovo.length > posto.length) { const p = new Float32Array(2 * (n + nuovo.length)); p.set(posto.subarray(0, n)); posto = p; }
    posto.set(nuovo, n); n += nuovo.length;
    const pezzi = [];
    while (n > max * HZ || (fine && n)) {
      const qui = taglio(posto.subarray(0, n), min, max);
      pezzi.push({ da: da / HZ, audio: posto.slice(0, qui) });
      posto.copyWithin(0, qui, n); n -= qui; da += qui;
    }
    return pezzi;
  };
}
