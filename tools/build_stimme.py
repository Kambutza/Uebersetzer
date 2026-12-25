"""Verkleinert die luxemburgische Piper-Stimme und die Lautschrift-Daten für den Browser.

Aufruf: python3 tools/build_stimme.py <Ordner vits-piper-lb_LU-marylux-medium> <Ordner piper-wasm/build>
Gewichte werden als float16 gespeichert und beim Laden auf float32 zurückgewandelt.
"""
import json, os, re, sys
import numpy as np, onnx
from onnx import TensorProto, helper, numpy_helper

voice, wasm = sys.argv[1:3]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "stimme")
m = onnx.load(os.path.join(voice, "lb_LU-marylux-medium.onnx"))
casts = []
for t in m.graph.initializer:
    if t.data_type != TensorProto.FLOAT: continue
    a = numpy_helper.to_array(t)
    if a.size < 512 or np.abs(a).max() > 6e4: continue
    name = t.name
    t.CopyFrom(numpy_helper.from_array(a.astype(np.float16), name + "_f16"))
    casts.append(helper.make_node("Cast", [name + "_f16"], [name], to=TensorProto.FLOAT))
nodes = casts + list(m.graph.node); del m.graph.node[:]; m.graph.node.extend(nodes)
del m.metadata_props[:]
onnx.save(m, os.path.join(out, "lb.onnx"))
c = json.load(open(os.path.join(voice, "lb_LU-marylux-medium.onnx.json")))
json.dump({"rate": c["audio"]["sample_rate"], "voice": c["espeak"]["voice"], **c["inference"], "ids": c["phoneme_id_map"]}, open(os.path.join(out, "lb.json"), "w"), ensure_ascii=False)

# Lautschrift: nur die Dateien für Luxemburgisch behalten
js = open(os.path.join(wasm, "piper_phonemize.js"), encoding="utf8").read()
data = open(os.path.join(wasm, "piper_phonemize.data"), "rb").read()
hit = re.search(r'loadPackage\((\{.*?"remote_package_size":\s*\d+\})\)', js, re.S)
meta = json.loads(hit.group(1)); keep, blob = [], b""
for f in meta["files"]:
    if re.search(r"/(phontab|phonindex|phondata|intonations|lb_dict|lang/gmw/lb)$", f["filename"]):
        teil = data[f["start"]:f["end"]]; keep.append({**f, "start": len(blob), "end": len(blob) + len(teil)}); blob += teil
meta.update(files=keep, remote_package_size=len(blob))
js = js[:hit.start(1)] + json.dumps(meta) + js[hit.end(1):]
open(os.path.join(out, "lautschrift.mjs"), "w", encoding="utf8").write(js + "\nexport default createPiperPhonemize;\n")
open(os.path.join(out, "lautschrift.data"), "wb").write(blob)
print([f["filename"] for f in keep], len(casts), "Gewichte")
