// Usa l'app come la userebbe una persona, in formato iPhone. BROWSER=webkit prova il motore di Safari.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import playwright from 'playwright';
import { BlobSource, BufferTarget, Conversion, Input, MovOutputFormat, Output, WAVE } from 'mediabunny';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { servi } from '../servi.mjs';
import { COLORI, contrasto, tavolozza } from '../src/tema.js';
import { HZ, affetta, parole, ricampiona } from '../src/suoni.js';
import { capoversi, idVideo, inTesto, lingue, nomeLingua } from '../src/trascrizione.js';

const motore = process.env.BROWSER ?? 'chromium', { defaultBrowserType, ...iphone } = playwright.devices['iPhone 14'];
const campioni = import.meta.dirname;
// Com'è fatto davvero il formato di YouTube: righe che si accavallano, a capo a parte, rumori tra parentesi
const AUTOMATICI = { events: [{ tStartMs: 0, dDurationMs: 90000, id: 1 }, { tStartMs: 160, dDurationMs: 4000, segs: [{ utf8: '[Musica]' }] },
  { tStartMs: 1000, dDurationMs: 5000, segs: [{ utf8: 'ciao', acAsrConf: 0 }, { utf8: ' a', tOffsetMs: 300 }, { utf8: ' "tutti"', tOffsetMs: 500 }] }, { tStartMs: 2990, dDurationMs: 2000, aAppend: 1, segs: [{ utf8: '\n' }] },
  { tStartMs: 3000, dDurationMs: 4000, segs: [{ utf8: 'perché' }, { utf8: ' [ __ ]', tOffsetMs: 200 }, { utf8: ' oggi', tOffsetMs: 400 }] }, { tStartMs: 65000, dDurationMs: 4000, segs: [{ utf8: '>> altra' }, { utf8: ' voce', tOffsetMs: 400 }] }] };
let sito, browser, ctx, p, fuori;
before(async () => { sito = await servi(); browser = await playwright[motore].launch(); });
after(async () => { await browser?.close(); sito?.chiudi(); });

