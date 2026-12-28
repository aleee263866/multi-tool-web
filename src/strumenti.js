// Gli strumenti: cosa accettano, che scelte hanno e cosa fanno.
import { icona } from './icone.js';
import { Detto, avviso, bottone, campo, h, scelta, tasto } from './parti.js';
import { fogli } from './fogli.js';
import { trascrivi } from './parlato.js';
import { chiediAppunti, youtube } from './youtube.js';
import { grande, paginaGrande } from './guarda.js';
import { apriImmagine, condividi, copia, eImmagine, ePdf, inBlob, libera, peso, quanti, scansiona, scegli, suTela, tela, tronco } from './file.js';
import { bozze, lavora, porta, prendi, risultato, strumento, testata } from './schermate.js';

const PDF = 'application/pdf,.pdf', IMG = 'image/*';
const pdf = () => import('./pdf.js'), lettore = () => import('./lettore.js'), ocr = () => import('./ocr.js');
const oggi = () => new Date().toLocaleDateString('sv-SE'); // 2026-12-26, comodo da mettere in ordine

/** La zona tratteggiata da cui si parte. */
const invito = (ico, testo, sotto, onclick) => h('button.scegli', { type: 'button', onclick }, h('span.tondo', null, icona(ico, 26)), h('b', null, testo), h('small', null, sotto));

function fotoPdf() {
  const NOTE = { scan: 'Schiarisce il foglio e toglie le ombre.', foto: 'Lascia i colori come sono.' };
  const prima = bozze.get('foto-pdf');
  let scan = prima?.scan ?? 'foto', foglio = prima?.foglio ?? 'a4';
  const nota = h('p.nota', { role: 'status' }, NOTE[scan]), fondo = h('div.fondo', { hidden: true });
  const vuoto = invito('foto', 'Scegli o scatta le foto', 'Resta tutto sul tuo telefono', altre);
  const g = fogli({
    uno: 'foto', tanti: 'foto', tolto: 'Foto tolta', tolti: 'foto tolte', fondo, svuotabile: true, aggiungi: altre, cambia: vedi,
    pulsanti: (s) => (s.length ? [] : [bottone('Crea il PDF', 'foto', crea, { principale: true })]),
  });
  const aspetto = scelta('Aspetto', [['foto', 'Originale'], ['scan', 'Scansione']], scan, (v) => { scan = v; nota.textContent = NOTE[v]; g.ridipingi(); ricorda(); });
  const pagina = scelta('Pagina', [['a4', 'A4'], ['foto', 'Come la foto']], foglio, (v) => { foglio = v; ricorda(); });
  const corpo = h('div.corpo', null, vuoto, g.nodo, h('div.opzioni', null, h('div', null, aspetto, nota), pagina)), main = h('main.schermo', null, testata('Foto in PDF', 'Appunti e fogli in un PDF solo'), corpo, fondo);
  main.chiudi = g.chiudi;

  function vedi() { const n = g.voci.length; vuoto.hidden = n > 0; g.nodo.hidden = corpo.lastChild.hidden = fondo.hidden = !n; ricorda(); }
  /** Uscendo per sbaglio le foto non si perdono: si ritrovano finché l'app resta aperta. */
  function ricorda() { const foto = g.voci.map((x) => ({ file: x.file, giro: x.giro })); if (foto.length) bozze.set('foto-pdf', { foto, scan, foglio }); else bozze.delete('foto-pdf'); }
  async function altre() { metti(await scegli(IMG, true)); }
  function metti(f) {
    const buone = f.filter(eImmagine);
    if (buone.length < f.length) avviso('Qui vanno solo le foto: gli altri file li ho lasciati fuori.', true);
    mettiVoci(buone.map((file) => ({ file })));
  }
  const ritocco = () => (scan === 'scan' ? scansiona : undefined);
  const mettiVoci = (v) => g.aggiungi(v.map(({ file, giro }) => ({ file, giro, nome: (i) => `Foto ${i + 1}`, dipingi: () => anteprima(file), grande: () => grande(file, ritocco()) })));
  /** Il foglio come verrà nel PDF, in piccolo. */
  async function anteprima(f) {
    const i = await apriImmagine(f), [c, x] = suTela(i, 480);
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    ritocco()?.(c, x);
    const b = await inBlob(c, 'image/jpeg', 0.8);
    libera(c);
    return b;
  }
  async function crea() {
    const v = g.voci.map((x) => ({ file: x.file, giro: x.giro }));
    corpo.inert = true;
    const r = await lavora(fondo, async (l) => { const p = await pdf(); return p.nuovo(await p.daFoto(v, { scan: scan === 'scan', intera: foglio === 'foto' }, l), `Appunti ${oggi()}.pdf`); });
    corpo.inert = false;
    if (r && main.isConnected) { g.chiudi(); bozze.delete('foto-pdf'); risultato(main, 'Foto in PDF', { file: [r], nota: quanti(v.length, 'pagina', 'pagine') }, () => porta([], 'foto-pdf')); }
  }
  if (prima) mettiVoci(prima.foto);
  const portate = prendi();
  if (portate.length) metti(portate); else if (prima) avviso('Ho ritrovato le tue foto');
  vedi();
  return main;
}

