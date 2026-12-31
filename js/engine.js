// 発音記号(ARPAbet)+綴り → カタカナ。
// chunks: 綴り1文字ごとの発音。例 "cat" → ["K","AE1","T"] / 黙字は "" / 2音は "K S"
var V_RE = /^[AEIOU]/;
var ROW = {
  '': 'ア イ ウ エ オ', K: 'カ キ ク ケ コ', G: 'ガ ギ グ ゲ ゴ', S: 'サ シ ス セ ソ', Z: 'ザ ジ ズ ゼ ゾ',
  T: 'タ ティ トゥ テ ト', D: 'ダ ディ ドゥ デ ド', N: 'ナ ニ ヌ ネ ノ', HH: 'ハ ヒ フ ヘ ホ', B: 'バ ビ ブ ベ ボ',
  P: 'パ ピ プ ペ ポ', M: 'マ ミ ム メ モ', R: 'ラ リ ル レ ロ', L: 'ラ リ ル レ ロ', F: 'ファ フィ フ フェ フォ',
  V: 'バ ビ ブ ベ ボ', W: 'ワ ウィ ウ ウェ ウォ', Y: 'ヤ イ ユ イェ ヨ', SH: 'シャ シ シュ シェ ショ', CH: 'チャ チ チュ チェ チョ',
  JH: 'ジャ ジ ジュ ジェ ジョ', ZH: 'ジャ ジ ジュ ジェ ジョ', TH: 'サ シ ス セ ソ', DH: 'ザ ジ ズ ゼ ゾ', TS: 'ツァ ツィ ツ ツェ ツォ'
};
var YOON = { K: 'キ', G: 'ギ', N: 'ニ', HH: 'ヒ', B: 'ビ', P: 'ピ', M: 'ミ', R: 'リ', L: 'リ', F: 'フ', V: 'ビ', T: 'チ', D: 'デ', S: 'シ', Z: 'ジ', TH: 'シ' };
var CODA = { K: 'ク', G: 'グ', S: 'ス', Z: 'ズ', T: 'ト', D: 'ド', N: 'ン', B: 'ブ', P: 'プ', M: 'ム', R: 'ル', L: 'ル', F: 'フ', V: 'ブ', W: 'ウ', Y: 'イ', SH: 'シュ', CH: 'チ', JH: 'ジ', ZH: 'ジュ', TH: 'ス', DH: 'ズ', NG: 'ング', HH: '' };
(function () { for (var k in ROW) { var a = ROW[k].split(' '); ROW[k] = { a: a[0], i: a[1], u: a[2], e: a[3], o: a[4] }; } })();

function letterVowel(g, dflt) { // あいまい母音(ə)を綴りの母音字で読む
  if (/ou|eou/.test(g)) return 'a';
  if (/^(ai|ei)/.test(g)) return 'e';
  if (/ia$|ea$/.test(g)) return 'a';
  if (/io$|eo$/.test(g)) return 'o';
  var m = g.match(/[aeiouy]/);
  if (!m) return dflt;
  return { a: 'a', e: 'e', i: 'i', o: 'o', u: 'a', y: 'i' }[m[0]];
}