async function apri(dove = '', altro) {
  await ctx?.close();
  ctx = await browser.newContext({ ...iphone, acceptDownloads: true, colorScheme: 'dark', ...altro });
  fuori = [];
  p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on('request', (r) => { if (!/^(blob:|data:)/.test(r.url()) && !r.url().startsWith(sito.url)) fuori.push(r.url()); });
  p.on('pageerror', (e) => fuori.push(String(e)));
  // Il motore del testo scrive tra gli errori anche i suoi appunti di lavoro
  p.on('console', (m) => { if (m.type() === 'error' && !/special-words|Estimating resolution/.test(m.text())) fuori.push(m.text()); });
  // Le prove leggono i file scaricati: il foglio Condividi di sistema non si può premere da qui
  await p.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); });
  await p.goto(sito.url + (dove && '#/' + dove));
}
const tasto = (t) => p.getByRole('button', { name: t, exact: true });
async function scegli(chi, file) {
  const [c] = await Promise.all([p.waitForEvent('filechooser'), chi.click()]);
  await c.setFiles(file);
}
async function salva(nome = 'Salva o condividi') {
  await tasto(nome).waitFor({ timeout: 60000 });
  const [d] = await Promise.all([p.waitForEvent('download'), tasto(nome).click()]);
  // Il WebKit di Playwright scrive _ al posto degli spazi
  return { nome: d.suggestedFilename().replaceAll('_', ' '), dati: await readFile(await d.path()) };
}
const leggi = async (dati, password) => {
  const d = await pdfjs.getDocument({ data: new Uint8Array(dati), password, verbosity: 0 }).promise, v = [];
  for (let i = 1; i <= d.numPages; i++) { const g = await d.getPage(i); v.push({ testo: (await g.getTextContent()).items.map((t) => t.str).join(' ').trim(), giro: g.rotate, lati: g.view.slice(2).map(Math.round) }); }
  await d.loadingTask.destroy();
  return v;
};
async function pdf(nome, n, foto) {
  const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) { const g = d.addPage([300, 400]); g.drawText(`${nome} ${i}`, { x: 40, y: 200, size: 30, font: f }); if (foto) g.drawImage(await d.embedPng(foto), { x: 0, y: 0, width: 300, height: 150 }); }
  return { name: `${nome}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) };
}
/** Un disegno pieno di dettagli, fatto dal browser. */
const disegno = (w, h, tipo = 'image/png') => p.evaluate(([w, h, tipo]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#d33'); g.addColorStop(1, '#33d'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `hsl(${i * 37} 70% 50% / .5)`; x.fillRect((i * 7919) % w, (i * 104729) % h, 40, 9); }
  return c.toDataURL(tipo).split(',')[1];
}, [w, h, tipo]).then((b) => Buffer.from(b, 'base64'));
const testi = (v) => v.map((x) => x.testo);

test('ogni colore si legge, in chiaro e in scuro, con lo sfondo tinto o no', () => {
  for (const scuro of [true, false]) for (const tinto of [true, false]) for (const c of [...COLORI.map((x) => x[1]), '#000000', '#ffffff', '#ffff00', '#00ff00', '#0000ff', '#ff00ff', '#ffc0cb', '#808080']) {
    const t = tavolozza(scuro, c, tinto), qui = `${c} scuro=${scuro} tinto=${tinto}`;
    for (const [a, b, m] of [['text', 'bg', 7], ['text', 'card', 7], ['text', 'hover', 4.5], ['muted', 'bg', 4.5], ['muted', 'card', 4.5], ['accText', 'accSoft', 4.5], ['accText', 'card', 4.5], ['accText', 'bg', 4.5], ['onAcc', 'acc', 3.4]]) assert.ok(contrasto(t[a], t[b]) >= m, `${a} su ${b}: ${contrasto(t[a], t[b]).toFixed(2)} (${qui})`);
  }
});

test('la home propone gli strumenti giusti e unisce due PDF nell\'ordine scelto', async () => {
  await apri();
  await scegli(tasto('Scegli file'), [await pdf('uno', 2), await pdf('due', 1)]);
  await p.getByRole('button', { name: /^Unisci/ }).click();
  await tasto('Cambia posto a uno.pdf').click();
  await tasto('Sposta giù uno.pdf').click();
  await tasto('Unisci').click();
  await p.getByLabel('Nome').fill('Esame: storia');
  await p.getByLabel('Nome').press('Enter');
  const r = await salva();
  assert.equal(r.nome, 'Esame storia.pdf');
  assert.deepEqual(testi(await leggi(r.dati)), ['due 1', 'uno 1', 'uno 2']);
  await p.getByRole('button', { name: 'Usa in un altro strumento' }).click();
  await p.getByRole('heading', { name: 'Cosa ci facciamo?' }).waitFor();
  assert.deepEqual(fuori, []);
});

test('sette tocchi sul logo chiamano Simba, che smonta la home e la rimette a posto', async () => {
  const spostati = () => p.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => /transform:|mask|visibility/.test(e.getAttribute('style') ?? '')).length);
  const chiama = async () => { for (let i = 0; i < 7; i++) await p.locator('.marchio b').tap(); await p.locator('dialog.simba').waitFor(); };
  const simba = () => p.getByRole('button', { name: 'Accarezza Simba' });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await apri('', { reducedMotion });
    for (let i = 0; i < 6; i++) await p.locator('.marchio b').tap();
    await p.waitForTimeout(800);
    assert.equal(await p.locator('dialog.simba').count(), 0);
    // Due tocchi vicini sul logo non devono ingrandire la pagina: Safari lo fa se nessuno ferma il tocco
    assert.ok(await p.locator('.marchio b').evaluate((b) => !b.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }))));
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).touchAction), 'manipulation');
    await p.waitForTimeout(700);
    await chiama();
    await simba().waitFor();
    assert.ok(await spostati() > 5);
    for (let i = 0; i < 4; i++) await simba().tap();
    await p.locator('dialog.simba').waitFor({ state: 'detached' });
    assert.equal(await spostati(), 0);
    // Esc a metà: torna tutto subito, e gli strumenti si aprono
    await chiama();
    await p.waitForTimeout(700);
    await p.keyboard.press('Escape');
    await p.locator('dialog.simba').waitFor({ state: 'detached' });
    assert.equal(await spostati(), 0);
    await p.getByRole('link', { name: 'Unisci' }).click();
    await p.getByRole('heading', { name: 'Unisci' }).waitFor();
    assert.deepEqual(fuori, []);
  }
});

test('le foto diventano pagine A4, dritte o sdraiate', async () => {
  await apri('foto-pdf');
  const file = [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await disegno(1500, 2000, 'image/jpeg') }, { name: 'b.png', mimeType: 'image/png', buffer: await disegno(1600, 900) }];
  await scegli(p.getByRole('button', { name: /Scegli o scatta/ }), file);
  await tasto('Crea il PDF').click();
  const r = await salva();
  assert.match(r.nome, /^Appunti \d{4}-\d\d-\d\d\.pdf$/);
  assert.deepEqual((await leggi(r.dati)).map((x) => x.lati), [[595, 842], [842, 595]]);
  assert.deepEqual(fuori, []);
});

/** Trascina col dito dove il motore lo permette, altrimenti col mouse. */
async function trascina(da, a) {
  const centro = async (l) => { const b = await l.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const i = await centro(da), f = await centro(a), passi = 8;
  const punti = Array.from({ length: passi }, (_, n) => ({ x: i.x + (f.x - i.x) * (n + 1) / passi, y: i.y + (f.y - i.y) * (n + 1) / passi }));
  if (motore === 'chromium') {
    const c = await ctx.newCDPSession(p), manda = (type, q) => c.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [q] : [] });
    await manda('touchStart', i);
    await p.waitForTimeout(320);
    for (const q of punti) { await manda('touchMove', q); await p.waitForTimeout(25); }
    await p.waitForTimeout(120);
    await manda('touchEnd');
  } else {
    await p.mouse.move(i.x, i.y); await p.mouse.down();
    for (const q of punti) { await p.mouse.move(q.x, q.y); await p.waitForTimeout(25); }
    await p.waitForTimeout(120);
    await p.mouse.up();
  }
  await p.waitForTimeout(260);
}

test('le foto si trascinano, si girano, si invertono e si tolgono', async () => {
  await apri('foto-pdf');
  const foto = async (nome, w, h) => ({ name: nome, mimeType: 'image/png', buffer: await disegno(w, h) });
  await scegli(p.getByRole('button', { name: /Scegli o scatta/ }), [await foto('a.png', 600, 800), await foto('b.png', 800, 600), await foto('c.png', 600, 800), await foto('d.png', 600, 800)]);
  await p.locator('.carta img').nth(3).waitFor();
  await trascina(tasto('Foto 2'), tasto('Foto 4')); // a c d b
  assert.equal(await p.locator('[aria-pressed=true]').count(), 0, 'trascinare non sceglie');
  await tasto('Inverti ordine').click(); // b d c a
  await tasto('Scegli foto 2').click();
  await tasto('Gira').click(); // d diventa sdraiata
  await tasto('Lascia la scelta').click();
  await tasto('Scegli foto 3').click();
  await tasto('Togli').click();
  await tasto('Annulla').click();
  await tasto('Scegli foto 3').click();
  await tasto('Togli').click(); // b d a
  await p.getByRole('radio', { name: 'Scansione' }).check();
  await tasto('Crea il PDF').click();
  assert.deepEqual((await leggi((await salva()).dati)).map((x) => x.lati), [[842, 595], [842, 595], [595, 842]]);
  assert.deepEqual(fuori, []);
});

test('l\'anteprima mostra la foto intera, la gira, la ingrandisce e la toglie', async () => {
  await apri('foto-pdf');
  await scegli(p.getByRole('button', { name: /Scegli o scatta/ }), [{ name: 'a.png', mimeType: 'image/png', buffer: await disegno(1500, 2000) }, { name: 'b.png', mimeType: 'image/png', buffer: await disegno(1600, 900) }, { name: 'c.png', mimeType: 'image/png', buffer: await disegno(900, 900) }]);
  await p.locator('.carta img').nth(2).waitFor();
  assert.ok(await p.getByRole('radio', { name: 'Originale' }).isChecked());
  await tasto('Foto 1').click();
  const v = p.getByRole('dialog', { name: 'Anteprima' }), img = v.locator('img'), pronta = (w) => p.waitForFunction((w) => { const c = document.querySelector('.campoVisivo'); return !c.hasAttribute('aria-busy') && c.querySelector('img').naturalWidth === w; }, w);
  await pronta(1500);
  await v.evaluate((d) => Promise.all(d.getAnimations().map((x) => x.finished))); // mentre si apre è un po' più piccola: misurarla ora darebbe un quadro sbagliato
  const campo = await v.locator('.campoVisivo').boundingBox(), dentro = async () => { await p.waitForTimeout(300); const b = await img.boundingBox(); return b.x >= campo.x - 1 && b.y >= campo.y - 1 && b.x + b.width <= campo.x + campo.width + 1 && b.y + b.height <= campo.y + campo.height + 1 && (Math.abs(b.width - campo.width) < 2 || Math.abs(b.height - campo.height) < 2); };
  assert.ok(await dentro(), 'riempie lo schermo senza uscirne');
  await v.getByRole('button', { name: 'Gira' }).click();
  assert.ok(await dentro(), 'anche girata');
  const prima = (await img.boundingBox()).width;
  await v.locator('.campoVisivo').dblclick();
  await p.waitForTimeout(300);
  assert.ok((await img.boundingBox()).width > prima * 2, 'due tocchi ingrandiscono');
  await v.locator('.campoVisivo').dblclick();
  await p.waitForTimeout(350);
  const cx = campo.x + campo.width / 2, cy = campo.y + campo.height / 2;
  await p.mouse.move(cx + 80, cy); await p.mouse.down(); await p.mouse.move(cx, cy); await p.mouse.move(cx - 60, cy); await p.mouse.up();
  await pronta(1600);
  await v.getByText('2 di 3').waitFor();
  await v.getByRole('button', { name: 'Togli' }).click();
  await pronta(900);
  await v.getByText('2 di 2').waitFor();
  await v.getByRole('button', { name: 'Annulla' }).click();
  await v.getByText('2 di 3').waitFor();
  await pronta(1600);
  await v.getByRole('button', { name: 'Togli' }).click();
  await v.getByText('2 di 2').waitFor();
  await v.getByRole('button', { name: 'Chiudi' }).click();
  await tasto('Indietro').click();
  await p.getByRole('link', { name: 'Foto in PDF' }).click();
  await tasto('Foto 1, girata di 90 gradi').waitFor(); // uscendo non si è perso niente
  await p.getByRole('radio', { name: 'Come la foto' }).check();
  await tasto('Crea il PDF').click();
  await tasto('Guarda il PDF').click();
  await v.getByText('1 di 2').waitFor();
  await v.getByRole('button', { name: 'Successiva' }).click();
  await v.getByText('2 di 2').waitFor();
  await p.keyboard.press('Escape');
  assert.deepEqual((await leggi((await salva()).dati)).map((x) => x.lati), [[842, 631], [842, 842]]);
  assert.deepEqual(fuori, []);
});

test('nell\'elenco si trascina dalla maniglia, e scorrere la griglia non sposta niente', async () => {
  await apri('unisci');
  await scegli(p.getByRole('button', { name: /Scegli PDF e foto/ }), [await pdf('uno', 1), await pdf('due', 1), await pdf('tre', 1)]);
  await trascina(tasto('Cambia posto a tre.pdf'), tasto('Cambia posto a uno.pdf'));
  await tasto('Unisci').click();
  assert.deepEqual(testi(await leggi((await salva()).dati)), ['tre 1', 'uno 1', 'due 1']);
  if (motore === 'chromium') {
    await p.goto(`${sito.url}#/pagine`);
    await scegli(p.getByRole('button', { name: /Scegli un PDF/ }), await pdf('lungo', 30));
    const b = await tasto('Pagina 5').boundingBox(), c = await ctx.newCDPSession(p), x = b.x + 40;
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 500 }] });
    for (let y = 480; y > 200; y -= 20) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.ok(await p.evaluate(() => scrollY) > 100, 'la pagina scorre');
    assert.equal(await p.getByRole('button', { name: /era la/ }).count(), 0);
  }
  assert.deepEqual(fuori, []);
});

