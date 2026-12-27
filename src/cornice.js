// Il codice di youtube.html: chiede a YouTube quali sottotitoli ha un video e li scarica, senza account né cookie.
const CLIENTI = [{ clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 30 }, { clientName: 'IOS', clientVersion: '20.10.4', deviceModel: 'iPhone16,2' }];
const chiedi = async (u, dati) => {
  const r = await fetch(u, { credentials: 'omit', signal: AbortSignal.timeout(20000), ...dati });
  if (!r.ok) throw new Error(`YouTube ${r.status}`);
  return r.json();
};

async function video(id) {
  let esito, errore;
  for (const c of CLIENTI) {
    try {
      // text/plain: con application/json il browser farebbe prima una domanda a cui YouTube non risponde
      const j = await chiedi('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ context: { client: { ...c, hl: 'it', gl: 'IT' } }, videoId: id }) });
      const s = j.captions?.playerCaptionsTracklistRenderer ?? {}, d = j.videoDetails ?? {};
      const e = {
        stato: j.playabilityStatus?.status ?? '', perche: j.playabilityStatus?.reason ?? '', titolo: d.title ?? '', canale: d.author ?? '',
        voce: s.audioTracks?.[s.defaultAudioTrackIndex ?? 0]?.audioTrackId?.replace(/\.\d+$/, '') ?? '',
        tracce: (s.captionTracks ?? []).map((t) => ({ lingua: t.languageCode, auto: t.kind === 'asr', url: t.baseUrl })),
      };
      if (e.tracce.length) return e;
      if (!esito || e.stato === 'OK') esito = e;
    } catch (e) { errore = e; }
  }
  if (!esito) throw errore;
  return esito;
}
const testo = (url) => {
  const u = new URL(url, 'https://www.youtube.com');
  u.searchParams.set('fmt', 'json3');
  return chiedi(u.href);
};

addEventListener('message', async (e) => {
  if (e.source !== parent) return;
  const { n, video: id, testo: url } = e.data;
  try { parent.postMessage({ n, esito: await (id ? video(id) : testo(url)) }, '*'); } catch (err) { parent.postMessage({ n, errore: String(err?.message ?? err) }, '*'); }
});
parent.postMessage({ pronta: true }, '*');
