"""Baut daten/lod.json aus den freien LOD-Daten (CC0, Zenter fir d'Lëtzebuerger Sprooch).

Aufruf: python3 tools/build_lod.py <Ordner mit lod-*.json und forms-*.json>
Die Eingabedateien stammen aus github.com/pierre-roth/letz-tools (Stand der Daten: 27.07.2026).
Eintrag: [id, lemma, ipa, wortart, plural, formen, bedeutungen]
Bedeutung: [de, fr, en, ausdruck, beispiel]
"""
import glob, json, os, re, sys

src = sys.argv[1]
forms = {}
def walk(x, out):
    if isinstance(x, str): out.update(re.sub(r"\([^)]*\)", " ", x).replace("!", "").split(" / "))
    elif isinstance(x, dict):
        for k, v in x.items():
            if k not in ("auxiliaryVerb", "presentPerfect", "pastPerfect", "conditionalPerfect"): walk(v, out)
    elif isinstance(x, list):
        for v in x: walk(v, out)
for f in glob.glob(os.path.join(src, "forms-*.json")):
    for e in json.load(open(f, encoding="utf8")):
        s = set(); walk(e.get("table"), s); forms[e["id"]] = s

def plurals(x):
    """Pluralangaben stehen je nach Eintrag am Wort oder an einer Bedeutung."""
    if isinstance(x, dict):
        for k, v in x.items():
            if k == "plural": yield from v or []
            elif k in ("units", "meanings"): yield from plurals(v)
    elif isinstance(x, list):
        for v in x: yield from plurals(v)

def tr(m, lang):
    out = ""
    for kind, text, *_ in m.get("translations", {}).get(lang, []):
        if kind in "tfd": out += (", " if out else "") + text
        elif out: out += f" ({text})"
    return out

rows = []
for f in sorted(glob.glob(os.path.join(src, "lod-*.json"))):
    for e in json.load(open(f, encoding="utf8")):
        fs, pos, plural, meanings = set(forms.get(e["id"], ())), [], [], []
        if e.get("n_rule_form"): fs.add(e["n_rule_form"])
        for s in e.get("structures", []):
            p = (s.get("pos") or "") + ("+" + s["gender"] if s.get("gender") else "")
            if p and p not in pos: pos.append(p)
            for pl in plurals(s):
                if isinstance(pl, dict):
                    if pl.get("form") and pl["form"] not in plural: plural.append(pl["form"])
                    fs.update(v for k, v in pl.items() if k in ("form", "n_rule_form") and isinstance(v, str))
            fs.update(x for x in s.get("past_participle", []) or [] if isinstance(x, str))
            for u in s.get("units", []):
                for m in u.get("meanings", []):
                    ex = next((x["text"] for x in m.get("examples", []) if x.get("text") and not x.get("gloss")), "")
                    row = [tr(m, "de"), tr(m, "fr"), tr(m, "en"), ", ".join(m.get("expression") or []), ex]
                    if any(row[:3]): meanings.append(row)
        if not meanings: continue
        fs = sorted(x for x in {w.strip("!. ") for w in fs} if x and " " not in x and x != e["lemma"] and x not in ("-", "—"))
        rows.append([e["id"], e["lemma"], e.get("ipa", ""), " ".join(pos), ", ".join(plural), " ".join(fs), meanings])
rows.sort(key=lambda r: r[1].lower())
out = os.path.join(os.path.dirname(__file__), "..", "daten", "lod.json")
json.dump(rows, open(out, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(len(rows), "Einträge,", os.path.getsize(out) // 1024, "KB")