test('le pagine si spostano, si girano e si tolgono', async () => {
  await apri('pagine');
  await scegli(p.getByRole('button', { name: /Scegli un PDF/ }), await pdf('pag', 4));
  await p.locator('.carta img').nth(3).waitFor();
  await tasto('Scegli pagina 4').click();
  await tasto('Sposta prima').click();
  await tasto('Gira').click();
  await tasto('Lascia la scelta').click();
  await tasto('Scegli pagina 1').click();
  await tasto('Togli').click();
  await tasto('Salva il PDF').click();
  const r = await leggi((await salva()).dati);
  assert.deepEqual(testi(r), ['pag 2', 'pag 4', 'pag 3']);
  assert.deepEqual(r.map((x) => x.giro), [0, 90, 0]);
  await tasto('Ricomincia').click();
  await p.getByRole('button', { name: /Scegli un PDF/ }).waitFor();
  assert.deepEqual(fuori, []);
});

test('dividi estrae le pagine scritte, oppure fa un file per pagina', async () => {
  await apri('dividi');
  await scegli(p.getByRole('button', { name: /Scegli un PDF/ }), await pdf('libro', 5));
  await p.getByLabel('Pagine da estrarre').fill('4-, 9');
  await tasto('Dividi').click();
  await p.getByText('Il PDF ha 5 pagine: "9" va oltre.').waitFor();
  await p.getByLabel('Pagine da estrarre').fill('4 - 5, 1');
  await tasto('Dividi').click();
  assert.deepEqual(testi(await leggi((await salva()).dati)), ['libro 4', 'libro 5', 'libro 1']);
  await tasto('Ricomincia').click();
  await scegli(p.getByRole('button', { name: /Scegli un PDF/ }), await pdf('libro', 3));
  await p.getByLabel('Pagine da estrarre').fill('');
  await tasto('Dividi').click();
  await p.getByText('3 PDF, uno per pagina').waitFor();
  const [d] = await Promise.all([p.waitForEvent('download'), tasto('Condividi libro-2.pdf').click()]);
  assert.deepEqual(testi(await leggi(await readFile(await d.path()))), ['libro 2']);
  assert.deepEqual(fuori, []);
});

