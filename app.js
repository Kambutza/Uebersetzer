'use strict';
const $ = id => document.getElementById(id);
const SPRACHEN = {
  de: {name: 'Deutsch', stimme: 'de-DE', ocr: 'deu', leer: 'Tippe zum Sprechen auf das Mikrofon'},
  lb: {name: 'Luxemburgisch', stimme: 'lb-LU', ocr: 'ltz', leer: 'Tippt hei Ären Text an'},
  fr: {name: 'Französisch', stimme: 'fr-FR', ocr: 'fra', leer: 'Touchez le micro pour parler'},
  en: {name: 'Englisch', stimme: 'en-GB', ocr: 'eng', leer: 'Tap the microphone to speak'},
};

/* ---------- Speicher (nur auf dem Gerät) ---------- */
const lies = (k, sonst) => { try { const v = localStorage.getItem('uebersetzer.' + k); return v === null ? sonst : JSON.parse(v); } catch { return sonst; } };
const merke = (k, v) => { try { localStorage.setItem('uebersetzer.' + k, JSON.stringify(v)); } catch {} };
const STANDARD = {von: 'fr', nach: 'de', a: 'de', b: 'fr', fVon: 'fr', fNach: 'de'};
const opt = Object.assign({...STANDARD, verlauf: true, laut: true, mail: ''}, lies('opt', {}));
const sichern = () => merke('opt', opt);
// Neuer Standard Französisch -> Deutsch: einmal auch für Geräte mit älteren Einstellungen setzen.
if (opt.stand !== 3) { Object.assign(opt, STANDARD, {stand: 3}); sichern(); }
let verlauf = lies('verlauf', []);