function toKana(word, chunks) {
  var ph = [], i, j, n = word.length;
  for (i = 0; i < n; i++) if (chunks[i]) chunks[i].split(' ').forEach(function (p) {
    var m = p.match(/^([A-Z]+)(\d?)$/); if (m) ph.push({ p: m[1], s: m[2] === '' ? -1 : +m[2], i: i, v: V_RE.test(m[1]) });
  });
  var nv = 0;
  ph.forEach(function (x, k) {
    if (!x.v) return;
    x.nth = nv++;
    var a = x.i, b = x.i;
    while (a > 0 && !chunks[a - 1] && /[aeiouy]/.test(word[a - 1])) a--;
    while (b < n - 1 && !chunks[b + 1] && /[aeiouywr]/.test(word[b + 1]) && !(b + 1 === n - 1 && word[b + 1] === 'e' && !/[aeiou]/.test(word[b]))) b++;
    if (b < n - 2 && !chunks[b + 1] && !chunks[b + 2] && word.substr(b + 1, 2) === 'gh') b += 2;
    x.g = word.slice(a, b + 1); x.b = b;
    // イギリス式の ə/ɔː/ɑː + 黙字r を ER 扱いに寄せる
    if (x.p === 'AH' && x.s === 0 && /[aeiouy]r/.test(x.g)) x.p = 'ER';
  });
  function at(k) { return ph[k] || { p: '', s: -1, v: false, g: '', i: n }; }
  function dbl(x) { return word[x.i] === word[x.i + 1] || word[x.i] === word[x.i - 1] || word.substr(x.i, 2) === 'ck' || word.substr(x.i - 1, 2) === 'ck'; }
  var magicE = n > 2 && word[n - 1] === 'e' && !chunks[n - 1];

  // 母音 → [段, 後続, 短いか, 次のRを消費するか]
  function vow(k) {
    var x = ph[k], g = x.g, nx = at(k + 1), n2 = at(k + 2), pv = at(k - 1), last = k === ph.length - 1;
    var rCoda = nx.p === 'R' && !n2.v, rOn = nx.p === 'R' && n2.v;
    switch (x.p) {
      case 'AA':
        if (rCoda) return ['a', 'ー', 0, 1];
        if (pv.p === 'W' && /^a/.test(g)) return rOn ? ['o', 'ー', 0] : ['o', '', 1];
        if (/^(au|aw|ou)/.test(g)) return ['o', 'ー', 0];
        if (/r/.test(g) && /^a/.test(g)) return ['a', 'ー', 0];
        if (/^[oe]/.test(g)) return ['o', '', 1];
        if (/^a/.test(g)) return last || x.s > 0 && !rOn && !dbl(nx) ? ['a', 'ー', 0] : ['a', '', 1];
        return ['a', '', 1];
      case 'AE':
        if (rCoda) return ['a', 'ー', 0, 1];
        return ['a', '', 1];
      case 'AH':
        if (x.s > 0) return ['a', '', 1];
        if (nx.p === 'Z' && k === ph.length - 2 && /^e$/.test(g)) return ['i', '', 0];
        if (last) return [/^[iy]$/.test(g) ? 'i' : /^e$/.test(g) ? 'e' : /o$/.test(g) ? 'o' : 'a', '', 1];
        if (/^u?a$/.test(g) && nx.p === 'JH' && /(ages?|aged)$/.test(word) && k >= ph.length - 3) return ['e', 'ー', 0];
        if (nx.p === 'N' && /^(SH|ZH|CH|JH)$/.test(pv.p) && /o/.test(g)) return ['o', '', 1];
        if (/^u?a$/.test(g) && nx.p === 'T' && /at(es?|ely)$/.test(word) && k >= ph.length - 4) return ['e', 'ー', 0];
        if (nx.p === 'L') {
          if (!/[aeiouy]/.test(g) || (x.i === n - 1 && /e/.test(g)) || (word.slice(n - 2) === 'le' && k === ph.length - 2)) return ['u', '', 9];
          if (/u/.test(g) && pv.p === 'F') return ['u', '', 1];
        }
        if (nx.p === 'M' && !/[aeiouy]/.test(g)) return ['u', '', 9];
        if (/^a/.test(g) && magicE && k === ph.length - 2) { if (nx.p === 'T') return ['e', 'ー', 0]; if (nx.p === 'S') return ['e', '', 1]; }
        return [letterVowel(g, 'a'), '', 1];
      case 'IH':
        if (rCoda || rOn && /ea|ee|ie/.test(g) && 0) return ['i', 'ア', 0, 1];
        if (rOn) return ['i', x.s > 0 && /^e/.test(g) && nv <= 2 ? 'ー' : '', 1];
        if (/^u?a$/.test(g) && nx.p === 'JH') return ['e', 'ー', 0];
        if (/^a/.test(g) && magicE && k === ph.length - 2) return nx.p === 'T' ? ['e', 'ー', 0] : ['e', '', 1];
        if (/^u?a$/.test(g) && nx.p === 'T' && /at(es?|ely)$/.test(word) && k >= ph.length - 4) return ['e', 'ー', 0];
        if (x.i === 0 && word[0] === 'e' && x.s < 1 && !/[aeiouy]/.test(word.substr(1, 1)) && (word[1] === 'x' || !/[aeiouy]/.test(word.substr(2, 1)))) return ['e', '', 1];
        if (x.s < 1 && /^(e|a|ai|ei)$/.test(g)) {
          if (x.nth === 0) return ['i', '', 1];
          if (/^[SZ]$/.test(nx.p) && k === ph.length - 2 && /^e/.test(g)) return ['i', '', 0];
          return ['e', '', 1];
        }
        return ['i', '', 1];
      case 'IY':
        if (rCoda) return ['i', 'ア', 0, 1];
        if (nx.v) return ['i', '', 1];
        if (rOn) return ['i', /^[iy]/.test(g) ? '' : nv <= 2 ? 'ー' : '', 1];
        if (last) return ['i', pv.p === 'T' && nv >= 3 && word.slice(-2) === 'ty' ? '' : 'ー', 0];
        if (x.s < 1 && !(nx.p === 'Z' && k === ph.length - 2)) return [/^e$/.test(g) && x.nth ? 'e' : 'i', '', 1];
        return ['i', 'ー', 0];
      case 'EH':
        if (rCoda) return ['e', 'ア', 0, 1];
        if (rOn && /^(ai|ea|a)/.test(g) && word.substr(nx.i, 2) !== 'rr' && nv <= 2) return ['e', 'ア', 0];
        return ['e', '', 1];
      case 'ER':
        if (nx.v) {
          if (x.s > 0) return ['a', '', 1, 2];
          return [/^o/.test(g) ? 'o' : /^u/.test(g) ? 'u' : /^i/.test(g) ? 'i' : pv.p === 'T' && /^e/.test(g) ? 'e' : 'a', '', 1, 2];
        }
        if (rOn) return [/^o/.test(g) && pv.p !== 'W' ? 'o' : 'a', '', 1];
        if (/^o/.test(g) && x.s < 1 && !last && pv.p !== 'W' && !/^[SZDT]$/.test(nx.p)) return ['o', 'ー', 0];
        if (pv.v && /^(IH|UH|EH|IY)$/.test(pv.p) && last && x.i - pv.b <= 1 && pv.p !== 'IY') return ['a', '', 0];
        return ['a', 'ー', 0];
      case 'EY':
        if (last || nx.v) return ['e', 'イ', 0];
        if (nx.p === 'N' && n2.p === 'JH') return ['e', '', 0];
        if (/^(ai|ay|ey|ei|eigh|ea)/.test(g) || nx.p === 'Z' && /y$/.test(word) || nx.p === 'K' && magicE && !/^[KG]$/.test(pv.p) || nx.p === 'T' && /^[LRD]$/.test(pv.p) && magicE && nv === 1 && pv.p !== 'D') return ['e', 'イ', 0];
        return ['e', 'ー', 0];
      case 'AY': return rCoda ? ['a', 'イア', 0, 1] : ['a', 'イ', 0];
      case 'AW':
        if (nx.p === 'ER') return ['a', '', 0];
        return rCoda ? ['a', 'ワー', 0, 1] : ['a', 'ウ', 0];
      case 'OY': return ['o', 'イ', 0];
      case 'OW':
        if (rCoda) return ['o', 'ー', 0, 1];
        if (nx.v) return ['o', x.s > 0 && x.nth === 0 ? 'ー' : '', 0];
        if (nx.p === 'L' && n2.p === 'T') return ['o', '', 0];
        if (x.s < 1 && last && g === 'o' && nv >= 2) return ['o', '', 0];
        if (x.s < 1 && !last && /^o$/.test(g) && !(magicE && k === ph.length - 2)) return ['o', '', 1];
        return ['o', 'ー', 0];
      case 'UW':
        if (rCoda) return ['u', 'ア', 0, 1];
        if (nx.v || k === 1 && word.slice(0, 3) === 'uni') return ['u', '', 1];
        if (x.s < 1 && !last) return ['u', '', 1];
        return ['u', 'ー', 0];
      case 'UH':
        if (rCoda) return ['u', 'ア', 0, 1];
        return ['u', '', 1];
      case 'AO':
        if (rCoda) return ['o', 'ー', 0, 1];
        if (rOn) return ['o', nv <= 2 && x.s > 0 && word.substr(nx.i, 2) !== 'rr' ? 'ー' : '', 1];
        if (nx.p === 'L' && n2.p === 'T' && /^a$/.test(g)) return ['o', '', 0];
        if (/r|^a|ou|aw/.test(g)) return ['o', 'ー', 0];
        return last ? ['o', 'ー', 0] : ['o', '', 1];
    }
    return ['a', '', 1];
  }

  function sokuon(k, pvv) { // 小さい「ッ」を入れるか
    var x = ph[k], a = at(k + 1), b = at(k + 2), L = ph.length;
    if (!pvv || pvv[2] !== 1 || !at(k - 1).v) return false;
    if (!/^(K|T|P|D|G|CH|JH|SH|F|S)$/.test(x.p)) return false;
    var end = k === L - 1, prev = at(k - 1), weak = prev.s === 0 && nv > 1;
    if (x.p === 'F') return word.substr(x.i, 2) === 'ff' && end && prev.p === 'AE' || word.slice(-4) === 'uff' && end;
    if (x.p === 'S') return a.v && prev.s > 0 && word.substr(x.i, 2) === 'ss' && /^(IY|IH)$/.test(a.p);
    if (end && x.p === 'G' && (weak || /^u/.test(prev.g))) return false;
    if (x.p === 'CH' && a.p === 'T' && k === L - 2 && /ched$/.test(word)) return true;
    if (x.p === 'SH') {
      if (a.p === 'T' && k === L - 2 && /shed$/.test(word)) return true;
      if (a.v && /sh(er|y|ing)$/.test(word) && k === L - 2) return prev.s > 0;
      if (end) return true;
      return a.v && /ssi|shi/.test(word.substr(x.i - 1, 4)) && prev.s > 0;
    }
    if (weak && x.p === 'D' && prev.p !== 'IH' && prev.p !== 'AH') return false;
    if (weak && /^(CH|JH)$/.test(x.p) && !end) return false;
    if (end) return !(weak && x.p === 'D' && /^[ao]/.test(prev.g));
    if (k === L - 2 && (a.p === 'S' || a.p === 'Z')) return !(weak && x.p === 'K' && a.p === 'S' && word.slice(-3) !== 'cks' && word.slice(-1) !== 'x');
    if (x.p === 'T' && a.p === 'S' || x.p === 'CH' && word.indexOf('tch') >= 0) return prev.s > 0;
    if (prev.s < 1) return false;
    if (/^[KP]$/.test(x.p) && a.p === 'T' && k === L - 2 && word.slice(-2) === 'ed') return true;
    if (b.p === 'L' && a.p === 'AH' && k === L - 3 && /^(P|K)$/.test(x.p) && word.slice(-2) === 'le') return true;
    if (a.v && dbl(x) && !/^AO$/.test(a.p) && /^(K|T|P)$/.test(x.p)) return !/cke[tn]/.test(word);
    if (a.v && /^(CH)$/.test(x.p) && /ing$/.test(word)) return true;
    if (a.p === 'IH' && at(k + 2).p === 'NG' && k === L - 3) return !(x.p === 'D' && dbl(x));
    return false;
  }

  var out = '', pvv = null, skip = 0;
  for (var k = 0; k < ph.length; k++) {
    var x = ph[k], nx = at(k + 1), onset = '', glide = '', c = x.p;
    if (skip) { skip = 0; continue; }
    if (!x.v) {
      if (sokuon(k, pvv)) out += 'ッ';
      pvv = null;
      if (c === 'R' && !nx.v && at(k - 1).v) { out += /ー$/.test(out) ? '' : 'ー'; continue; }
      if (c === 'T' && nx.p === 'S') { if (at(k + 2).v) { out += 'ツ'; if (at(k + 2).p === 'UW') { k++; out += 'ー'; k++; } else { continue; } continue; } out += 'ツ'; k++; continue; }
      if (c === 'D' && nx.p === 'Z' && k + 2 >= ph.length) { out += 'ズ'; k++; continue; }
      if ((c === 'S' || c === 'Z') && nx.p === c || c === nx.p && !nx.v) continue;
      if (c === 'NG') { out += 'ン'; if (nx.v) { c = 'G'; } else { if (nx.p !== 'K' && nx.p !== 'G') out += 'グ'; continue; } }
      if (c === 'M' && /^[PBF]$/.test(nx.p)) { out += 'ン'; continue; }
      if (c === 'N' && dbl(x) && nx.p === 'IH' && at(k + 2).p === 'NG') out += 'ン';
      if (c === 'S' && nx.p === 'SH') continue;
      if (nx.v) { onset = c; k++; }
      else if (nx.p === 'Y' && at(k + 2).v) {
        var v2 = at(k + 2).p, g2 = at(k + 2).g;
        if (/^(UW|UH)$/.test(v2) || (/^(AH|ER)$/.test(v2) && /u/.test(g2))) {
          if (/^(SH|CH|JH|ZH)$/.test(c)) onset = c; else if (YOON[c]) glide = YOON[c]; else { out += CODA[c]; onset = 'Y'; }
          k += 2;
          var q = vow(k); 
          var t = /^(UW|UH)$/.test(v2) || v2 === 'AH' ? ['u', q[0] === 'u' ? q[1] : '', q[2], q[3]] : ['u', q[3] === 2 ? '' : 'ア', 0, q[3]];
          out += (glide ? glide + 'ュ' : ROW[onset].u) + t[1];
          pvv = [0, 0, t[2]]; if (t[3] === 1) { skip = 1; } if (t[3] === 2) k = rJoin(k);
          continue;
        }
        out += ROW[c] ? ROW[c].i : CODA[c]; k += 2; onset = '';
      }
      else if (nx.p === 'W' && at(k + 2).v && /^(K|T|G|S)$/.test(c)) {
        var w = vow(k + 2)[0];
        if (c === 'K') { out += 'ク'; onset = 'QW'; } 
        else if (c === 'T') { out += w === 'i' ? 'ツ' : 'トゥ'; onset = 'QW'; }
        else if (c === 'S' && w === 'i') { out += 'ス'; onset = 'QW'; }
        else { out += CODA[c]; onset = 'W'; }
        k += 2;
      }
      else { out += CODA[c] || ''; continue; }
      x = ph[k];
    }
    var r = vow(k), v = r[0], tail = r[1];
    if (r[2] === 9) { // 音節子音: 母音を書かない (apple → アップル, prism → プリズム)
      if (onset === 'T') out += 'ト'; else if (onset === 'D') out += 'ド'; else if (/^(SH|ZH)$/.test(onset)) out += ROW[onset].a; else if (onset === 'QW') out += 'ル'; else out += onset ? CODA[onset] || ROW[onset].u : '';
      pvv = null; continue;
    }
    if (onset === 'QW') out += v === 'a' ? 'ワ' : ROW[''][v];
    else if (onset === 'W' && v === 'u') out += 'ウ';
    else if (/^[KG]$/.test(onset) && x.p === 'AE' && x.s > 0) out += (onset === 'K' ? 'キャ' : 'ギャ');
    else if (!onset && x.p === 'ER' && at(k - 1).p === 'AW') out += 'ワ';
    else if (!onset && v === 'a' && /^(IY|AY|EY|OY)$/.test(at(k - 1).p) && at(k - 1).v) out += 'ア';
    else if (/^[TDN]$/.test(onset) && x.p === 'UW' && /^(u|ew|eu)/.test(x.g)) out += { T: 'チュ', D: 'デュ', N: 'ニュ' }[onset];
    else out += ROW[onset][v];
    out += tail; pvv = r;
    if (r[3] === 1) { skip = 1; pvv = null; }
    if (r[3] === 2) k = rJoin(k);
  }
  function rJoin(k) { // ER + 母音 → ラ行でつなぐ (battery → バッテリー)
    var y = vow(k + 1); out += y[2] === 9 ? 'ル' : ROW.R[y[0]] + y[1]; pvv = y; if (y[3] === 1) skip = 1; if (y[3] === 2) return rJoin(k + 1); return k + 1;
  }
  return out.replace(/ーー+/g, 'ー').replace(/ッ+/g, 'ッ').replace(/^ー|^ッ/, '').replace(/ッー/g, 'ー').replace(/ンン/g, 'ン');
}