test('alleggerisci riduce le immagini e lascia il testo', async () => {
  await apri('alleggerisci');
  const f = await pdf('pesante', 2, await disegno(2400, 1800));
  await scegli(p.getByRole('button', { name: /Scegli i PDF/ }), f);
  await tasto('Alleggerisci').click();
  const r = await salva();
  assert.ok(r.dati.length < f.buffer.length * 0.6, `${f.buffer.length} -> ${r.dati.length}`);
  assert.deepEqual(testi(await leggi(r.dati)), ['pesante 1', 'pesante 2']);
  await tasto('Ricomincia').click();
  await scegli(p.getByRole('button', { name: /Scegli i PDF/ }), await pdf('magro', 1));
  await tasto('Alleggerisci').click();
  await p.getByText('magro.pdf è già leggero.').waitFor();
  assert.deepEqual(fuori, []);
});

test('la password si mette e si toglie', async () => {
  await apri('password');
  await scegli(p.getByRole('button', { name: /Scegli i PDF/ }), await pdf('segreto', 1));
  assert.ok(await tasto('Metti la password').isDisabled());
  await p.getByLabel('Password', { exact: true }).fill('perché-no');
  await tasto('Metti la password').click();
  const r = await salva();
  await assert.rejects(leggi(r.dati), { name: 'PasswordException' });
  assert.deepEqual(testi(await leggi(r.dati, 'perché-no')), ['segreto 1']);
  await tasto('Ricomincia').click();
  await scegli(p.getByRole('button', { name: /Scegli i PDF/ }), { name: 's.pdf', mimeType: 'application/pdf', buffer: r.dati });
  await p.getByRole('radio', { name: 'Togli' }).check();
  await p.getByLabel('Password', { exact: true }).fill('sbagliata');
  await tasto('Togli la password').click();
  await p.getByText('La password di s.pdf non è questa.').waitFor();
  await p.getByLabel('Password', { exact: true }).fill('perché-no');
  await tasto('Togli la password').click();
  assert.deepEqual(testi(await leggi((await salva()).dati)), ['segreto 1']);
  assert.deepEqual(fuori, []);
});

