'use strict';
const $ = id => document.getElementById(id);
const SPRACHEN = {
  de: {name: 'Deutsch', stimme: 'de-DE', ocr: 'deu', leer: 'Tippe zum Sprechen auf das Mikrofon'},
  lb: {name: 'Luxemburgisch', stimme: 'lb-LU', ocr: 'ltz', leer: 'Dréckt op de Mikro fir ze schwätzen'},
  fr: {name: 'Französisch', stimme: 'fr-FR', ocr: 'fra', leer: 'Touchez le micro pour parler'},
  en: {name: 'Englisch', stimme: 'en-GB', ocr: 'eng', leer: 'Tap the microphone to speak'},
};

/* ---------- Speicher (nur auf dem Gerät) ---------- */
const lies = (k, sonst) => { try { const v = localStorage.getItem('uebersetzer.' + k); return v === null ? sonst : JSON.parse(v); } catch { return sonst; } };
const merke = (k, v) => { try { localStorage.setItem('uebersetzer.' + k, JSON.stringify(v)); } catch {} };
const opt = Object.assign({von: 'auto', nach: 'lb', a: 'de', b: 'fr', fVon: 'auto', fNach: 'de', verlauf: true, laut: true, mail: ''}, lies('opt', {}));
const sichern = () => merke('opt', opt);
let verlauf = lies('verlauf', []);

let toastUhr;
function toast(t, link, vorher) {
  const k = $('toast'); k.replaceChildren(t);
  if (link) { const a = el('a', {href: link, target: '_blank', rel: 'noopener', textContent: 'Sproochmaschinn öffnen'}); a.onclick = vorher || null; k.append(a); }
  k.classList.add('da'); clearTimeout(toastUhr); toastUhr = setTimeout(() => k.classList.remove('da'), link ? 9000 : 3800);
}
const el = (tag, attr = {}, ...kinder) => { const e = document.createElement(tag); for (const k in attr) k in e && k !== 'list' ? e[k] = attr[k] : e.setAttribute(k, attr[k]); e.append(...kinder.filter(x => x != null)); return e; };
const symbol = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + n); s.append(u); return s; };
const tauscheSymbol = (b, n) => b.querySelector('use').setAttribute('href', '#i-' + n);

/* ---------- Sprache erkennen ---------- */
const HAEUFIG = {
  de: 'der die das und ist nicht ich du er sie es wir ihr ein eine einen einem einer zu mit auf für von den dem des im am auch wie was wo wann warum haben habe hat hast sind bin bist war werden wird kann können möchte bitte danke guten morgen tag abend heute aber oder wenn dass sehr mir mich dir dich uns noch nur schon kein keine nach bei aus über mein dein geht gehen gibt hallo ja nein verkaufen vom zum zur beim unter man alle vielen',
  lb: 'de d den dat ass an ech du hien hatt si mir dir en eng engem enger ze mat op fir vun dem um och wéi wat wou wéini firwat hunn hu huet hues sinn sidd bass war waren ginn gëtt kann kënnen wëll merci moien gudden owend haut mee oder wann datt ganz eis nach nëmmen schonn villmools pardon wëllt keen keng no bei aus iwwer mäin däin geet goen gëtt et wier hätt net awer äddi wann ier gutt jo nee méi wëllkomm',
  fr: 'le la les un une des et est ne pas je tu il elle nous vous ils elles à au aux avec pour de du dans sur ce cette ces comment quoi où quand pourquoi avoir ai as a avons avez ont suis es sommes êtes sont peux peut voudrais bonjour merci bonsoir aujourd hui mais ou si que qui très mon ma mes ton ta votre plus encore déjà par chez y en oui non plaît salut va beaucoup merci bien tout même fait être cela ça ici',
  en: 'the a an and is not i you he she it we they to with on for of in at also how what where when why have has had are am was were will would can could please thanks thank good morning evening today but or if that this very my your our me him her us still only already no yes from about hello be been do does did there which who',
};
const HMENGE = Object.fromEntries(Object.entries(HAEUFIG).map(([k, v]) => [k, new Set(v.split(' '))]));
const zerlege = t => t.toLowerCase().replace(/’/g, "'").match(/[\p{L}]+/gu) || [];
function erkenne(text) {
  const w = zerlege(text), p = {de: 0, lb: 0, fr: 0, en: 0};
  for (const x of w) {
    for (const s in p) if (HMENGE[s].has(x)) p[s] += 1;
    if (/ë/.test(x) && !/[ïç]/.test(x)) p.lb += 1.2;
    if (/éi|äi|ëtt|uewe|iwwer/.test(x)) p.lb += 1.2;
    if (/[çèêàùœ]|eux$|aient$/.test(x)) p.fr += 1.2;
    if (/é/.test(x)) { p.fr += .5; p.lb += .4; }
    if (/ß|[öü]|ung$|heit$|keit$|lich$/.test(x)) p.de += .8;
    if (/ing$|tion$|th|wh/.test(x)) p.en += .35;
    if (LOD && w.length < 4 && LOD.form.has(norm(x))) p.lb += .3;
  }
  const r = Object.entries(p).sort((a, b) => b[1] - a[1]);
  return r[0][1] > 0 && r[0][1] > r[1][1] ? r[0][0] : null;
}