const unisci = () => strumento({
  titolo: 'Unisci', sotto: 'PDF e foto, nell\'ordine che vuoi', accetta: `${PDF},${IMG}`, va: (f) => ePdf(f) || eImmagine(f), ordina: true, ico: 'pila', invito: 'Scegli PDF e foto', azione: 'Unisci',
  pronto: (s) => s.file.length > 1 || 'Aggiungine almeno un altro.',
  fai: async (s, l) => { const p = await pdf(); return { file: [p.nuovo(await p.unisci(s.file, l), `${tronco(s.file[0])}-unito.pdf`)], nota: `${s.file.length} file in un PDF solo` }; },
});

function dividi() {
  const c = campo('Pagine da estrarre', { placeholder: '1-3, 7', inputmode: 'text', enterkeyhint: 'done' }, 'Vuoto: un file per ogni pagina');
  return strumento({
    titolo: 'Dividi', sotto: 'Estrai le pagine che ti servono', accetta: PDF, va: ePdf, molti: false, ico: 'forbici', invito: 'Scegli un PDF', azione: 'Dividi', opzioni: () => [c.nodo],
    fai: async (s, l) => { const f = await (await pdf()).dividi(s.file[0], c.input.value, l); return { file: f, nota: f.length > 1 ? `${f.length} PDF, uno per pagina` : 'Le pagine scelte, in un PDF nuovo' }; },
  });
}

const alleggerisci = () => strumento({
  titolo: 'Alleggerisci', sotto: 'Più facile da mandare', accetta: PDF, va: ePdf, ico: 'stringi', invito: 'Scegli i PDF', azione: 'Alleggerisci',
  opzioni: () => [h('p.nota', null, 'Riduce le immagini a circa 150 dpi. Il testo resta com\'è.')],
  fai: async (s, l) => {
    const p = await pdf(), file = [], note = [];
    let prima = 0, dopo = 0;
    for (const [i, f] of s.file.entries()) {
      const r = await p.alleggerisci(f, l, i / s.file.length, 1 / s.file.length);
      if (r) { file.push(r); prima += f.size; dopo += r.size; } else note.push(`${f.name} è già leggero.`);
    }
    if (file.length) note.unshift(`Da ${peso(prima)} a ${peso(dopo)}, il ${Math.min(99, Math.round(100 - dopo * 100 / prima))}% in meno.`);
    return { file, nota: note.join(' ') };
  },
});

function password() {
  let modo = 'metti', agg;
  const c = campo('Password', { type: 'password', autocomplete: 'off', enterkeyhint: 'done', oninput: () => agg() }, 'Almeno 6 caratteri. Se la dimentichi il PDF non si apre più.');
  const vedi = tasto('Mostra la password', 'occhio', () => { const su = c.input.type === 'password'; c.input.type = su ? 'text' : 'password'; vedi.replaceChildren(icona(su ? 'occhioNo' : 'occhio', 20)); vedi.setAttribute('aria-label', su ? 'Nascondi la password' : 'Mostra la password'); });
  c.input.after(vedi); c.nodo.classList.add('conTasto');
  const m = strumento({
    titolo: 'Password', sotto: 'Mettila o toglila da un PDF', accetta: PDF, va: ePdf, ico: 'chiave', invito: 'Scegli i PDF', azione: 'Metti la password',
    opzioni: (s, aggiorna) => { agg = aggiorna; return [scelta('Cosa fare', [['metti', 'Metti'], ['togli', 'Togli']], modo, (v) => {
      modo = v; c.nodo.lastChild.textContent = v === 'metti' ? 'Almeno 6 caratteri. Se la dimentichi il PDF non si apre più.' : 'Quella che usi per aprirlo.';
      m.querySelector('.fondo .principale span').textContent = v === 'metti' ? 'Metti la password' : 'Togli la password'; aggiorna();
    }), c.nodo]; },
    pronto: () => (modo === 'metti' ? c.input.value.length >= 6 : c.input.value.length > 0) || (modo === 'metti' ? 'Scrivi una password di almeno 6 caratteri.' : 'Scrivi la password attuale.'),
    fai: async (s, l) => {
      const p = await pdf(), file = [], pw = c.input.value;
      for (const [i, f] of s.file.entries()) { await l.avanza(i / s.file.length, f.name); file.push(await (modo === 'metti' ? p.proteggi : p.sblocca)(f, pw)); }
      c.input.value = '';
      return { file, chiuso: modo === 'metti', nota: modo === 'metti' ? 'Prova ad aprirlo prima di mandarlo.' : 'Adesso si apre senza password.' };
    },
  });
  return m;
}

