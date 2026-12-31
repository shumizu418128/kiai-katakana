'use strict';
// ===== 辞書の展開 =====
var WORDS = [], KANA = [], INDEX = new Map(), RULES = [], ready = false;
async function gunzip(url) {
  var res = await fetch(url);
  if (!res.ok) throw new Error(res.status + ' ' + url);
  var b = new Uint8Array(await res.arrayBuffer());
  // サーバーが Content-Encoding: gzip で返した場合は、すでに展開済み
  if (b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b)
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return b;
}
function kataBytes(b) { // 1バイト → カタカナ1文字
  var out = [], u = new Uint16Array(65536), n = 0, d = new TextDecoder('utf-16le');
  for (var i = 0; i < b.length; i++) { u[n++] = b[i] >= 0x80 ? b[i] - 0x80 + 0x30A0 : b[i]; if (n === 65536) { out.push(d.decode(u)); n = 0; } }
  out.push(d.decode(u.subarray(0, n))); return out.join('');
}
async function load() {
  var r = await Promise.all(['data/words.bin', 'data/kana.bin', 'data/rules.bin'].map(gunzip)), td = new TextDecoder();
  var w = td.decode(r[0]).split('\n'), k = kataBytes(r[1]).split('\n'), pw = '', pk = '';
  for (var i = 0; i < w.length; i++) {
    pw = pw.slice(0, parseInt(w[i][0], 36)) + w[i].slice(1); WORDS.push(pw); INDEX.set(pw, i);
    var x = k[i], j = x.indexOf('!'), body = j < 0 ? x : x.slice(0, j);
    pk = pk.slice(0, parseInt(x[0], 36)) + body.slice(1); KANA.push(pk + (j < 0 ? '' : x.slice(j)));
  }
  RULES = td.decode(r[2]).split('\n').map(function (l) { var m = new Map(); if (l) l.split('\t').forEach(function (e) { var p = e.indexOf('='); m.set(e.slice(0, p), e.slice(p + 1)); }); return m; });
  ready = true;
}
function dic(w) { // → {k:カナ, s:種類, a:[別の読み]}
  var i = INDEX.get(w); if (i === undefined) return null;
  var p = KANA[i].split('!'); return { k: p[0], s: p.length > 1 ? 0 : 1, a: p[2] ? [p[2]] : [] };
}

