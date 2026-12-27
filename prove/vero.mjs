import playwright from 'playwright';
import { servi } from '../servi.mjs';
const s = await servi(), b = await playwright[process.env.BROWSER].launch(), { defaultBrowserType, ...ip } = playwright.devices['iPhone 14'], p = await (await b.newContext(ip)).newPage();
p.on('console', (m) => console.log('console', m.text())); p.on('response', async (r) => { if (r.url().includes('youtube.com')) console.log(r.status(), r.url().slice(0, 90), JSON.stringify(await r.request().allHeaders()), JSON.stringify(r.headers()['access-control-allow-origin'])); });
for (const id of ['dQw4w9WgXcQ', 'jNQXAC9IVRw']) {
  await p.goto(s.url + '#/'); await p.goto(s.url + '#/youtube');
  await p.getByLabel('Link del video').fill('https://youtu.be/' + id); await p.getByRole('button', { name: 'Trascrivi il video' }).click();
  await p.waitForTimeout(6000);
  console.log('ESITO', id, (await p.locator('textarea').inputValue({ timeout: 500 }).catch(() => 'niente')).slice(0, 200), '|', await p.locator('#avviso').textContent());
}
await b.close(); s.chiudi();
