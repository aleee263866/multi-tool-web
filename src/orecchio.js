// Il modello che ascolta. Non sa da dove arrivano i suoi file: li riceve già scaricati.
import * as ort from 'onnxruntime-web/wasm';
import { HZ, parole, spettro } from './suoni.js';

const VUOTO = 2560, STATO = 640, BORDO = 0.25;

/** `parti`: { encoder, decoder, joiner } come Uint8Array, `vocaboli` l'elenco dei segni, `motore` il .wasm di ONNX Runtime. */
export async function apriOrecchio({ parti, vocaboli, motore }) {
  // Un solo filo: per averne di più il sito dovrebbe mandare intestazioni che GitHub Pages non permette
  Object.assign(ort.env.wasm, { numThreads: 1, proxy: false, ...(motore && { wasmBinary: motore }) });
  ort.env.logLevel = 'error';
  const apri = async (k) => { const s = await ort.InferenceSession.create(parti[k], { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); delete parti[k]; return s; };
  const enc = await apri('encoder'), dec = await apri('decoder'), join = await apri('joiner');
  const intero = (n) => new ort.Tensor('int32', Int32Array.of(n), [1]);
  const predici = async (id, h, c) => { const r = await dec.run({ targets: new ort.Tensor('int32', Int32Array.of(id), [1, 1]), target_length: intero(1), 'states.1': h, 'onnx::LSTM_3': c }); return { g: r[dec.outputNames[0]], h: r[dec.outputNames[2]], c: r[dec.outputNames[3]] }; };
  let inizio;

  /** Le parole dette in un pezzo di audio a 16000 Hz, coi secondi contati da `da`. */
  return async function ascolta(audio, da = 0) {
    // Un po' di silenzio intorno: senza, si perde la prima parola quando il parlato comincia subito
    const largo = new Float32Array(audio.length + 2 * BORDO * HZ);
    largo.set(audio, BORDO * HZ);
    const m = spettro(largo);
    const r = await enc.run({ audio_signal: new ort.Tensor('float32', m.dati, [1, m.bande, m.quadri]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(m.quadri)), [1]) });
    const { data, dims: [, larghi, istanti] } = r[enc.outputNames[0]], segni = [], f = new Float32Array(larghi);
    const zero = () => new ort.Tensor('float32', new Float32Array(STATO), [1, 1, STATO]);
    inizio ??= await predici(VUOTO, zero(), zero());
    let p = inizio;
    for (let t = 0; t < istanti; t++) {
      for (let k = 0; k < larghi; k++) f[k] = data[k * istanti + t];
      const e = new ort.Tensor('float32', f, [1, larghi, 1]);
      for (let giro = 0; giro < 8; giro++) {
        const l = (await join.run({ [join.inputNames[0]]: e, [join.inputNames[1]]: p.g }))[join.outputNames[0]].data;
        let id = 0;
        for (let k = 1; k < l.length; k++) if (l[k] > l[id]) id = k;
        if (id === VUOTO) break;
        segni.push({ t, id });
        p = await predici(id, p.h, p.c);
      }
    }
    return parole(segni, vocaboli, largo.length / HZ / istanti).map((x) => ({ da: da + Math.max(0, x.da - BORDO), testo: x.testo }));
  };
}
