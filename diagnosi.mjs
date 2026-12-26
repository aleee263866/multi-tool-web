import playwright from 'playwright';
import { servi } from './servi.mjs';
const s = await servi(), b = await playwright.webkit.launch(), { defaultBrowserType, ...ip } = playwright.devices['iPhone 14'];
for (const [nome, o] of [['iphone', ip], ['senza tocco', { ...ip, hasTouch: false, isMobile: false }], ['tocco non mobile', { ...ip, isMobile: false }]]) {
  const c = await b.newContext(o), p = await c.newPage(), log = [];
  p.on('console', (m) => log.push(m.text())); p.on('pageerror', (e) => log.push('ERR ' + e));
  await p.addInitScript(() => { for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'dragstart', 'click', 'selectstart']) addEventListener(t, (e) => console.log(t, e.pointerType, 'btn', e.button, 'prim', e.isPrimary, 'id', e.pointerId, Math.round(e.clientX), Math.round(e.clientY), e.target.className || e.target.tagName), true); });
  await p.goto(s.url + '#/unisci');
  const [x] = await Promise.all([p.waitForEvent('filechooser'), p.locator('.scegli').click()]);
  await x.setFiles(['uno', 'due', 'tre'].map((n) => ({ name: n + '.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })));
  await p.waitForTimeout(500); log.length = 0;
  const q = async (n) => { const r = await p.locator('button.presa').nth(n).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const i = await q(2), f = await q(0);
  await p.mouse.move(...i); await p.mouse.down();
  for (let k = 1; k <= 6; k++) { await p.mouse.move(i[0], i[1] + (f[1] - i[1]) * k / 6); await p.waitForTimeout(40); }
  log.push('IN MANO ' + await p.locator('[data-in-mano]').count());
  await p.mouse.up(); await p.waitForTimeout(300);
  console.log(`== ${nome} pointerevent=${await p.evaluate(() => typeof PointerEvent)} ordine=${await p.locator('.elenco b').allTextContents()}\n` + log.join('\n'));
  await c.close();
}
await b.close(); s.chiudi();