/* ---------- Übersetzen ---------- */
const heute = () => new Date().toLocaleDateString('sv');
function verbrauch(plus = 0) { let v = lies('verbrauch', {}); if (v.tag !== heute()) v = {tag: heute(), z: 0}; if (plus) { v.z += plus; merke('verbrauch', v); } return v.z; }
const bytes = t => new TextEncoder().encode(t).length;
// MyMemory nimmt höchstens 500 Bytes je Anfrage: an Satzgrenzen teilen, notfalls an Wörtern.
function stuecke(zeile, max = 480) {
  const teile = zeile.match(/[^.!?…]+(?:[.!?…]+["“”»)]*|$)\s*|[.!?…]+\s*/g) || [zeile], out = [];
  for (const t of teile) {
    for (const w of bytes(t) > max ? t.match(/\S+\s*|\s+/g) : [t]) {
      if (out.length && bytes(out[out.length - 1] + w) <= max) out[out.length - 1] += w;
      else if (bytes(w) > max) for (let i = 0; i < w.length; i += 100) out.push(w.slice(i, i + 100));
      else out.push(w);
    }
  }
  return out;
}
class Fehler extends Error {}
// Dienst lässt keine fremden Web-Apps zu: auf seine eigene Seite verweisen.
class Umweg extends Fehler {}
const entwirre = t => new DOMParser().parseFromString(t, 'text/html').documentElement.textContent;
const speicher = new Map();
async function holen(url, o = {}, ms = 15000) {
  const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), ms), weiter = () => ab.abort();
  if (o.signal?.aborted) ab.abort(); o.signal?.addEventListener('abort', weiter);
  try { return await fetch(url, {...o, signal: ab.signal, referrerPolicy: 'no-referrer'}); }
  finally { clearTimeout(uhr); o.signal?.removeEventListener('abort', weiter); }
}
async function mymemory(text, von, nach, signal) {
  const q = new URLSearchParams({q: text, langpair: von + '|' + nach});
  if (opt.mail) q.set('de', opt.mail);
  let r, j;
  try { r = await holen('https://api.mymemory.translated.net/get?' + q, {signal}); j = await r.json(); }
  catch (e) {
    if (signal?.aborted) throw e;
    throw new Fehler(navigator.onLine === false ? 'Keine Internetverbindung. Das Wörterbuch geht auch offline.' : 'Der Übersetzungsdienst antwortet nicht. Versuch es gleich noch einmal.');
  }
  const t = j.responseData?.translatedText || '';
  if (r.status === 429 || +j.responseStatus === 429 || j.quotaFinished === true || /^MYMEMORY WARNING/i.test(t))
    throw new Fehler('Das Tageslimit ist erreicht. ' + (opt.mail ? 'Morgen geht es weiter.' : 'Mit einer E-Mail-Adresse in den Einstellungen wird es höher.'));
  if (+j.responseStatus !== 200 || !t) throw new Fehler('Dieser Text ließ sich nicht übersetzen.');
  verbrauch([...text].length);
  const m = (j.matches || []).filter(x => x.translation);
  // Fremde Einträge im Übersetzungsspeicher sind oft ungenau, darum hat die maschinelle Fassung Vorrang.
  const masch = m.find(x => /MT/.test(x['created-by'] || '') || x.reference === 'Machine Translation.');
  const haupt = entwirre(masch ? masch.translation : t).trim();
  const alt = m.filter(x => +x.match >= .95).map(x => entwirre(x.translation).trim());
  return {t: haupt, alt: [...new Set([entwirre(t).trim(), ...alt])].filter(x => x && x !== haupt).slice(0, 4), dienst: 'MyMemory'};
}
let luxmtAus = false;
const textAus = d => typeof d === 'string' ? d : Array.isArray(d) ? textAus(d[0]) : d && typeof d === 'object' ? textAus(d.translation ?? d.translated_text ?? d.translatedText ?? d.output ?? d.result) : '';
async function luxmt(text, nach, signal) {
  const r = await holen('https://luxasr.uni.lu/luxmt/translate', {method: 'POST', signal, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text, source_lang: 'lb', target_lang: nach, summary: false, plain_language: false})}, 25000);
  if (!r.ok) throw new Error('LuxMT ' + r.status);
  const t = textAus(await r.json()).trim();
  if (!t) throw new Error('LuxMT leer');
  return {t, alt: [], dienst: 'LuxMT, Universität Luxemburg'};
}
async function uebersetze(text, von, nach, signal) {
  if (von === nach || !text.trim()) return {t: text, alt: [], dienst: ''};
  const key = [von, nach, text].join('\u0001');
  if (speicher.has(key)) return speicher.get(key);
  let erg;
  if (von === 'lb' && !luxmtAus && text.length <= 5000) {
    try { erg = await luxmt(text, nach, signal); }
    catch (e) { if (signal?.aborted) throw e; luxmtAus = true; }
  }
  if (!erg) {
    const zeilen = text.split('\n'), aus = []; let alt = [];
    for (const z of zeilen) {
      if (!/[\p{L}]/u.test(z)) { aus.push(z); continue; }
      let s = '';
      for (const st of stuecke(z)) {
        const k = ['s', von, nach, st.trim()].join('\u0001');
        let e = speicher.get(k);
        if (!e) { e = /[\p{L}\p{N}]/u.test(st) ? await mymemory(st.trim(), von, nach, signal) : {t: st.trim(), alt: []}; speicher.set(k, e); }
        s += (s ? ' ' : '') + e.t; alt = alt.length || s !== e.t ? [] : e.alt;
      }
      aus.push(s);
    }
    erg = {t: aus.join('\n'), alt: zeilen.length === 1 && text.length < 80 ? alt : [], dienst: 'MyMemory'};
  }
  speicher.set(key, erg);
  if (speicher.size > 600) speicher.delete(speicher.keys().next().value);
  return erg;
}