// ===== 1語の変換 =====
var ABC = { a: 'エー', b: 'ビー', c: 'シー', d: 'ディー', e: 'イー', f: 'エフ', g: 'ジー', h: 'エイチ', i: 'アイ', j: 'ジェー', k: 'ケー', l: 'エル', m: 'エム', n: 'エヌ', o: 'オー', p: 'ピー', q: 'キュー', r: 'アール', s: 'エス', t: 'ティー', u: 'ユー', v: 'ブイ', w: 'ダブリュー', x: 'エックス', y: 'ワイ', z: 'ゼット' };
var CAPWORD = /^(OK|NASA|NATO|UNESCO|UNICEF|OPEC|JAXA|JETRO|ASEAN|RAM|ROM|GIF|PNG|JPEG|AIDS|SARS|JSON|YAML|AJAX|SAAS|SIM|PIN|LAN|WAN|GUI|DOS|BIOS|VIP|FAQ|USA|TOEIC|TOEFL|FIFA|UEFA|COVID|LASER|RADAR|SWAT|NIKE|SONY|IKEA)$/;
var PRE = { un: 'アン', non: 'ノン', anti: 'アンチ', super: 'スーパー', hyper: 'ハイパー', ultra: 'ウルトラ', micro: 'マイクロ', macro: 'マクロ', nano: 'ナノ', mega: 'メガ', giga: 'ギガ', multi: 'マルチ', semi: 'セミ', mini: 'ミニ', over: 'オーバー', under: 'アンダー', inter: 'インター', trans: 'トランス', cyber: 'サイバー', crypto: 'クリプト', auto: 'オート', bio: 'バイオ', neuro: 'ニューロ', pseudo: 'シュード', counter: 'カウンター', re: 'リ', pre: 'プレ', sub: 'サブ', mis: 'ミス' };
var SUF = { ness: 'ネス', less: 'レス', lessly: 'レスリー', lessness: 'レスネス', ful: 'フル', fully: 'フリー', ship: 'シップ', like: 'ライク', wise: 'ワイズ', hood: 'フッド', ly: 'リー', proof: 'プルーフ' };
var UNIT = { km: 'kilometers', cm: 'centimeters', mm: 'millimeters', m: 'meters', kg: 'kilograms', g: 'grams', mg: 'milligrams', ml: 'milliliters', l: 'liters', kb: 'kilobytes', mb: 'megabytes', gb: 'gigabytes', tb: 'terabytes', hz: 'hertz', khz: 'kilohertz', mhz: 'megahertz', ghz: 'gigahertz', ft: 'feet', lb: 'pounds', oz: 'ounces' };
function spellOut(w) { return w.toLowerCase().split('').map(function (c) { return ABC[c] || ''; }).join(''); }
function plural(k, w) {
  if (/(s|x|z|ch|sh|ce|se|ge|ze)$/.test(w)) return k.replace(/ス$/, 'シ').replace(/ズ$/, 'ジ').replace(/シュ$/, 'シ') + 'ズ';
  if (/t(e?)$/.test(w)) return k.replace(/ト$/, '') + 'ツ';
  if (/d(e?)$/.test(w)) return k.replace(/ド$/, '') + 'ズ';
  return k + (/(p|k|f|pe|ke|fe)$/.test(w) ? 'ス' : 'ズ');
}
var memo = new Map();
function word(w) { var r = memo.get(w); if (!r) { if (memo.size > 50000) memo.clear(); memo.set(w, r = word0(w)); } return r; }
function word0(w) {
  var d = dic(w), m, i, a, b, best;
  if (w.length === 1 && !d) return { k: ABC[w], s: 0, a: [] };
  if (d) return d;
  if (w.indexOf("'") >= 0) {
    if ((m = w.match(/^(.+)'s$/)) || (m = w.match(/^(.+s)'$/))) { a = word(m[1]); return { k: /s'$/.test(w) ? a.k : plural(a.k, m[1]), s: a.s, a: [] }; }
    if (/in'$/.test(w) && (d = dic(w.slice(0, -1) + 'g'))) return { k: d.k.replace(/グ$/, ''), s: 2, a: [] };
    return word(w.replace(/'/g, ''));
  }
  if (/(.)\1\1/.test(w)) { // sooooo, yeahhh
    if (d = /(.)\1\1$/.test(w) && dic(w.replace(/(.)\1\1+$/, '$1')) || dic(w.replace(/(.)\1\1+/g, '$1$1')) || dic(w.replace(/(.)\1\1+/g, '$1'))) return { k: d.k, s: 2, a: [] };
    if (/^(.)\1+$/.test(w)) return { k: spellOut(w), s: 4, a: [] };
    return word(w.replace(/(.)\1\1+/g, '$1$1'));
  }
  if (w.length < 4 || !/[aeiouy]/.test(w) && w.length < 8) return { k: spellOut(w), s: 2, a: [toKana(w, g2p(w, RULES))].filter(Boolean) };
  var g = toKana(w, g2p(w, RULES)) || spellOut(w), alt = [g];
  if (w.length >= 5 && (a = romaji(w))) return { k: a, s: 3, a: alt };
  if (/[^s]s$/.test(w) && w.length > 3) { if ((d = dic(w.slice(0, -1))) || /es$/.test(w) && (d = dic(w.slice(0, -2)))) return { k: plural(d.k, w.replace(/e?s$/, '')), s: 2, a: alt }; }
  for (i = 8; i > 1; i--) if (w.length - i >= 3 && SUF[b = w.slice(-i)]) { a = w.slice(0, -i); if (d = dic(a) || /i$/.test(a) && dic(a.slice(0, -1) + 'y')) return { k: d.k + SUF[b], s: 2, a: alt }; }
  for (i = 7; i > 1; i--) if (w.length - i >= 4 && PRE[b = w.slice(0, i)]) { d = dic(w.slice(i)); if (!d && i > 2) { a = word(w.slice(i)); if (a.s === 2) d = a; } if (d) return { k: PRE[b] + d.k, s: 2, a: alt }; }
  for (i = 4; i <= w.length - 4; i++) if ((a = dic(w.slice(0, i))) && (b = dic(w.slice(i)))) { m = Math.min(i, w.length - i); if (!best || m > best.m) best = { m: m, k: a.k + b.k }; }
  if (best) return { k: best.k, s: 2, a: alt };
  return { k: g, s: 4, a: [] };
}

// ===== 数字 → 英単語 =====
var N1 = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), N10 = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' '), NBIG = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion'];
var ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
function n3(n) { var o = []; if (n >= 100) { o.push(N1[n / 100 | 0], 'hundred'); n %= 100; } if (n >= 20) { o.push(N10[n / 10 | 0]); n %= 10; if (n) o.push(N1[n]); } else if (n) o.push(N1[n]); return o; }
function digits(s) { return s.split('').map(function (c) { return N1[+c]; }); }
function number(t) {
  var m = t.match(/^([\d,]+)(?:\.(\d+))?(st|nd|rd|th)?$/i), raw = m[1], s = raw.replace(/,/g, ''), o = [];
  if (/^0\d/.test(s) || s.length > 36) o = digits(s);
  else if (/^\d{4}$/.test(raw) && !m[2] && !m[3] && +s >= 1100 && +s < 2100 && !(+s >= 2000 && +s < 2010)) { var h = +s.slice(0, 2), l = +s.slice(2); o = n3(h).concat(l === 0 ? ['hundred'] : l < 10 ? ['oh', N1[l]] : n3(l)); }
  else if (+s === 0) o = ['zero'];
  else { var g = []; while (s) { g.unshift(+s.slice(-3)); s = s.slice(0, -3); } g.forEach(function (v, i) { if (v) { o = o.concat(n3(v)); var b = NBIG[g.length - 1 - i]; if (b) o.push(b); } }); }
  if (m[2]) o = o.concat('point', digits(m[2]));
  if (m[3]) { var z = o.pop(); o.push(ORD[z] || (/y$/.test(z) ? z.slice(0, -1) + 'ieth' : z + 'th')); }
  return o;
}

// ===== 文章の変換 =====
var LAT = { 'ß': 'ss', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE', 'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', 'þ': 'th', 'Þ': 'Th', 'ð': 'th', 'ı': 'i' };
var SYM = { '&': 'アンド', '+': 'プラス', '=': 'イコール', '%': 'パーセント', '@': 'アット' };
var PUN = { ',': '、', '.': '。', '!': '！', '?': '？' };
function normalize(s) {
  return s.replace(/[\uFF01-\uFF5E]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(/[‘’ʼ′`]/g, "'").replace(/[“”]/g, '"')
    .replace(/[ßæÆœŒøØłŁđĐþÞðı]/g, function (c) { return LAT[c]; })
    .replace(/[\u00C0-\u024F\u1E00-\u1EFF]/g, function (c) { return c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }).replace(/([A-Za-z])[\u0300-\u036f]+/g, '$1').replace(/\u00a0/g, ' ');
}
// 戻り値: {t:元の綴り, k, s, a} または {x:そのまま出す文字} / {sp:1}
function convert(text) {
  text = normalize(text);
  var tk = text.match(/[A-Za-z]+(?:'[A-Za-z]+)*(?:(?<=[sS])'(?![A-Za-z])|(?<=[iI][nN])'(?![A-Za-z]))?|\d+(?:,\d{3})+(?:\.\d+)?(?:(?:st|nd|rd|th)(?![A-Za-z]))?|\d+(?:\.\d+)?(?:(?:st|nd|rd|th)(?![A-Za-z]))?|\n|[^\S\n]+|[^A-Za-z\d\s]/g) || [], out = [];
  var alpha = tk.filter(function (t) { return /^[A-Za-z]/.test(t); });
  var shout = alpha.length > 1 && alpha.every(function (t) { return t === t.toUpperCase(); }) && alpha.some(function (t) { return t.length > 3 && !CAPWORD.test(t) && dic(t.toLowerCase()); });
  function add(t, r) { out.push({ t: t, k: r.k, s: r.s, a: r.a }); }
  function seq(t, ws) { add(t, { k: ws.map(function (w) { return word(w).k; }).join(''), s: 0, a: [] }); }
  for (var i = 0; i < tk.length; i++) {
    var t = tk[i], pv = tk[i - 1] || '', nx = tk[i + 1] || '', lo = t.toLowerCase(), m;
    if (/^[A-Za-z]/.test(t)) {
      var up = t === t.toUpperCase() && t.length > 1 && !/'/.test(t);
      if (/^c$/i.test(t) && nx === '#') { add('C#', { k: 'シーシャープ', s: 0, a: [] }); i++; continue; }
      if (/^c$/i.test(t) && nx === '+' && tk[i + 2] === '+') { add('C++', { k: 'シープラスプラス', s: 0, a: [] }); i += 2; continue; }
      if (UNIT.hasOwnProperty(lo) && (/^\d/.test(pv) || /^\s+$/.test(pv) && /^\d/.test(tk[i - 2] || '') && lo.length > 1)) { seq(t, [UNIT[lo]]); continue; }
      if (lo === 'the') { var j = i + 1; while (/^\s+$/.test(tk[j] || '')) j++; var nw = /^[A-Za-z]/.test(tk[j] || '') ? word(tk[j].toLowerCase()).k : ''; var vs = /^[アイウエオ]/.test(nw) && !/^(ウ[ィェォ]|ウ[ッドル]|ウォ|ウー[マ])/.test(nw) && /^[aeiouh]/i.test(tk[j]); add(t, { k: vs ? 'ジ' : 'ザ', s: 0, a: [vs ? 'ザ' : 'ジ'] }); continue; }
      if (up && !CAPWORD.test(t) && !(shout && dic(lo)) && (t.length < 4 || !dic(lo) && t.length < 7)) { var e = dic(lo) || { k: toKana(lo, g2p(lo, RULES)) }; add(t, { k: spellOut(t), s: 0, a: [e.k].filter(Boolean) }); continue; }
      if (t === 'A' && /^[^\S\n]*$/.test(nx) && !/^[A-Za-z]/.test(tk[i + 2] || '')) { add(t, { k: 'エー', s: 0, a: ['ア'] }); continue; }
      if (t.length === 1 && lo !== 'a' && lo !== 'i') { add(t, { k: ABC[lo], s: 0, a: [] }); continue; }
      if (!dic(lo) && /[a-z][A-Z]|[A-Z]{2}[a-z]/.test(t) && !/^[A-Z]+s$/.test(t)) { // camelCase
        var ps = t.replace(/'/g, '').match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+/g), sm = 0, k = ps.map(function (p) { var r = p.length > 1 && p === p.toUpperCase() && !CAPWORD.test(p) ? { k: spellOut(p), s: 0 } : p.length === 1 ? { k: ABC[p.toLowerCase()], s: 0 } : word(p.toLowerCase()); sm = Math.max(sm, r.s); return r.k; }).join('');
        add(t, { k: k, s: Math.max(sm, 2), a: [word(lo).k] }); continue;
      }
      if (/^[A-Z]{2,5}s$/.test(t)) { add(t, { k: plural(spellOut(t.slice(0, -1)), ''), s: 0, a: [] }); continue; } // APIs
      add(t, word(lo));
    } else if (/^\d/.test(t)) seq(t, number(t));
    else if (t === '\n') out.push({ x: '\n' });
    else if (/^\s+$/.test(t)) { if (out.length && !out[out.length - 1].x && !out[out.length - 1].sp) out.push({ sp: 1 }); }
    else if ((t === '$' || t === '€' || t === '£' || t === '¥') && /^\d/.test(nx)) { var cur = { '$': 'dollar', '€': 'euro', '£': 'pound', '¥': 'yen' }[t]; if (nx !== '1' && t !== '¥') cur += 's'; var big = /^\s+$/.test(tk[i + 2] || '') && /^(hundred|thousand|million|billion|trillion)$/i.test(tk[i + 3] || '') ? [tk[i + 3].toLowerCase()] : []; seq(t + nx + (big.length ? ' ' + tk[i + 3] : ''), number(nx).concat(big, cur)); i += big.length ? 3 : 1; }
    else if (SYM[t]) add(t, { k: SYM[t], s: 0, a: [] });
    else if (t === '.' && /^[A-Za-z\d]/.test(nx) && /^[A-Za-z\d]/.test(pv) && !(pv.length === 1 && nx.length === 1)) add('.', { k: 'ドット', s: 0, a: [] });
    else if (t === '.' && /^[A-Za-z]$/.test(pv) && /^[A-Za-z]$/.test(nx)) continue; // U.S.A.
    else if (t === '-' && /^[A-Za-z\d]/.test(pv) && /^[A-Za-z\d]/.test(nx)) continue;
    else if (t === "'" || t === '\u200b') continue;
    else { if (PUN[t] && out.length && out[out.length - 1].sp) out.pop(); out.push({ x: PUN[t] || t }); }
  }
  return out;
}
function join(ts, sep) { return ts.map(function (t) { return t.x || (t.sp ? sep : t.k); }).join(''); }

// ===== 画面 =====
if (typeof document !== 'undefined' && document.getElementById('in')) (function () {
  var $ = function (i) { return document.getElementById(i); }, tin = $('in'), out = $('out'), msg = $('msg'), cur = [], picks = new Map(), timer;
  function status() {
    var g = cur.filter(function (t) { return t.s === 4; }).map(function (t) { return t.t; }).filter(function (w, i, a) { return a.indexOf(w) === i; });
    msg.textContent = !cur.length ? '' : (g.length ? '辞書になく綴りから推測: ' + g.slice(0, 10).join(', ') + (g.length > 10 ? ' ほか' + (g.length - 10) + '語' : '') + '。' : '') + (out.querySelector('[role=button]') ? '単語を押すと別の読みに変わります' : '');
  }
  function render() {
    if (!ready) return;
    cur = convert(tin.value); out.textContent = '';
    cur.forEach(function (t) { if (t.k && picks.has(t.t)) { t.a = [t.k].concat(t.a); t.k = picks.get(t.t); } });
    if (cur.length > 6000) out.textContent = join(cur, ' ');
    else cur.forEach(function (t) {
      var all = t.k ? [t.k].concat(t.a).filter(function (k, i, a) { return k && a.indexOf(k) === i; }) : [];
      if (all.length < 2) return out.append(t.x || (t.sp ? ' ' : t.k));
      var b = document.createElement('span'), n = 0; b.textContent = t.k; b.title = t.t; b.tabIndex = 0; b.setAttribute('role', 'button');
      b.onclick = function () { n = (n + 1) % all.length; t.k = b.textContent = all[n]; picks.set(t.t, t.k); };
      b.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.onclick(); } };
      out.append(b);
    });
    status();
  }
  tin.oninput = function () { clearTimeout(timer); timer = setTimeout(render, tin.value.length > 5000 ? 250 : 30); };
  tin.onpaste = function (e) { // 1行入力欄は改行を消して単語をくっつけるので、空白に直して貼る
    var s = e.clipboardData.getData('text'); if (!/[\r\n]/.test(s)) return;
    e.preventDefault(); tin.setRangeText(s.replace(/\s*[\r\n]+\s*/g, ' '), tin.selectionStart, tin.selectionEnd, 'end'); tin.oninput();
  };
  $('cp').onclick = async function () {
    var s = join(cur, ' '), b = this; if (!s) return;
    try { await navigator.clipboard.writeText(s); } catch (e) { var a = document.createElement('textarea'); a.value = s; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
    b.textContent = 'コピーした'; setTimeout(function () { b.textContent = 'コピー'; }, 1500);
  };
  ["Where is the nearest station?", "Could you say that again, please?", "I'm looking forward to seeing you tomorrow.", "Let's grab a coffee after the meeting.", "It's been raining since yesterday morning.", "Knowledge is power.", "Actions speak louder than words.", "The early bird catches the worm.", "Please review my pull request on GitHub.", "The meeting starts at 10 on December 24th, 2026."].forEach(function (x) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = function () { tin.value = x; render(); }; $('samples').append(b);
  });
  setTimeout(function () { load().then(function () { msg.textContent = ''; render(); }, function (e) { msg.textContent = '辞書を読み込めませんでした。(' + e.message + ')'; }); }, 30);
})();