let toastUhr;
function toast(t, ms = 3800) { $('toast').textContent = t; $('toast').classList.add('da'); clearTimeout(toastUhr); toastUhr = setTimeout(() => $('toast').classList.remove('da'), ms); }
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
    throw new Fehler(navigator.onLine === false ? 'Für Luxemburgisch brauchst du noch Internet. Das Wörterbuch geht auch offline.' : 'Der Übersetzungsdienst antwortet nicht. Versuch es gleich noch einmal.');
  }
  const t = j.responseData?.translatedText || '';
  if (r.status === 429 || +j.responseStatus === 429 || j.quotaFinished === true || /^MYMEMORY WARNING/i.test(t))
    throw new Fehler('Das Tageslimit für Luxemburgisch ist erreicht. ' + (opt.mail ? 'Morgen geht es weiter.' : 'Mit einer E-Mail-Adresse in den Einstellungen wird es höher.'));
  if (+j.responseStatus !== 200 || !t) throw new Fehler('Dieser Text ließ sich nicht übersetzen.');
  verbrauch([...text].length);
  const m = (j.matches || []).filter(x => x.translation);
  // Fremde Einträge im Übersetzungsspeicher sind oft ungenau, darum hat die maschinelle Fassung Vorrang.
  const masch = m.find(x => /MT/.test(x['created-by'] || '') || x.reference === 'Machine Translation.');
  const haupt = entwirre(masch ? masch.translation : t).trim();
  const alt = m.filter(x => +x.match >= .95).map(x => entwirre(x.translation).trim());
  return {t: haupt, alt: [...new Set([entwirre(t).trim(), ...alt])].filter(x => x && x !== haupt).slice(0, 4)};
}
/* Deutsch, Französisch, Englisch: Modelle liegen in der App und rechnen auf dem Gerät */
let mtArbeiter = null, mtNr = 0; const mtWartet = new Map();
const wege = (von, nach) => von === 'en' || nach === 'en' ? [von + nach] : [von + 'en', 'en' + nach];
function lokal(zeilen, von, nach) {
  if (!mtArbeiter) {
    mtArbeiter = new Worker('modelle/worker.js', {type: 'module'});
    const weg = () => { for (const [, w] of mtWartet) w[1](); mtWartet.clear(); mtArbeiter?.terminate(); mtArbeiter = null; };
    mtArbeiter.onerror = weg;
    mtArbeiter.onmessage = ({data: d}) => { const w = mtWartet.get(d.nr); if (!w) return; mtWartet.delete(d.nr); if (d.aus) w[0](d.aus); else { w[1](); weg(); } };
  }
  return new Promise((ok, nein) => { const nr = ++mtNr; mtWartet.set(nr, [ok, nein]); mtArbeiter.postMessage({nr, zeilen, von, nach}); });
}
async function uebersetzeLokal(text, von, nach) {
  const da = lies('modelle', []), neu = wege(von, nach).filter(w => !da.includes(w));
  if (neu.length) { toast(`${SPRACHEN[von].name} → ${SPRACHEN[nach].name} wird einmalig geladen (rund ${neu.length * 37} MB).`, 15000); navigator.storage?.persist?.().catch(() => {}); }
  const zeilen = text.split('\n'), voll = zeilen.map(z => /[\p{L}]/u.test(z));
  let aus;
  try { aus = await lokal(zeilen.filter((z, i) => voll[i]), von, nach); }
  catch { throw new Fehler(neu.length ? 'Diese Sprachen konnten nicht geladen werden. Beim ersten Mal brauchst du Internet.' : 'Das Übersetzen hat nicht geklappt. Versuch es noch einmal.'); }
  if (neu.length) { merke('modelle', [...new Set([...lies('modelle', []), ...neu])]); toast('Fertig. Das geht jetzt auch ohne Internet.'); }
  return {t: zeilen.map((z, i) => voll[i] ? aus.shift().trim() : z).join('\n'), alt: []};
}
/* Kontrolle mit dem Wörterbuch: Der Dienst rät bei seltenen luxemburgischen Wörtern oft falsch. */
const SP = {de: 0, fr: 1, en: 2};
const begriffe = t => t.replace(/\([^)]*\)/g, ' ').split(/[,;]/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
// Umkehrverzeichnis: Begriff in de/fr/en -> Einträge, in denen er eine eigene Übersetzung ist
function umkehr(l) {
  LOD.um ||= {}; if (LOD.um[l]) return LOD.um[l]; const m = new Map();
  LOD.d.forEach((e, i) => e[6].forEach((b, n) => { if (!b[3]) begriffe(b[SP[l]]).forEach((t, k) => { const x = norm(t), a = m.get(x) || []; if (!a.some(y => y.i === i)) a.push({i, rang: n * 10 + k}); m.set(x, a); }); }));
  return LOD.um[l] = m;
}
const istHaupt = e => /SUBST/.test(e[3]);
function lbEintraege(w) {
  const l = (LOD.form.get(norm(w)) || []).map(i => LOD.d[i]), g = genau(w), genauer = l.filter(e => genau(e[1]) === g || e[5].split(' ').some(f => genau(f) === g)), a = genauer.length ? genauer : l, gross = a.filter(e => /^\p{Lu}/u.test(e[1]) === /^\p{Lu}/u.test(w));
  return gross.length ? gross : a;
}
// Einzelnes Wort: Vorschläge aus dem Wörterbuch, beste zuerst
function ausWoerterbuch(text, von, nach) {
  const w = text.trim().replace(/[.!?]+$/, '').replace(/^(?:d['’]|de |den |dat |der |die |das |ein |eine |en |eng |e |le |la |les |l['’]|un |une |the |a |an )(?=\p{L}{3})/iu, '').trim();
  if (!w || w.length > 40) return null;
  if (von === 'lb') {
    if (/\s/.test(w)) return null; const e = lbEintraege(w); if (!e.length) return null;
    return {t: [...new Set(e.flatMap(x => x[6].filter(b => !b[3])).flatMap(b => begriffe(b[SP[nach]])))], auch: norm(e.flatMap(x => x[6].filter(b => b[3]).map(b => b[SP[nach]])).join(' ')).split(/[^\p{L}]+/u), grund: e.some(x => genau(x[1]) === genau(w) || istHaupt(x))};
  }
  const a = umkehr(von).get(norm(w)); if (!a) return null;
  return {t: [...new Set([...a].sort((x, y) => x.rang - y.rang).map(x => LOD.d[x.i][1].replace(/^-|-$/g, '')))], grund: true};
}
const stamm = t => { const n = norm(t); return n.slice(0, Math.max(4, Math.ceil(n.length * .7))); };
// Satz: eindeutige Hauptwörter, deren Übersetzung im Ergebnis fehlt
function fehlende(text, aus, von, nach) {
  const ziel = ' ' + norm(aus), tausch = [];
  for (const w of new Set(text.replace(/\b[dDlL]['’]/g, ' ').match(/\p{L}[\p{L}-]{3,}/gu) || [])) {
    if (von === 'lb') {
      if (!/^\p{Lu}/u.test(w)) continue; const e = lbEintraege(w); if (e.length !== 1 || !istHaupt(e[0])) continue;
      const b = e[0][6].filter(x => !x[3]); if (b.length !== 1) continue; const t = begriffe(b[0][SP[nach]]); if (!t.length || t.some(x => x.split(' ').some(y => y.length > 3 && ziel.includes(stamm(y))) || ziel.includes(stamm(x)))) continue;
      tausch.push([w, t[0]]);
    } else {
      if (von === 'de' && !/^\p{Lu}/u.test(w)) continue; const a = umkehr(von).get(norm(w)); if (!a || a.length > 3) continue; const e = a.map(x => LOD.d[x.i]);
      if (!e.every(istHaupt) || e.some(x => [x[1], ...x[5].split(' ')].some(f => f && ziel.includes(stamm(f)))) || (e.length > 1 && a.filter(x => x.rang === 0).length !== 1)) continue;
      tausch.push([w, LOD.d[(a.find(x => x.rang === 0) || a[0]).i][1]]);
    }
  }
  return tausch.slice(0, 4);
}
// Feste Paare, wo Wörterbuch und Dienst danebenliegen: [lb, de, fr, en], weitere Vorschläge nach dem Strich
const FEST = [
  ['Moien', 'Hallo|Guten Tag|Guten Morgen', 'Bonjour|Salut', 'Hello|Hi|Good morning'],
  ['de Moien', 'der Morgen', 'le matin', 'the morning'],
  ['Gudde Moien', 'Guten Morgen', 'Bonjour', 'Good morning'],
];
function festesPaar(text, von, nach) {
  const [, kern, zeichen] = text.trim().match(/^(.*?)([.!?]*)$/su), i = l => ['lb', 'de', 'fr', 'en'].indexOf(l), k = norm(kern);
  const f = FEST.find(z => norm(z[i(von)].split('|')[0]) === k); if (!f) return null;
  const [t, ...alt] = f[i(nach)].split('|'); return {t: t + zeichen, alt};
}
async function mitKontrolle(st, von, nach, signal) {
  const fest = festesPaar(st, von, nach); if (fest) return fest;
  await lod().catch(() => {});
  const wb = LOD && !/\s/.test(st.trim().replace(/^\S{1,4}\s/, '')) ? ausWoerterbuch(st, von, nach) : null;
  let e; try { e = await mymemory(st, von, nach, signal); } catch (f) { if (wb?.t.length && !signal?.aborted) return {t: wb.t[0], alt: wb.t.slice(1, 5)}; throw f; }
  if (!LOD) return e;
  if (wb?.t.length) {
    const kern = norm(e.t.replace(/[.!?]+$/, '')), passt = wb.t.some(t => kern === norm(t) || kern.split(/[\s']/).includes(norm(t))) || wb.auch?.includes(kern);
    if (!passt && wb.grund) return {t: wb.t[0], alt: wb.t.slice(1, 5)};
    return {t: e.t, alt: [...new Set([...e.alt, ...wb.t])].filter(t => norm(t) !== kern).slice(0, 5)};
  }
  const tausch = fehlende(st, e.t, von, nach); if (!tausch.length) return e;
  let neu = st; for (const [a, b] of tausch) neu = neu.replace(new RegExp('(?<![\\p{L}])' + a + '(?![\\p{L}])', 'gu'), b);
  try { const f = await mymemory(neu, von, nach, signal), z = norm(f.t); if (tausch.every(([, b]) => z.includes(stamm(b)))) return {t: f.t, alt: []}; } catch (f) { if (signal?.aborted) throw f; }
  return e;
}
async function uebersetze(text, von, nach, signal) {
  if (von === nach || !text.trim()) return {t: text, alt: []};
  const key = [von, nach, text].join('\u0001');
  if (speicher.has(key)) return speicher.get(key);
  let erg;
  if (von !== 'lb' && nach !== 'lb') erg = await uebersetzeLokal(text, von, nach);
  else {
    const zeilen = text.split('\n'), aus = []; let alt = [];
    for (const z of zeilen) {
      if (!/[\p{L}]/u.test(z)) { aus.push(z); continue; }
      let s = '';
      for (const st of stuecke(z)) {
        const k = ['s', von, nach, st.trim()].join('\u0001');
        let e = speicher.get(k);
        if (!e) { e = /[\p{L}\p{N}]/u.test(st) ? await mitKontrolle(st.trim(), von, nach, signal) : {t: st.trim(), alt: []}; speicher.set(k, e); }
        s += (s ? ' ' : '') + e.t; alt = alt.length || s !== e.t ? [] : e.alt;
      }
      aus.push(s);
    }
    erg = {t: aus.join('\n'), alt: zeilen.length === 1 && text.length < 80 ? alt : []};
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
function wortKarte(e) {
  const [, lemma, ipa, pos, pl, , bed] = e, k = el('div', {className: 'wort'});
  const ton = el('button', {className: 'rund', 'aria-label': lemma + ' anhören'}, symbol('ton'));
  ton.onclick = () => vorlesen(lemma.replace(/^-|-$/g, ''), 'lb', ton);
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

/* ---------- Rechtschreibhilfe (auf dem Gerät) ---------- */
const listen = {};
async function wortliste(l) {
  if (listen[l]) return listen[l];
  let w;
  if (l === 'lb') { const d = (await lod()).d, m = new Set(); for (const e of d) if (!/\s/.test(e[1])) m.add(e[1].replace(/^-|-$/g, '')); for (const e of d) if (e[5]) for (const f of e[5].split(' ')) m.add(f); w = [...m]; }
  else { const r = await fetch(`daten/worte-${l}.txt`); if (!r.ok) throw 0; w = (await r.text()).split('\n'); }
  const nachLaenge = []; w.forEach((x, i) => (nachLaenge[x.length] ||= []).push([x, x.toLowerCase(), norm(x), i]));
  return listen[l] = {da: new Map(w.map((x, i) => [genau(x), i])), nachLaenge, zahl: w.length};
}
// Tippfehler-Abstand (Buchstabe fehlt, zu viel, vertauscht, falsch), Akzente zählen nur wenig
function abstand(a, b, max) {
  const n = a.length, m = b.length; let v2, v1 = Array.from({length: m + 1}, (_, i) => i);
  for (let i = 1; i <= n; i++) {
    const v = [i]; let klein = i;
    for (let j = 1; j <= m; j++) {
      let x = Math.min(v1[j] + (a[i - 1] === a[i - 2] ? .7 : 1), v[j - 1] + (b[j - 1] === b[j - 2] ? .7 : 1), v1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) x = Math.min(x, v2[j - 2] + .8);
      v.push(x); if (x < klein) klein = x;
    }
    if (klein > max) return 99; v2 = v1; v1 = v;
  }
  return v1[m];
}
function besser(wort, L, l) {
  const g = genau(wort), n = norm(wort); if (wort.length < 3 || L.da.has(g) || /^\p{Lu}{2,}$/u.test(wort)) return null;
  if (l === 'de' && g.length > 9) for (let i = 4; i <= g.length - 4; i++) if (L.da.has(g.slice(0, i).replace(/s$/, '')) && L.da.has(g.slice(i))) return null; // zusammengesetztes Wort
  const max = n.length < 5 ? 1 : n.length < 9 ? 1.5 : 2; let best = null, wert = 99;
  for (let k = Math.max(2, wort.length - 2); k <= wort.length + 2; k++) for (const [x, , nx, rang] of L.nachLaenge[k] || []) {
    const d = nx === n ? .2 : abstand(n, nx, max); if (d > max) continue;
    const p = d + (nx[0] === n[0] ? 0 : .5) + (l === 'lb' ? (/^\p{Lu}/u.test(x) === /^\p{Lu}/u.test(wort) ? 0 : .15) + rang / L.zahl * .1 : Math.log10(rang + 10) * .16);
    if (p < wert) { wert = p; best = x; }
  }
  if (!best) return null;
  return l === 'lb' && /^\p{Lu}/u.test(best) ? best : /^\p{Lu}/u.test(wort) ? best[0].toUpperCase() + best.slice(1) : best;
}
// Seltene „Wörter“, die einem viel häufigeren fast gleichen, sind meist verbreitete Tippfehler (vieleicht, recieve).
function verdaechtig(w, L) {
  const rang = L.da.get(genau(w)), n = norm(w); if (rang === undefined || rang < 4000 || n.length < 3) return null; let best = null, wert = 99;
  for (let k = w.length - 1; k <= w.length + 1; k++) for (const [x, , nx, i] of L.nachLaenge[k] || []) {
    if (i > rang / 25) break; if (nx.length === n.length && nx !== n && [...nx].sort().join('') !== [...n].sort().join('')) continue;
    const d = nx === n ? .2 : abstand(n, nx, 1); if (d <= 1 && d + Math.log10(i + 10) * .2 < wert) { wert = d + Math.log10(i + 10) * .2; best = x; }
  }
  return best && (/^\p{Lu}/u.test(w) ? best[0].toUpperCase() + best.slice(1) : best);
}
let gesichert = {};
async function istRichtig(w, l) { await lod(); const s = gesichert[l] ||= new Set(LOD.d.flatMap(e => e[6].flatMap(b => genau(b[SP[l]]).match(/\p{L}+/gu) || []))); return s.has(genau(w)); }
async function verbessere(text, l) {
  const L = await wortliste(l), tippfehler = new Map(); let zahl = 0, alle = 0;
  if (l !== 'lb') for (const w of new Set(text.match(/\p{L}+/gu) || [])) { const v = verdaechtig(w, L); if (v && !await istRichtig(w, l).catch(() => true)) tippfehler.set(w, v); }
  const neu = text.replace(/\p{L}+(?:-\p{L}+)*/gu, (w, ort) => {
    alle++; if (/[@/.]\p{L}*$/u.test(text.slice(0, ort)) || /^[@/]|^\.\p{L}/u.test(text.slice(ort + w.length))) return w;
    if (l === 'lb' && (L.da.has(genau(w))))
      return w;
    const b = zahl < 6 && (besser(w, L, l) || tippfehler.get(w)); if (b && b !== w) { zahl++; return b; } return w;
  });
  // Ist fast jedes Wort unbekannt, stimmt eher die Sprache nicht.
  return neu !== text && (alle < 3 || zahl <= alle * .6) ? neu : null;
}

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
/* Luxemburgische Stimme: liegt in der App und rechnet auf dem Gerät */
let lbArbeiter = null, lbNr = 0; const lbWartet = new Map(), lbFertig = new Map();
function lbTon(text) {
  if (lbFertig.has(text)) return Promise.resolve(lbFertig.get(text));
  if (!lbArbeiter) {
    lbArbeiter = new Worker('stimme/worker.js', {type: 'module'});
    const weg = () => { for (const [, w] of lbWartet) w[1](); lbWartet.clear(); lbArbeiter?.terminate(); lbArbeiter = null; };
    lbArbeiter.onerror = weg;
    lbArbeiter.onmessage = ({data: d}) => { const w = lbWartet.get(d.nr); if (!w) return; lbWartet.delete(d.nr); d.wav ? w[0](URL.createObjectURL(d.wav)) : w[1](); if (d.fehler && !lies('stimme', false)) weg(); };
  }
  return new Promise((ok, nein) => { const nr = ++lbNr; lbWartet.set(nr, [ok, nein]); lbArbeiter.postMessage({nr, text}); }).then(u => {
    merke('stimme', true); lbFertig.set(text, u); if (lbFertig.size > 30) { const [k, alt] = lbFertig.entries().next().value; lbFertig.delete(k); URL.revokeObjectURL(alt); } return u;
  });
}
async function sprichLb(text, nr) {
  if (!lies('stimme', false)) toast('Die luxemburgische Stimme wird einmalig geladen (rund 50 MB).');
  let u; try { u = await lbTon(text.trim().slice(0, 1500)); } catch { throw new Fehler('Die luxemburgische Stimme konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.'); }
  if (nr === spielNr) return spieleUrl(u);
}
async function vorlesen(text, l, knopf) {
  const lief = spielKnopf === knopf && knopf; still(); if (lief || !text.trim()) return;
  const nr = spielNr; spielKnopf = knopf || null; if (knopf) tauscheSymbol(knopf, 'stop');
  try { await (l === 'lb' ? sprichLb(text, nr) : sprichLokal(text, l)); }
  catch (e) { if (nr === spielNr) toast(e instanceof Fehler ? e.message : 'Das Vorlesen hat nicht geklappt.'); }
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
  try { return await erkennen(l, knopf, zwischen, melde); }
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
/* ---------- Seite: Text ---------- */
const fuelle = (sel, wert, auto) => { sel.replaceChildren(...(auto ? [el('option', {value: 'auto', textContent: auto})] : []), ...Object.entries(SPRACHEN).map(([k, v]) => el('option', {value: k, textContent: v.name}))); sel.value = wert; };
fuelle($('von'), opt.von, 'Erkennen'); fuelle($('nach'), opt.nach);
let jetzt = {von: null, nach: opt.nach, text: '', aus: ''}, lauf = null, tUhr, vUhr;
// Für gesprochenes Luxemburgisch gibt es auf dem Handy keine Erkennung, darum kein Mikrofon.
const farbe = () => { $('ein').lang = $('von').value === 'auto' ? '' : $('von').value; $('mic').hidden = $('von').value === 'lb'; $('zielFeld').dataset.l = $('nach').value; $('aus').lang = $('nach').value; };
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
  const text = $('ein').value; $('leeren').hidden = !text; $('einTon').disabled = !text.trim(); $('meintest').hidden = true; einStatus('');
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
    jetzt = {von, nach, text, aus: e.t}; zeigeErgebnis(e);
    clearTimeout(vUhr); vUhr = setTimeout(merkeVerlauf, 2500);
    pruefeSchreibung(text, von, ab);
    if (von === 'lb' || nach === 'lb') zeigeWoerter(von === 'lb' ? text : e.t, ab);
  } catch (f) {
    if (ab !== lauf) return; jetzt.aus = ''; zeigeErgebnis(null);
    einStatus(f instanceof Fehler ? f.message : 'Das hat nicht geklappt. Versuch es noch einmal.', true);
    if (von === 'lb' || !/\s/.test(text)) zeigeWoerter(text, ab, true);
  }
}
async function pruefeSchreibung(text, von, ab) {
  if (text.length > 600) return;
  try { const n = await verbessere(text, von); if (ab !== lauf || !n) return; const b = $('meintest'); b.replaceChildren('Meintest du: ', el('b', {textContent: n, lang: von})); b.hidden = false; b.onclick = () => { b.hidden = true; $('ein').value = n; start(true); }; } catch {}
}
async function zeigeWoerter(lb, ab, suchen) {
  try { await lod(); } catch { return; } if (ab !== lauf) return;
  const w = [...new Set(lb.replace(/’/g, "'").replace(/\bd'/gi, ' ').match(/[\p{L}-]+/gu) || [])].filter(x => suchen || LOD.form.has(norm(x))).slice(0, 24);
  if (!w.length) return;
  $('woerter').replaceChildren(el('h3', {textContent: 'Wörter nachschlagen'}), el('div', {className: 'chips'}, ...w.map(x => { const b = el('button', {textContent: x, lang: 'lb'}); b.onclick = () => nachschlagen(x); return b; })));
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
  const t = await zuhoeren(l, $('mic'), z => { $('ein').value = z; hoehe(); }, (m, f) => einStatus(m && !f && /höre/.test(m) ? `Ich höre zu (${SPRACHEN[l].name}) …` : m, f));
  if (t) { $('ein').value = t; start(true); }
};
$('einTon').onclick = () => { const t = $('ein').value, v = $('von').value; vorlesen(t, v === 'auto' ? erkenne(t) || jetzt.von || 'de' : v, $('einTon')); };
$('ausTon').onclick = () => vorlesen(jetzt.aus, jetzt.nach, $('ausTon'));
async function kopiere(t, still) { try { await navigator.clipboard.writeText(t); if (!still) toast('Kopiert'); return true; } catch { toast('Kopieren ist hier gesperrt. Halte den Text gedrückt.'); return false; } }
let kUhr; const kZeig = da => { tauscheSymbol($('kopie'), da ? 'haken' : 'kopie'); $('kopie').lastElementChild.textContent = da ? 'Kopiert' : 'Kopieren'; };
$('kopie').onclick = async () => { merkeVerlauf(); if (await kopiere(jetzt.aus, true)) { kZeig(true); clearTimeout(kUhr); kUhr = setTimeout(() => kZeig(false), 2000); } };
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
    b.onclick = () => { speicher.set([x.v, x.n, x.q].join('\u0001'), {t: x.z, alt: []}); $('von').value = opt.von = x.v; $('nach').value = opt.nach = x.n; sichern(); farbe(); $('ein').value = x.q; zeige('text'); start(true); };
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
function malePaar() { for (const s of [A, B]) { s.wahl.value = opt[s.k]; s.h.dataset.l = opt[s.k]; s.text.lang = opt[s.k]; s.text.placeholder = SPRACHEN[opt[s.k]].leer; const lb = opt[s.k] === 'lb'; tauscheSymbol(s.sprich, lb ? 'tasten' : 'mic'); s.sprich.setAttribute('aria-label', lb ? 'Eintippen' : 'Sprechen'); } }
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
  s.sprich.onclick = async () => { if (opt[s.k] === 'lb') { s.text.focus(); s.text.select(); return; } const t = await zuhoeren(opt[s.k], s.sprich, x => s.text.value = x, m => s.hin.textContent = m); if (t) sage(s, t); };
  s.ton.onclick = () => vorlesen(s.text.value, opt[s.k], s.ton);
  s.text.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); s.text.blur(); } };
  s.text.enterKeyHint = 'send';
  s.text.onblur = () => { const t = s.text.value; if (t.trim() && t !== s.alt && !hoert) sage(s, t); };
}
malePaar();

/* ---------- Seite: Foto ---------- */
fuelle($('fVon'), opt.fVon, 'Erkennen'); fuelle($('fNach'), opt.fNach);
const andere = l => l === 'de' ? 'fr' : 'de';
$('fVon').onchange = () => { opt.fVon = $('fVon').value; if (opt.fVon === opt.fNach) $('fNach').value = opt.fNach = andere(opt.fVon); sichern(); if (foto) leseFoto(); };
$('fNach').onchange = () => { opt.fNach = $('fNach').value; if (opt.fNach === opt.fVon) $('fVon').value = opt.fVon = andere(opt.fNach); sichern(); if (foto) fotoUebersetzen(); };
let foto = null, fNr = 0, ocr = null;
const fStatus = (t, f) => { if (live) { if (!live.texte) lStatus(t); return; } $('fotoStatus').textContent = t; $('fotoStatus').classList.toggle('fehler', !!f); };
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
const absaetze = data => (data.blocks || []).flatMap(b => b.paragraphs).filter(p => /[\p{L}]{2}/u.test(p.text) && (p.confidence > 45 || lesbar(p.text))).map(p => ({q: p.text.trim().replace(/[-¬]\n(?=\p{Ll})/gu, '').replace(/\s*\n\s*/g, ' '), box: p.bbox, zeilen: p.lines.length}));
async function leseFoto() {
  const nr = ++fNr; $('fotoText').replaceChildren(); $('fotoListe').replaceChildren(); $('fotoUm').hidden = $('fotoKopie').hidden = true; fStatus('Texterkennung wird geladen …');
  try {
    const auto = opt.fVon === 'auto', lesen = async l => (await (await leser(l)).recognize($('fotoBild'), {}, {text: true, blocks: true})).data;
    let data = await lesen(auto ? 'deu+fra+eng' : SPRACHEN[opt.fVon].ocr); if (nr !== fNr) return;
    // Erst die Sprache erkennen, dann mit nur dieser Sprache genauer lesen.
    if (auto && data.text.trim()) { data = await lesen(SPRACHEN[erkenne(data.text) || 'de'].ocr); if (nr !== fNr) return; }
    foto.abs = absaetze(data);
  } catch { if (nr === fNr) fStatus('Die Texterkennung konnte nicht geladen werden. Beim ersten Mal brauchst du Internet.', true); return; }
  if (!foto.abs.length) { fStatus('Kein Text gefunden. Geh näher heran und halte das Handy ruhig.', true); return; }
  fotoUebersetzen(nr);
}
function legeAuf(abs, ebene, c, nach) {
  ebene.replaceChildren(...abs.filter(a => a.z).map(a => { const {x0, y0, x1, y1} = a.box, d = el('div', {textContent: a.z, lang: nach}); d.style.cssText = `left:${x0 / c.width * 100}%;top:${y0 / c.height * 100}%;width:${(x1 - x0) / c.width * 100}%;min-height:${(y1 - y0) / c.height * 100}%`; return d; }));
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
  legeAuf(foto.abs, $('fotoText'), c, nach);
  passeAn();
  $('fotoListe').replaceChildren(...foto.abs.map(a => el('div', {className: 'absatz'}, el('p', {textContent: a.q, lang: von}), a.z ? el('p', {textContent: a.z, lang: nach}) : null)));
  $('fotoUm').hidden = $('fotoKopie').hidden = !foto.abs.some(a => a.z); $('fotoText').hidden = false; $('fotoUm').textContent = 'Original zeigen';
}
function passeAn() { if (foto) einpassen(foto.abs, $('fotoText'), $('fotoFlaeche').clientWidth / $('fotoBild').width); }
function einpassen(abs, ebene, m) {
  if (!m) return; let i = 0;
  for (const a of abs) { if (!a.z) continue; const d = ebene.children[i++], h = (a.box.y1 - a.box.y0) * m; let g = Math.max(7, h / a.zeilen * .95); d.style.fontSize = g + 'px'; while (g > 7 && (d.scrollHeight > h + 2 || d.scrollWidth > d.clientWidth + 1)) d.style.fontSize = (g -= .5) + 'px'; }
}
addEventListener('resize', passeAn);
$('fotoUm').onclick = () => { const t = $('fotoText'); t.hidden = !t.hidden; $('fotoUm').textContent = t.hidden ? 'Übersetzung zeigen' : 'Original zeigen'; };
$('fotoKopie').onclick = () => kopiere(foto.abs.map(a => a.z).filter(Boolean).join('\n\n'));

/* ---------- Live-Kamera ---------- */
let live = null; const lStatus = t => { $('liveStatus').textContent = t; };
// Die Texterkennung liest denselben Text nie ganz gleich: ähnliche Absätze behalten ihre Übersetzung.
const paare = t => { const s = norm(t).replace(/[^\p{L}\p{N}]/gu, ''), m = new Set(); for (let i = 0; i + 1 < s.length; i++) m.add(s.slice(i, i + 2)); return m; };
function gleich(a, b) { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return 2 * n / (a.size + b.size); }
async function liveAn() {
  still(); const l = live = {texte: 0, bekannt: [], fest: false, sprache: opt.fVon === 'auto' ? null : opt.fVon};
  $('live').hidden = false; $('liveText').replaceChildren(); $('liveText').style.transform = ''; $('liveText').classList.remove('bewegt'); $('liveHalt').setAttribute('aria-pressed', 'false'); $('liveHalt').textContent = 'Festhalten'; $('liveLicht').hidden = true; $('liveLicht').setAttribute('aria-pressed', 'false'); livePaar(); lStatus('Kamera startet …');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw 0;
    const strom = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}});
    if (live !== l) { strom.getTracks().forEach(t => t.stop()); return; }
    l.strom = strom; $('liveVideo').srcObject = strom; await $('liveVideo').play();
    $('liveLicht').hidden = !strom.getVideoTracks()[0].getCapabilities?.().torch;
  } catch (e) { if (live !== l) return; liveAus(); $('fotoStatus').classList.add('fehler'); $('fotoStatus').textContent = e?.name === 'NotAllowedError' ? 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen deines Browsers.' : 'Die Kamera lässt sich hier nicht öffnen. Nimm stattdessen ein Foto auf.'; return; }
  $('fotoStatus').textContent = ''; lStatus('Halte die Kamera ruhig auf einen Text.'); liveBewegung(l); liveLesen(l);
}
const livePaar = () => { $('livePaar').textContent = `${live.sprache ? SPRACHEN[live.sprache].name : 'Erkennen'} → ${SPRACHEN[opt.fNach].name}`; };
function liveAus() { if (!live) return; live.strom?.getTracks().forEach(t => t.stop()); live = null; $('liveVideo').srcObject = null; $('live').hidden = true; }
// Sichtbarer Ausschnitt des Kamerabilds (das Video füllt den Schirm und wird beschnitten)
function liveBild(c, breite) {
  const v = $('liveVideo'), B = $('live').clientWidth, H = $('live').clientHeight, m = Math.max(B / v.videoWidth, H / v.videoHeight), b = B / m, h = H / m;
  c.width = Math.round(breite); c.height = Math.round(breite * H / B);
  c.getContext('2d', {willReadFrequently: true}).drawImage(v, (v.videoWidth - b) / 2, (v.videoHeight - h) / 2, b, h, 0, 0, c.width, c.height); return c;
}
const probeBild = el('canvas'), leseBild = el('canvas');
// Verfolgt, wohin sich das Bild seit einer Aufnahme verschoben hat, damit die Übersetzung am Text bleibt.
const PB = 80;
function graubild() {
  const c = liveBild(probeBild, PB * 2), w = PB, h = c.height >> 1, p = c.getContext('2d').getImageData(0, 0, w * 2, h * 2).data, g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * 2 * w * 2 + x * 2) * 4 + 1, b = a + w * 8; g[y * w + x] = (p[a] + p[a + 4] + p[b] + p[b + 4]) / 4; }
  return {g, w, h};
}
function aehnlich(a, b, dx, dy) {
  const {w, h} = a, x0 = Math.max(0, -dx), x1 = Math.min(w, w - dx), y0 = Math.max(0, -dy), y1 = Math.min(h, h - dy); let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  if (x1 - x0 < w / 3 || y1 - y0 < h / 3) return -1;
  for (let y = y0; y < y1; y += 2) for (let x = x0 + (y >> 1 & 1); x < x1; x += 2) { const p = a.g[y * w + x], q = b.g[(y + dy) * w + x + dx]; n++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; }
  const va = aa - sa * sa / n, vb = bb - sb * sb / n; return va < 1 || vb < 1 ? 0 : (ab - sa * sb / n) / Math.sqrt(va * vb);
}
function verfolge(z, bild) {
  if (!z || z.weg) return; if (z.bild.h !== bild.h) { z.weg = true; return; }
  let bx = z.dx, by = z.dy, best = aehnlich(z.bild, bild, bx, by);
  for (const schritt of [4, 2, 1]) { const mx = bx, my = by, weit = schritt === 4 ? 2 : 1; for (let a = -weit; a <= weit; a++) for (let b = -weit; b <= weit; b++) { if (!a && !b) continue; const v = aehnlich(z.bild, bild, mx + a * schritt, my + b * schritt); if (v > best) { best = v; bx = mx + a * schritt; by = my + b * schritt; } } }
  z.dx = bx; z.dy = by; z.schlecht = best < .45 ? (z.schlecht || 0) + 1 : 0; if (z.schlecht > 3) z.weg = true;
  // Zwischen den Bildpunkten schätzen, damit es nicht ruckelt
  const fein = (l, r) => { const n = l + r - 2 * best; return n < 0 ? Math.max(-.5, Math.min(.5, (l - r) / (2 * n))) : 0; };
  z.fx = bx + fein(aehnlich(z.bild, bild, bx - 1, by), aehnlich(z.bild, bild, bx + 1, by)); z.fy = by + fein(aehnlich(z.bild, bild, bx, by - 1), aehnlich(z.bild, bild, bx, by + 1));
}
const neueSpur = bild => ({bild, dx: 0, dy: 0, fx: 0, fy: 0});
function schiebe(l) {
  const t = $('liveText'), z = l.spur; if (!z) return; t.classList.toggle('bewegt', !!z.weg);
  const m = $('live').clientWidth / PB; t.style.transform = `translate(${(z.fx * m).toFixed(1)}px,${(z.fy * m).toFixed(1)}px)`;
}
async function liveBewegung(l) {
  while (live === l) {
    if (!l.fest && $('liveVideo').videoWidth) { const b = graubild(); verfolge(l.spur, b); verfolge(l.neu, b); schiebe(l); }
    await new Promise(f => setTimeout(f, 60));
  }
}
async function liveLesen(l) {
  while (live === l) {
    await new Promise(f => setTimeout(f, 120));
    if (live !== l) return; if (l.fest || document.hidden || !$('liveVideo').videoWidth) continue;
    try {
      const c = liveBild(leseBild, Math.min(960, $('live').clientWidth * Math.min(3, devicePixelRatio || 1))), spur = l.neu = neueSpur(graubild());
      const {data} = await (await leser(l.sprache ? SPRACHEN[l.sprache].ocr : 'deu+fra+eng')).recognize(c, {}, {text: true, blocks: true});
      if (live !== l) return; if (l.fest) continue;
      if (spur.weg) { if (!l.texte || l.spur?.weg) lStatus('Halte die Kamera etwas ruhiger.'); continue; }
      const abs = absaetze(data);
      if (!abs.length) { l.leer = (l.leer || 0) + 1; if (l.leer > 1) { $('liveText').replaceChildren(); l.spur = null; lStatus('Kein Text zu sehen. Geh näher heran.'); } continue; }
      l.leer = 0;
      if (!l.sprache) { const e = erkenne(abs.map(a => a.q).join(' ')); if (!e) { lStatus('Sprache noch unklar. Zeig etwas mehr Text.'); continue; } l.sprache = e; if (e === opt.fNach) { opt.fNach = e === 'de' ? 'lb' : 'de'; $('fNach').value = opt.fNach; sichern(); } livePaar(); if (e === 'lb') continue; }
      const nach = opt.fNach, imNetz = l.sprache === 'lb' || nach === 'lb';
      for (const a of abs) {
        const p = paare(a.q); let k = null, best = .8; for (const x of l.bekannt) { const g = gleich(p, x.p); if (g > best) { best = g; k = x; } }
        if (!k) { k = {p, q: a.q, n: 0}; l.bekannt.push(k); if (l.bekannt.length > 80) l.bekannt.shift(); }
        k.n++;
        // Für Luxemburgisch zählt jedes Zeichen beim Tageslimit: erst übersetzen, wenn der Text zweimal gleich gelesen wurde.
        if (!k.z && (!imNetz || k.n > 1)) { if (!l.texte) lStatus('Wird übersetzt …'); k.z = (await uebersetze(a.q, l.sprache, nach)).t; if (live !== l) return; }
        a.z = k.z;
      }
      if (l.fest || spur.weg) continue;
      if (abs.some(a => a.z)) { l.texte++; l.abs = abs; legeAuf(abs, $('liveText'), c, nach); einpassen(abs, $('liveText'), $('live').clientWidth / c.width); l.spur = spur; schiebe(l); lStatus(''); }
    } catch (f) { if (live !== l) return; lStatus(f instanceof Fehler ? f.message : 'Das Lesen hat nicht geklappt: ' + String(f?.message || f).slice(0, 90)); await new Promise(g => setTimeout(g, 4000)); }
  }
}
$('liveAn').onclick = liveAn; $('liveZu').onclick = liveAus;
$('liveHalt').onclick = () => { if (!live) return; live.fest = !live.fest; const v = $('liveVideo'); live.fest ? v.pause() : v.play(); $('liveHalt').setAttribute('aria-pressed', live.fest); $('liveHalt').textContent = live.fest ? 'Weiter' : 'Festhalten'; };
$('liveLicht').onclick = async () => { const b = $('liveLicht'), an = b.getAttribute('aria-pressed') !== 'true'; try { await live.strom.getVideoTracks()[0].applyConstraints({advanced: [{torch: an}]}); b.setAttribute('aria-pressed', an); } catch { b.hidden = true; } };
document.addEventListener('visibilitychange', () => { if (document.hidden && live?.strom) liveAus(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') liveAus(); });

/* ---------- Einstellungen ---------- */
function einstellungen() {
  $('oVerlauf').checked = opt.verlauf; $('oLaut').checked = opt.laut; $('oMail').value = opt.mail;
  $('verbrauch').textContent = `Heute rund ${verbrauch().toLocaleString('de')} von ${opt.mail ? '50.000' : '5.000'} Zeichen verbraucht.`;
  $('dlg').showModal();
}
$('einstellungen').onclick = einstellungen;
$('dlgZu').onclick = () => $('dlg').close();
$('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };
$('oVerlauf').onchange = e => { opt.verlauf = e.target.checked; sichern(); };
$('oLaut').onchange = e => { opt.laut = e.target.checked; sichern(); };
$('oMail').onchange = e => { opt.mail = e.target.validity.valid ? e.target.value.trim() : ''; sichern(); $('verbrauch').textContent = `Heute rund ${verbrauch().toLocaleString('de')} von ${opt.mail ? '50.000' : '5.000'} Zeichen verbraucht.`; };

/* ---------- Bereiche ---------- */
function zeige(s) {
  hoert?.stopp(); still();
  document.querySelectorAll('.seite').forEach(x => x.hidden = x.id !== 's-' + s);
  document.querySelectorAll('nav button').forEach(b => b.dataset.s === s ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  document.querySelector('main').scrollTop = 0;
  if (s === 'buch') suche(); if (s === 'uhr') zeigeVerlauf(); if (s === 'foto') passeAn();
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => zeige(b.dataset.s));
addEventListener('pagehide', () => { hoert?.stopp(); still(); liveAus(); });
farbe(); start();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).catch(() => {});
