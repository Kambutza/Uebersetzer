# Übersetzer

Übersetzer für Deutsch, Luxemburgisch, Französisch und Englisch. Läuft im Browser und lässt sich auf den Home-Bildschirm legen.

- **Text:** eintippen, Sprache wird erkannt, Übersetzung mit Vorschlägen
- **Sprechen** auf Deutsch, Französisch und Englisch, **Vorlesen** in allen vier Sprachen
- **Gespräch:** zwei Hälften auf einem Handy, die obere steht für dein Gegenüber richtig herum
- **Live-Kamera:** Kamera auf einen Text halten, die Übersetzung erscheint darüber
- **Foto:** Text auf Schildern, Briefen und Speisekarten übersetzen
- **Wörter:** 27.883 luxemburgische Wörter, auch offline
- **Verlauf** und gemerkte Übersetzungen, nur auf dem eigenen Gerät

## Was wohin geht

| Funktion | Wo sie läuft |
| --- | --- |
| Übersetzen: Deutsch, Französisch, Englisch | auf dem Gerät, nach dem ersten Laden auch offline |
| Übersetzen: Luxemburgisch | über einen Übersetzungsdienst im Internet, der Texte dauerhaft speichert: nichts Vertrauliches eingeben |
| Sprechen | Spracherkennung des Browsers: Deutsch, Französisch, Englisch |
| Vorlesen | auf dem Gerät, auch Luxemburgisch |
| Wörterbuch, Texterkennung, Verlauf | auf dem Gerät |

## Dateien

`index.html`, `style.css`, `app.js` (die App), `sw.js` (offline), `daten/lod.json` (Wörterbuch, gebaut mit `tools/build_lod.py`), `texterkennung/` (Tesseract), `modelle/` (Übersetzung), `stimme/` (luxemburgische Stimme, gebaut mit `tools/build_stimme.py`), `replica/` (Planung), `LIZENZEN.txt`
