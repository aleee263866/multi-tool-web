// Il modello che riconosce il parlato: 10 lingue, italiano compreso. Pesa troppo per stare nel repository, quindi si scarica
// una volta in .modello/ dalla pagina di sherpa-onnx, e si usa solo se è proprio quello.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const NOME = 'sherpa-onnx-nemo-fast-conformer-transducer-be-de-en-es-fr-hr-it-pl-ru-uk-20k-int8', DOVE = join(import.meta.dirname, '.modello');
const FILE = {
  encoder: ['encoder.int8.onnx', '0d7bdc422e47f2d6d0f441f1a9e3c555590c6d027c8a2ff5a47dceab8c4ea9b9'],
  decoder: ['decoder.int8.onnx', '5d4284672cf653c886e7272b56a62729d588d42151c49218a34f5042fded2049'],
  joiner: ['joiner.int8.onnx', '7c166500bfa503a26a0e8ac7245da12be07298a92aa5a4b565a334ee6109d166'],
  vocaboli: ['tokens.txt', 'bc7068b51c00a995dd9562385768b45a9f8ca41fffa5cb11137bdbcc04e7f6f0'],
};
async function leggi() {
  const v = {};
  for (const [k, [f, firma]] of Object.entries(FILE)) {
    v[k] = await readFile(join(DOVE, NOME, f));
    if (createHash('sha256').update(v[k]).digest('hex') !== firma) throw new Error(`${f} non è quello atteso`);
  }
  return v;
}

export async function prendiModello() {
  const v = await leggi().catch(async () => {
    console.log('Scarico il modello del parlato (100 MB)');
    const r = await fetch(`https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${NOME}.tar.bz2`);
    if (!r.ok) throw new Error(`Modello del parlato: ${r.status}`);
    await mkdir(DOVE, { recursive: true });
    await writeFile(join(DOVE, 'modello.tar.bz2'), Buffer.from(await r.arrayBuffer()));
    execFileSync('tar', ['xjf', 'modello.tar.bz2', '--no-same-owner'], { cwd: DOVE });
    return leggi();
  });
  const segni = [];
  for (const riga of v.vocaboli.toString().trimEnd().split('\n')) { const i = riga.lastIndexOf(' '); segni[Number(riga.slice(i + 1))] = riga.slice(0, i); }
  return { ...v, vocaboli: segni };
}