test('il testo si legge dalle foto, dai PDF e dalle scansioni', { timeout: 240000 }, async () => {
  await apri('testo');
  const foto = await readFile(join(campioni, 'slide_scura.png')), atteso = await readFile(join(campioni, 'slide_scura.txt'), 'utf8');
  const parole = (s) => new Set(s.toLowerCase().match(/[\p{L}\d]{4,}/gu));
  const somiglia = (t) => { const a = parole(t), v = [...parole(atteso)]; return v.filter((x) => a.has(x)).length / v.length; };
  await scegli(p.getByRole('button', { name: /Scegli foto o PDF/ }), { name: 'slide.png', mimeType: 'image/png', buffer: foto });
  await tasto('Leggi il testo').click();
  await tasto('Copia').waitFor({ timeout: 120000 });
  let t = await p.getByLabel('Testo').inputValue();
  assert.ok(somiglia(t) > 0.85, `${somiglia(t)}: ${t}`);
  await tasto('Ricomincia').click();
  const capovolta = await p.evaluate(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.rotate(Math.PI); x.drawImage(i, -i.width, -i.height); return c.toDataURL().split(',')[1]; }, foto.toString('base64'));
  await scegli(p.getByRole('button', { name: /Scegli foto o PDF/ }), { name: 'capovolta.png', mimeType: 'image/png', buffer: Buffer.from(capovolta, 'base64') });
  await tasto('Leggi il testo').click();
  await tasto('Copia').waitFor({ timeout: 120000 });
  t = await p.getByLabel('Testo').inputValue();
  assert.ok(somiglia(t) > 0.85, `capovolta ${somiglia(t)}: ${t}`);
  await tasto('Ricomincia').click();
  const d = await PDFDocument.create(), im = await d.embedPng(foto);
  d.addPage([im.width / 2, im.height / 2]).drawImage(im, { x: 0, y: 0, width: im.width / 2, height: im.height / 2 });
  d.addPage([300, 300]).drawText('Questa pagina ha gia il suo testo', { x: 10, y: 100, size: 14 });
  await scegli(p.getByRole('button', { name: /Scegli foto o PDF/ }), { name: 'misto.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) });
  await tasto('Leggi il testo').click();
  await tasto('Copia').waitFor({ timeout: 120000 });
  t = await p.getByLabel('Testo').inputValue();
  assert.ok(somiglia(t) > 0.85, `${somiglia(t)}: ${t}`);
  assert.match(t, /Questa pagina ha gia il suo testo$/);
  assert.deepEqual(fuori, []);
});

test('le trascrizioni: link, lingue e capoversi', () => {
  for (const u of ['https://youtu.be/dQw4w9WgXcQ?si=abc', 'guarda https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=3s bello', 'm.youtube.com/shorts/dQw4w9WgXcQ', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'https://www.youtube.com/live/dQw4w9WgXcQ']) assert.equal(idVideo(u), 'dQw4w9WgXcQ', u);
  for (const u of ['', 'https://vimeo.com/12345678901', 'https://www.youtube.com/@canale', 'https://youtu.be/corto']) assert.equal(idVideo(u), null, u);
  const t = (lingua, auto = false) => ({ lingua, auto }), scelte = (v, voce) => lingue(v, voce).map((l) => l.lingua + (l.auto ? '*' : '') + (l.originale ? '!' : ''));
  assert.deepEqual(scelte([t('en-US', true), t('it', true)], 'it'), ['it*!', 'en-US*']); // doppiato: vale la voce originale
  assert.deepEqual(scelte([t('en-US', true), t('it', true)]), ['it*!', 'en-US*']);
  assert.deepEqual(scelte([t('ar'), t('en'), t('en', true), t('it')], 'en-US'), ['en!', 'it', 'ar']);
  assert.deepEqual(scelte([t('it'), t('en', true)], 'en'), ['en*!', 'it']); // una traduzione non è quello che si dice
  assert.deepEqual(scelte([t('de'), t('en')], 'ja'), ['en', 'de']);
  assert.deepEqual(scelte([], 'it'), []);
  assert.deepEqual([nomeLingua('it'), nomeLingua('en-nP7-2PuUl7o')], ['Italiano', 'Inglese']);
  assert.equal(inTesto(capoversi(AUTOMATICI, true), true), '[0:01] ciao a "tutti" perché [ __ ] oggi\n\n[1:05] altra voce');
  const righe = (...v) => ({ events: v.map(([tStartMs, dDurationMs, utf8]) => ({ tStartMs, dDurationMs, segs: [{ utf8 }] })) });
  assert.equal(inTesto(capoversi(righe([0, 2000, 'Prima riga\nseconda'], [2000, 2000, 'Prima riga\nseconda'], [4000, 1000, 'e [ride] fine.']))), 'Prima riga seconda e [ride] fine.');
  assert.equal(inTesto(capoversi(righe([0, 900, '[♪♪♪]'], [1000, 900, '♪ Prima ♪\n♪ seconda ♪']))), 'Prima seconda');
  assert.equal(inTesto(capoversi(righe([0, 1, '你好'], [1, 1, '世界']))), '你好世界');
  const lungo = capoversi({ events: Array.from({ length: 250 }, (_, i) => ({ tStartMs: i * 2400, segs: Array.from({ length: 8 }, (_, k) => ({ utf8: ` p${i * 8 + k}`, tOffsetMs: k * 300 })) })) }, true);
  assert.ok(lungo.every((c) => c.testo.length < 1200));
  assert.equal(lungo.flatMap((c) => c.testo.split(' ')).length, 2000);
  assert.deepEqual(capoversi({}, true), []);
});

test('un video di YouTube diventa testo, da una pagina che non vede altro', async () => {
  await apri('trascrivi');
  const chieste = [];
  let stato = { status: 'OK' };
  await ctx.route('https://www.youtube.com/**', async (r) => {
    const q = r.request(), u = new URL(q.url());
    chieste.push({ via: u.pathname, da: (await q.allHeaders()).origin, tipo: q.headers()['content-type'], corpo: q.postData() });
    const json = u.pathname === '/youtubei/v1/player' ? { playabilityStatus: stato, videoDetails: { title: 'Le cellule: vita/morte', author: 'Studia' }, captions: stato.status === 'OK' ? { playerCaptionsTracklistRenderer: { defaultAudioTrackIndex: 1, audioTracks: [{ audioTrackId: 'en-US.10' }, { audioTrackId: 'it.4' }], captionTracks: [{ languageCode: 'en-US', kind: 'asr', baseUrl: 'https://www.youtube.com/api/timedtext?v=x&lang=en&fmt=srv3' }, { languageCode: 'it', kind: 'asr', baseUrl: 'https://www.youtube.com/api/timedtext?v=x&lang=it' }] } } : undefined }
      : u.searchParams.get('fmt') !== 'json3' ? {} : u.searchParams.get('lang') === 'it' ? AUTOMATICI : { events: [{ tStartMs: 0, segs: [{ utf8: 'hello <b>all</b>' }] }] };
    await r.fulfill({ json, headers: { 'access-control-allow-origin': 'null' } }); // come YouTube: solo a pagine senza origine
  });
  const via = tasto('Trascrivi il video'), link = p.getByLabel('Link di YouTube');
  assert.equal(await p.locator('.corpo .b:visible').count(), 1);
  await link.fill('https://youtu.be/corto');
  assert.ok(await via.isDisabled());
  await link.fill('https://youtu.be/dQw4w9WgXcQ?si=segreto');
  await via.click();
  const area = p.getByLabel('Testo', { exact: true });
  await area.waitFor();
  assert.equal(await area.inputValue(), 'ciao a "tutti" perché [ __ ] oggi\n\naltra voce');
  assert.deepEqual(chieste.map((c) => [c.via, c.da]), [['/youtubei/v1/player', 'null'], ['/api/timedtext', 'null']]);
  assert.match(chieste[0].tipo, /^text\/plain/);
  assert.ok(!/segreto|127\.0/.test(chieste[0].corpo));
  await p.getByText('Con i minuti').click();
  assert.match(await area.inputValue(), /^\[0:01\] ciao[^]*\[1:05\] altra voce$/);
  await p.getByLabel('Lingua').selectOption('1');
  await p.waitForFunction(() => document.querySelector('textarea').value === '[0:00] hello <b>all</b>');
  await tasto('Indietro').click();
  await p.getByRole('link', { name: 'Trascrivi' }).click(); // si ritrova
  const f = await salva('Condividi');
  assert.equal(f.nome, 'Le cellule vita morte.txt');
  assert.equal(f.dati.toString(), 'hello <b>all</b>');
  await tasto('Ricomincia').click();
  stato = { status: 'LOGIN_REQUIRED', reason: 'Accedi per confermare di non essere un bot' };
  await link.fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await via.click();
  await p.getByText(/non si fida di questa rete/).waitFor();
  stato = { status: 'OK' };
  await link.fill('');
  // Un tasto solo; se la conferma dell'iPhone viene rifiutata lo si dice
  const copiato = (x) => p.evaluate((x) => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: async () => { if (x === null) throw new DOMException('', 'NotAllowedError'); return x; } } }); }, x);
  await copiato(null);
  await tasto('Incolla e trascrivi').click();
  await p.getByText('Quando esce la nuvoletta Incolla, tocca anche quella.').waitFor();
  await copiato('https://youtu.be/dQw4w9WgXcQ');
  await tasto('Incolla e trascrivi').click();
  await area.waitFor();
  // Aprendolo dalla home il link copiato si prende da solo
  await tasto('Ricomincia').click();
  await tasto('Indietro').click();
  await p.getByRole('link', { name: 'Trascrivi' }).click();
  await area.waitFor();
  await tasto('Ricomincia').click();
  await tasto('Indietro').click();
  await copiato('la spesa');
  await p.getByRole('link', { name: 'Trascrivi' }).click();
  await p.getByText('Non hai copiato un link di YouTube.').waitFor();
  await tasto('Indietro').click();
  await copiato(null);
  await p.getByRole('link', { name: 'Trascrivi' }).click();
  await p.waitForTimeout(500);
  await tasto('Incolla e trascrivi').waitFor(); // chi chiude la nuvoletta trova il pulsante, senza rimproveri
  await copiato('https://youtu.be/dQw4w9WgXcQ');
  await tasto('Incolla e trascrivi').click();
  await area.waitFor();
  // Dal Comando Rapido: il link è nell'indirizzo, parte da solo e l'indirizzo torna pulito
  await tasto('Ricomincia').click();
  await p.goto(`${sito.url}#/youtube/https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=x`);
  await area.waitFor();
  assert.equal(new URL(p.url()).hash, '#/trascrivi');
  await p.goto('about:blank');
  await p.goto(`${sito.url}#/youtube/${encodeURIComponent('https://youtu.be/dQw4w9WgXcQ?si=x')}`);
  await area.waitFor();
  await tasto('Indietro').click();
  await p.getByRole('link', { name: 'Trascrivi' }).waitFor();
  await p.goto(`${sito.url}#/youtube/https://example.com/`);
  await p.getByText('Questo non è un link di YouTube.').waitFor();
  assert.equal(await p.locator('iframe').count(), 0);
  assert.ok(fuori.every((x) => x.startsWith('https://www.youtube.com/')), String(fuori));
  // La pagina dell'app da sola non può uscire, nemmeno verso YouTube
  assert.equal(await p.evaluate(() => fetch('https://www.youtube.com/').then(() => 'esce', () => 'chiusa')), 'chiusa');
});

