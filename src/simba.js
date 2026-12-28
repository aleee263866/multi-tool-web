// Simba, disegnato dalla sua foto: ciuffi chiari in testa, orecchie albicocca, naso rosato.
const LUCE = '#f7e8d0', PELO = '#ecd5b3', OMBRA = '#dcbd93', ORECCHIO = '#cd9c69', RIGA = '#b98b5d', NASO = '#8d5a55', OCCHIO = '#2b2022';

/** Una macchia di pelo riccio: un'ovale fatta di ciuffi, lunghi in alto quanto dice `su`. */
function pelo(x, y, rx, ry, n, colore, { lungo = 0.13, su = 0, gira = 0 } = {}) {
  const passo = Math.PI * 2 / n, p = (a, k) => `${(x + Math.cos(a) * rx * k).toFixed(1)} ${(y + Math.sin(a) * ry * k).toFixed(1)}`;
  let d = `M${p(0, 1)}`;
  for (let i = 0; i < n; i++) {
    const a = i * passo, alto = Math.max(0, -Math.sin(a + passo / 2)) ** 2, l = 1 + (lungo + su * alto) * (0.72 + 0.28 * Math.sin(i * 2.7));
    d += `Q${p(a + passo * 0.12, l)} ${p(a + passo * 0.72, l * 1.03)}Q${p(a + passo * 0.68, 1.02)} ${p(a + passo, 1)}`;
  }
  return `<path fill="${colore}" d="${d}Z"${gira ? ` transform="rotate(${gira} ${x} ${y})"` : ''}/>`;
}
const ricci = (punti, colore = OMBRA, w = 2.2) => `<path fill="none" stroke="${colore}" stroke-width="${w}" stroke-linecap="round" d="${punti.map(([x, y, r = 6]) => `M${x - r} ${y}q${r * 0.2} ${r} ${r} ${r * 0.9}t${r * 0.8} ${-r}`).join('')}"/>`;
const occhio = (x, y, r = 7) => `<g class="occhio"><circle cx="${x}" cy="${y}" r="${r}" fill="${OCCHIO}"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff"/></g>`;

/** Seduto, di fronte, con la testa piegata come nella foto. */
export const seduto = () => `<svg viewBox="0 0 300 372" aria-hidden="true">
<g class="coda">${pelo(66, 292, 38, 17, 11, ORECCHIO, { lungo: 0.24, gira: 24 })}</g>
${pelo(150, 278, 76, 78, 24, PELO)}${pelo(150, 262, 56, 58, 19, LUCE, { lungo: 0.1 })}
${ricci([[118, 236], [150, 250, 7], [182, 236], [130, 272, 7], [168, 276], [102, 262], [198, 264], [150, 298, 7], [112, 296], [190, 298]])}
${pelo(118, 322, 25, 42, 15, PELO)}${pelo(182, 322, 25, 42, 15, PELO)}
${ricci([[118, 316], [182, 316], [112, 336], [188, 336], [120, 354, 5], [180, 354, 5]])}
<g class="testa">
${pelo(150, 128, 88, 76, 27, PELO, { lungo: 0.1, su: 0.24 })}
<g class="orecchio">${pelo(66, 152, 25, 56, 17, ORECCHIO, { gira: 9 })}${ricci([[62, 136, 5], [66, 160, 5], [60, 182, 5]], RIGA)}</g>
<g class="orecchio due">${pelo(234, 152, 25, 56, 17, ORECCHIO, { gira: -9 })}${ricci([[238, 136, 5], [234, 160, 5], [240, 182, 5]], RIGA)}</g>
${pelo(150, 100, 70, 50, 23, LUCE, { lungo: 0.12, su: 0.4 })}
${pelo(150, 180, 58, 40, 21, LUCE, { lungo: 0.12 })}
${ricci([[112, 88], [138, 74, 7], [166, 82, 7], [190, 94], [126, 104], [174, 108], [150, 98, 5]])}
${ricci([[112, 184, 5], [188, 184, 5], [122, 202, 5], [178, 202, 5]])}
${occhio(113, 138, 9)}${occhio(187, 138, 9)}
<path class="lingua" fill="#e58a90" d="M137 194h26v15a13 13 0 0 1-26 0z"/>
<path fill="none" stroke="${RIGA}" stroke-width="3.4" stroke-linecap="round" d="M150 178v9q-4 11-20 8M150 187q4 11 20 8"/>
<path fill="${NASO}" d="M130 166q0-12 20-12t20 12q0 8-9 12t-11 5q-2 0-11-5t-9-12z"/><ellipse cx="143" cy="160" rx="6" ry="2.6" fill="#fff" opacity=".35"/>
</g></svg>`;

const zampa = (classe, x, c) => `<g class="zampa ${classe}">${pelo(x, 116, 11.5, 25, 11, c, { lungo: 0.17 })}</g>`;
/** Di corsa verso destra. La bocca sta in BOCCA, ed è lì che tiene quello che morde. */
export const BOCCA = [186, 79], LATI = [210, 150];
export const corre = () => `<svg viewBox="0 0 ${LATI.join(' ')}" aria-hidden="true">
${zampa('b', 66, OMBRA)}${zampa('a', 128, OMBRA)}
<g class="coda">${pelo(30, 58, 25, 11, 11, ORECCHIO, { lungo: 0.26, gira: 48 })}</g>
${pelo(94, 86, 58, 32, 23, PELO)}${pelo(98, 80, 46, 22, 18, LUCE, { lungo: 0.1 })}
${ricci([[66, 80], [88, 72], [110, 82], [80, 94], [100, 98]])}
${zampa('a', 52, PELO)}${zampa('b', 114, PELO)}
<g class="testa">
${pelo(150, 54, 34, 31, 19, PELO, { lungo: 0.12, su: 0.3 })}
<path fill="#7a3f41" d="M168 74l24 2-14 14q-9 2-13-6z"/>
${pelo(166, 85, 15, 7, 11, PELO)}
${pelo(174, 66, 21, 14, 15, LUCE, { lungo: 0.14 })}
${pelo(152, 38, 28, 20, 16, LUCE, { lungo: 0.14, su: 0.45 })}
<g class="orecchio">${pelo(130, 64, 13, 28, 14, ORECCHIO, { gira: 14 })}${ricci([[130, 56, 4], [128, 72, 4]], RIGA)}</g>
${ricci([[144, 34, 5], [160, 38, 5], [168, 70, 4]])}
${occhio(165, 49, 5.5)}
<path fill="${NASO}" d="M184 58q1-7 9-6 7 1 6 7-2 7-8 7-7-1-7-8z"/>
</g></svg>`;

export const impronta = '<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="currentColor"><ellipse cx="16" cy="21" rx="7" ry="6"/><ellipse cx="6.500" cy="14" rx="2.800" ry="3.800"/><ellipse cx="12.500" cy="8" rx="2.800" ry="4"/><ellipse cx="19.500" cy="8" rx="2.800" ry="4"/><ellipse cx="25.500" cy="14" rx="2.800" ry="3.800"/></g></svg>'.replaceAll('00"', '"');
