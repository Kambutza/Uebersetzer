// Luxemburgische Stimme, läuft ganz auf dem Gerät: Text -> Lautschrift (eSpeak NG) -> Ton (Piper).
import * as ort from './ort.wasm.bundle.min.mjs';
import lautschrift from './lautschrift.mjs';
const hier = n => new URL(n, import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = {wasm: hier('ort-wasm-simd-threaded.wasm')};
let bereit;
const laden = () => bereit ||= (async () => {
  const [k, modell] = await Promise.all([fetch(hier('lb.json')).then(r => r.json()), fetch(hier('lb.onnx')).then(r => { if (!r.ok) throw Error('Stimme fehlt'); return r.arrayBuffer(); })]);
  return {k, s: await ort.InferenceSession.create(modell, {executionProviders: ['wasm']})};
})().catch(e => { bereit = null; throw e; });
async function laute(text, k) {
  let aus = '';
  const m = await lautschrift({print: t => aus += t + '\n', printErr: () => {}, locateFile: n => hier(n.endsWith('.wasm') ? 'lautschrift.wasm' : 'lautschrift.data')});
  m.callMain(['-l', k.voice, '--input', JSON.stringify([{text}]), '--espeak_data', '/espeak-ng-data']);
  return JSON.parse(aus.trim().split('\n')[0]).phonemes;
}
function wav(teile, rate) {
  const n = teile.reduce((a, t) => a + t.length, 0), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), t = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  let max = .01; for (const x of teile) for (const y of x) if (Math.abs(y) > max) max = Math.abs(y);
  t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 2, true);
  let o = 44; for (const x of teile) for (const y of x) { v.setInt16(o, y / max * 30000, true); o += 2; }
  return new Blob([b], {type: 'audio/wav'});
}
let kette = Promise.resolve();
onmessage = e => { const {nr, text} = e.data; kette = kette.then(async () => {
  try {
    const {k, s} = await laden(), teile = [];
    for (const satz of text.match(/[^.!?…\n]+[.!?…]*/g) || [text]) {
      if (!/[\p{L}\p{N}]/u.test(satz)) continue;
      const p = await laute(satz.trim(), k), ids = [...k.ids['^']];
      ids.push(...k.ids._); for (const x of p) if (k.ids[x]) ids.push(...k.ids[x], ...k.ids._); ids.push(...k.ids.$);
      const r = await s.run({input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]), scales: new ort.Tensor('float32', Float32Array.of(k.noise_scale, k.length_scale, k.noise_w), [3])});
      teile.push(r[s.outputNames[0]].data.slice(), new Float32Array(k.rate * .25));
    }
    postMessage({nr, wav: wav(teile, k.rate)});
  } catch (f) { postMessage({nr, fehler: String(f?.message || f)}); }
}); };