/* ---------- Wörterbuch (LOD, liegt in der App) ---------- */
let LOD = null, lodLaedt;
const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/œ/g, 'oe');
const genau = t => t.toLowerCase();
function lod() {
  return lodLaedt ||= fetch('daten/lod.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
    const form = new Map();
    const dazu = (w, i) => { const k = norm(w), l = form.get(k); if (l) { if (!l.includes(i)) l.push(i); } else form.set(k, [i]); };
    d.forEach((e, i) => { dazu(e[1], i); if (e[5]) for (const f of e[5].split(' ')) dazu(f, i); });
    const such = d.map(e => [0, 1, 2].map(n => norm(e[6].map(b => b[n].replace(/\([^)]*\)/g, '')).join(', ')).replace(/\s+/g, ' ').replace(/ ,/g, ',').trim()));
    return LOD = {d, form, such};
  }).catch(e => { lodLaedt = null; throw e; });
}
function finde(q) {
  const n = norm(q.trim()), g = genau(q.trim()); if (!n) return [];
  const punkte = new Map(), gib = (i, p) => { if ((punkte.get(i) || 0) < p) punkte.set(i, p); };
  for (const i of LOD.form.get(n) || []) { const l = LOD.d[i][1]; gib(i, genau(l) === g ? 100 : (' ' + genau(LOD.d[i][5]) + ' ').includes(' ' + g + ' ') ? 96 : norm(l) === n ? 88 : 84); }
  const re = new RegExp('(?:^|, )(?:(?:to|se|sich|s\') ?)?' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=,|$| \\()');
  LOD.d.forEach((e, i) => {
    if (n.length > 1 && norm(e[1]).startsWith(n)) gib(i, 60 - Math.min(20, e[1].length - n.length));
    LOD.such[i].forEach(t => {
      const m = re.exec(t); if (m) { gib(i, (m.index === 0 ? 97 : 78) - Math.min(8, m.index / 20)); return; }
      if (n.length > 3 && (' ' + t).includes(' ' + n)) gib(i, 34);
    });
  });
  return [...punkte].sort((a, b) => b[1] - a[1] || LOD.d[a[0]][1].length - LOD.d[b[0]][1].length).slice(0, 25).map(x => LOD.d[x[0]]);
}
const ART = {SUBST: 'Substantiv', VRB: 'Verb', ADJ: 'Adjektiv', ADV: 'Adverb', PRON: 'Pronomen', PREP: 'Präposition', CONJ: 'Konjunktion', INTERJ: 'Ausruf', NP: 'Name', NB: 'Zahl', ART: 'Artikel', PART: 'Partikel', VRBPART: 'Verbpartikel'};
const GEN = {M: 'männlich', F: 'weiblich', N: 'sächlich', MF: 'männlich/weiblich', MN: 'männlich/sächlich', FN: 'weiblich/sächlich'};
const artText = p => p.split(' ').filter(x => ART[x.split('+')[0]]).map(x => { const [a, g] = x.split('+'); return ART[a] + (GEN[g] ? ', ' + GEN[g] : ''); }).join('; ');
const lodTon = id => 'https://lod.lu/uploads/AAC/' + id.toLowerCase() + '.m4a';
function wortKarte(e) {
  const [id, lemma, ipa, pos, pl, , bed] = e, k = el('div', {className: 'wort'});
  const ton = el('button', {className: 'rund', 'aria-label': lemma + ' anhören'}, symbol('ton'));
  ton.onclick = () => spieleUrl(lodTon(id)).catch(() => toast('Zu diesem Wort lässt sich gerade keine Aufnahme laden.'));
  k.append(el('div', {className: 'wkopf'}, el('b', {textContent: lemma, lang: 'lb'}), el('span', {className: 'art', textContent: [ipa && '[' + ipa + ']', artText(pos)].filter(Boolean).join(' ')}), ton));
  if (pl) k.append(el('div', {className: 'fein', textContent: 'Plural: ' + pl}));
  const ol = el('ol'), zeig = liste => liste.forEach(b => {
    const dl = el('dl'); ['de', 'fr', 'en'].forEach((s, i) => { if (b[i]) { const dt = el('dt', {textContent: s.toUpperCase()}); dt.dataset.l = s; dl.append(dt, el('dd', {textContent: b[i], lang: s})); } });
    ol.append(el('li', {}, b[3] ? el('strong', {textContent: b[3], lang: 'lb'}) : null, dl, b[4] ? el('div', {className: 'bsp', textContent: b[4], lang: 'lb'}) : null));
  });
  zeig(bed.slice(0, 3)); k.append(ol);
  if (bed.length > 3) { const m = el('button', {className: 'mehr', textContent: `${bed.length - 3} weitere Bedeutungen`}); m.onclick = () => { zeig(bed.slice(3)); m.remove(); }; k.append(m); }
  return k;
}
let sUhr;
async function suche() {
  const q = $('suche').value, t = $('treffer');
  if (!q.trim()) { t.replaceChildren(el('p', {className: 'leer', textContent: '27.883 luxemburgische Wörter mit Aussprache, Beugungsformen und Beispielen. Du kannst in allen vier Sprachen suchen, auch offline.'})); lod().catch(() => {}); return; }
  if (!LOD) t.replaceChildren(el('p', {className: 'leer', textContent: 'Wörterbuch wird geladen …'}));
  try { await lod(); } catch { t.replaceChildren(el('p', {className: 'leer', textContent: 'Das Wörterbuch konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.'})); return; }
  if (q !== $('suche').value) return;
  const r = finde(q);
  t.replaceChildren(...r.length ? r.map(wortKarte) : [el('p', {className: 'leer', textContent: `Nichts zu „${q.trim()}“ gefunden. Versuch die Grundform des Wortes.`})]);
}
$('suche').oninput = () => { clearTimeout(sUhr); sUhr = setTimeout(suche, 160); };
function nachschlagen(w) { $('suche').value = w; zeige('buch'); suche(); }

/* ---------- Vorlesen ---------- */
const audio = new Audio(); let spielKnopf = null, spielNr = 0;
const STUMM = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
// iOS erlaubt Ton nur nach einem Tippen: beim ersten Tippen beide Tonwege freischalten.
let frei = false;
document.addEventListener('click', () => { if (frei) return; frei = true; if (!audio.src) { audio.src = STUMM; audio.play().catch(() => {}); } try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} }, {capture: true});
function spieleUrl(url) { return new Promise((ok, nein) => { audio.onended = ok; audio.onerror = nein; audio.src = url; audio.play().catch(nein); }); }
function still() { spielNr++; audio.onended = audio.onerror = null; audio.pause(); try { speechSynthesis.cancel(); } catch {} if (spielKnopf) { tauscheSymbol(spielKnopf, 'ton'); spielKnopf = null; } }
const stimmen = l => { try { return speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(l)); } catch { return []; } };
function sprichLokal(text, l) {
  return new Promise((ok, nein) => {
    if (!('speechSynthesis' in window)) return nein(new Fehler('Dieser Browser kann nicht vorlesen.'));
    const u = new SpeechSynthesisUtterance(text), v = stimmen(l);
    u.lang = SPRACHEN[l].stimme; const wahl = v.find(x => x.lang.replace('_', '-') === u.lang && x.default) || v.find(x => x.lang.replace('_', '-') === u.lang) || v[0]; if (wahl) u.voice = wahl;
    u.onend = ok; u.onerror = e => /cancel|interrupt/.test(e.error) ? ok() : nein(new Fehler('Das Vorlesen hat nicht geklappt.'));
    sprichLokal.u = u; speechSynthesis.speak(u);
  });
}
/* Sproochmaschinn (ZLS): luxemburgische Stimme und Spracherkennung */
const SM = 'https://sproochmaschinn.lu'; let smAus = false, smSitzung = null;
async function smAnmelden() {
  const r = await holen(SM + '/api/session', {method: 'POST'}, 8000); if (!r.ok) throw new Error('Sitzung ' + r.status);
  smSitzung = {id: (await r.json()).session_id, seit: Date.now()};
}
async function smAuftrag(art, o, stil = '') {
  if (!smSitzung || Date.now() - smSitzung.seit > 480000) await smAnmelden();
  const r = await holen(`${SM}/api/${art}/${smSitzung.id}`, {method: 'POST', ...o}, 30000); if (!r.ok) { smSitzung = null; throw new Error(art + ' ' + r.status); }
  const id = (await r.json()).request_id;
  for (let i = 0; i < 60; i++) {
    await new Promise(f => setTimeout(f, 800));
    const e = await holen(`${SM}/api/result/${encodeURIComponent(id)}${stil}`); if (!e.ok) throw new Error('Ergebnis ' + e.status);
    const j = await e.json();
    if (j.status === 'completed' && j.result) return j.result;
    if (/error|failed|cancelled/.test(j.status)) break;
  }
  throw new Error('kein Ergebnis');
}
async function sprichLb(text, nr) {
  if (stimmen('lb').length) return sprichLokal(text, 'lb');
  if (!smAus) {
    try {
      const j = await smAuftrag('tts', {headers: {'Content-Type': 'application/json'}, body: JSON.stringify({text, model: 'claude'})});
      if (nr !== spielNr) return;
      return await spieleUrl('data:audio/wav;base64,' + j.data.replace(/^data:[^,]+,/, ''));
    } catch { smAus = true; if (nr !== spielNr) return; }
  }
  // Einzelne Wörter gibt es als Aufnahme im LOD.
  await lod().catch(() => {});
  const w = text.match(/[\p{L}'’-]+/gu) || [];
  if (LOD && w.length === 1) { const i = (LOD.form.get(norm(w[0])) || []).find(i => genau(LOD.d[i][1]) === genau(w[0])); if (i !== undefined) return spieleUrl(lodTon(LOD.d[i][0])); }
  throw new Umweg('Luxemburgische Sätze kann nur die Seite Sproochmaschinn vorlesen. Der Text wird kopiert, füge ihn dort ein.');
}
async function vorlesen(text, l, knopf) {
  const lief = spielKnopf === knopf && knopf; still(); if (lief || !text.trim()) return;
  const nr = spielNr; spielKnopf = knopf || null; if (knopf) tauscheSymbol(knopf, 'stop');
  try { await (l === 'lb' ? sprichLb(text, nr) : sprichLokal(text, l)); }
  catch (e) { if (nr === spielNr) e instanceof Umweg ? toast(e.message, SM, () => { navigator.clipboard?.writeText(text).catch(() => {}); }) : toast(e instanceof Fehler ? e.message : 'Das Vorlesen hat nicht geklappt.'); }
  if (nr === spielNr && knopf) { tauscheSymbol(knopf, 'ton'); spielKnopf = null; }
}

/* ---------- Zuhören ---------- */
const Erkennung = window.SpeechRecognition || window.webkitSpeechRecognition;
let hoert = null; // {stopp, knopf}
const MIKRO = 'Das Mikrofon ist gesperrt. Erlaube es in den Einstellungen deines Browsers.';
async function zuhoeren(l, knopf, zwischen, melde) {
  if (hoert) { const gleich = hoert.knopf === knopf; hoert.stopp(); if (gleich) return null; }
  still(); knopf.classList.add('an'); tauscheSymbol(knopf, 'stop');
  const ende = () => { knopf.classList.remove('an'); tauscheSymbol(knopf, 'mic'); if (hoert?.knopf === knopf) hoert = null; };
  try { return await (l === 'lb' ? aufnehmenLb(knopf, melde) : erkennen(l, knopf, zwischen, melde)); }
  catch (e) { melde(e instanceof Fehler ? e.message : 'Das hat nicht geklappt. Versuch es noch einmal.', true); return null; }
  finally { ende(); }
}
function erkennen(l, knopf, zwischen, melde) {
  return new Promise((ok, nein) => {
    if (!Erkennung) return nein(new Fehler('Dieser Browser erkennt keine Sprache. Nutze das Mikrofon auf der Tastatur.'));
    const r = new Erkennung(); let text = '';
    r.lang = SPRACHEN[l].stimme; r.interimResults = true; r.continuous = false;
    r.onresult = e => { text = [...e.results].map(x => x[0].transcript).join(''); zwischen(text); };
    r.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; nein(new Fehler(e.error === 'not-allowed' ? MIKRO : e.error === 'service-not-allowed' || e.error === 'language-not-supported' ? 'Die Spracherkennung ist hier nicht verfügbar. Öffne die App direkt in Safari oder nutze das Mikrofon auf der Tastatur.' : 'Die Spracherkennung antwortet nicht.')); };
    r.onend = () => { melde(text ? '' : 'Nichts gehört.'); ok(text || null); };
    hoert = {knopf, stopp: () => r.stop()};
    melde('Ich höre zu …'); r.start();
  });
}
async function aufnehmenLb(knopf, melde) {
  const KEIN = 'Luxemburgisch per Mikrofon geht hier nicht.', umweg = () => { toast('Gesprochenes Luxemburgisch erkennt die Seite Sproochmaschinn. Kopiere den Text von dort hierher.', SM); return new Umweg(KEIN); };
  if (!smAus && !smSitzung) { melde('Einen Moment …'); smAus = !await smAnmelden().then(() => true, () => false); }
  if (smAus) throw umweg();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Fehler('Dieser Browser kann nicht aufnehmen.');
  let strom; try { strom = await navigator.mediaDevices.getUserMedia({audio: true}); } catch { throw new Fehler(MIKRO); }
  const typ = ['audio/mp4', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)), rec = new MediaRecorder(strom, typ ? {mimeType: typ} : {}), teile = [];
  rec.ondataavailable = e => teile.push(e.data);
  const fertig = new Promise(f => rec.onstop = f), stopp = () => rec.state !== 'inactive' && rec.stop();
  hoert = {knopf, stopp}; rec.start(); melde('Aufnahme läuft. Tippe zum Beenden.');
  const uhr = setTimeout(stopp, 60000); await fertig; clearTimeout(uhr); strom.getTracks().forEach(t => t.stop());
  melde('Wird erkannt …');
  const f = new FormData(), mt = rec.mimeType || typ || 'audio/mp4';
  f.append('audio', new Blob(teile, {type: mt}), 'aufnahme.' + (/mp4/.test(mt) ? 'm4a' : /ogg/.test(mt) ? 'ogg' : 'webm')); f.append('language', 'lb'); f.append('enable_speaker_identification', 'false');
  let j; try { j = await smAuftrag('stt', {body: f}); } catch (e) { smAus = e instanceof TypeError; throw umweg(); }
  const t = (j.text || '').trim(); melde(t ? '' : 'Nichts gehört.'); return t || null;
}