test('l\'audio cambia passo, si taglia nei silenzi e i pezzi tornano parole', () => {
  const onda = (hz, s) => Float32Array.from({ length: hz * s }, (_, i) => Math.sin(2 * Math.PI * 300 * i / hz) / 2);
  const da = onda(48000, 2), cambia = ricampiona(48000), fuori16 = [];
  for (let i = 0; i < da.length; i += 1024) fuori16.push(...cambia(da.subarray(i, i + 1024)));
  assert.ok(Math.abs(fuori16.length - 2 * HZ) < 100, String(fuori16.length));
  const picco = Math.max(...fuori16.slice(1000, 20000));
  assert.ok(picco > .45 && picco < .55, String(picco));
  // 40 secondi con un silenzio a 15: il primo taglio cade lì, e non si perde un campione
  const lungo = onda(HZ, 40).fill(0, 15 * HZ, 15.6 * HZ), taglia = affetta(), pezzi = [];
  for (let i = 0; i < lungo.length; i += 4096) pezzi.push(...taglia(lungo.slice(i, i + 4096), false));
  pezzi.push(...taglia(new Float32Array(0), true));
  assert.ok(pezzi[1].da >= 15 && pezzi[1].da <= 15.6, String(pezzi[1].da));
  assert.equal(pezzi.reduce((s, x) => s + x.audio.length, 0), lungo.length);
  assert.deepEqual(parole([{ t: 0, id: 0 }, { t: 1, id: 1 }, { t: 5, id: 2 }], ['▁cia', 'o', '▁a'], 1).map((x) => x.testo.trim()), ['ciao', 'a']);
});