// ---- 綴り→発音: 学習済みの「この文脈ならこう読む」ルール表を、長い文脈から順に当てる ----
var CTX = [[4, 4], [3, 4], [3, 3], [2, 4], [2, 3], [3, 2], [2, 2], [1, 3], [1, 2], [2, 1], [1, 1], [0, 2], [0, 1], [1, 0], [0, 0]];
function g2p(word, rules) {
  var w = '____' + word + '____', res = [];
  for (var i = 4; i < w.length - 4; i++) {
    var o = '';
    for (var c = 0; c < CTX.length; c++) {
      var h = rules[c].get(w.slice(i - CTX[c][0], i + CTX[c][1] + 1));
      if (h !== undefined) { o = h; break; }
    }
    res.push(o);
  }
  return res;
}

// ---- ローマ字 ----
var ROMA = (function () {
  var t = {}, C = { '': 'アイウエオ', k: 'カキクケコ', g: 'ガギグゲゴ', s: 'サ シ@スセソ'.replace(/[ @]/g, ''), z: 'ザジズゼゾ', t: 'タ_ _テト'.replace(/ /g, ''), d: 'ダ__デド', n: 'ナニヌネノ', h: 'ハヒフヘホ', b: 'バビブベボ', p: 'パピプペポ', m: 'マミムメモ', r: 'ラリルレロ', y: 'ヤ_ユ_ヨ', w: 'ワ____' };
  for (var c in C) 'aiueo'.split('').forEach(function (v, i) { if (C[c][i] !== '_') t[c + v] = C[c][i]; });
  delete t.si; delete t.hu; t.fu = 'フ'; t.shi = 'シ'; t.chi = 'チ'; t.tsu = 'ツ'; t.ji = 'ジ';
  var Y = { ky: 'キ', gy: 'ギ', sh: 'シ', j: 'ジ', ch: 'チ', ny: 'ニ', hy: 'ヒ', by: 'ビ', py: 'ピ', my: 'ミ', ry: 'リ' };
  for (var y in Y) { t[y + 'a'] = Y[y] + 'ャ'; t[y + 'u'] = Y[y] + 'ュ'; t[y + 'o'] = Y[y] + 'ョ'; }
  return t;
})();
function romaji(w) {
  var o = '', i = 0, mora = 0;
  while (i < w.length) {
    var hit = 0;
    if (/[kstpgdbc]/.test(w[i]) && (w[i] === w[i + 1] || w.substr(i, 3) === 'tch') && i > 0) { o += 'ッ'; i++; continue; }
    for (var L = 3; L > 0; L--) { var s = w.substr(i, L); if (s.length === L && Object.prototype.hasOwnProperty.call(ROMA, s)) { o += ROMA[s]; i += L; hit = 1; mora++; break; } }
    if (hit) continue;
    if (w[i] === 'n' || w[i] === 'm' && /[bpm]/.test(w[i + 1] || '')) { if (!i) return null; o += 'ン'; i++; if (w[i] === "'") i++; continue; }
    return null;
  }
  return mora >= 2 ? o : null;
}

