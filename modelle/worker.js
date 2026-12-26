// Übersetzt Deutsch, Französisch und Englisch ganz auf dem Gerät (Bergamot mit Modellen von Mozilla).
// Deutsch <-> Französisch läuft über Englisch.
import motor from './motor.mjs';
const hier = n => new URL(n, import.meta.url).href;
const VOKABEL = {deen: 'deen', ende: 'deen', fren: 'fren', enfr: 'fren'};
const EINSTELLUNG = `beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 128
max-length-factor: 2.0
`;
let m, dienst; const modelle = new Map();
async function speicher(datei, a) {
  const r = await fetch(hier(datei)); if (!r.ok) throw Error(datei);
  const b = new Int8Array(await r.arrayBuffer()), s = new m.AlignedMemory(b.length, a); s.getByteArrayView().set(b); return s;
}
async function modell(k) {
  if (modelle.has(k)) { const x = modelle.get(k); modelle.delete(k); modelle.set(k, x); return x; }
  if (!m) { m = await motor({locateFile: () => hier('motor.wasm'), print: () => {}, printErr: () => {}}); dienst = new m.BlockingService({cacheSize: 0}); }
  // Höchstens zwei Modelle gleichzeitig, damit der Speicher auf dem Handy reicht.
  while (modelle.size > 1) { const [alt, x] = modelle.entries().next().value; x.delete(); modelle.delete(alt); }
  const v = new m.AlignedMemoryList(), [mo, lex, vok] = await Promise.all([speicher(k + '.bin', 256), speicher(k + '.lex.bin', 64), speicher(VOKABEL[k] + '.spm', 64)]);
  v.push_back(vok); const x = new m.TranslationModel(EINSTELLUNG, mo, lex, v, null); modelle.set(k, x); return x;
}
async function uebersetze(zeilen, von, nach) {
  const wege = von === 'en' || nach === 'en' ? [von + nach] : [von + 'en', 'en' + nach], ms = [];
  for (const w of wege) ms.push(await modell(w));
  const ein = new m.VectorString(), o = new m.VectorResponseOptions();
  for (const z of zeilen) { ein.push_back(z); o.push_back({alignment: false, html: false, qualityScores: false}); }
  const r = ms.length > 1 ? dienst.translateViaPivoting(ms[0], ms[1], ein, o) : dienst.translate(ms[0], ein, o), aus = [];
  for (let i = 0; i < r.size(); i++) aus.push(r.get(i).getTranslatedText());
  for (const x of [r, ein, o]) x.delete();
  return aus;
}
let kette = Promise.resolve();
onmessage = ({data: {nr, zeilen, von, nach}}) => { kette = kette.then(async () => {
  try { postMessage({nr, aus: await uebersetze(zeilen, von, nach)}); } catch (e) { postMessage({nr, fehler: String(e?.message || e)}); }
}); };
