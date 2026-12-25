# Übersetzer

Übersetzer für Deutsch, Luxemburgisch, Französisch und Englisch. Läuft im Browser und lässt sich auf den Home-Bildschirm legen.

- **Text:** eintippen, Sprache wird erkannt, Übersetzung mit Vorschlägen
- **Sprechen** auf Deutsch, Französisch und Englisch, **Vorlesen** in allen vier Sprachen
- **Gespräch:** zwei Hälften auf einem Handy, die obere steht für dein Gegenüber richtig herum
- **Foto:** Text auf Schildern, Briefen und Speisekarten übersetzen
- **Wörter:** 27.883 Einträge aus dem Lëtzebuerger Online Dictionnaire, auch offline
- **Verlauf** und gemerkte Übersetzungen, nur auf dem eigenen Gerät

## Was wohin geht

| Funktion | Wo sie läuft |
| --- | --- |
| Übersetzen | [MyMemory](https://mymemory.translated.net), speichert Texte dauerhaft: nichts Vertrauliches eingeben |
| Sprechen | Spracherkennung des Browsers: Deutsch, Französisch, Englisch |
| Vorlesen | auf dem Gerät, auch Luxemburgisch |
| Wörterbuch, Texterkennung, Verlauf | auf dem Gerät |

## Dateien

`index.html`, `style.css`, `app.js` (die App), `sw.js` (offline), `daten/lod.json` (Wörterbuch, gebaut mit `tools/build_lod.py`), `texterkennung/` (Tesseract), `stimme/` (luxemburgische Stimme, gebaut mit `tools/build_stimme.py`), `replica/` (Planung), `LIZENZEN.txt`