/** Le pagine di un PDF da riordinare, girare e togliere. */
function pagine() {
  let f, doc;
  const fondo = h('div.fondo', { hidden: true });
  const vuoto = invito('pagine', 'Scegli un PDF', 'Resta tutto sul tuo telefono', async () => prova((await scegli(PDF, false))[0]));
  const g = fogli({
    uno: 'pagina', tanti: 'pagine', tolto: 'Pagina tolta', tolti: 'pagine tolte', fondo,
    pulsanti: (s, tutte) => [s.length && s.length < tutte.length ? bottone(s.length === 1 ? 'Salva solo questa' : `Salva solo queste ${s.length}`, 'forbici', () => salva(s, 'pagine'), { principale: true }) : bottone('Salva il PDF', 'fatto', () => salva(tutte, 'sistemato'), { principale: true })],
  });
  g.nodo.hidden = true;
  const corpo = h('div.corpo', null, vuoto, g.nodo), main = h('main.schermo', null, testata('Pagine', 'Riordina, gira, togli'), corpo, fondo);
  main.chiudi = () => { g.chiudi(); doc?.loadingTask.destroy(); doc = null; };

  async function prova(x) {
    if (!x) return;
    if (!ePdf(x)) return avviso('Qui va un PDF.', true);
    vuoto.setAttribute('aria-busy', 'true');
    try {
      const L = await lettore(), d = await L.apriPagine(x);
      if (!main.isConnected) return d.loadingTask.destroy();
      f = x; doc = d;
      vuoto.hidden = true; g.nodo.hidden = fondo.hidden = false;
      g.aggiungi(Array.from({ length: d.numPages }, (_, n) => ({ n, nome: (i) => `Pagina ${i + 1}${n !== i ? `, era la ${n + 1}` : ''}`, dipingi: async () => { const [c] = await L.disegna(d, n + 1, 480), b = await inBlob(c, 'image/jpeg', 0.8); libera(c); return b; }, grande: () => paginaGrande(L, d, n + 1) })));
    } catch (e) { avviso(e instanceof Detto ? e.message : 'Non riesco ad aprire questo PDF.', true); } finally { vuoto.removeAttribute('aria-busy'); }
  }
  async function salva(scelte, come) {
    const v = scelte.map((x) => ({ n: x.n, giro: x.giro }));
    corpo.inert = true;
    const r = await lavora(fondo, async (l) => {
      const p = await pdf();
      await l.avanza(0.2, 'Preparo le pagine');
      return p.nuovo(await p.componi(await p.apri(f), v), `${tronco(f)}-${come}.pdf`);
    });
    corpo.inert = false;
    if (r && main.isConnected) { main.chiudi(); risultato(main, 'Pagine', { file: [r], nota: quanti(v.length, 'pagina', 'pagine') }, () => porta([], 'pagine')); }
  }
  const portato = prendi().find(ePdf);
  queueMicrotask(() => prova(portato)); // quando la schermata è già nella pagina
  return main;
}