/* ---------- Seite: Text ---------- */
const fuelle = (sel, wert, auto) => { sel.replaceChildren(...(auto ? [el('option', {value: 'auto', textContent: auto})] : []), ...Object.entries(SPRACHEN).map(([k, v]) => el('option', {value: k, textContent: v.name}))); sel.value = wert; };
fuelle($('von'), opt.von, 'Erkennen'); fuelle($('nach'), opt.nach);
let jetzt = {von: null, nach: opt.nach, text: '', aus: ''}, lauf = null, tUhr, vUhr;
const farbe = () => { $('zielFeld').dataset.l = $('nach').value; $('aus').lang = $('nach').value; };
function hoehe() { const e = $('ein'); e.style.height = 'auto'; e.style.height = Math.max(120, Math.min(e.scrollHeight, innerHeight * .4)) + 'px'; }
function einStatus(t, f) { $('einStatus').textContent = t || ''; $('einStatus').classList.toggle('fehler', !!f); }
function zeigeErgebnis(e) {
  $('aus').textContent = e ? e.t : ''; $('aus').classList.remove('wartet'); $('ausStatus').textContent = '';
  for (const b of ['ausTon', 'kopie', 'teilen', 'merken']) $(b).disabled = !e;
  $('merken').setAttribute('aria-pressed', !!(e && verlauf.find(v => v.g && v.q === jetzt.text && v.n === jetzt.nach)));
  $('alternativen').replaceChildren(); $('woerter').replaceChildren();
  if (e?.alt.length) $('alternativen').append(el('h3', {textContent: 'Andere Vorschläge'}), ...e.alt.map(a => { const b = el('button', {className: 'alt', textContent: a, lang: jetzt.nach}); b.onclick = () => { const vorher = $('aus').textContent; $('aus').textContent = jetzt.aus = a; b.textContent = vorher; merkeVerlauf(); }; return b; }));
}
function start(sofort) {
  clearTimeout(tUhr); lauf?.abort(); lauf = null; hoehe();
  const text = $('ein').value; $('leeren').hidden = !text; $('einTon').disabled = !text.trim(); einStatus('');
  if (!text.trim()) { jetzt.text = jetzt.aus = ''; clearTimeout(vUhr); zeigeErgebnis(null); return; }
  $('aus').classList.add('wartet'); tUhr = setTimeout(los, sofort ? 0 : 900);
}
async function los() {
  const text = $('ein').value.trim(); let von = $('von').value, nach = $('nach').value, erkannt = '';
  if (von === 'auto') {
    von = erkenne(text) || (nach === 'de' ? 'lb' : 'de'); erkannt = 'Erkannt: ' + SPRACHEN[von].name;
    if (von === nach) { nach = von === 'de' ? 'lb' : 'de'; $('nach').value = nach; farbe(); }
  }
  einStatus(erkannt);
  const ab = lauf = new AbortController();
  try {
    const e = await uebersetze(text, von, nach, ab.signal); if (ab !== lauf) return;
    jetzt = {von, nach, text, aus: e.t}; zeigeErgebnis(e); $('ausStatus').textContent = e.dienst;
    clearTimeout(vUhr); vUhr = setTimeout(merkeVerlauf, 2500);
    if (von === 'lb' || nach === 'lb') zeigeWoerter(von === 'lb' ? text : e.t, ab);
  } catch (f) {
    if (ab !== lauf) return; jetzt.aus = ''; zeigeErgebnis(null);
    einStatus(f instanceof Fehler ? f.message : 'Das hat nicht geklappt. Versuch es noch einmal.', true);
    if (von === 'lb' || !/\s/.test(text)) zeigeWoerter(text, ab, true);
  }
}
async function zeigeWoerter(lb, ab, suchen) {
  try { await lod(); } catch { return; } if (ab !== lauf) return;
  const w = [...new Set(lb.replace(/’/g, "'").replace(/\bd'/gi, ' ').match(/[\p{L}-]+/gu) || [])].filter(x => suchen || LOD.form.has(norm(x))).slice(0, 24);
  if (!w.length) return;
  $('woerter').replaceChildren(el('h3', {textContent: 'Im LOD nachschlagen'}), el('div', {className: 'chips'}, ...w.map(x => { const b = el('button', {textContent: x, lang: 'lb'}); b.onclick = () => nachschlagen(x); return b; })));
}
$('ein').oninput = () => start();
$('leeren').onclick = () => { $('ein').value = ''; start(); $('ein').focus(); };
$('von').onchange = () => { opt.von = $('von').value; if (opt.von === $('nach').value) { $('nach').value = opt.nach = opt.von === 'de' ? 'lb' : 'de'; } sichern(); farbe(); start(true); };
$('nach').onchange = () => { opt.nach = $('nach').value; if (opt.nach === $('von').value) $('von').value = opt.von = 'auto'; sichern(); farbe(); start(true); };
$('tausch').onclick = () => {
  const v = $('von').value === 'auto' ? jetzt.text ? jetzt.von : ($('nach').value === 'de' ? 'lb' : 'de') : $('von').value;
  $('von').value = opt.von = $('nach').value; $('nach').value = opt.nach = v; sichern(); farbe();
  if (jetzt.aus) $('ein').value = jetzt.aus; start(true);
};
$('mic').onclick = async () => {
  let l = $('von').value; if (l === 'auto') l = opt.a !== $('nach').value ? opt.a : $('nach').value === 'de' ? 'fr' : 'de';
  const t = await zuhoeren(l, $('mic'), z => { $('ein').value = z; hoehe(); }, (m, f) => einStatus(m && !f && l !== 'lb' && /höre/.test(m) ? `Ich höre zu (${SPRACHEN[l].name}) …` : m, f));
  if (t) { $('ein').value = t; start(true); }
};
$('einTon').onclick = () => { const t = $('ein').value, v = $('von').value; vorlesen(t, v === 'auto' ? erkenne(t) || jetzt.von || 'de' : v, $('einTon')); };
$('ausTon').onclick = () => vorlesen(jetzt.aus, jetzt.nach, $('ausTon'));
async function kopiere(t) { try { await navigator.clipboard.writeText(t); toast('Kopiert'); } catch { toast('Kopieren ist hier gesperrt. Halte den Text gedrückt.'); } }
$('kopie').onclick = () => { kopiere(jetzt.aus); merkeVerlauf(); };
$('teilen').onclick = () => navigator.share ? navigator.share({text: jetzt.aus}).catch(() => {}) : kopiere(jetzt.aus);
$('merken').onclick = () => {
  let v = verlauf.find(v => v.q === jetzt.text && v.n === jetzt.nach);
  if (!v) { v = {v: jetzt.von, n: jetzt.nach, q: jetzt.text, z: jetzt.aus, t: Date.now()}; verlauf.unshift(v); }
  v.g = !v.g; v.z = jetzt.aus; merke('verlauf', verlauf); $('merken').setAttribute('aria-pressed', v.g); toast(v.g ? 'Gemerkt. Du findest es im Verlauf.' : 'Nicht mehr gemerkt');
};

/* ---------- Seite: Verlauf ---------- */
function merkeVerlauf() {
  const {von, nach, text, aus} = jetzt; if (!opt.verlauf || !text || !aus) return;
  const da = verlauf.findIndex(x => x.q === text && x.n === nach); let g = false;
  if (da >= 0) g = verlauf.splice(da, 1)[0].g;
  // Weitergetippter Text ersetzt seine Vorstufe.
  else if (verlauf[0] && !verlauf[0].g && verlauf[0].n === nach && text.startsWith(verlauf[0].q) && Date.now() - verlauf[0].t < 600000) verlauf.shift();
  verlauf.unshift({v: von, n: nach, q: text, z: aus, t: Date.now(), g});
  let frei = 200; verlauf = verlauf.filter(x => x.g || frei-- > 0); merke('verlauf', verlauf);
}
let vFilter = 'alle';
function zeigeVerlauf() {
  const q = norm($('vSuche').value.trim()), l = verlauf.filter(x => (vFilter === 'alle' || x.g) && (!q || norm(x.q + ' ' + x.z).includes(q)));
  $('vLeeren').hidden = !verlauf.some(x => !x.g) || vFilter !== 'alle';
  $('verlauf').replaceChildren(...l.length ? l.map(x => {
    const b = el('button', {}, el('span', {className: 's', textContent: SPRACHEN[x.v].name + ' → ' + SPRACHEN[x.n].name}), el('span', {className: 'q', textContent: x.q}), el('span', {className: 'z', textContent: x.z}));
    b.onclick = () => { speicher.set([x.v, x.n, x.q].join('\u0001'), {t: x.z, alt: [], dienst: ''}); $('von').value = opt.von = x.v; $('nach').value = opt.nach = x.n; sichern(); farbe(); $('ein').value = x.q; zeige('text'); start(true); };
    const s = el('button', {className: 'rund', 'aria-label': 'Merken', 'aria-pressed': String(!!x.g)}, symbol('merken')); s.onclick = () => { x.g = !x.g; merke('verlauf', verlauf); zeigeVerlauf(); };
    const w = el('button', {className: 'rund', 'aria-label': 'Eintrag löschen'}, symbol('weg')); w.onclick = () => { verlauf = verlauf.filter(y => y !== x); merke('verlauf', verlauf); zeigeVerlauf(); };
    return el('div', {className: 'eintrag'}, b, s, w);
  }) : [el('p', {className: 'leer', textContent: q ? 'Nichts gefunden.' : vFilter === 'alle' ? 'Hier stehen deine Übersetzungen, sobald du etwas übersetzt hast.' : 'Tippe bei einer Übersetzung auf das Lesezeichen, um sie hier zu behalten.'})]);
}
$('vSuche').oninput = zeigeVerlauf;
document.querySelectorAll('.umschalter button').forEach(b => b.onclick = () => { vFilter = b.dataset.f; document.querySelectorAll('.umschalter button').forEach(x => x.setAttribute('aria-pressed', x === b)); zeigeVerlauf(); });
let sicher; $('vLeeren').onclick = () => {
  const b = $('vLeeren'); if (!sicher) { b.textContent = 'Wirklich leeren? Gemerktes bleibt.'; sicher = setTimeout(() => { sicher = null; b.textContent = 'Verlauf leeren'; }, 4000); return; }
  clearTimeout(sicher); sicher = null; b.textContent = 'Verlauf leeren'; verlauf = verlauf.filter(x => x.g); merke('verlauf', verlauf); zeigeVerlauf();
};

/* ---------- Seite: Gespräch ---------- */
const seite = (id, k) => { const h = $(id), [sprich, ton] = h.querySelectorAll('button'); return {h, k, text: h.querySelector('textarea'), hin: h.querySelector('.hinweis'), wahl: h.querySelector('select'), sprich, ton}; };
const A = seite('hA', 'a'), B = seite('hB', 'b'); A.zu = B; B.zu = A; let gLauf = 0;
function malePaar() { for (const s of [A, B]) { s.wahl.value = opt[s.k]; s.h.dataset.l = opt[s.k]; s.text.lang = opt[s.k]; s.text.placeholder = SPRACHEN[opt[s.k]].leer; } }
async function sage(s, text) {
  const nr = ++gLauf, z = s.zu; s.text.value = s.alt = text; z.hin.textContent = '…'; s.hin.textContent = '';
  try {
    const e = await uebersetze(text.trim(), opt[s.k], opt[z.k]); if (nr !== gLauf) return;
    z.text.value = z.alt = e.t; z.hin.textContent = ''; if (opt.laut) vorlesen(e.t, opt[z.k], z.ton);
  } catch (f) { if (nr === gLauf) { z.hin.textContent = ''; s.hin.textContent = f instanceof Fehler ? f.message : 'Das hat nicht geklappt.'; } }
}
for (const s of [A, B]) {
  fuelle(s.wahl, opt[s.k]);
  s.wahl.onchange = () => { const neu = s.wahl.value; if (neu === opt[s.zu.k]) opt[s.zu.k] = opt[s.k]; opt[s.k] = neu; A.text.value = B.text.value = A.alt = B.alt = ''; sichern(); malePaar(); };
  s.sprich.onclick = async () => { const t = await zuhoeren(opt[s.k], s.sprich, x => s.text.value = x, m => s.hin.textContent = m); if (t) sage(s, t); };
  s.ton.onclick = () => vorlesen(s.text.value, opt[s.k], s.ton);
  s.text.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); s.text.blur(); } };
  s.text.enterKeyHint = 'send';
  s.text.onblur = () => { const t = s.text.value; if (t.trim() && t !== s.alt && !hoert) sage(s, t); };
}
malePaar();