test('un video del telefono diventa testo, senza che esca niente', { timeout: 240000 }, async () => {
  await apri('trascrivi');
  p.setDefaultTimeout(20000);
  const casa = join(campioni, '../.modello'), voce = await readFile(join(casa, (await readdir(casa)).find((x) => x.startsWith('sherpa') && !x.endsWith('.bz2')), 'test_wavs/it-italian.wav'));
  const video = new Output({ format: new MovOutputFormat(), target: new BufferTarget() });
  await (await Conversion.init({ input: new Input({ formats: [WAVE], source: new BlobSource(new Blob([voce])) }), output: video, showWarnings: false })).execute();
  const scegliVideo = () => p.getByRole('button', { name: /Scegli un video/ });
  const video1 = { name: 'IMG_0042.MOV', mimeType: 'video/quicktime', buffer: Buffer.from(video.target.buffer) };
  await scegli(scegliVideo(), video1);
  await tasto('Annulla').click(); // si può cambiare idea
  await p.getByText('la prima volta scarica').waitFor();
  await scegli(scegliVideo(), video1);
  await p.getByLabel('Testo').waitFor();
  const testo = await p.getByLabel('Testo').inputValue();
  assert.match(testo, /turbati non dalle cose, ma dal modo in cui le vedono/, testo);
  await p.getByText('Con i minuti').click();
  assert.match(await p.getByLabel('Testo').inputValue(), /^\[0:00\] /);
  // Uscendo si ritrova, e la seconda volta non scarica più niente
  await tasto('Indietro').click();
  await p.getByRole('link', { name: 'Trascrivi' }).click();
  assert.equal(await p.getByLabel('Testo').inputValue(), testo);
  await tasto('Ricomincia').click();
  const presi = [];
  ctx.on('request', (r) => { if (r.url().endsWith('.bin')) presi.push(r.url()); });
  await p.getByText('la prima volta scarica').waitFor({ state: 'hidden' });
  await scegli(scegliVideo(), { name: 'voce.wav', mimeType: 'audio/wav', buffer: voce });
  await p.getByLabel('Testo').waitFor();
  assert.match(await p.getByLabel('Testo').inputValue(), /turbati non dalle cose/);
  assert.deepEqual(presi, []);
  await tasto('Ricomincia').click();
  await scegli(scegliVideo(), join(campioni, 'muto.webm'));
  await p.getByText('In questo file non c\'è audio.').waitFor();
  assert.deepEqual(fuori, []);
});

test('le immagini cambiano formato e grandezza', async () => {
  await apri('immagini');
  await scegli(p.getByRole('button', { name: /Scegli le immagini/ }), { name: 'mare.png', mimeType: 'image/png', buffer: await disegno(3000, 1500) });
  await p.getByRole('radio', { name: 'Piccola' }).check();
  await tasto('Converti').click();
  const r = await salva();
  assert.equal(r.nome, 'mare.jpg');
  const lati = await p.evaluate(async (b) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, r.dati.toString('base64'));
  assert.deepEqual(lati, [1280, 640]);
  assert.deepEqual(fuori, []);
});

