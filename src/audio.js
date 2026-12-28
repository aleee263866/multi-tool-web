// L'audio di un video, letto un pezzetto alla volta: anche un file da un giga non passa mai tutto per la memoria.
import { ADTS, AudioSampleSink, BlobSource, FLAC, Input, MATROSKA, MP3, MP4, OGG, QTFF, WAVE, WEBM } from 'mediabunny';
import { Detto } from './parti.js';
import { HZ, ricampiona } from './suoni.js';

const TROPPO = 150e6;

/** { durata, pezzi }: `pezzi()` dà via via { audio, fino } a 16000 Hz, una voce sola; `fino` sono i secondi letti. */
export async function apriAudio(f) {
  const file = new Input({ formats: [MP4, QTFF, WEBM, MATROSKA, MP3, WAVE, OGG, ADTS, FLAC], source: new BlobSource(f) });
  let traccia;
  try { traccia = await file.getPrimaryAudioTrack(); } catch { return aMano(f); } // un formato che non conosciamo: magari il telefono sì
  if (!traccia) throw new Detto('In questo file non c\'è audio.');
  if (!(await traccia.canDecode().catch(() => false))) return aMano(f);
  const durata = await traccia.computeDuration();
  return {
    durata,
    async *pezzi() {
      let cambia, hz, qui = 0;
      for await (const s of new AudioSampleSink(traccia).samples()) {
        try {
          if (hz !== s.sampleRate) { hz = s.sampleRate; cambia = ricampiona(hz); }
          const n = s.numberOfFrames, v = new Float32Array(n), uno = new Float32Array(n), buco = Math.round((s.timestamp - qui) * hz);
          for (let c = 0; c < s.numberOfChannels; c++) { s.copyTo(uno, { format: 'f32-planar', planeIndex: c }); for (let i = 0; i < n; i++) v[i] += uno[i] / s.numberOfChannels; }
          // Se l'audio comincia dopo o salta, il silenzio in mezzo tiene giusti i minuti
          if (buco > hz / 20) yield { audio: cambia(new Float32Array(Math.min(buco, hz * 600))), fino: s.timestamp };
          qui = s.timestamp + n / hz;
          yield { audio: cambia(v), fino: qui };
        } finally { s.close(); }
      }
    },
  };
}

/** Per i telefoni meno recenti: decodifica tutto in una volta, quindi solo file non troppo grandi. */
async function aMano(f) {
  if (f.size > TROPPO) throw new Detto('Questo file è troppo pesante per questo telefono. Prova con uno più corto.');
  let b;
  try { b = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await f.arrayBuffer()); } catch { throw new Detto('Non riesco a leggere l\'audio di questo file.'); }
  const v = new Float32Array(b.length);
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < v.length; i++) v[i] += d[i] / b.numberOfChannels; }
  return { durata: b.duration, async *pezzi() { for (let i = 0; i < v.length; i += HZ * 10) yield { audio: v.slice(i, i + HZ * 10), fino: Math.min(b.duration, i / HZ + 10) }; } };
}