/* ---------- Seite: Foto ---------- */
fuelle($('fVon'), opt.fVon, 'Erkennen'); fuelle($('fNach'), opt.fNach);
$('fVon').onchange = () => { opt.fVon = $('fVon').value; sichern(); if (foto) leseFoto(); };
$('fNach').onchange = () => { opt.fNach = $('fNach').value; sichern(); if (foto) fotoUebersetzen(); };
let foto = null, fNr = 0, ocr = null;
const fStatus = (t, f) => { $('fotoStatus').textContent = t; $('fotoStatus').classList.toggle('fehler', !!f); };
const skript = src => new Promise((ok, nein) => document.head.append(el('script', {src, onload: ok, onerror: nein})));
async function leser(l) {
  if (ocr?.l === l) return ocr.w;
  if (ocr) { ocr.w.terminate(); ocr = null; }
  if (!window.Tesseract) await skript('texterkennung/tesseract.min.js');
  const wo = new URL('texterkennung/', location.href).href.replace(/\/$/, '');
  const w = await Tesseract.createWorker(l, 1, {workerPath: wo + '/worker.min.js', corePath: wo, langPath: wo, gzip: true, cacheMethod: 'none',
    logger: m => fStatus(m.status === 'recognizing text' ? `Text wird gelesen: ${Math.round(m.progress * 100)} %` : 'Texterkennung wird geladen …')});
  ocr = {l, w}; return w;
}
for (const i of ['kamera', 'bild']) $(i).onchange = async e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  try {
    const b = await createImageBitmap(d, {imageOrientation: 'from-image'}), m = Math.min(1, 2200 / Math.max(b.width, b.height)), c = $('fotoBild');
    c.width = b.width * m; c.height = b.height * m; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.();
  } catch { fStatus('Dieses Bild lässt sich nicht öffnen.', true); return; }
  foto = {abs: []}; $('fotoLeer').hidden = true; $('fotoBox').hidden = false; leseFoto();
};
// Große Überschriften bekommen manchmal zu Unrecht die Sicherheit 0, Bildrauschen dagegen enthält kaum echte Wörter.
const lesbar = t => { const z = t.replace(/\s/g, ''); return /\p{L}{4}/u.test(z) && (z.match(/\p{L}/gu) || []).length / z.length > .85; };
async function leseFoto() {
  const nr = ++fNr; $('fotoText').replaceChildren(); $('fotoListe').replaceChildren(); $('fotoUm').hidden = $('fotoKopie').hidden = true; fStatus('Texterkennung wird geladen …');
  try {
    const auto = opt.fVon === 'auto', lesen = async l => (await (await leser(l)).recognize($('fotoBild'), {}, {text: true, blocks: true})).data;
    let data = await lesen(auto ? 'deu+fra+eng' : SPRACHEN[opt.fVon].ocr); if (nr !== fNr) return;
    // Erst die Sprache erkennen, dann mit nur dieser Sprache genauer lesen.
    if (auto && data.text.trim()) { data = await lesen(SPRACHEN[erkenne(data.text) || 'de'].ocr); if (nr !== fNr) return; }
    foto.abs = (data.blocks || []).flatMap(b => b.paragraphs).filter(p => /[\p{L}]{2}/u.test(p.text) && (p.confidence > 45 || lesbar(p.text))).map(p => ({q: p.text.trim().replace(/[-¬]\n(?=\p{Ll})/gu, '').replace(/\s*\n\s*/g, ' '), box: p.bbox, zeilen: p.lines.length}));
  } catch { if (nr === fNr) fStatus('Die Texterkennung konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.', true); return; }
  if (!foto.abs.length) { fStatus('Kein Text gefunden. Geh näher heran und halte das Handy ruhig.', true); return; }
  fotoUebersetzen(nr);
}
async function fotoUebersetzen(nr = ++fNr) {
  const alle = foto.abs.map(a => a.q).join(' '), von = opt.fVon === 'auto' ? erkenne(alle) || 'de' : opt.fVon; let nach = opt.fNach;
  if (von === nach) { nach = von === 'de' ? 'lb' : 'de'; $('fNach').value = opt.fNach = nach; sichern(); }
  let fertig = 0;
  try {
    for (const a of foto.abs) { fStatus(`${SPRACHEN[von].name} wird übersetzt: ${++fertig} von ${foto.abs.length}`); a.z = null; const e = await uebersetze(a.q, von, nach); if (nr !== fNr) return; a.z = e.t; }
    fStatus('');
  } catch (f) { if (nr !== fNr) return; fStatus(f instanceof Fehler ? f.message : 'Das hat nicht geklappt.', true); }
  const c = $('fotoBild');
  $('fotoText').replaceChildren(...foto.abs.filter(a => a.z).map(a => { const {x0, y0, x1, y1} = a.box, d = el('div', {textContent: a.z, lang: nach}); d.style.cssText = `left:${x0 / c.width * 100}%;top:${y0 / c.height * 100}%;width:${(x1 - x0) / c.width * 100}%;min-height:${(y1 - y0) / c.height * 100}%`; return d; }));
  passeAn();
  $('fotoListe').replaceChildren(...foto.abs.map(a => el('div', {className: 'absatz'}, el('p', {textContent: a.q, lang: von}), a.z ? el('p', {textContent: a.z, lang: nach}) : null)));
  $('fotoUm').hidden = $('fotoKopie').hidden = !foto.abs.some(a => a.z); $('fotoText').hidden = false; $('fotoUm').textContent = 'Original zeigen';
}
function passeAn() {
  const c = $('fotoBild'), breit = $('fotoFlaeche').clientWidth; if (!breit || !foto) return; const m = breit / c.width; let i = 0;
  for (const a of foto.abs) { if (!a.z) continue; const d = $('fotoText').children[i++], h = (a.box.y1 - a.box.y0) * m; let g = Math.max(7, h / a.zeilen * .95); d.style.fontSize = g + 'px'; while (g > 7 && (d.scrollHeight > h + 2 || d.scrollWidth > d.clientWidth + 1)) d.style.fontSize = (g -= .5) + 'px'; }
}
addEventListener('resize', passeAn);
$('fotoUm').onclick = () => { const t = $('fotoText'); t.hidden = !t.hidden; $('fotoUm').textContent = t.hidden ? 'Übersetzung zeigen' : 'Original zeigen'; };
$('fotoKopie').onclick = () => kopiere(foto.abs.map(a => a.z).filter(Boolean).join('\n\n'));

