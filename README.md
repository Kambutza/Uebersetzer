# Übersetzer

Übersetzer für Deutsch, Luxemburgisch, Französisch und Englisch. Läuft im Browser und lässt sich auf den Home-Bildschirm legen.

- **Text:** eintippen, Sprache wird erkannt, Übersetzung mit Vorschlägen
- **Sprechen und Vorlesen**
- **Gespräch:** zwei Hälften auf einem Handy, die obere steht für dein Gegenüber richtig herum
- **Foto:** Text auf Schildern, Briefen und Speisekarten übersetzen
- **Wörter:** 27.883 Einträge aus dem Lëtzebuerger Online Dictionnaire, auch offline
- **Verlauf** und gemerkte Übersetzungen, nur auf dem eigenen Gerät

## Was wohin geht

| Funktion | Wo sie läuft |
| --- | --- |
| Übersetzen | [MyMemory](https://mymemory.translated.net), speichert Texte dauerhaft: nichts Vertrauliches eingeben |
| Aus dem Luxemburgischen | zuerst [LuxMT](https://luxasr.uni.lu/luxmt) der Universität Luxemburg, falls er Web-Apps zulässt (derzeit nicht), sonst MyMemory |
| Sprechen und Vorlesen | Browser und Gerät, für Deutsch, Französisch und Englisch. Luxemburgische Sätze über [sproochmaschinn.lu](https://sproochmaschinn.lu) |
| Wörterbuch, Texterkennung, Verlauf | auf dem Gerät |

## Dateien

`index.html`, `style.css`, `app.js` (die App), `sw.js` (offline), `daten/lod.json` (Wörterbuch, gebaut mit `tools/build_lod.py`), `texterkennung/` (Tesseract), `replica/` (Planung), `LIZENZEN.txt`