const testo = () => strumento({
  titolo: 'Testo', sotto: 'Da una foto o da un PDF', accetta: `${IMG},${PDF}`, va: (f) => ePdf(f) || eImmagine(f), ordina: true, ico: 'testo', invito: 'Scegli foto o PDF', azione: 'Leggi il testo',
  opzioni: () => [h('p.nota', null, 'Legge italiano e inglese. La prima volta scarica il lettore (meno di 10 MB), poi va anche senza internet.')],
  annulla: async () => (await ocr()).spegni(),
  fai: async (s, l) => {
    const parti = [];
    for (const [i, f] of s.file.entries()) {
      const da = i / s.file.length, quota = 1 / s.file.length;
      if (ePdf(f)) {
        const L = await lettore(), d = await L.apriPagine(f);
        try {
          for (let n = 1; n <= d.numPages; n++) {
            const p = da + quota * (n - 1) / d.numPages, dice = `Pagina ${n} di ${d.numPages}`;
            await l.avanza(p, dice);
            let t = await L.testoPagina(d, n);
            // Poche lettere: è una scansione, magari con un numero di pagina. Si legge dall'immagine
            if (t.replace(/\s/g, '').length < 24) { const [c, x] = await L.disegna(d, n, 2300); try { const o = await (await ocr()).leggi(c, x, l, p, quota / d.numPages, dice); if (o.length > t.length) t = o; } finally { libera(c); } }
            if (t) parti.push(t);
          }
        } finally { d.loadingTask.destroy(); }
      } else {
        const im = await apriImmagine(f), piccolo = Math.max(1, Math.min(3, 1800 / Math.max(im.naturalWidth, im.naturalHeight)));
        const k = Math.min(piccolo, 2600 / Math.max(im.naturalWidth, im.naturalHeight)), [c, x] = tela(im.naturalWidth * k, im.naturalHeight * k);
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        try { const t = await (await ocr()).leggi(c, x, l, da, quota, s.file.length > 1 ? `Foto ${i + 1} di ${s.file.length}` : 'Leggo'); if (t) parti.push(t); } finally { libera(c); }
      }
    }
    if (!parti.length) throw new Detto('Non ho trovato testo. Prova con una foto più vicina e più luminosa.');
    return { testo: parti.join('\n\n'), nome: `${tronco(s.file[0])}.txt`, nota: 'Puoi correggerlo prima di copiarlo.' };
  },
});