test('il codice QR creato si rilegge uguale', async () => {
  await apri('qr');
  await p.getByLabel('Testo o link').fill('Perché no? https://example.com/è');
  const r = await salva();
  await p.getByRole('radio', { name: 'Leggi' }).check();
  await scegli(p.getByRole('button', { name: /Scegli o scatta/ }), { name: 'q.png', mimeType: 'image/png', buffer: r.dati });
  await p.getByText('Perché no? https://example.com/è').waitFor();
  assert.deepEqual(fuori, []);
});

test('Annulla ferma il lavoro e un file rovinato dà un messaggio chiaro', async () => {
  await apri('unisci');
  await scegli(p.getByRole('button', { name: /Scegli PDF e foto/ }), [await pdf('buono', 1), { name: 'rotto.pdf', mimeType: 'application/pdf', buffer: Buffer.from('ciao') }]);
  await tasto('Unisci').click();
  await p.getByText('rotto.pdf non è un PDF leggibile.').waitFor();
  await tasto('Togli rotto.pdf').click();
  assert.ok(await tasto('Unisci').isDisabled());
  assert.deepEqual(fuori, []);
});

test('il colore scelto resta, e parte dal rosso', async () => {
  await apri('impostazioni');
  const v = (n) => p.evaluate((n) => document.documentElement.style.getPropertyValue(n), n);
  assert.equal(await v('--acc'), '#cf2c31');
  await tasto('Viola').click();
  await p.getByRole('switch', { name: /Sfondo colorato/ }).check();
  await p.getByRole('radio', { name: 'Chiaro' }).check();
  await p.reload();
  assert.equal(await v('--acc'), '#7a3fc2');
  assert.equal(await p.evaluate(() => document.querySelector('link[rel=apple-touch-icon]').getAttribute('href')), 'icone/viola.png');
  assert.ok(await p.getByRole('switch', { name: /Sfondo colorato/ }).isChecked());
  assert.equal(await p.evaluate(() => document.documentElement.style.colorScheme), 'light');
});

test('a 320 punti di larghezza non si esce dallo schermo', async () => {
  await apri('', { viewport: { width: 320, height: 640 }, screen: { width: 320, height: 640 } });
  for (const s of ['', 'impostazioni', 'qr', 'testo', 'trascrivi', 'password']) {
    await p.goto(`${sito.url}#/${s}`);
    await p.locator('h1').waitFor();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320), `/${s} mentre entra`);
    await p.waitForTimeout(400); // la schermata entra scorrendo di lato
    const m = await p.evaluate(() => ({ larga: document.documentElement.scrollWidth, schermo: document.documentElement.clientWidth, fuori: [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map((e) => e.outerHTML.slice(0, 80)) }));
    assert.ok(m.schermo === 320 && m.larga <= 320 && !m.fuori.length, `/${s} ${JSON.stringify(m)}`);
  }
});

test('una versione nuova si mette da sola dalla home, mai a metà di un lavoro', { skip: motore !== 'chromium' }, async () => {
  await apri();
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  const nuova = async (n) => {
    sito.finti.set('sw.js', Buffer.from((await readFile(join(import.meta.dirname, '../dist/sw.js'), 'utf8')).replace(/'app-\w+'/, `'app-prova${n}'`)));
    sito.finti.set('', Buffer.from((await readFile(join(import.meta.dirname, '../dist/index.html'), 'utf8')).replace('<body>', `<body data-versione="${n}">`)));
  };
  try {
    await p.getByRole('link', { name: 'Unisci' }).click();
    await scegli(p.getByRole('button', { name: /Scegli PDF e foto/ }), [await pdf('uno', 1)]);
    await nuova(1);
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration()).waiting);
    await p.waitForTimeout(300);
    await tasto('Togli uno.pdf').waitFor(); // il lavoro è ancora lì
    await tasto('Togli uno.pdf').click();
    await tasto('Indietro').click();
    await p.locator('body[data-versione="1"]').waitFor();
  } finally { sito.finti.clear(); }
});

// Playwright sa staccare la rete ai service worker solo in Chromium
test('dopo la prima volta funziona senza internet', { skip: motore !== 'chromium' }, async () => {
  await apri();
  await p.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await p.reload();
  await p.getByRole('link', { name: 'Unisci' }).click();
  await scegli(p.getByRole('button', { name: /Scegli PDF e foto/ }), [await pdf('uno', 1), await pdf('due', 1)]);
  await tasto('Unisci').click();
  assert.deepEqual(testi(await leggi((await salva()).dati)), ['uno 1', 'due 1']);
});

test('il link dell\'app per Android scarica il file anche a chi ha già aperto Multi-Tool', { skip: motore !== 'chromium' }, async () => {
  await apri();
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  const [d] = await Promise.all([p.waitForEvent('download'), p.goto(`${sito.url}multi-tool.apk`).catch(() => {})]);
  assert.equal(d.suggestedFilename(), 'multi-tool.apk');
  assert.deepEqual(await readFile(await d.path()), await readFile(join(campioni, '../android/multi-tool.apk')));
});
