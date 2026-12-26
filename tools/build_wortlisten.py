"""Baut daten/worte-<sprache>.txt für die Rechtschreibhilfe: häufige Wörter aus wordfreq, häufigste zuerst."""
import os, re
import wordfreq
aus = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "daten")
for l, n in (("de", 90000), ("fr", 70000), ("en", 50000)):
    w, da = [], set()
    for x in wordfreq.iter_wordlist(l, "large"):
        for t in re.split(r"['’]", x):
            if len(t) > 1 and t not in da and re.fullmatch(r"[a-zà-ÿœß-]+", t): da.add(t); w.append(t)
        if len(w) >= n: break
    open(os.path.join(aus, f"worte-{l}.txt"), "w", encoding="utf8").write("\n".join(w))
    print(l, len(w))