/* ---------- Einstellungen ---------- */
const DIENSTE = {
  'Übersetzung (MyMemory)': async () => { const j = await (await holen('https://api.mymemory.translated.net/get?q=Haus&langpair=de|fr')).json(); return +j.responseStatus === 200; },
  'Luxemburgisch verstehen (LuxMT)': async () => { luxmtAus = false; try { return !!(await luxmt('Moien', 'de')).t; } catch { luxmtAus = true; return false; } },
  'Luxemburgische Stimme (Sproochmaschinn)': async () => { smSitzung = null; const ok = await smAnmelden().then(() => true, () => false); smAus = !ok; return ok; },
  'Wort-Aufnahmen (LOD)': () => new Promise(f => { const a = new Audio(); a.preload = 'auto'; a.oncanplay = () => f(true); a.onerror = () => f(false); setTimeout(() => f(false), 9000); a.src = lodTon('HAUS1'); a.load(); }),
};
function einstellungen() {
  $('oVerlauf').checked = opt.verlauf; $('oLaut').checked = opt.laut; $('oMail').value = opt.mail;
  $('verbrauch').textContent = `Heute rund ${verbrauch().toLocaleString('de')} von ${opt.mail ? '50.000' : '5.000'} Zeichen verbraucht.`;
  $('dienste').replaceChildren(...Object.keys(DIENSTE).map(n => el('li', {}, el('span', {textContent: n}), el('span', {textContent: ''}))));
  $('dlg').showModal();
}
$('einstellungen').onclick = einstellungen;
$('dlgZu').onclick = () => $('dlg').close();
$('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };
$('oVerlauf').onchange = e => { opt.verlauf = e.target.checked; sichern(); };
$('oLaut').onchange = e => { opt.laut = e.target.checked; sichern(); };
$('oMail').onchange = e => { opt.mail = e.target.validity.valid ? e.target.value.trim() : ''; sichern(); $('verbrauch').textContent = `Heute rund ${verbrauch().toLocaleString('de')} von ${opt.mail ? '50.000' : '5.000'} Zeichen verbraucht.`; };
$('pruefen').onclick = () => Object.values(DIENSTE).forEach(async (f, i) => { const s = $('dienste').children[i].lastChild; s.textContent = 'wird geprüft …'; const ok = await f().catch(() => false); s.textContent = ok ? 'erreichbar' : 'nicht erreichbar'; });

/* ---------- Bereiche ---------- */
function zeige(s) {
  hoert?.stopp(); still();
  document.querySelectorAll('.seite').forEach(x => x.hidden = x.id !== 's-' + s);
  document.querySelectorAll('nav button').forEach(b => b.dataset.s === s ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  document.querySelector('main').scrollTop = 0;
  if (s === 'buch') suche(); if (s === 'uhr') zeigeVerlauf(); if (s === 'foto') passeAn();
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => zeige(b.dataset.s));
addEventListener('pagehide', () => { hoert?.stopp(); still(); });
farbe(); start();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
