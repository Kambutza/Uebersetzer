# Recon map: DeepL Übersetzer (iOS, als Web-App nachempfunden)

Scope: Text, Sprache, Gespräch, Foto, Wörterbuch, Verlauf. Nur öffentliche Quellen, kein Konto, kein fremder Code.
For: eigener Gebrauch, Deutsch, Luxemburgisch, Französisch, Englisch
Date: 2026-12-25

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | App Store | https://apps.apple.com/de/app/deepl-translate/id1552407475 | Funktionsliste |
| 2 | Mobile Apps | https://www.deepl.com/de/mobile-apps | Sprechen, Vorlesen, Foto, Dateien |
| 3 | Funktionen | https://www.deepl.com/de/features | Glossar, Alternativen, Anrede |

## Core loop

Text hinein, sofort eine brauchbare Übersetzung heraus, kopieren oder vorlesen.

## Screens

Aus der Funktionsliste abgeleitet, nicht aus der App abgelesen.

| ID | screen | purpose | states |
| --- | --- | --- | --- |
| S01 | Text | tippen, übersetzen, Vorschläge | leer, wartet, fertig, Fehler, Limit |
| S02 | Gespräch | zu zweit abwechselnd sprechen | leer, hört zu, fertig, Mikrofon gesperrt |
| S03 | Foto | Text im Bild übersetzen | leer, liest, übersetzt, kein Text |
| S04 | Wörter | nachschlagen, anhören | leer, lädt, Treffer, nichts gefunden |
| S05 | Verlauf | wiederfinden, merken | leer, gefüllt, Suche |
| S06 | Einstellungen | Limit, Dienste, Datenschutz | normal, Prüfung |

## Flows

```
F01 Text übersetzen      S01, 0 Klicks nach dem Tippen; Rand: gleiche Sprache, Limit, offline
F02 Gespräch             S02, 1 Klick je Satz; Rand: Sprache nicht erkannt, keine Stimme
F03 Foto übersetzen      S03, 2 Klicks; Rand: kein Text, falsche Sprache
F04 Wort nachschlagen    S01 -> S04, 1 Klick; Rand: gebeugte Form
F05 Wieder öffnen        S05 -> S01, 2 Klicks
```

## Inferred data model

```
Translation  von, nach, quelle, ziel, zeit, gemerkt     evidence: Quelle 1; confidence: high
Word         lemma, ipa, art, formen, bedeutungen       evidence: LOD-Daten; confidence: high
```

## Feature matrix

Siehe `features.csv`.

## Out of scope

- Das Sprachmodell von DeepL, Konto und Bezahlpakete, über 100 Sprachen

## Size

Screens 6, flows 5, entities 2. Hard parts: Übersetzung ohne eigenen Server, luxemburgische Sprache, Mikrofon auf dem iPhone. Size: M.