function immagini() {
  let tipo = 'jpeg', lato = '0';
  return strumento({
    titolo: 'Immagini', sotto: 'Converti, rimpicciolisci, alleggerisci', accetta: IMG, va: eImmagine, ico: 'immagine', invito: 'Scegli le immagini', azione: 'Converti',
    opzioni: () => [scelta('Formato', [['jpeg', 'JPG'], ['png', 'PNG']], tipo, (v) => { tipo = v; }), scelta('Grandezza', [['0', 'Originale'], ['2048', 'Media'], ['1280', 'Piccola']], lato, (v) => { lato = v; }),
      h('p.nota', null, 'Toglie anche posizione e altri dati nascosti nella foto.')],
    fai: async (s, l) => {
      const file = [];
      for (const [i, f] of s.file.entries()) {
        await l.avanza(i / s.file.length, `Immagine ${i + 1} di ${s.file.length}`);
        const im = await apriImmagine(f), [c, x] = suTela(im, +lato || 16384);
        if (tipo === 'jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
        x.drawImage(im, 0, 0, c.width, c.height);
        const b = await inBlob(c, `image/${tipo}`, lato === '0' ? 0.86 : 0.8);
        libera(c);
        file.push(new File([b], `${tronco(f)}.${tipo === 'jpeg' ? 'jpg' : 'png'}`, { type: b.type }));
      }
      return { file, nota: `Da ${peso(s.file.reduce((n, f) => n + f.size, 0))} a ${peso(file.reduce((n, f) => n + f.size, 0))}` };
    },
  });
}

function qr() {
  let modo = 'crea';
  const posto = h('div.corpo'), main = h('main.schermo', null, testata('Codice QR', 'Crealo o leggilo'), scelta('Cosa fare', [['crea', 'Crea'], ['leggi', 'Leggi']], modo, (v) => { modo = v; mostra(); }), posto);
  const t = campo('Testo o link', { area: true, rows: 3, placeholder: 'https://', oninput: () => disegna() });
  const quadro = h('canvas.qr', { role: 'img', 'aria-label': 'Il codice QR del testo scritto' }), manda = bottone('Salva o condividi', 'condividi', async () => condividi([new File([await inBlob(quadro, 'image/png')], 'codice-qr.png', { type: 'image/png' })]), { principale: true });
  const crea = [t.nodo, h('div.cornice', null, quadro), manda];
  async function disegna() {
    const q = (await import('qrcode-generator')).default, s = t.input.value.trim();
    let c;
    quadro.dataset.pieno = 'no'; manda.disabled = true;
    if (!s) return;
    q.stringToBytes = (v) => [...new TextEncoder().encode(v)];
    try { c = q(0, 'M'); c.addData(s); c.make(); } catch { return avviso('È troppo lungo per un codice QR.', true); }
    const n = c.getModuleCount(), k = Math.max(4, Math.floor(900 / (n + 8))), x = quadro.getContext('2d');
    quadro.width = quadro.height = (n + 8) * k;
    x.fillStyle = '#fff'; x.fillRect(0, 0, quadro.width, quadro.height); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let i = 0; i < n; i++) if (c.isDark(r, i)) x.fillRect((i + 4) * k, (r + 4) * k, k, k);
    quadro.dataset.pieno = 'si'; manda.disabled = false;
  }
  async function leggi(f) {
    if (!f) return;
    try {
      const im = await apriImmagine(f), j = (await import('jsqr')).default;
      let r;
      for (const lato of [900, 1600, 500, 2600]) {
        const [c, x] = suTela(im, lato);
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        r = j(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
        libera(c);
        if (r) break;
      }
      if (!r) throw new Detto('Non vedo un codice QR. Prova con una foto più dritta e vicina.');
      const testo = r.binaryData?.length ? new TextDecoder().decode(new Uint8Array(r.binaryData)) : r.data, link = /^https?:\/\/\S+$/i.test(testo);
      letto.replaceChildren(h('div.letto', { role: 'status' }, h('b', null, 'C\'è scritto'), h('p', null, testo)),
        link ? h('a.b.principale', { href: testo, target: '_blank', rel: 'noopener noreferrer' }, icona('link', 20), h('span', null, 'Apri il link')) : '',
        bottone('Copia', 'copia', async () => avviso((await copia(testo)) ? 'Copiato' : 'Tieni premuto sul testo per copiarlo')));
    } catch (e) { avviso(e instanceof Detto ? e.message : 'Non riesco a leggere questa immagine.', true); }
  }
  const letto = h('div.corpo'), daLeggere = [h('button.scegli', { type: 'button', onclick: async () => leggi((await scegli(IMG, false))[0]) }, h('span.tondo', null, icona('qr', 26)), h('b', null, 'Scegli o scatta una foto'), h('small', null, 'Va bene anche una schermata')), letto];
  function mostra() { posto.replaceChildren(...(modo === 'crea' ? crea : daLeggere)); }
  const portato = prendi().find(eImmagine);
  if (portato) { modo = 'leggi'; main.querySelector('input[value=leggi]').checked = true; leggi(portato); }
  mostra(); disegna();
  return main;
}

/** nome, icona, schermata, gruppo, quando proporlo per i file scelti e cosa dire allora */
export const STRUMENTI = {
  'foto-pdf': { nome: 'Foto in PDF', ico: 'foto', apri: fotoPdf, gruppo: 'PDF', per: (f) => f.every(eImmagine), dice: 'Una pagina per foto, come da scanner' },
  unisci: { nome: 'Unisci', ico: 'pila', apri: unisci, gruppo: 'PDF', per: (f) => f.length > 1 && f.some(ePdf), dice: 'Un solo PDF, nell\'ordine che vuoi' },
  pagine: { nome: 'Pagine', ico: 'pagine', apri: pagine, gruppo: 'PDF', per: (f) => f.length === 1 && ePdf(f[0]), dice: 'Riordina, gira o togli le pagine' },
  dividi: { nome: 'Dividi', ico: 'forbici', apri: dividi, gruppo: 'PDF', per: (f) => f.length === 1 && ePdf(f[0]), dice: 'Estrai le pagine che ti servono' },
  alleggerisci: { nome: 'Alleggerisci', ico: 'stringi', apri: alleggerisci, gruppo: 'PDF', per: (f) => f.every(ePdf), dice: 'Più facile da mandare' },
  password: { nome: 'Password', ico: 'chiave', apri: password, gruppo: 'PDF', per: (f) => f.every(ePdf), dice: 'Mettila o toglila' },
  youtube: { nome: 'YouTube', ico: 'sottotitoli', apri: youtube, tocco: chiediAppunti, gruppo: 'Utility', per: () => false, dice: 'Il testo di un video' },
  trascrivi: { nome: 'Trascrivi', ico: 'parlato', apri: trascrivi, gruppo: 'Utility', per: () => false, dice: 'Il parlato di un video o di un audio' },
  testo: { nome: 'Testo', ico: 'testo', apri: testo, gruppo: 'Utility', per: () => true, dice: 'Copia il testo da foto e PDF' },
  immagini: { nome: 'Immagini', ico: 'immagine', apri: immagini, gruppo: 'Utility', per: (f) => f.every(eImmagine), dice: 'Converti o rimpicciolisci' },
  qr: { nome: 'Codice QR', ico: 'qr', apri: qr, gruppo: 'Utility', per: (f) => f.length === 1 && eImmagine(f[0]), dice: 'Leggi il codice nella foto' },
};
export const adatti = (f) => (f.length && f.every((x) => ePdf(x) || eImmagine(x)) ? Object.entries(STRUMENTI).filter(([, s]) => s.per(f)) : []);
