/* Idiomas na Marra v2 — app.js (supabase-js e qrcode-generator vendorizados) */
(function () {
'use strict';
var COURSES = window.COURSES || { en: window.COURSE }, CMETA = window.COURSE_META || { en: { name: 'Inglês', flag: '🇺🇸', asr: 'en-US', tts: 'en-US' } };
var LANG = 'en', C = COURSES.en, CL = window.CLIPS;
var LNAME = { en: 'inglês', es: 'espanhol', fr: 'francês', ru: 'russo', ja: 'japonês', zh: 'mandarim' };
function LN() { return LNAME[LANG] || 'inglês'; }
function CJK() { return LANG === 'ja' || LANG === 'zh'; }
function NONLAT() { return LANG === 'ru' || CJK(); }
function disp(t) { t = String(t == null ? '' : t); return CJK() ? t.replace(/ /g, '') : t; }
/* progresso do curso atual: inglês continua em S.done/S.mistakes (compatível com a 2.6); os outros em S.by[idioma] */
function PG() { if (LANG === 'en') return S; S.by = S.by || {}; var b = S.by[LANG] || (S.by[LANG] = { done: {}, mistakes: {} }); b.done = b.done || {}; b.mistakes = b.mistakes || {}; return b; }
var $ = function (id) { return document.getElementById(id); };
/* Google Play: sem compra por fora (Pix) dentro do app — política de Pagamentos do Play. Assinatura feita fora continua valendo. */
var PLAY = !!window.InmPlay;
var KEY = 'inm_v1', V1KEY = 'inm_v1', MAXH = 5, GOAL = 30;
var UNIT_COLORS = [['#ff7a1a', '#d9600a'], ['#3a8dde', '#2667a8'], ['#e0559b', '#b13a78'], ['#3dbb5b', '#2b9446'], ['#8e5cf0', '#6a3fc4'], ['#f2a516', '#c47f00'], ['#16b3b3', '#0e8585'], ['#e5484d', '#b8323a']];

/* ---------- estado ---------- */
function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function yesterday() { var d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function fresh() { return { done: {}, xp: 0, streak: 0, lastDay: '', hearts: MAXH, refillAt: 0, pendLoss: 0, mistakes: {}, daily: { day: today(), xp: 0 }, set: { xing: true, vol: 90, speak: true }, pendXp: 0, noSpeak: 0, fases: {}, badges: {}, faseCk: {}, course: '', by: {}, spOff: {} }; }
var S = fresh();
function loadState(uid) {
  KEY = 'inm_v2_' + uid;
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  var F = fresh(); for (var k in F) if (S[k] === undefined) S[k] = F[k];
  if (S.set.speak === undefined) S.set.speak = true;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
/* ---------- VIDAS (2.2): o servidor manda (get_me.lives / get_lives / lose_life / ad_refill) ----------
   grátis: MAXH vidas, cada erro -1; com 0: espera (30 min, +5 a cada nova vez no dia) OU anúncio premiado (APK) OU assinar.
   assinante: vidas infinitas, sem anúncio. Aqui é só o espelho local (funciona offline e manda os erros depois). */
var LV = null, lvSkew = 0, lvBusy = false;
function unlimited() { return subActive(); } // assinante (qualquer plano ativo) = vidas infinitas, sem anúncio
function srvNow() { return Date.now() + lvSkew; }
function applyLives(st) {
  if (!st) return;
  LV = st; if (st.now) lvSkew = new Date(st.now).getTime() - Date.now();
  if (st.max) MAXH = st.max;
  var pend = S.pendLoss || 0;
  if (st.unlimited) { S.hearts = MAXH; S.refillAt = 0; S.pendLoss = 0; }
  else { S.hearts = Math.max(0, st.lives - pend); S.refillAt = st.refill_at ? new Date(st.refill_at).getTime() : 0; }
  if (S.hearts <= 0 && !S.refillAt && LV && !st.unlimited) S.refillAt = srvNow() + (LV.next_wait_min || 30) * 60000;
  save(); paintHearts();
}
function heartsTxt() { return unlimited() ? '∞' : String(S.hearts); }
function paintHearts() { ['hHearts', 'lHearts', 'fHearts'].forEach(function (id) { var e = $(id); if (e) e.textContent = heartsTxt(); }); }
function regen() {
  if (unlimited()) { S.hearts = MAXH; S.refillAt = 0; return; }
  if (S.hearts <= 0 && S.refillAt && srvNow() >= S.refillAt) { S.hearts = MAXH; S.refillAt = 0; S.pendLoss = 0; refreshLives(); }
}
function noLives() { regen(); return !unlimited() && S.hearts <= 0; }
function waitLeftMs() { return Math.max(0, (S.refillAt || 0) - srvNow()); }
function fmtWait(ms) { var t = Math.ceil(ms / 1000), m = Math.floor(t / 60), x = t % 60; return m >= 60 ? Math.floor(m / 60) + 'h' + ('0' + (m % 60)).slice(-2) : m + ':' + ('0' + x).slice(-2); }
/* um erro: -1 vida (assinante não perde). Devolve true se ainda tem vida. */
function spendLife() {
  if (unlimited()) return true;
  S.hearts = Math.max(0, S.hearts - 1);
  if (S.hearts <= 0 && !S.refillAt) S.refillAt = srvNow() + ((LV && LV.next_wait_min) || 30) * 60000;
  S.pendLoss = (S.pendLoss || 0) + 1; save(); paintHearts(); flushLives();
  return S.hearts > 0;
}
async function flushLives() {
  if (lvBusy || !sb || !UID || !(S.pendLoss > 0)) return;
  lvBusy = true;
  try {
    while (S.pendLoss > 0) {
      var n = Math.min(5, S.pendLoss);
      var st = await rpc('lose_life', { p_n: n });
      S.pendLoss -= n; applyLives(st);
    }
  } catch (e) { /* offline: manda depois */ }
  lvBusy = false;
}
async function refreshLives() {
  if (!sb || !UID) return LV;
  try { if (S.pendLoss > 0) await flushLives(); var st = await rpc('get_lives'); if (!(S.pendLoss > 0)) applyLives(st); } catch (e) {}
  return LV;
}
function streakAlive() { return S.lastDay === today() || S.lastDay === yesterday(); }
function addXp(n) { if (S.daily.day !== today()) S.daily = { day: today(), xp: 0 }; S.daily.xp += n; S.xp += n; S.pendXp = (S.pendXp || 0) + n; save(); flushXp(); }
function markDay() {
  if (S.lastDay === today()) return;
  S.streak = (S.lastDay === yesterday()) ? S.streak + 1 : 1; S.lastDay = today();
}

/* ---------- utilidades ---------- */
function rnd(n) { return Math.floor(Math.random() * n); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function pick(a) { return a[rnd(a.length)]; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var CONTR_PT = { 'tá': 'esta', 'pra': 'para', 'pro': 'para o' };
var CONTR = { "i'm": 'i am', "you're": 'you are', "he's": 'he is', "she's": 'she is', "it's": 'it is', "we're": 'we are', "they're": 'they are', "don't": 'do not', "doesn't": 'does not', "isn't": 'is not', "aren't": 'are not', "can't": 'can not', 'cannot': 'can not', "won't": 'will not', "i'll": 'i will', "you'll": 'you will', "what's": 'what is', "where's": 'where is', "that's": 'that is', "i've": 'i have', "i'd": 'i would', "let's": 'let us', "didn't": 'did not', 'im': 'i am', 'youre': 'you are', 'hes': 'he is', 'shes': 'she is', 'its': 'it is', 'were': 'we are', 'theyre': 'they are', 'dont': 'do not', 'doesnt': 'does not', 'isnt': 'is not', 'arent': 'are not', 'cant': 'can not', 'wont': 'will not', 'ill': 'i will', 'whats': 'what is', 'wheres': 'where is', 'thats': 'that is', 'ive': 'i have', 'id': 'i would', 'lets': 'let us', 'didnt': 'did not', 'ok': 'okay', 'tá': 'esta', 'pra': 'para', 'pro': 'para o' };
function norm(s, lang) {
  var L = lang === 'pt' ? 'pt' : LANG;
  s = String(s).toLowerCase().replace(/[’`´]/g, "'").trim();
  /* contrações do inglês só no curso de inglês; as do português só no português */
  var map = L === 'en' ? CONTR : L === 'pt' ? CONTR_PT : null;
  if (map) s = s.split(/\s+/).map(function (w) { var c = w.replace(/^[^\w'à-ú]+|[^\w'à-ú]+$/g, ''); return map[c] || w; }).join(' ');
  s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ё/g, 'е');
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /* mantém cirílico, kana e hanzi (antes eram apagados) */
  s = s.replace(/-/g, ' ').replace(/[^a-z0-9 \u0400-\u04ff\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/g, '').replace(/\s+/g, ' ').trim();
  if (L !== 'pt' && (L === 'ja' || L === 'zh')) s = s.replace(/ /g, '');
  if (L === 'ja') s = s.replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }); /* katakana = hiragana na hora de corrigir */
  if (L === 'pt') s = s.replace(/^(eu|nos|a gente) /, '');
  return s;
}
/* digitou em letras latinas (russo transliterado, romaji, pinyin com ou sem tom): forma canônica pra comparar */
function latCanon(s, L) {
  s = String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´]/g, '');
  if (L === 'ja') {
    s = (' ' + s.replace(/[^a-z]+/g, ' ') + ' ').replace(/ ha /g, ' wa ').replace(/ wo /g, ' o ').replace(/ he /g, ' e ').replace(/ ha /g, ' wa ').replace(/\s+/g, '');
    [[/sy([auo])/g, 'sh$1'], [/ty([auo])/g, 'ch$1'], [/z?jy([auo])/g, 'j$1'], [/zy([auo])/g, 'j$1'], [/si/g, 'shi'], [/ti/g, 'chi'], [/tu/g, 'tsu'], [/(^|[^sc])hu/g, '$1fu'], [/zi/g, 'ji'], [/cch/g, 'tch'], [/ou/g, 'o'], [/([aeiou])\1+/g, '$1'], [/n+/g, 'n']].forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }
  if (L === 'zh') return s.replace(/[0-9]/g, '').replace(/v/g, 'u').replace(/[^a-z]/g, '');
  if (L === 'ru') {
    s = s.replace(/[^a-z]/g, '');
    [[/shch|sch|sh/g, 'S'], [/zh/g, 'Z'], [/kh/g, 'H'], [/ch/g, 'C'], [/tz|ts/g, 'C'], [/c/g, 'C'], [/j/g, 'y'], [/w/g, 'v'], [/x/g, 'H'], [/h/g, 'H'], [/ye/g, 'e'], [/i?y([aueo])/g, 'y$1'], [/iy$|yy$|ij$/g, 'i'], [/(.)\1+/g, '$1']].forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }
  return s.replace(/[^a-z]/g, '');
}
function plainLat(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z]/g, ''); }
function lev(a, b) {
  var m = a.length, n = b.length, d = [], i, j; if (!m) return n; if (!n) return m;
  for (i = 0; i <= m; i++) d[i] = [i];
  for (j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
/* retorna 'ok', 'typo' ou false */
function judge(input, alts, lang, it) {
  var n = norm(input, lang); if (!n) return false;
  var best = 99, L = n.length;
  for (var i = 0; i < alts.length; i++) { var a = norm(alts[i], lang); if (a === n) return 'ok'; best = Math.min(best, lev(a, n)); }
  var cjk = lang !== 'pt' && CJK() && !/[a-z]/.test(n);
  var tol = cjk ? (L >= 8 ? 1 : 0) : L >= 12 ? 2 : L >= 5 ? 1 : 0;
  if (lang !== 'pt' && it && NONLAT() && /[a-z]/i.test(input)) {
    var pairs = [];
    (it.r || []).forEach(function (r) { pairs.push([latCanon(input, LANG), latCanon(r, LANG)]); });
    if (it.h) pairs.push(LANG === 'ru' ? [plainLat(input), plainLat(it.h)] : [latCanon(input, LANG), latCanon(String(it.h).replace(/\(.*?\)/g, ''), LANG)]);
    for (var k = 0; k < pairs.length; k++) {
      if (!pairs[k][1]) continue;
      if (pairs[k][0] === pairs[k][1]) return 'ok';
      var d = lev(pairs[k][0], pairs[k][1]), LL = pairs[k][1].length;
      if (d <= (LL >= 12 ? 2 : LL >= 5 ? 1 : 0)) best = Math.min(best, -1);
    }
    if (best === -1) return 'typo';
  }
  return best <= tol ? 'typo' : false;
}
function toast(t) { var e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('on'); }, 2200); }

/* ---------- robô (SVG próprio) ---------- */
var ROBOT_HEAD = '<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg"><g class="rob">' +
 '<g class="steam" fill="#cfd6de"><path d="M40 40c-8-6-4-14 2-16 1-8 12-9 14-2 7 0 9 9 3 12z"/><path d="M150 36c-6-6-1-14 5-14 2-7 12-7 13 0 7 1 7 10 1 12z"/></g>' +
 '<line x1="100" y1="44" x2="100" y2="20" stroke="#2b3440" stroke-width="5" stroke-linecap="round"/><circle class="bulb" cx="100" cy="15" r="8" stroke="#2b3440" stroke-width="4"/>' +
 '<rect x="24" y="72" width="16" height="34" rx="6" fill="#ff7a1a" stroke="#2b3440" stroke-width="4"/><rect x="160" y="72" width="16" height="34" rx="6" fill="#ff7a1a" stroke="#2b3440" stroke-width="4"/>' +
 '<rect class="face" x="36" y="42" width="128" height="98" rx="28" fill="#9db0c4" stroke="#2b3440" stroke-width="5"/>' +
 '<rect x="48" y="58" width="104" height="54" rx="18" fill="#1b2430"/>' +
 '<circle class="eye" cx="77" cy="86" r="11"/><circle class="eye" cx="123" cy="86" r="11"/>' +
 '<g class="lid" fill="#1b2430"><rect x="62" y="72" width="30" height="13"/><rect x="108" y="72" width="30" height="13"/></g>' +
 '<rect class="brow browL" x="62" y="64" width="30" height="6" rx="3" fill="#ffcf3d"/><rect class="brow browR" x="108" y="64" width="30" height="6" rx="3" fill="#ffcf3d"/>' +
 '<g class="mouth"><rect x="74" y="118" width="52" height="13" rx="4" fill="#2b3440"/><path d="M85 119v11M95 119v11M105 119v11M115 119v11" stroke="#9db0c4" stroke-width="3"/></g>' +
 '<path class="smirk" d="M78 124q22 6 42-8" fill="none" stroke="#2b3440" stroke-width="6" stroke-linecap="round"/>' +
 '<rect x="86" y="140" width="28" height="10" fill="#6c7a8a" stroke="#2b3440" stroke-width="4"/>' +
 '<rect x="52" y="148" width="96" height="66" rx="18" fill="#ff7a1a" stroke="#2b3440" stroke-width="5"/>';
var ROBOT_ARMS = '<rect x="30" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="#2b3440" stroke-width="4"/><rect x="150" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="#2b3440" stroke-width="4"/>';
/* fantasia por idioma: SÓ roupa e acessório (nunca traço de rosto/etnia) */
var OUTFIT = {
  en: { top: '<path d="M38 58 Q38 24 100 24 Q162 24 162 58 Z" fill="#2667a8" stroke="#2b3440" stroke-width="4"/><path d="M150 54 q34 -2 44 10 q-22 8 -46 2 z" fill="#3a8dde" stroke="#2b3440" stroke-width="4"/><circle cx="100" cy="25" r="5" fill="#fff" stroke="#2b3440" stroke-width="3"/>' },
  es: { body: '<path d="M64 146 h72 l-6 14 h-60 z" fill="#d62828" stroke="#2b3440" stroke-width="3"/><path d="M84 158 l-8 26 l12 -4 l4 -22 z" fill="#d62828" stroke="#2b3440" stroke-width="3"/>',
        side: '<g transform="rotate(-24 172 186)"><ellipse cx="172" cy="200" rx="17" ry="20" fill="#c47f00" stroke="#2b3440" stroke-width="4"/><circle cx="172" cy="198" r="5" fill="#2b3440"/><rect x="168" y="146" width="8" height="40" fill="#8a5a1a" stroke="#2b3440" stroke-width="3"/><rect x="165" y="138" width="14" height="12" rx="3" fill="#5b3a12" stroke="#2b3440" stroke-width="3"/></g>' },
  fr: { top: '<ellipse cx="94" cy="44" rx="56" ry="15" fill="#1b2430" stroke="#2b3440" stroke-width="3" transform="rotate(-8 94 44)"/><rect x="94" y="22" width="5" height="12" rx="2" fill="#1b2430"/>',
        stripes: '<g stroke="#ffffff" stroke-width="6"><line x1="57" y1="158" x2="143" y2="158"/><line x1="54" y1="172" x2="146" y2="172"/><line x1="54" y1="186" x2="146" y2="186"/><line x1="54" y1="200" x2="146" y2="200"/></g>' },
  ru: { top: '<rect x="22" y="56" width="24" height="50" rx="11" fill="#c8a27a" stroke="#2b3440" stroke-width="4"/><rect x="154" y="56" width="24" height="50" rx="11" fill="#c8a27a" stroke="#2b3440" stroke-width="4"/><path d="M34 60 Q34 20 100 20 Q166 20 166 60 Z" fill="#7a4b2a" stroke="#2b3440" stroke-width="4"/><rect x="30" y="48" width="140" height="16" rx="8" fill="#c8a27a" stroke="#2b3440" stroke-width="4"/>' },
  ja: { top: '<rect x="35" y="45" width="130" height="11" rx="3" fill="#ffffff" stroke="#2b3440" stroke-width="3"/><path d="M162 50 l20 -8 l-4 12 z M162 52 l18 10 l-12 2 z" fill="#ffffff" stroke="#2b3440" stroke-width="3"/>',
        side: '<g fill="#ffb7d5" stroke="#d9608f" stroke-width="2"><circle cx="30" cy="40" r="6"/><circle cx="40" cy="34" r="6"/><circle cx="44" cy="45" r="6"/><circle cx="34" cy="51" r="6"/><circle cx="26" cy="47" r="6"/></g><circle cx="35" cy="43" r="3" fill="#ffcf3d"/><g fill="#ffb7d5" stroke="#d9608f" stroke-width="2"><circle cx="164" cy="170" r="5"/><circle cx="172" cy="165" r="5"/><circle cx="175" cy="174" r="5"/><circle cx="167" cy="180" r="5"/><circle cx="160" cy="177" r="5"/></g><circle cx="168" cy="173" r="2.5" fill="#ffcf3d"/>' },
  zh: { body: '<rect x="78" y="136" width="44" height="16" rx="5" fill="#b8323a" stroke="#2b3440" stroke-width="3"/><g fill="#ffcf3d" stroke="#2b3440" stroke-width="2"><circle cx="62" cy="168" r="4"/><circle cx="62" cy="184" r="4"/><circle cx="62" cy="200" r="4"/></g>',
        side: '<line x1="166" y1="196" x2="178" y2="208" stroke="#2b3440" stroke-width="3"/><rect x="170" y="204" width="20" height="5" rx="2" fill="#ffcf3d" stroke="#2b3440" stroke-width="2"/><ellipse cx="180" cy="220" rx="15" ry="12" fill="#e5232d" stroke="#2b3440" stroke-width="3"/><path d="M172 214 v12 M180 209 v22 M188 214 v12" stroke="#b8323a" stroke-width="2"/><rect x="172" y="230" width="16" height="4" rx="2" fill="#ffcf3d"/>' }
};
/* 2026-12-31: escolha de robô. bem = robô vestido de anjo; mau = anjo fantasiado de diabo com tridente (rosto de anjo + auréola) */
var CHEEKS = '<circle cx="58" cy="124" r="7" fill="#ff8fab" opacity=".75"/><circle cx="142" cy="124" r="7" fill="#ff8fab" opacity=".75"/>';
var WING = '<path d="M54 162 C24 136 2 146 4 168 C6 192 28 204 54 198 C40 192 32 184 40 180 C30 176 30 168 42 168 C34 164 38 158 54 162 Z" fill="#ffffff" stroke="#2b3440" stroke-width="4"/>';
var HALO = '<ellipse cx="100" cy="30" rx="32" ry="8" fill="none" stroke="#ffcf3d" stroke-width="6"/><ellipse cx="100" cy="30" rx="32" ry="8" fill="none" stroke="#fff3b0" stroke-width="2"/>';
var COSTUME = {
  bem: { body: WING + '<g transform="translate(200 0) scale(-1 1)">' + WING + '</g>' +
        '<rect x="52" y="148" width="96" height="66" rx="18" fill="#ffffff" stroke="#2b3440" stroke-width="5"/><path d="M68 150 q32 20 64 0" fill="none" stroke="#ffcf3d" stroke-width="5"/><rect x="54" y="198" width="92" height="6" fill="#ffcf3d"/>' + CHEEKS,
        top: HALO },
  mau: { body: '<path d="M52 150 L26 226 L174 226 L148 150 Z" fill="#7a0c16" stroke="#2b3440" stroke-width="4"/>' +
        '<rect x="52" y="148" width="96" height="66" rx="18" fill="#d62828" stroke="#2b3440" stroke-width="5"/><path d="M64 150 l36 14 l36 -14" fill="none" stroke="#7a0c16" stroke-width="5"/>' +
        '<path d="M140 206 q44 12 38 -22 q-4 -14 8 -22" fill="none" stroke="#d62828" stroke-width="7" stroke-linecap="round"/><path d="M180 160 l14 -2 l-6 13 z" fill="#d62828" stroke="#2b3440" stroke-width="3"/>' + CHEEKS,
        top: '<path d="M52 52 L42 14 L74 44 Z" fill="#d62828" stroke="#2b3440" stroke-width="4" stroke-linejoin="round"/><path d="M148 52 L158 14 L126 44 Z" fill="#d62828" stroke="#2b3440" stroke-width="4" stroke-linejoin="round"/>' +
             '<g transform="rotate(-12 100 30)">' + HALO + '</g>',
        side: '<line x1="20" y1="228" x2="20" y2="104" stroke="#6b4a1a" stroke-width="7" stroke-linecap="round"/>' +
              '<path d="M6 124 V100 M20 118 V88 M34 124 V100 M4 124 Q20 136 36 124" stroke="#8a95a3" stroke-width="5" stroke-linecap="round" fill="none"/>' +
              '<path d="M1 102 l5 -12 l5 12 z M15 90 l5 -13 l5 13 z M29 102 l5 -12 l5 12 z" fill="#8a95a3" stroke="#2b3440" stroke-width="2"/>' +
              '<circle cx="28" cy="198" r="9" fill="#9db0c4" stroke="#2b3440" stroke-width="3"/>' }
};
function roboKind() { return S && S.set && (S.set.robo === 'bem' || S.set.robo === 'mau') ? S.set.robo : ''; }
function robotSVG(lang, kind) {
  kind = kind === undefined ? roboKind() : kind;
  var o = COSTUME[kind] || OUTFIT[lang] || OUTFIT.en, code = String(lang || 'en').toUpperCase();
  return ROBOT_HEAD + (o.stripes || '') + (o.body || '') +
    '<rect x="70" y="162" width="60" height="30" rx="8" fill="#1b2430"/><text x="100" y="183" text-anchor="middle" font-family="monospace" font-weight="900" font-size="15" fill="#ffcf3d">' + code + '</text>' +
    ROBOT_ARMS + (o.top || '') + (o.side || '') + '</g></svg>';
}
var ROBOT_SVG = robotSVG('en');
var ROBOT_IDS = ['homeRobot', 'lessonRobot', 'resRobot', 'ghRobot', 'authRobot', 'payRobot', 'wkRobot', 'mpRobot', 'faseRobot', 'feRobot', 'gfRobot', 'exRobot', 'lpRobot'];
function paintRobots() { ROBOT_SVG = robotSVG(LANG); ROBOT_IDS.forEach(function (id) { var e = $(id); if (e) e.innerHTML = ROBOT_SVG; }); }
paintRobots();
function rob(id) { return $(id).querySelector('.rob'); }
function mood(id, m) {
  var r = rob(id); r.classList.remove('angry', 'smug');
  void r.getBoundingClientRect();
  if (m) r.classList.add(m);
}

/* ---------- áudio ---------- */
var cur = null, curRobot = null, last = {}, actx = null;
function vol() { return Math.max(0, Math.min(1, S.set.vol / 100)); }
function ctx() { if (!actx) { var A = window.AudioContext || window.webkitAudioContext; if (A) actx = new A(); } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
document.addEventListener('pointerdown', function () { ctx(); }, { once: true });
function beep(seq) {
  var c = ctx(); if (!c || vol() === 0) return 0; var t = c.currentTime + 0.02;
  seq.forEach(function (s) {
    var o = c.createOscillator(), g = c.createGain(); o.type = s[2] || 'square'; o.frequency.setValueAtTime(s[0], t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * vol() + 0.0001, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + s[1]);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + s[1] + 0.02); t += s[1] + 0.03;
  });
  return seq.length * 150;
}
var BEEPS = { fintro: [[700, .08], [900, .08], [1100, .1]], fsolved: [[523, .1], [659, .1], [784, .1], [1046, .2]], ffail: [[440, .16], [300, .3]], pontos: [[523, .1], [784, .1], [1046, .2]], mesgratis: [[523, .1], [659, .1], [784, .1], [1046, .2]], speakbad: [[520, .14], [330, .22]], trophy: [[523, .1], [659, .1], [784, .1], [1046, .2]], demote: [[440, .16], [370, .16], [300, .16], [220, .3]], stay: [[600, .1], [600, .1]], bottom: [[300, .2], [220, .3]], welcome: [[700, .08], [900, .08]], snooze: [[600, .1]], pay: [[520, .14], [330, .22]], paywall: [[520, .14], [330, .22]], insult: [[520, .14], [330, .22]], gameover: [[440, .16], [370, .16], [300, .16], [220, .3]], praise: [[660, .08], [990, .12]], end: [[523, .1], [659, .1], [784, .1], [1046, .2]], perfect: [[523, .1], [659, .1], [784, .1], [1046, .2]], greet: [[700, .08], [900, .08]], refill: [[600, .08], [800, .08], [1000, .1]] };
var MILD = { exit: 'Bip. Deseja mesmo sair?', quitlesson: 'Bip. Sair da lição? O progresso dela será perdido.', fintro: 'Bip-bop. Fase especial.', fsolved: 'Bip-bip! Mistério resolvido.', ffail: 'Bip. Missão falhou. Voltando ao checkpoint.', pontos: 'Bip-bip! Você ganhou pontos da liga.', mesgratis: 'Bip-bip! Um mês grátis liberado.', speakbad: 'Bip-bop. Pronúncia incorreta.', trophy: 'Bip-bip! Parabéns pelo pódio.', demote: 'Bip. Você foi rebaixado.', stay: 'Bip. Você permaneceu na liga.', bottom: 'Bip. Último lugar.', welcome: 'Bip-bop. Bem-vindo.', snooze: 'Bip. Exercícios de fala pausados por 15 minutos.', pay: 'Bip. Sua assinatura venceu. Renove para continuar.', paywall: 'Bip. Conteúdo para assinantes.', insult: 'Bip-bop. Resposta incorreta.', gameover: 'Bip. Corações esgotados.', praise: 'Bip! Correto.', end: 'Bip-bip! Lição concluída.', perfect: 'Bip-bip! Lição perfeita.', greet: 'Bip-bop. Olá, aluno.', refill: 'Bip. Corações recarregados.' };
function stopRobot() { seqId++; ttsStop(); if (curRobot) { try { curRobot.pause(); } catch (e) {} curRobot = null; } document.querySelectorAll('.rob.talk').forEach(function (r) { r.classList.remove('talk'); }); }
/* ---------- xingamento com o nome do usuário (≈50% das vezes) ---------- */
var seqId = 0, NAMESET = {}; (window.NAMES || []).forEach(function (k) { NAMESET[k] = 1; });
function nkey(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, ''); }
function firstName() { var f = ME && ME.first_name ? String(ME.first_name).trim().split(/\s+/)[0] : ''; return f ? f.charAt(0).toUpperCase() + f.slice(1) : ''; }
function ttsKind() {
  if (window.AndroidSpeech && window.AndroidSpeech.ttsAvailable && window.AndroidSpeech.ttsAvailable()) return 'android';
  if (window.speechSynthesis && window.SpeechSynthesisUtterance) { var v = speechSynthesis.getVoices(); if (!v.length || v.some(function (x) { return /^pt/i.test(x.lang); })) return 'web'; }
  return null;
}
var ttsDone = null;
window.__tts = { done: function () { var f = ttsDone; ttsDone = null; if (f) f(); } };
function ttsStop() { ttsDone = null; try { if (window.AndroidSpeech && window.AndroidSpeech.ttsStop) window.AndroidSpeech.ttsStop(); } catch (e) {} try { if (window.speechSynthesis && speechSynthesis.speaking) speechSynthesis.cancel(); } catch (e) {} }
function ttsSay(text, kind, done) {
  var fired = false, fin = function () { if (fired) return; fired = true; done(); };
  ttsDone = fin; setTimeout(fin, 3000);
  if (kind === 'android') { window.AndroidSpeech.say(text); return; }
  var u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; u.pitch = 0.15; u.rate = 1.05; u.volume = vol();
  var pv = speechSynthesis.getVoices().filter(function (x) { return /^pt.BR/i.test(x.lang); })[0]; if (pv) u.voice = pv;
  u.onend = u.onerror = function () { window.__tts.done(); };
  speechSynthesis.speak(u);
}
/* toca uma sequência [{a:src}|{tts:texto}] emendada, com o robô "falando" */
function playSeq(items, robotId) {
  stopRobot(); var my = ++seqId, r = robotId ? rob(robotId) : null, kind = ttsKind();
  var pre = items.map(function (it) { if (it.a) { var a = new Audio(it.a); a.preload = 'auto'; a.volume = vol(); return a; } return null; });
  var i = 0;
  window.__lastSeq = items;
  (function next() {
    if (my !== seqId) return;
    if (i >= items.length) { if (r) r.classList.remove('talk'); curRobot = null; return; }
    var k = i++, it = items[k];
    if (r) r.classList.add('talk');
    if (it.tts) { ttsSay(it.tts, kind, function () { if (my === seqId) setTimeout(next, 40); }); return; }
    var a = pre[k]; curRobot = a;
    a.onended = function () { if (my === seqId) setTimeout(next, 50); };
    a.onerror = function () { if (my === seqId) next(); };
    var p = a.play(); if (p && p.catch) p.catch(function () { if (my === seqId) next(); });
  })();
}
function rcat(cat) { return roboKind() === 'bem' ? 'b' + cat : cat; }
function clipsOf(cat) { cat = rcat(cat); var a = (CL[cat] || []).filter(function (c) { return !c.L || c.L === LANG; }); return a.length ? a : (CL[cat] || []); }
/* carrossel: passa por TODAS as falas da categoria (ordem embaralhada) antes de repetir; lembra entre aberturas */
function pickIdx(cat) {
  var arr = clipsOf(cat), n = arr.length; if (n < 2) return arr[0];
  var k = 'inm_bag_' + rcat(cat) + '_' + LANG, b = null;
  try { b = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
  if (!b || b.n !== n || !b.o || !b.o.length) {
    var o = [], i, j, t; for (i = 0; i < n; i++) o.push(i);
    for (i = n - 1; i > 0; i--) { j = rnd(i + 1); t = o[i]; o[i] = o[j]; o[j] = t; }
    if (b && o[0] === b.u) { t = o[0]; o[0] = o[n - 1]; o[n - 1] = t; }
    b = { n: n, o: o };
  }
  var x = b.o.shift(); b.u = x; last[rcat(cat)] = x;
  try { localStorage.setItem(k, JSON.stringify(b)); } catch (e) {}
  return arr[x];
}
function insultClip(robotId, cat) {
  var nm = firstName();
  if (!S.set.xing || !nm || Math.random() >= 0.5 || !clipsOf('namefirst').length) return playClip(cat, robotId);
  var k = nkey(nm), rec = !!NAMESET[k], kind = rec ? null : ttsKind();
  if (!rec && !kind) return playClip(cat, robotId);
  var c;
  if (Math.random() < 0.5) {
    c = pickIdx('namefirst');
    playSeq([rec ? { a: 'audio/nomes/' + k + '_a.mp3' } : { tts: 'Ô ' + nm + '!' }, { a: c.a }], robotId);
    return 'Ô ' + nm + '! ' + c.t;
  }
  c = pickIdx('namelast');
  playSeq([{ a: c.a }, rec ? { a: 'audio/nomes/' + k + '_z.mp3' } : { tts: nm + '!' }], robotId);
  return c.t + ' ' + nm + '!';
}
/* toca um clipe aleatório da categoria sem repetir o anterior; retorna o texto (legenda) */
function playClip(cat, robotId) {
  stopRobot();
  if (!S.set.xing) { beep(BEEPS[cat] || BEEPS.praise); return MILD[cat] || 'Bip.'; }
  var arr = clipsOf(cat), i; if (!arr.length) { if (roboKind() === 'bem') { beep(BEEPS[cat] || BEEPS.praise); return MILD[cat] || 'Bip.'; } return ''; }
  var lk = rcat(cat); do { i = rnd(arr.length); } while (arr.length > 1 && i === last[lk]);
  last[lk] = i;
  var a = new Audio(arr[i].a); a.volume = vol(); curRobot = a;
  var r = robotId ? rob(robotId) : null;
  if (r) { a.addEventListener('playing', function () { if (curRobot === a) r.classList.add('talk'); }); var off = function () { r.classList.remove('talk'); }; a.addEventListener('ended', off); a.addEventListener('pause', off); a.addEventListener('error', off); }
  var p = a.play(); if (p && p.catch) p.catch(function () {});
  return arr[i].t;
}
var A2T = null;
function audioText(src) {
  if (!A2T) { A2T = {}; Object.keys(COURSES).forEach(function (k) { COURSES[k].forEach(function (U) { U.lessons.forEach(function (L) { L.items.forEach(function (it) { A2T[it.a] = [it.en[0].replace(CJK() ? / /g : /^$/, ''), k]; }); }); }); }); }
  return A2T[src];
}
/* áudio gravado não carregou (atualização incompleta etc.): fala com a voz do aparelho no idioma do curso */
function sayTarget(src) {
  var t = audioText(src); if (!t) return;
  var lang = (CMETA[t[1]] || {}).tts || 'en-US', txt = t[1] === 'ja' || t[1] === 'zh' ? t[0].replace(/ /g, '') : t[0];
  try { if (window.AndroidSpeech && window.AndroidSpeech.sayLang && (!window.AndroidSpeech.ttsLangAvailable || window.AndroidSpeech.ttsLangAvailable(lang))) { window.AndroidSpeech.sayLang(txt, lang); return; } } catch (e) {}
  try { if (window.speechSynthesis && window.SpeechSynthesisUtterance) { var u = new SpeechSynthesisUtterance(txt); u.lang = lang; u.volume = vol(); speechSynthesis.speak(u); } } catch (e) {}
}
function playEn(src, slow) {
  stopRobot();
  if (cur) { try { cur.pause(); } catch (e) {} }
  var a = new Audio(src); a.volume = vol(); if (slow) { a.playbackRate = 0.65; a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = true; }
  a.onerror = function () { if (cur === a) sayTarget(src); };
  cur = a; var p = a.play(); if (p && p.catch) p.catch(function (e) { if (cur === a && e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') sayTarget(src); });
}

/* ---------- home / mapa ---------- */
var HOME_SAYS = ['E aí, vai estudar ou vai ficar me olhando?', 'Toca na lição que tá piscando, gênio.', 'Cada erro, um xingamento. Bora?', 'Idioma na marra: do jeito que tu merece.', 'Hoje eu tô com o xingamento afiado.'];
function gIndex(u, l) { var g = 0; for (var i = 0; i < u; i++) g += C[i].lessons.length; return g + l; }
function isDone(u, l) { return !!PG().done[u + '.' + l]; }
function payLocked(u) { return false; } // 2.2: grátis com vidas; assinatura = vidas infinitas + sem anúncios
function unlocked(u, l) {
  if (payLocked(u)) return false;
  if (u === 0 && l === 0) return true;
  if (l > 0) return isDone(u, l - 1);
  return isDone(u - 1, C[u - 1].lessons.length - 1) && (faseDone(u - 1) || !faseOf(u - 1) || anyDoneIn(u));
}
function nextLesson() {
  for (var u = 0; u < C.length; u++) {
    for (var l = 0; l < C[u].lessons.length; l++) if (!isDone(u, l)) return [u, l];
    if (faseOf(u) && !faseDone(u)) return [u, 'f'];
  }
  return null;
}
function renderHome() {
  regen(); save();
  $('hStreak').textContent = streakAlive() ? S.streak : 0;
  $('hXp').textContent = S.xp; $('hHearts').textContent = heartsTxt() + (!unlimited() && S.hearts <= 0 && S.refillAt ? ' ⏳' + fmtWait(waitLeftMs()) : '');
  var dx = S.daily.day === today() ? S.daily.xp : 0;
  $('goalBar').style.width = Math.min(100, dx / GOAL * 100) + '%'; $('goalTxt').textContent = Math.min(dx, 999) + '/' + GOAL + ' XP';
  $('homeSay').textContent = S.set.xing ? pick(HOME_SAYS) : 'Bip-bop. Pronto para estudar?';
  var cm = CMETA[LANG] || {}; $('courseChip').innerHTML = (cm.flag || '') + ' Curso de <b>' + esc(cm.name || '') + '</b><span>trocar</span>';
  var tb = $('trialBadge'), tl = trialDaysLeft();
  if (PLAY && (tl > 0 || unlimited() || S.hearts > 0)) tb.style.display = 'none';
  else if (tl > 0) { tb.style.display = ''; tb.innerHTML = '🎁 Teste: <b>' + tl + (tl > 1 ? ' dias' : ' dia') + '</b> de vidas infinitas<button class="btn ok" id="btnTbSub">Assinar</button>'; $('btnTbSub').onclick = function () { openPaywall(false); }; }
  else if (!unlimited()) { tb.style.display = ''; tb.innerHTML = (S.hearts <= 0 ? '💔 Sem vidas: voltam em <b>' + fmtWait(waitLeftMs()) + '</b>' : '💎 Premium: vidas infinitas e sem anúncios') + '<button class="btn ok" id="btnTbSub">' + (S.hearts <= 0 ? 'Recarregar' : 'Assinar') + '</button>'; $('btnTbSub').onclick = function () { if (noLives()) openHearts(false); else openPaywall(false); }; }
  else tb.style.display = 'none';
  var nx = nextLesson(), off = [0, 56, 80, 56, 0, -56, -80, -56], h = '';
  C.forEach(function (U, u) {
    var col = UNIT_COLORS[u % UNIT_COLORS.length], ul = unlocked(u, 0);
    h += '<div class="unit' + (ul ? '' : ' locked') + '" style="background:' + col[0] + '"><div class="ui">' + U.i + '</div><div><small>Unidade ' + (u + 1) + '' + '</small><b>' + esc(U.t) + '</b></div>' + (payLocked(u) ? '<span class="lock">🔒 Assinantes</span>' : '') + '</div><div class="path">';
    U.lessons.forEach(function (L, l) {
      var d = isDone(u, l), un = unlocked(u, l), c = nx && nx[0] === u && nx[1] === l;
      var cls = d ? 'done' : un ? (c ? 'cur' : '') : 'locked';
      var ic = d ? '✔' : un ? (l === U.lessons.length - 1 ? '🏆' : '★') : '🔒';
      h += '<button class="node ' + cls + '" data-u="' + u + '" data-l="' + l + '" style="--c:' + col[0] + ';--c2:' + col[1] + ';transform:translateX(' + off[gIndex(u, l) % off.length] + 'px)" aria-label="' + esc(L.t) + '">' + ic + (c ? '<span class="tip">COMEÇAR</span>' : '') + '<span class="lbl">' + esc(L.t) + '</span></button>';
    });
    var F = faseOf(u);
    if (F) {
      var fd = faseDone(u), fu = faseUnlocked(u), fc = nx && nx[0] === u && nx[1] === 'f';
      h += '<button class="node fnode ' + (fd ? 'done' : fu ? (fc ? 'cur' : '') : 'locked') + '" data-u="' + u + '" data-f="1" style="--c:' + col[0] + ';--c2:' + col[1] + '" aria-label="Fase especial: ' + esc(F.t) + '">' +
        '<span class="fni">' + (fd ? '🏅' : fu ? F.ic : '🔒') + '</span><span class="fchest">' + (fu && !fd ? '🗝️' : fd ? '✔' : '') + '</span>' + (fc ? '<span class="tip">FASE ESPECIAL!</span>' : '') +
        '<span class="lbl"><b>⭐ FASE ESPECIAL</b><br>' + esc(F.t) + '</span></button>';
    }
    h += '</div>';
  });
  $('map').innerHTML = h;
  var nm = Object.keys(PG().mistakes).length;
  $('btnReview').textContent = '🔁 Revisar' + (nm ? ' (' + nm + ')' : '');
  $('btnReview').disabled = !nm;
  $('btnGo').textContent = nx ? 'Continuar' : 'Refazer';
}
$('map').addEventListener('click', function (e) {
  var b = e.target.closest('.node'); if (!b) return;
  var u = +b.dataset.u, l = +b.dataset.l;
  if (payLocked(u)) { openPaywall(true); return; }
  if (b.dataset.f) { startFase(u); return; }
  if (!unlocked(u, l)) { toast(S.set.xing ? 'Trancada, apressadinho. Termina a anterior.' : 'Lição bloqueada.'); return; }
  startLesson(u, l);
});
$('btnGo').onclick = function () { var nx = nextLesson() || [0, 0]; if (payLocked(nx[0])) { openPaywall(true); return; } if (nx[1] === 'f') startFase(nx[0]); else startLesson(nx[0], nx[1]); };
$('btnReview').onclick = function () { startReview(); };
function scrollToCurrent() { var n = document.querySelector('#map .node.cur'), sc = $('homeScroll'); if (!n) return; var y = n.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 280; sc.scrollTop = y < 250 ? 0 : y; }

function show(id) {
  document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); });
  var tab = id === 'home' || id === 'liga' || id === 'chat' || id === 'perfil';
  if (id !== 'chat' && typeof DM !== 'undefined' && DM && DM.poll) chatStop();
  $('nav').classList.toggle('on', tab);
  document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.go === id); });
}

/* ---------- geração de exercícios ---------- */
function itemsOf(u, l) { return C[u].lessons[l].items.map(function (it, i) { return Object.assign({ id: u + '.' + l + '.' + i }, it); }); }
function poolFor(u, k) { var p = []; for (var x = 0; x <= Math.min(C.length - 1, u + 1); x++) C[x].lessons.forEach(function (L, l) { p = p.concat(itemsOf(x, l)); }); return p.filter(function (it) { return !!it.k === !!k; }); }
function words(s) { return String(s).split(' ').filter(Boolean).length; }
function isSentence(it) { return words(it.en[0]) >= 3; }
function distract(it, pool, lang, n) {
  var bad = {}; it[lang].forEach(function (a) { bad[norm(a, lang)] = 1; });
  var sent = isSentence(it), out = [], ip = it.id.split('.');
  var score = function (c) { var cp = c.id.split('.'); return (isSentence(c) === sent ? 0 : 10) + (cp[0] === ip[0] && cp[1] === ip[1] ? 0 : cp[0] === ip[0] ? 1 : 3) + Math.random() * 1.5; };
  var cand = pool.map(function (c) { return [score(c), c]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  for (var i = 0; i < cand.length && out.length < n; i++) {
    var t = cand[i][lang][0], k = norm(t, lang);
    if (bad[k] || cand[i].id === it.id) continue;
    var clash = cand[i][lang].some(function (a) { return bad[norm(a, lang)]; }); if (clash) continue;
    bad[k] = 1; out.push(t);
  }
  return out;
}
function tilesFor(it, pool, lang) {
  var ans = it[lang][0].replace(/[?!.,¿¡？！。、，]/g, '').split(' ').filter(Boolean);
  var have = {}; ans.forEach(function (w) { have[w.toLowerCase()] = 1; });
  var extra = [];
  shuffle(pool).forEach(function (p) { p[lang][0].replace(/[?!.,¿¡？！。、，]/g, '').split(' ').filter(Boolean).forEach(function (w) { if (!have[w.toLowerCase()] && extra.length < 3 && words(p[lang][0]) > 1) { have[w.toLowerCase()] = 1; extra.push(w); } }); });
  return shuffle(ans.concat(extra));
}
function mkEx(type, it, pool) {
  var e = { type: type, it: it };
  if (type === 'mc_pt2en' || type === 'listen_pick') e.opts = shuffle([it.en[0]].concat(distract(it, pool, 'en', 3)));
  if (type === 'mc_en2pt') e.opts = shuffle([it.pt[0]].concat(distract(it, pool, 'pt', 3)));
  if (type === 'tiles_pt2en') e.tiles = tilesFor(it, pool, 'en');
  if (type === 'tiles_en2pt') e.tiles = tilesFor(it, pool, 'pt');
  return e;
}
var EASY_W = ['mc_pt2en', 'mc_en2pt', 'listen_pick'], HARD_W = ['type_pt2en', 'listen_type', 'mc_pt2en'];
var EASY_S = ['tiles_pt2en', 'tiles_en2pt', 'listen_pick'], HARD_S = ['type_pt2en', 'listen_type', 'tiles_pt2en'];
function genLesson(items, pool, sp, k) {
  var r1 = [], r2 = [];
  if (k) { /* alfabeto/kana/tons: só múltipla escolha, escuta e pares */
    items.forEach(function (it, i) { r1.push(mkEx(['mc_en2pt', 'listen_pick'][i % 2], it, pool)); r2.push(mkEx(['mc_pt2en', 'listen_pick', 'mc_en2pt'][i % 3], it, pool)); });
    var o = shuffle(r1); if (items.length >= 4) o.push({ type: 'match', items: shuffle(items).slice(0, 5) });
    return o.concat(shuffle(r2));
  }
  items.forEach(function (it, i) {
    var s = isSentence(it), E = s ? EASY_S : EASY_W, H = s ? HARD_S : HARD_W;
    r1.push(mkEx(E[i % E.length], it, pool));
    r2.push(mkEx(H[(i + 1) % H.length], it, pool));
  });
  if (sp && sp.length && speakOn()) sp.forEach(function (k) { if (items[k]) r2.push({ type: 'speak', it: items[k] }); });
  var out = shuffle(r1);
  if (items.length >= 4) out.push({ type: 'match', items: shuffle(items).slice(0, 5) });
  return out.concat(shuffle(r2));
}
function genReview() {
  var MS = PG().mistakes, ids = Object.keys(MS).sort(function (a, b) { return MS[b] - MS[a]; }).slice(0, 8), items = [];
  ids.forEach(function (id) { var p = id.split('.').map(Number); var L = C[p[0]] && C[p[0]].lessons[p[1]]; if (L && L.items[p[2]]) items.push(Object.assign({ id: id }, L.items[p[2]])); else delete MS[id]; });
  var pool = poolFor(C.length - 1), kpool = poolFor(C.length - 1, true);
  return shuffle(items).map(function (it) {
    if (it.k) return mkEx(pick(['mc_pt2en', 'mc_en2pt', 'listen_pick']), it, kpool);
    var s = isSentence(it); return mkEx(pick(s ? ['tiles_pt2en', 'type_pt2en', 'listen_type'] : ['mc_pt2en', 'type_pt2en', 'listen_type', 'listen_pick']), it, pool);
  });
}

/* ---------- lição ---------- */
var LS = null; // estado da lição em andamento
function startLesson(u, l) {
  if (noLives()) { openHearts(false); return; }
  if (C[u].lessons[l].sp && !SR.supported() && !window.__spNote) { window.__spNote = 1; toast('Exercícios de fala indisponíveis neste navegador (use o Chrome ou o app Android).'); }
  var KL = !!C[u].lessons[l].k;
  LS = { u: u, l: l, review: false, q: genLesson(itemsOf(u, l), poolFor(u, KL), C[u].lessons[l].sp, KL), pos: 0, right: 0, wrong: 0, xp: 0 };
  LS.total = LS.q.length; beginLesson(C[u].lessons[l].t);
}
function startReview() {
  if (noLives()) { openHearts(false); return; }
  var q = genReview(); if (!q.length) { toast('Sem erros pra revisar. Milagre.'); return; }
  LS = { review: true, q: q, pos: 0, right: 0, wrong: 0, xp: 0, total: q.length }; beginLesson('Revisão de erros');
}
function beginLesson(title) {
  show('lesson'); paintHearts(); mood('lessonRobot', null);
  if (!unlimited()) refreshLives().then(function () { if (LS && noLives() && !$('sheet').classList.contains('on')) gameOver(); });
  var ft = LS.q[0].type, auto = ft === 'speak' || ft === 'listen_pick' || ft === 'listen_type' || ft === 'mc_en2pt';
  var g = (!auto && Math.random() < 0.6) ? playClip('greet', 'lessonRobot') : (S.set.xing ? 'Lição: ' + title + '. Não me decepciona.' : 'Lição: ' + title + '.');
  $('lessonSay').textContent = g;
  renderEx();
}
var answered = false, getAnswer = null;
function setReady(v) { $('btnCheck').disabled = !v; }
function progress() { $('progBar').style.width = Math.min(100, LS.right / LS.total * 100) + '%'; }
function hintH(it) { return it && it.h && !it.k ? '<div class="hint">🗣️ ' + esc(it.h) + '</div>' : ''; }
function optH(o) { return '<button class="opt" data-v="' + esc(o) + '">' + esc(disp(o)) + '</button>'; }
function sayBtn(src) { return '<button class="say" data-src="' + esc(src) + '" aria-label="Ouvir">🔊</button>'; }
function renderEx() {
  progress(); answered = false; getAnswer = null; setReady(false); stopListening();
  $('sheet').className = 'sheet'; $('btnCheck').style.display = '';
  var e = LS.q[LS.pos], it = e.it, h = '', box = $('ex');
  $('lbody').scrollTop = 0;
  var lat = NONLAT() ? ' (vale em letras latinas)' : '';
  if (e.type === 'mc_pt2en') {
    h = '<div class="kind">' + (it.k ? 'Qual destes é?' : 'Escolha a tradução') + '</div><div class="q">' + (it.k ? 'Qual destes se lê “' + esc(it.pt[0]) + '”?' : 'Como se diz “' + esc(it.pt[0]) + '” em ' + LN() + '?') + '</div><div class="opts' + (CJK() || LANG === 'ru' ? ' big' : '') + '">' + e.opts.map(optH).join('') + '</div>';
  } else if (e.type === 'mc_en2pt') {
    h = '<div class="kind">' + (it.k ? 'Como se lê?' : 'O que significa?') + '</div><div class="q">' + sayBtn(it.a) + '<span class="tg">“' + esc(disp(it.en[0])) + '”</span></div>' + hintH(it) + '<div class="opts">' + e.opts.map(optH).join('') + '</div>';
  } else if (e.type === 'listen_pick') {
    h = '<div class="kind">Escute e escolha</div><div class="q">O que tu ouviu?</div><div class="speak"><button class="play">🔊</button><button class="play slow">🐢</button></div><div class="opts' + (CJK() || LANG === 'ru' ? ' big' : '') + '">' + e.opts.map(optH).join('') + '</div>';
  } else if (e.type === 'listen_type') {
    h = '<div class="kind">Escute e escreva em ' + LN() + '</div><div class="speak"><button class="play">🔊</button><button class="play slow">🐢</button></div><textarea class="inp" id="inp" placeholder="Digite o que ouviu…' + lat + '" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>';
  } else if (e.type === 'type_pt2en') {
    h = '<div class="kind">Escreva em ' + LN() + '</div><div class="q">“' + esc(it.pt[0]) + '”</div><textarea class="inp" id="inp" placeholder="Digite em ' + LN() + '…' + lat + '" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>';
  } else if (e.type === 'tiles_pt2en' || e.type === 'tiles_en2pt') {
    var toEn = e.type === 'tiles_pt2en';
    h = '<div class="kind">Traduza esta frase</div><div class="q">' + (toEn ? '“' + esc(it.pt[0]) + '”' : sayBtn(it.a) + '<span class="tg">“' + esc(disp(it.en[0])) + '”</span>') + '</div>' + (toEn ? '' : hintH(it)) + '<div class="answer" id="ansRow"></div><div class="bank" id="bank">' + e.tiles.map(function (t, i) { return '<button class="tile" data-i="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  } else if (e.type === 'speak') {
    h = '<div class="kind">🎤 Fale em ' + LN() + '</div><div class="q">' + sayBtn(it.a) + '<span class="tg">“' + esc(disp(it.en[0])) + '”</span></div>' + hintH(it) + '<div class="muted" style="margin:-4px 0 10px">' + esc(it.pt[0]) + '</div>' +
      '<div class="mic"><button class="mb" id="micBtn" aria-label="Toque e fale">🎤</button><div class="ml" id="micLbl">Toque e fale</div></div><div class="heard" id="heard"></div>' +
      '<button class="skipsp" id="skipSp">Não posso falar agora</button>';
  } else if (e.type === 'match') {
    var L = shuffle(e.items), R = shuffle(e.items);
    h = '<div class="kind">Junte os pares</div><div class="q">' + (e.items[0] && e.items[0].k ? 'Junte a escrita com a leitura' : 'Toque no ' + LN() + ' e no português que combinam') + '</div><div class="match">';
    for (var i = 0; i < L.length; i++) h += '<button class="tile" data-side="en" data-id="' + L[i].id + '" data-a="' + esc(L[i].a) + '">' + esc(disp(L[i].en[0])) + '</button><button class="tile" data-side="pt" data-id="' + R[i].id + '">' + esc(R[i].pt[0]) + '</button>';
    h += '</div>';
  }
  box.innerHTML = h;
  // ligações
  box.querySelectorAll('.say').forEach(function (b) { b.onclick = function () { playEn(b.dataset.src); }; });
  box.querySelectorAll('.play').forEach(function (b) { b.onclick = function () { playEn(it.a, b.classList.contains('slow')); }; });
  if (e.type === 'listen_pick' || e.type === 'listen_type' || e.type === 'mc_en2pt') setTimeout(function () { if (LS && LS.q[LS.pos] === e) playEn(it.a); }, e.type === 'mc_en2pt' ? 250 : 450);
  if (e.opts) {
    var sel = null;
    box.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () {
        if (answered) return; box.querySelectorAll('.opt').forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); sel = b.dataset.v; setReady(true);
        if (e.type !== 'mc_en2pt') { var m = findItemByEn(sel); if (m) playEn(m.a); }
      };
    });
    getAnswer = function () { return sel; };
  }
  var inp = $('inp');
  if (inp) {
    inp.oninput = function () { setReady(inp.value.trim().length > 0); };
    inp.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); if (!answered && inp.value.trim()) check(); else if (answered) $('btnNext').click(); } };
    if (!('ontouchstart' in window)) setTimeout(function () { inp.focus(); }, 60);
    getAnswer = function () { return inp.value; };
  }
  if (e.tiles) {
    var picked = [];
    var row = $('ansRow'), bank = $('bank');
    var redraw = function () {
      row.innerHTML = picked.map(function (i, k) { return '<button class="tile" data-k="' + k + '">' + esc(e.tiles[i]) + '</button>'; }).join('');
      bank.querySelectorAll('.tile').forEach(function (b) { b.classList.toggle('ghost', picked.indexOf(+b.dataset.i) >= 0); });
      setReady(picked.length > 0);
    };
    bank.onclick = function (ev) { var b = ev.target.closest('.tile'); if (!b || answered) return; picked.push(+b.dataset.i); redraw(); if (e.type === 'tiles_en2pt') return; };
    row.onclick = function (ev) { var b = ev.target.closest('.tile'); if (!b || answered) return; picked.splice(+b.dataset.k, 1); redraw(); };
    getAnswer = function () { return picked.map(function (i) { return e.tiles[i]; }).join(' '); };
  }
  if (e.type === 'match') setupMatch(box, e);
  if (e.type === 'speak') setupSpeak(box, e);
}
function findItemByEn(t) { var hit = null; C.forEach(function (U) { U.lessons.forEach(function (L) { L.items.forEach(function (it) { if (!hit && it.en[0] === t) hit = it; }); }); }); return hit; }
function setupMatch(box, e) {
  $('btnCheck').style.display = 'none';
  var selEn = null, selPt = null, left = e.items.length, penalized = false;
  box.querySelector('.match').onclick = function (ev) {
    var b = ev.target.closest('.tile'); if (!b || b.classList.contains('ok') || answered) return;
    if (b.dataset.side === 'en') { if (selEn) selEn.classList.remove('sel'); selEn = b; playEn(b.dataset.a); } else { if (selPt) selPt.classList.remove('sel'); selPt = b; }
    b.classList.add('sel');
    if (selEn && selPt) {
      var a = selEn, p = selPt; selEn = selPt = null;
      if (a.dataset.id === p.dataset.id) {
        a.classList.remove('sel'); p.classList.remove('sel'); a.classList.add('ok'); p.classList.add('ok'); left--;
        if (left === 0) { answered = true; onCorrect(null, 'match'); }
      } else {
        a.classList.remove('sel'); p.classList.remove('sel'); a.classList.add('no'); p.classList.add('no');
        setTimeout(function () { a.classList.remove('no'); p.classList.remove('no'); }, 450);
        mood('lessonRobot', 'angry');
        var t = insultClip('lessonRobot', 'insult'); $('lessonSay').textContent = t;
        if (!penalized) { penalized = true; loseHeart(a.dataset.id); if (noLives()) { answered = true; setTimeout(gameOver, 900); } }
      }
    }
  };
}
$('btnCheck').onclick = function () { if (!answered && getAnswer) check(); };
function correctText(e) {
  if (e.type === 'mc_en2pt' || e.type === 'tiles_en2pt') return e.it.pt[0];
  return e.it.en[0];
}
function check() {
  var e = LS.q[LS.pos], ans = getAnswer(); if (ans == null || !String(ans).trim()) return;
  answered = true;
  var lang = (e.type === 'mc_en2pt' || e.type === 'tiles_en2pt') ? 'pt' : 'en';
  var res;
  if (e.opts) res = e.it[lang].some(function (a) { return norm(a, lang) === norm(ans, lang); }) ? 'ok' : false;
  else if (e.tiles) res = judge(ans, e.it[lang], lang) === 'ok' ? 'ok' : false;
  else res = judge(ans, e.it[lang], lang, e.it);
  if (e.opts) $('ex').querySelectorAll('.opt').forEach(function (b) { if (b.dataset.v === correctText(e)) b.classList.add('good'); else if (b.classList.contains('sel') && !res) b.classList.add('wrong'); });
  var ta = $('inp'); if (ta) ta.readOnly = true;
  if (res) onCorrect(res === 'typo' ? correctText(e) : null, e.type); else onWrong(e);
}
function loseHeart(id) {
  if (id) { var MS = PG().mistakes; MS[id] = (MS[id] || 0) + 1; }
  LS.wrong++; spendLife();
}
function onCorrect(typoFix, type) {
  LS.right++; LS.xp += 2; progress();
  var e = LS.q[LS.pos];
  var MS = PG().mistakes; if (LS.review && e.it && MS[e.it.id]) { MS[e.it.id]--; if (MS[e.it.id] <= 0) delete MS[e.it.id]; save(); }
  mood('lessonRobot', 'smug');
  var say = '';
  if (Math.random() < 0.38) say = playClip('praise', 'lessonRobot'); else { beep([[784, .07, 'triangle'], [1175, .12, 'triangle']]); say = pick(['Hm.', 'Ok, passou.', 'Tá.', 'Certo. Próxima.', 'Sorte.']); if (!S.set.xing) say = 'Correto.'; }
  $('lessonSay').textContent = say;
  var sh = $('sheet'); sh.className = 'sheet on good';
  $('shTitle').innerHTML = '✅ ' + pick(['Mandou bem!', 'Acertou!', 'Isso aí!', 'Correto!']);
  $('shSub').textContent = say.length > 8 ? '“' + say + '”' : '';
  $('shAns').className = 'ans' + (typoFix ? ' on' : ''); $('shAns').innerHTML = typoFix ? 'Quase perfeito, cuidado com a escrita:<b>' + esc(disp(typoFix)) + '</b>' + (e && e.it && e.it.h && !e.it.k && e.type !== 'mc_en2pt' && e.type !== 'tiles_en2pt' ? '<span style="font-size:14px;opacity:.8">🗣️ ' + esc(e.it.h) + '</span>' : '') : '';
  $('btnNext').className = 'btn ok'; $('btnCheck').style.display = 'none';
  if (type === 'match') $('shSub').textContent = 'Todos os pares certos.';
  if (type === 'speak' && LS.heardHtml) { $('shAns').className = 'ans on'; $('shAns').innerHTML = 'Tu disse: <span style="font-size:17px;color:var(--ink)">' + LS.heardHtml + '</span>'; }
}
function onWrong(e, heardHtml) {
  loseHeart(e.it.id);
  if (unlimited() || S.hearts > 0) LS.q.push(Object.assign({}, e)); // volta no fim da lição
  mood('lessonRobot', 'angry');
  var t = insultClip('lessonRobot', e.type === 'speak' && Math.random() < 0.6 ? 'speakbad' : 'insult');
  $('lessonSay').textContent = t;
  var sh = $('sheet'); sh.className = 'sheet on bad';
  $('shTitle').innerHTML = '❌ ' + (S.set.xing ? 'Errou!' : 'Incorreto');
  $('shSub').textContent = '“' + t + '”';
  var lang = (e.type === 'mc_en2pt' || e.type === 'tiles_en2pt') ? 'pt' : 'en';
  $('shAns').className = 'ans'; $('shAns').innerHTML = (heardHtml ? 'Tu disse: <span style="font-size:17px">' + heardHtml + '</span><br>' : '') + (e.type === 'speak' ? 'O certo era:' : 'Resposta certa:') + '<b>' + esc(disp(correctText(e))) + '</b>' + (lang === 'en' ? (e.it.h && !e.it.k ? '<span style="font-size:14px;opacity:.8">🗣️ ' + esc(e.it.h) + '</span>' : '') : '<span style="font-size:14px;opacity:.8">(' + esc(disp(e.it.en[0])) + ')</span>');
  setTimeout(function () { $('shAns').classList.add('on'); }, 700);
  $('btnNext').className = 'btn bad'; $('btnCheck').style.display = 'none';
}
$('btnNext').onclick = function () {
  if (noLives()) { gameOver(); return; }
  mood('lessonRobot', null);
  LS.pos++;
  if (LS.pos >= LS.q.length) finish(); else renderEx();
};
$('btnQuit').onclick = function () {
  stopListening();
  confirmExit('lesson', function () {
  stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent();
  });
};
function gameOver() {
  stopRobot();
  openHearts(true);
}
/* ---- sem vidas: esperar / anúncio premiado (só no APK) / assinar ---- */
var ghTimer = null, adState = '', adEarned = false;
/* admin (dono) sempre recebe o anúncio de TESTE do Google: pode testar o fluxo sem clicar em anúncio real (clique próprio = risco de banir a conta AdMob) */
var TEST_AD_UNIT = 'ca-app-pub-3940256099942544/5224354917';
function adUnit() { return (ME && ME.is_admin) ? TEST_AD_UNIT : ((LV && LV.ad_unit) || ''); }
function adsOk() { return !!(window.AndroidAds && window.AndroidAds.available && LV && LV.ads && LV.ads_left !== 0); }
/* 2.5: vídeo da casa (TudoOkê TV) = anúncio premiado reserva (AdMob sem anúncio/falhou/web). Recompensa pelo mesmo ad_refill (mesmo limite diário). */
var PVID_DEF = { on: true, url: 'https://aleborges103-prog.github.io/ManuDesk/promo/tudooke.mp4', link: 'https://v.gd/tudooke', min_sec: 20, play_on: true, link_play: 'https://is.gd/tudooke' };
var adNoFill = false, adTo = null, PV = null;
function pvidCfg() { var st = STORE; if (!st) { try { st = JSON.parse(localStorage.getItem('inm_store')); } catch (x) {} } return Object.assign({}, PVID_DEF, (st && st.pvid) || {}); }
function vidOk() { var P = pvidCfg(); return !!(LV && LV.ads && LV.ads_left !== 0 && (PLAY ? (P.on && P.play_on) : P.on) && /^https:\/\//.test(P.url || '')); }
function rewardOk() { return adsOk() || vidOk(); }
function closePV() { if (!PV) return; try { PV.v.pause(); PV.v.removeAttribute('src'); PV.v.load(); } catch (e) {} document.removeEventListener('visibilitychange', PV.vis); PV.o.remove(); PV = null; if (adState === 'video') adState = ''; paintGh(); }
function playPromoVideo() {
  if (PV) return; stopRobot(); clearTimeout(adTo);
  var P = pvidCfg(), minS = Math.max(5, Math.min(120, +P.min_sec || 20)), link = PLAY ? P.link_play : P.link;
  var o = document.createElement('div'); o.id = 'pvid';
  o.innerHTML = '<video playsinline webkit-playsinline preload="auto"></video>' +
    '<div class="pvtop"><button class="pvx" aria-label="Desistir">✕</button><span>Anúncio da casa · TudoOkê TV</span><b class="pvcd"></b></div>' +
    '<button class="pvbig pvplay" style="display:none">▶ Tocar vídeo</button><button class="pvsnd" style="display:none">🔇 Toque para ativar o som</button>' +
    '<button class="btn ok pvskip" style="display:none">Continuar ›</button><div class="pvbar"><i></i></div>';
  document.body.appendChild(o);
  var v = o.querySelector('video'), q = function (c) { return o.querySelector(c); };
  PV = { o: o, v: v, w: 0, last: null, done: false, card: false };
  adState = 'video'; paintGh();
  function need() { var d = v.duration; return (d && isFinite(d)) ? Math.min(minS, Math.max(1, d - 0.5)) : minS; }
  function upd() {
    if (!PV || PV.card) return; var left = Math.ceil(need() - PV.w);
    PV.done = left <= 0; q('.pvcd').textContent = PV.done ? '✔ Vidas liberadas' : 'Vidas em ' + left + 's';
    q('.pvskip').style.display = PV.done ? '' : 'none';
    if (v.duration) q('.pvbar i').style.width = Math.min(100, v.currentTime / v.duration * 100) + '%';
  }
  v.ontimeupdate = function () { if (!PV) return; var t = v.currentTime; if (PV.last != null && t > PV.last && t - PV.last < 1.5) PV.w += t - PV.last; PV.last = t; upd(); };
  v.onended = function () { if (PV) { PV.w = Math.max(PV.w, need()); upd(); card(); } };
  v.onerror = function () { if (!PV || PV.card) return; closePV(); toast(S.set.xing ? 'Nem o vídeo quis carregar. Espera aí, então.' : 'Vídeo indisponível agora. Tente de novo ou espere.'); };
  function go() {
    v.muted = false; var p = v.play();
    if (p && p.catch) p.catch(function () { if (!PV) return; v.muted = true; var p2 = v.play(); q('.pvsnd').style.display = '';
      if (p2 && p2.catch) p2.catch(function () { if (!PV) return; q('.pvsnd').style.display = 'none'; q('.pvplay').style.display = ''; }); });
  }
  q('.pvsnd').onclick = function () { v.muted = false; q('.pvsnd').style.display = 'none'; if (v.paused) v.play(); };
  q('.pvplay').onclick = function () { q('.pvplay').style.display = 'none'; v.muted = false; v.play().catch(function () { v.muted = true; v.play(); q('.pvsnd').style.display = ''; }); };
  q('.pvx').onclick = function () { closePV(); toast(S.set.xing ? 'Desistiu, né? Sem vidas.' : 'Assista ao vídeo para ganhar as vidas.'); };
  q('.pvskip').onclick = function () { card(); };
  PV.vis = function () { if (!PV || PV.card) return; if (document.hidden) v.pause(); else v.play().catch(function () { q('.pvplay').style.display = ''; }); };
  document.addEventListener('visibilitychange', PV.vis);
  function card() {
    if (!PV || PV.card || !PV.done) return; PV.card = true; v.pause(); q('.pvskip').style.display = 'none'; q('.pvsnd').style.display = 'none'; o.classList.add('done');
    var c = document.createElement('div'); c.className = 'pvcard';
    c.innerHTML = '<div style="font-size:40px">🎤</div><h3 style="margin:4px 0">TudoOkê TV</h3><p class="muted" style="margin:0 0 12px">Karaokê com nota na TV. Valeu por assistir!</p>' +
      (/^https:\/\//.test(link || '') ? '<a class="btn pvlink" href="' + esc(link) + '" target="_blank" rel="noopener">📺 Conhecer o TudoOkê TV</a>' : '') +
      '<button class="btn ok pvgo">❤️ Recuperar vidas</button>';
    o.appendChild(c);
    c.querySelector('.pvgo').onclick = function () {
      var b = this; b.disabled = true; b.textContent = '⏳ Recuperando…';
      rpc('ad_refill').then(function (st) { closePV(); applyLives(st); refilled(true); },
        function (e) { closePV(); toast('Não consegui recuperar as vidas: ' + errMsg(e)); refreshLives().then(paintGh); });
    };
  }
  v.src = P.url; go(); upd();
}
function openHearts(from) {
  var m = $('mHearts'); m.classList.add('on'); mood('ghRobot', 'angry');
  if (from !== undefined) m.dataset.from = from === 'fase' ? 'fase' : from ? '1' : '';
  $('ghTitle').textContent = S.set.xing ? 'Acabaram tuas vidas, ô vacilão!' : 'Acabaram as vidas!';
  var t = playClip('gameover', 'ghRobot');
  $('ghSay').textContent = '“' + t + '”';
  paintGh(); clearInterval(ghTimer); ghTimer = setInterval(paintGh, 1000);
  adNoFill = false; if (adsOk() && adState !== 'loading') { try { window.AndroidAds.preload(adUnit()); } catch (e) {} }
  refreshLives().then(paintGh);
}
function paintGh() {
  if (!$('mHearts').classList.contains('on')) { clearInterval(ghTimer); return; }
  regen();
  if (!noLives()) { refilled(false); return; }
  var left = waitLeftMs(), fase = $('mHearts').dataset.from === 'fase';
  $('ghTxt').innerHTML = 'Tuas ' + MAXH + ' vidas voltam em <b class="ghclock">' + fmtWait(left) + '</b>' + (fase ? '<br>A fase volta do 📍 último checkpoint.' : '') +
    (LV && LV.next_wait_min && LV.outs_today ? '<br><small>Cada vez que zerar hoje, a espera aumenta ' + (LV.step_min || 5) + ' min (próxima: ' + LV.next_wait_min + ' min).</small>' : '');
  var b = $('btnGhAd');
  if (rewardOk()) { b.style.display = ''; b.disabled = adState === 'loading' || adState === 'showing' || adState === 'video'; b.textContent = adState === 'loading' ? '⏳ Carregando anúncio…' : (adState === 'showing' || adState === 'video') ? '🎬 Assistindo…' : '🎬 Ver ' + (adsOk() && !adNoFill ? 'anúncio' : 'vídeo') + ' e ganhar ' + MAXH + ' ❤️ agora'; }
  else b.style.display = 'none';
  $('ghWebNote').style.display = (!window.AndroidAds && LV && LV.ads && LV.ads_left !== 0 && !vidOk()) ? '' : 'none';
  $('btnGhWait').textContent = '⏳ Esperar ' + fmtWait(left);
  $('btnGhSub').style.display = PLAY ? 'none' : '';
}
function refilled(byAd) {
  clearInterval(ghTimer); paintHearts(); mood('ghRobot', 'smug');
  var t = playClip('refill', 'ghRobot'); $('ghSay').textContent = '“' + t + '”';
  $('ghTxt').innerHTML = byAd ? '❤️ +' + MAXH + ' vidas! Bora.' : '❤️ Vidas recarregadas!';
  setTimeout(function () {
    var m = $('mHearts'); if (!m.classList.contains('on')) return; m.classList.remove('on');
    if (FS && m.dataset.from === 'fase') { paintHearts(); FS.i = FS.ck; show('fase'); mood('faseRobot', null); renderScene(); return; }
    if (LS && m.dataset.from) { paintHearts(); if ($('sheet').classList.contains('on')) { LS.pos++; if (LS.pos >= LS.q.length) finish(); else { mood('lessonRobot', null); renderEx(); } } else { mood('lessonRobot', null); renderEx(); } }
    else { renderHome(); }
  }, 1500);
}
window.__ads = { ev: function (t, info) {
  if (adState === 'video' && t !== 'shown') return;   /* desistiu do AdMob (demorou) e está no vídeo da casa */
  if (t === 'loading') adState = 'loading';
  else if (t === 'loaded') adState = adState === 'showing' ? 'showing' : 'ready';
  else if (t === 'shown') { clearTimeout(adTo); if (PV) { PV.card = true; closePV(); } adState = 'showing'; }
  else if (t === 'reward') adEarned = true;
  else if (t === 'failed') { var pre = /:preload$/.test(info || ''); adState = ''; clearTimeout(adTo); if (pre) adNoFill = true;
    if (!pre && vidOk()) { adNoFill = true; playPromoVideo(); return; }
    if (!pre) toast(S.set.xing ? 'O anúncio não veio. Tenta de novo daqui a pouco ou espera, ué.' : 'Anúncio indisponível agora. Tente de novo ou espere.'); }
  else if (t === 'closed') {
    adState = ''; var ok = adEarned || info === '1'; adEarned = false;
    if (ok) rpc('ad_refill').then(function (st) { applyLives(st); refilled(true); }, function (e) { toast('Não consegui confirmar o anúncio: ' + errMsg(e)); refreshLives().then(paintGh); });
    else toast(S.set.xing ? 'Fechou antes do fim, espertinho. Sem vidas.' : 'Assista até o fim para ganhar as vidas.');
  }
  paintGh();
} };
$('btnGhAd').onclick = function () {
  if (adsOk() && !(adNoFill && vidOk())) {
    stopRobot(); adEarned = false; adState = 'loading'; paintGh(); clearTimeout(adTo);
    try { window.AndroidAds.show(adUnit()); } catch (e) { adState = ''; if (vidOk()) { playPromoVideo(); return; } paintGh(); return; }
    /* AdMob demorou demais pra carregar: vai de vídeo da casa */
    adTo = setTimeout(function () { if (adState === 'loading' && vidOk()) { adNoFill = true; adState = ''; playPromoVideo(); } }, 12000);
  } else if (vidOk()) playPromoVideo();
};
$('btnGhSub').onclick = function () { $('mHearts').classList.remove('on'); clearInterval(ghTimer); stopRobot(); LS = null; if (FS) { fClear(); FS = null; } openPaywall(false); };
$('btnGhWait').onclick = $('btnGhHome').onclick = function () { $('mHearts').classList.remove('on'); clearInterval(ghTimer); stopRobot(); LS = null; if (FS) { fClear(); FS = null; } show('home'); renderHome(); scrollToCurrent(); };
function finish() {
  var perfect = LS.wrong === 0, xp = LS.xp + (LS.review ? 0 : 10) + (perfect && !LS.review ? 5 : 0);
  addXp(xp); markDay();
  if (!LS.review) PG().done[LS.u + '.' + LS.l] = true;
  save(); syncProgress();
  show('result'); mood('resRobot', 'smug');
  var t = playClip(perfect && !LS.review ? 'perfect' : 'end', 'resRobot');
  $('resTitle').textContent = LS.review ? 'Revisão feita!' : (perfect ? 'Lição perfeita!' : 'Lição concluída!');
  $('resSay').textContent = t;
  $('resXp').textContent = '+' + xp;
  var tot = LS.right + LS.wrong; $('resAcc').textContent = (tot ? Math.round(LS.right / tot * 100) : 100) + '%';
  $('resStreak').textContent = '🔥 ' + S.streak;
  renderPromo();
}
/* ---------- banner da casa (TudoOkê TV) — texto/link/liga-desliga no painel admin (app_settings.promo_*) ---------- */
var PROMO_DEF = { on: true, text: '🎤 Canta na TV? Conheça o TudoOkê TV — karaokê com nota na TV Box. Teste 3 dias grátis!', btn: 'Ver', url: 'https://v.gd/tudooke',
  play_on: true, text_play: '🎤 Canta na TV? Conheça o TudoOkê TV — karaokê com nota direto no navegador da sua TV smart.', url_play: 'https://is.gd/tudooke' };
function renderPromo() {
  var e = $('promo'); if (!e) return;
  var st = STORE; if (!st) { try { st = JSON.parse(localStorage.getItem('inm_store')); } catch (x) {} }
  var P = Object.assign({}, PROMO_DEF, (st && st.promo) || {});
  var on = PLAY ? (P.on && P.play_on) : P.on, url = PLAY ? P.url_play : P.url, txt = PLAY ? P.text_play : P.text;
  if (!on || !/^https:\/\//.test(url || '') || localStorage.getItem('inm_promo_hide') === today()) { e.style.display = 'none'; return; }
  e.innerHTML = '<span>' + esc(txt) + '</span><a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(P.btn || 'Ver') + '</a>' +
    '<button class="px" aria-label="Esconder hoje">✕</button>';
  e.querySelector('.px').onclick = function () { localStorage.setItem('inm_promo_hide', today()); e.style.display = 'none'; };
  e.style.display = '';
}
$('btnResOk').onclick = function () { stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent(); if (shouldAskRem()) setTimeout(openRemAsk, 400); };

/* ---------- configurações ---------- */
function renderSet() {
  $('swXing').classList.toggle('on', S.set.xing); $('vol').value = S.set.vol; $('swSpeak').classList.toggle('on', S.set.speak !== false);
  $('spInfo').textContent = SR.supported() ? (Date.now() < (S.noSpeak || 0) ? 'Pausado até ' + new Date(S.noSpeak).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Fale em ' + LN() + ' no microfone') : 'Indisponível neste navegador (use o Chrome ou o app)';
  $('setAcc').textContent = ME ? ME.apelido + (EMAIL ? ' · ' + EMAIL : '') : '—';
  $('setLang').textContent = (CMETA[LANG] || {}).flag + ' ' + (CMETA[LANG] || {}).name;
  $('setRobo').textContent = ROBO_NAME[roboKind()] || '🤖 Robô Xingador (padrão, pesado)';
  renderRem(); renderDmOpen();
  if (window.AndroidUpdate) { $('setUpdRow').style.display = ''; try { $('setVer').textContent = window.AndroidUpdate.info(); } catch (e) {} }
}
$('swSpeak').onclick = function () { S.set.speak = !(S.set.speak !== false); if (S.set.speak) S.noSpeak = 0; save(); renderSet(); };
$('btnLogout').onclick = function () { confirmExit('logout', function () { $('mSettings').classList.remove('on'); logout(); }); };
$('btnSettings').onclick = function () { renderSet(); $('mSettings').classList.add('on'); };
$('btnCloseSet').onclick = function () { $('mSettings').classList.remove('on'); stopRobot(); renderHome(); };
$('mSettings').onclick = function (e) { if (e.target === $('mSettings')) $('btnCloseSet').onclick(); };
$('swXing').onclick = function () { S.set.xing = !S.set.xing; save(); renderSet(); };
$('vol').oninput = function () { S.set.vol = +this.value; save(); if (curRobot) curRobot.volume = vol(); };
$('btnTest').onclick = function () { toast(insultClip(null, 'insult')); };
$('btnReset').onclick = function () {
  ask('Zerar todo o progresso? Não tem volta.', function () {
  if (LANG !== 'en') { S.by[LANG] = { done: {}, mistakes: {} }; save(); syncProgress(); $('mSettings').classList.remove('on'); renderHome(); toast('Progresso de ' + LN() + ' zerado.'); return; }
  var set = S.set, xp = S.xp, by = S.by, crs = S.course; S = fresh(); S.set = set; S.xp = xp; S.by = by; S.course = crs; save(); syncProgress(); $('mSettings').classList.remove('on'); renderHome(); toast('Progresso zerado. Do zero, igual teu ' + LN() + '.');
  });
};

/* ---------- LEMBRETE DIÁRIO (2.6): notificação nativa no APK (window.AndroidRemind). Web e APK antigo: só explica. ---------- */
var REM = window.AndroidRemind && typeof window.AndroidRemind.setTime === 'function' && typeof window.AndroidRemind.config === 'function' ? window.AndroidRemind : null;
window.__rem = window.__rem || {};
function remCfg() { try { return JSON.parse(REM.config()); } catch (e) { return { on: false, h: 19, m: 0, perm: 'ask' }; } }
function padDay(d) { var p = String(d || '').split('-'); return p.length === 3 ? p[0] + '-' + ('0' + p[1]).slice(-2) + '-' + ('0' + p[2]).slice(-2) : ''; }
function hhmm(h, m) { return ('0' + h).slice(-2) + ':' + ('0' + m).slice(-2); }
function remSync() {
  if (!REM) return;
  try { REM.practiced(padDay(S.lastDay), streakAlive() ? (S.streak || 0) : 0); REM.setName(firstName()); } catch (e) {}
}
function remEnable(done) {
  var c = remCfg();
  if (c.perm === 'granted') { REM.setOn(true); done && done(true); return; }
  window.__rem.perm = function (st) {
    window.__rem.perm = null;
    if (st === 'granted') { REM.setOn(true); done && done(true); }
    else {
      REM.setOn(false); done && done(false);
      ask('O Android bloqueou as notificações do app. Abrir as configurações pra liberar?', function () { try { REM.openSettings(); } catch (e) {} });
    }
  };
  try { REM.requestPermission(); } catch (e) { window.__rem.perm = null; done && done(false); }
}
window.__rem.resume = function () { if (REM && $('mSettings').classList.contains('on')) renderRem(); };
function renderRem() {
  var info = $('remInfo'); if (!info) return;
  if (!REM) {
    $('swRem').style.display = 'none'; $('setRemTimeRow').style.display = 'none'; $('setRemTestRow').style.display = 'none';
    info.textContent = window.AndroidSpeech ? 'Atualize o app pra versão 2.6 pra ligar' : 'Só no app Android (aqui no navegador não tem)';
    return;
  }
  var c = remCfg(), on = c.on && c.perm === 'granted';
  $('swRem').style.display = ''; $('setRemTimeRow').style.display = on ? '' : 'none'; $('setRemTestRow').style.display = '';
  $('swRem').classList.toggle('on', on); $('remTime').value = hhmm(c.h, c.m);
  info.textContent = on ? 'Todo dia às ' + hhmm(c.h, c.m) + ' (se tu não tiver praticado)' : (c.on && c.perm === 'denied' ? 'Notificações bloqueadas no Android' : 'Desligado');
}
function shouldAskRem() { try { return !!(REM && !localStorage.getItem('inm_rem_asked') && !remCfg().on); } catch (e) { return false; } }
function openRemAsk() {
  try { localStorage.setItem('inm_rem_asked', '1'); } catch (e) {}
  var c = remCfg(); $('remAskTxt').querySelector('b').textContent = hhmm(c.h, c.m);
  $('mRem').classList.add('on');
}
$('btnRemYes').onclick = function () { $('mRem').classList.remove('on'); remSync(); remEnable(function (ok) { if (ok) toast(S.set.xing ? 'Combinado. Amanhã eu te cobro, preguiçoso.' : 'Lembrete diário ligado.'); }); };
$('btnRemNo').onclick = function () { $('mRem').classList.remove('on'); toast('Beleza. Dá pra ligar depois no ⚙️.'); };
$('swRem').onclick = function () {
  if (!REM) return;
  var c = remCfg();
  if (c.on && c.perm === 'granted') { REM.setOn(false); renderRem(); return; }
  try { localStorage.setItem('inm_rem_asked', '1'); } catch (e) {}
  remSync(); remEnable(function () { renderRem(); });
};
$('remTime').onchange = function () {
  var p = String(this.value || '').split(':'), h = +p[0], m = +p[1];
  if (!REM || isNaN(h) || isNaN(m)) return;
  REM.setTime(h, m); renderRem(); toast('Lembrete às ' + hhmm(h, m) + '.');
};
$('btnRemTest').onclick = function () {
  if (!REM) return;
  remSync();
  var fire = function () { var ok = false; try { ok = REM.test(); } catch (e) {} toast(ok ? 'Olha a notificação aí em cima 👆' : 'Não consegui mostrar. Confere as notificações do app no Android.'); renderRem(); };
  if (remCfg().perm === 'granted') fire(); else remEnable(function (ok) { renderRem(); if (ok) fire(); });
};

/* 2.7: "Ficar" (destacado, padrão) / "Sair", com o robô falando */
var exitCb = null;
function confirmExit(kind, onLeave) {
  var say;
  if (kind === 'lesson') say = playClip('quitlesson', 'exRobot');
  else if (kind === 'app') say = playClip('exit', 'exRobot');
  else { stopRobot(); say = kind === 'fase' ? (S.set.xing ? 'Vai fugir do mistério, arregão? Tu volta do último checkpoint.' : 'Sair da fase? Tu volta do último checkpoint.') : (S.set.xing ? 'Vai sair da conta, arregão? Teu progresso fica salvo na nuvem.' : 'Sair da conta? Seu progresso fica salvo.'); }
  $('exTitle').textContent = kind === 'lesson' ? 'Sair da lição?' : kind === 'fase' ? 'Sair da fase?' : kind === 'logout' ? 'Sair da conta?' : 'Sair do app?';
  $('exSay').textContent = say || (kind === 'lesson' ? 'Sair da lição? Vai perder o progresso dela.' : 'Vai fugir, é? Tem certeza que quer sair?');
  exitCb = onLeave; mood('exRobot', 'angry'); $('mExit').classList.add('on');
  setTimeout(function () { try { $('exStay').focus(); } catch (e) {} }, 50);
}
$('exStay').onclick = function () { exitCb = null; $('mExit').classList.remove('on'); stopRobot(); };
$('exLeave').onclick = function () { var f = exitCb; exitCb = null; $('mExit').classList.remove('on'); stopRobot(); if (f) f(); };
function ask(text, yes) {
  $('askTxt').textContent = text; $('mAsk').classList.add('on');
  $('askYes').onclick = function () { $('mAsk').classList.remove('on'); yes(); };
  $('askNo').onclick = function () { $('mAsk').classList.remove('on'); };
}
document.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' || !$('lesson').classList.contains('on') || document.activeElement && document.activeElement.id === 'inp') return;
  if ($('sheet').classList.contains('on')) { ev.preventDefault(); $('btnNext').click(); }
  else if (!$('btnCheck').disabled && $('btnCheck').style.display !== 'none') { ev.preventDefault(); $('btnCheck').click(); }
});

/* botão voltar do Android: retorna true se tratou */
window.__back = function () {
  var m = document.querySelector('.modal.on');
  if (m && m.id === 'mLang' && !LANG_READY) return true;
  if (m) { if (m.id === 'mExit') $('exStay').onclick(); else if (m.id === 'mSettings') $('btnCloseSet').onclick(); else if (m.id === 'mWeek') $('btnWkOk').onclick(); else if (m.id === 'mPay') $('btnMpLater').onclick(); else if (m.id === 'mHearts') $('btnGhHome').onclick(); else if (m.id === 'mGift') $('btnGfOk').onclick(); else if (m.id === 'mChatRules') $('btnChatRulesOk').onclick(); else m.classList.remove('on'); return true; }
  if ($('lesson').classList.contains('on')) { $('btnQuit').onclick(); return true; }
  if ($('fase').classList.contains('on')) { $('btnFQuit').onclick(); return true; }
  if ($('faseEnd').classList.contains('on')) { $('btnFeOk').onclick(); return true; }
  if ($('result').classList.contains('on')) { $('btnResOk').onclick(); return true; }
  if ($('chat').classList.contains('on') && DM.view === 'thread') { dmBack(); return true; }
  if ($('liga').classList.contains('on') || $('chat').classList.contains('on') || $('perfil').classList.contains('on') || $('assinar').classList.contains('on')) { goTab('home'); return true; }
  /* tela inicial: APK 2.7+ pergunta antes de fechar (ponte AndroidApp); APK antigo fecha direto como antes */
  if (window.AndroidApp && window.AndroidApp.exit) { confirmExit('app', function () { try { window.AndroidApp.exit(); } catch (e) {} }); return true; }
  return false;
};

/* ================= v2: conta, nuvem, ligas, fala, assinatura ================= */
var CFG = window.INM_CFG, sb = null, ME = null, EMAIL = '', UID = null, STORE = null, ONLINE_OK = false;
var LEAGUES = [['Bronze', '#c47a3a'], ['Prata', '#9aa6b2'], ['Ouro', '#f2b705'], ['Safira', '#2f6fde'], ['Rubi', '#d8264a'], ['Diamante', '#38c6e8']];
var MEDAL = { ouro: ['🏆', 'Ouro'], prata: ['🏆', 'Prata'], bronze: ['🏆', 'Bronze'] };
function shield(l, size) {
  var c = LEAGUES[l] ? LEAGUES[l][1] : '#aaa'; size = size || 36;
  return '<svg class="shield" width="' + size + '" height="' + size + '" viewBox="0 0 40 44"><path d="M20 2 37 8v13c0 10-7 18-17 21C10 39 3 31 3 21V8z" fill="' + c + '" stroke="#2b3440" stroke-width="3"/><path d="M20 9 30 13v8c0 6-4 11-10 13-6-2-10-7-10-13v-8z" fill="#fff" opacity=".35"/></svg>';
}
function lgName(l) { return LEAGUES[l] ? LEAGUES[l][0] : '?'; }
function fmtDate(iso) { var d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
function money(v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); }

/* ---------- cliente supabase ---------- */
try {
  sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'inm-auth' } });
} catch (e) { sb = null; }
function cacheMe() { try { if (ME) localStorage.setItem('inm_me_' + UID, JSON.stringify(ME)); } catch (e) {} }
function errMsg(e) {
  var m = String((e && (e.message || e.error_description || e.msg)) || e || '');
  if (/invalid login credentials/i.test(m)) return 'E-mail ou senha errados. Até nisso tu erra?';
  if (/already registered|already been registered|user_already_exists/i.test(m)) return 'Esse e-mail já tem conta. Vai em “Entrar”.';
  if (/password.*(at least|6)/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/weak/i.test(m)) return 'Senha fraca demais. Inventa uma melhor.';
  if (/email.*(invalid|format)|invalid.*email|validate email/i.test(m)) return 'E-mail inválido. Confere aí.';
  if (/apelido_em_uso|database error saving new user/i.test(m)) return 'Esse apelido já tem dono. Escolhe outro.';
  if (/apelido_invalido/i.test(m)) return 'Apelido inválido: 3 a 20 caracteres, sem espaço.';
  if (/rate limit|for security purposes|too many/i.test(m)) return 'Muitas tentativas. Espera um minutinho.';
  if (/failed to fetch|network|load failed|fetch/i.test(m)) return 'Sem internet. Conecta e tenta de novo.';
  if (/email not confirmed/i.test(m)) return 'E-mail ainda não confirmado.';
  return 'Deu ruim: ' + m;
}
async function rpc(fn, args) { var r = await sb.rpc(fn, args || {}); if (r.error) throw r.error; return r.data; }

/* ---------- tela de login/cadastro ---------- */
var authMode = 'in';
function setAuthMode(m) {
  authMode = m; $('tabIn').classList.toggle('on', m === 'in'); $('tabUp').classList.toggle('on', m === 'up');
  document.querySelectorAll('.upOnly').forEach(function (e) { e.style.display = m === 'up' ? '' : 'none'; });
  $('btnAuth').textContent = m === 'up' ? 'Criar conta' : 'Entrar';
  $('fPass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
  $('authErr').textContent = '';
  $('authSay').textContent = m === 'up' ? 'Cria tua conta pra eu poder te xingar no ranking também.' : 'Sem cadastro, sem xingamento. Bora, seu mula.';
}
$('tabIn').onclick = function () { setAuthMode('in'); };
$('tabUp').onclick = function () { setAuthMode('up'); };
function showAuthForm() { $('authLoading').style.display = 'none'; $('authBox').style.display = 'flex'; show('auth'); setAuthMode(authMode); }
$('btnAuth').onclick = async function () {
  var email = $('fEmail').value.trim().toLowerCase(), pass = $('fPass').value, nick = $('fNick').value.trim(), fname = $('fName').value.trim().replace(/\s+/g, ' '), err = $('authErr');
  err.textContent = '';
  if (!sb) { err.textContent = 'Não consegui carregar o sistema de contas.'; return; }
  if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'E-mail inválido. Confere aí.'; return; }
  if (pass.length < 6) { err.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
  if (authMode === 'up' && !/^[A-Za-zÀ-ÿ' -]{2,30}$/.test(fname)) { err.textContent = 'Põe teu primeiro nome (só letras), pro robô te xingar pelo nome.'; return; }
  if (authMode === 'up' && !/^[A-Za-zÀ-ÿ0-9_.-]{3,20}$/.test(nick)) { err.textContent = 'Apelido: 3 a 20 caracteres, sem espaço (letras, números, . - _).'; return; }
  var b = $('btnAuth'); b.disabled = true; b.textContent = 'Aguenta aí…';
  try {
    var r;
    if (authMode === 'up') {
      var free = await rpc('apelido_disponivel', { nome: nick });
      if (!free) throw { message: 'apelido_em_uso' };
      r = await sb.auth.signUp({ email: email, password: pass, options: { data: { apelido: nick, first_name: fname.split(' ')[0] } } });
      if (r.error) throw r.error;
      if (!r.data.session) { r = await sb.auth.signInWithPassword({ email: email, password: pass }); if (r.error) throw r.error; }
    } else {
      r = await sb.auth.signInWithPassword({ email: email, password: pass });
      if (r.error) throw r.error;
    }
    $('fPass').value = '';
    await onLogin(r.data.session.user, true);
  } catch (e) { err.textContent = errMsg(e); mood('authRobot', 'angry'); }
  b.disabled = false; b.textContent = authMode === 'up' ? 'Criar conta' : 'Entrar';
};
$('fPass').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('btnAuth').click(); } });

/* exclusão da conta pelo próprio aluno (exigência do Google Play). Apaga login, progresso, ligas, pontos, vidas e assinatura. */
function deleteMyAccount() {
  ask('Excluir tua conta DE VEZ? Some login, progresso, XP, troféus, pontos e assinatura. Não dá pra desfazer.', function () {
    setTimeout(function () { ask('Certeza mesmo? Última chance.', async function () {
      try { if (ME && ME.avatar_url) await sb.storage.from('avatars').remove([UID + '.jpg']); } catch (e) {}  /* 2.7: apaga a foto do Storage junto */
      try { await rpc('delete_my_account', { p_confirm: 'EXCLUIR' }); } catch (e) { toast('Não deu pra excluir agora (precisa de internet). Tenta de novo.'); return; }
      try { localStorage.removeItem(KEY); localStorage.removeItem('inm_store'); } catch (e) {}
      toast('Conta excluída. Valeu por ter estudado.'); logout();
    }); }, 300);
  });
}
async function logout() {
  stopRobot(); try { await sb.auth.signOut(); } catch (e) {}
  try { localStorage.removeItem('inm_last_uid'); } catch (e) {}
  dmStopAll(); ME = null; UID = null; S = fresh(); KEY = 'inm_v1_x';
  showAuthForm(); setAuthMode('in');
}

/* ---------- login / sincronização ---------- */
function dayNum(s) { if (!s) return 0; var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }
function mergeProg(dst, src) {
  if (!src) return;
  Object.keys(src.done || {}).forEach(function (k) { dst.done[k] = true; });
  if (src.mistakes && !Object.keys(dst.mistakes).length) dst.mistakes = src.mistakes;
  dst.fases = dst.fases || {}; dst.badges = dst.badges || {}; dst.faseCk = dst.faseCk || {};
  Object.keys(src.fases || {}).forEach(function (k) { dst.fases[k] = true; });
  Object.keys(src.badges || {}).forEach(function (k) { var a = dst.badges[k], b = src.badges[k]; if (!a || (b && b.p && !a.p)) dst.badges[k] = b; });
  Object.keys(src.faseCk || {}).forEach(function (k) { if (dst.faseCk[k] == null && !dst.fases[k]) dst.faseCk[k] = src.faseCk[k]; });
  if (dayNum(src.lastDay) > dayNum(dst.lastDay) || (src.lastDay === dst.lastDay && (src.streak || 0) > dst.streak)) { dst.lastDay = src.lastDay; dst.streak = src.streak || 0; }
  if (src.daily && src.daily.day === today() && (!dst.daily || dst.daily.day !== today() || src.daily.xp > dst.daily.xp)) dst.daily = src.daily;
  dst.by = dst.by || {};
  Object.keys(src.by || {}).forEach(function (lg) {
    var a = dst.by[lg] || (dst.by[lg] = { done: {}, mistakes: {} }), b = src.by[lg] || {};
    a.done = a.done || {}; a.mistakes = a.mistakes || {};
    Object.keys(b.done || {}).forEach(function (k) { a.done[k] = true; });
    if (b.mistakes && !Object.keys(a.mistakes).length) a.mistakes = b.mistakes;
  });
  if (!dst.course && src.course) dst.course = src.course;
}
async function onLogin(user, interactive) {
  UID = user.id; EMAIL = user.email || '';
  try { localStorage.setItem('inm_last_uid', UID); } catch (e) {}
  loadState(UID);
  try { ME = JSON.parse(localStorage.getItem('inm_me_' + UID)); } catch (e) { ME = null; }
  try {
    var me = await rpc('get_me');
    if (!me) throw { message: 'sem perfil' };
    ME = me; ONLINE_OK = true; cacheMe(); if (me.lives) applyLives(me.lives);
    mergeProg(S, me.progress);
    // primeira entrada: traz o progresso da v1 (localStorage) pra conta
    var v1 = null; try { v1 = JSON.parse(localStorage.getItem(V1KEY)); } catch (e) {}
    if (v1 && !localStorage.getItem('inm_v1_migrated')) {
      mergeProg(S, v1);
      if (!me.v1_claimed && v1.xp > 0) { try { var got = await rpc('claim_v1_xp', { amount: v1.xp }); ME.xp_total += got; } catch (e) {} }
      if (v1.set) S.set.xing = v1.set.xing !== false;
      localStorage.setItem('inm_v1_migrated', UID);
    }
    S.xp = ME.xp_total + (S.pendXp || 0);
    loadExtra();
    save(); syncProgress(); flushXp(); flushLives(); loadStore();
  } catch (e) {
    if (!ME) { if (interactive) throw e; showAuthForm(); $('authErr').textContent = errMsg(e); return; }
    toast('Sem internet: usando o progresso salvo no aparelho.');
  }
  enterApp(interactive);
  dmStart();
}
var syncT = null;
function syncCourse() { if (sb && UID) sb.from('profiles').update({ course: LANG }).eq('id', UID).then(function () {}, function () {}); }
async function loadExtra() {  /* foto (coluna avatar_url, 2.7) — fora do get_me pra não mexer nele */
  try { var r = await sb.from('profiles').select('avatar_url,course').eq('id', UID).single(); if (r && r.data && ME) { ME.avatar_url = r.data.avatar_url || null; cacheMe(); } } catch (e) {}
}
function syncProgress() {
  remSync();
  if (!sb || !UID) return;
  clearTimeout(syncT);
  syncT = setTimeout(function () {
    var prog = { done: S.done, mistakes: S.mistakes, lastDay: S.lastDay, streak: S.streak, daily: S.daily, fases: S.fases || {}, badges: S.badges || {}, faseCk: S.faseCk || {}, by: S.by || {}, course: S.course || '' };
    sb.from('profiles').update({ progress: prog, streak: streakAlive() ? S.streak : 0 }).eq('id', UID).then(function () {}, function () {});
  }, 400);
}
var flushing = false;
async function flushXp() {
  if (flushing || !sb || !UID || !(S.pendXp > 0)) return;
  flushing = true;
  try {
    while (S.pendXp > 0) {
      var chunk = Math.min(60, S.pendXp);
      var r = await rpc('add_xp', { amount: chunk });
      S.pendXp -= chunk; // o que passou do teto diário é descartado
      if (ME) { ME.xp_total = r.xp_total; cacheMe(); }
      S.xp = r.xp_total + S.pendXp; save();
      if (r.added < chunk && r.cap_left === 0) { S.pendXp = 0; S.xp = r.xp_total; save(); break; }
    }
  } catch (e) { /* offline: tenta depois */ }
  flushing = false;
  if ($('home').classList.contains('on')) $('hXp').textContent = S.xp;
}
window.addEventListener('online', function () { flushXp(); flushLives(); syncProgress(); });

function enterApp(interactive) {
  $('authLoading').style.display = 'none';
  /* curso: quem já estudava inglês continua no inglês; aluno novo escolhe o idioma */
  if (!S.course && Object.keys(S.done || {}).length) { S.course = 'en'; save(); }
  setCourse(S.course || 'en', false);
  if (!S.course) { setTimeout(function () { openLangPick(true); }, interactive ? 2700 : 300); }
  else if (!roboKind()) { /* 2027-01-02: todo aluno (novo ou antigo) que ainda não escolheu o robô vê a escolha ao abrir */ setTimeout(function () { openRoboPick(true); }, interactive ? 2700 : 300); }
  show('home'); renderHome(); scrollToCurrent();
  if (interactive) { mood('homeRobot', 'smug'); $('homeSay').textContent = playClip('welcome', 'homeRobot'); }
  setTimeout(postLoginModals, interactive ? 2600 : 400);
}
function postLoginModals() {
  if (!ME) return;
  if (ME.last_result) { openWeek(ME.last_result); return; }
  checkExpiry(true);
}

/* ---------- assinatura ---------- */
function trialDaysLeft() { if (!subActive() || ME.sub.plan !== 'teste') return 0; return Math.max(1, Math.ceil((new Date(ME.sub.expires_at).getTime() - Date.now()) / 864e5)); }
function subActive() {
  if (!ME || !ME.sub) return false;
  return !!ME.sub.active && (!ME.sub.expires_at || new Date(ME.sub.expires_at).getTime() > Date.now());
}
var payShown = false;
function checkExpiry(onOpen) {
  if (!ME || !ME.sub) return;
  var wasActive = !!ME.sub.active, nowActive = subActive();
  if (wasActive && !nowActive) { ME.sub.active = false; cacheMe(); if ($('home').classList.contains('on')) renderHome(); }
  var seenK = 'inm_paygone_' + UID;
  if (nowActive) { try { localStorage.removeItem(seenK); } catch (e) {} return; }
  if (ME.sub.had && (onOpen ? !payShown && !localStorage.getItem(seenK) : wasActive)) { try { localStorage.setItem(seenK, '1'); } catch (e) {} openPay(); }
}
function openPay() {
  payShown = true; $('mPay').classList.add('on'); mood('mpRobot', 'angry');
  var trial = ME && ME.sub && ME.sub.last_plan === 'teste';
  $('mpTitle').textContent = trial ? 'Teu teste acabou!' : 'Tua assinatura venceu!';
  $('mpSay').textContent = playClip(trial ? 'trialend' : 'pay', 'mpRobot');
  $('mpInfo').textContent = 'Tu continua estudando de graça, agora com ' + MAXH + ' vidas (cada erro gasta 1) e anúncio pra recarregar. Assinando: vidas infinitas e sem anúncios.';
  $('btnMpPay').textContent = trial ? '💎 Assinar agora' : '💎 Renovar agora';
  $('btnMpPay').style.display = PLAY ? 'none' : '';
  if (PLAY) $('mpInfo').textContent = 'Tu continua estudando de graça, com ' + MAXH + ' vidas (cada erro gasta 1) e anúncio pra recarregar.';
  if (!S.set.xing) $('mpSay').textContent = 'Seu plano expirou. Você voltou para o modo grátis com vidas.';
}
$('btnMpPay').onclick = function () { $('mPay').classList.remove('on'); stopRobot(); openPaywall(false); };
$('btnMpLater').onclick = function () { $('mPay').classList.remove('on'); stopRobot(); };
async function loadStore() { try { STORE = await rpc('get_store'); localStorage.setItem('inm_store', JSON.stringify(STORE)); } catch (e) { try { STORE = JSON.parse(localStorage.getItem('inm_store')); } catch (x) {} } return STORE; }
async function refreshMe() {
  var was = subActive(), av = ME ? ME.avatar_url : undefined;
  try { var me = await rpc('get_me'); if (me) { ME = me; if (me.avatar_url === undefined && av !== undefined) ME.avatar_url = av; cacheMe(); } } catch (e) {}
  if (ME && ME.lives) applyLives(ME.lives);
  if (was && !subActive()) { if ($('home').classList.contains('on')) renderHome(); if (!$('lesson').classList.contains('on')) openPay(); }
}
var selPlan = null;
async function openPaywall(insult) {
  if (PLAY) { toast(S.set.xing ? 'Sem vida? Espera o relógio ou vê um anúncio, apressado.' : 'Espere as vidas voltarem ou assista a um anúncio.'); return; }
  show('assinar'); $('pixBox').classList.remove('on');
  mood('payRobot', insult ? 'angry' : null);
  $('paySay').textContent = insult ? playClip('paywall', 'payRobot') : (S.set.xing ? 'Cansou de perder vida? Abre a carteira, pão-duro: vidas infinitas e zero anúncio.' : 'Premium: vidas infinitas e sem anúncios. Pague via Pix.');
  if (!S.set.xing && insult) $('paySay').textContent = 'Premium: vidas infinitas e sem anúncios.';
  renderPlans();
  await Promise.all([loadStore(), refreshMe()]);
  renderPlans();
}
function renderPlans() {
  var st = $('subStatus');
  st.innerHTML = trialDaysLeft() ? '<div class="subok">🎁 Teste: ' + trialDaysLeft() + ' dia(s) de vidas infinitas, até <b>' + fmtDate(ME.sub.expires_at) + '</b>. Assinando agora, o plano começa quando o teste acabar.</div>' : subActive() ? '<div class="subok">✅ Premium' + (ME.sub.plan ? ' (' + esc(ME.sub.plan) + ')' : '') + ' até <b>' + fmtDate(ME.sub.expires_at) + '</b>: vidas infinitas, sem anúncios. Pode renovar antes: o tempo soma.</div>' : '<div class="subok" style="background:#fff4dc;border-color:#f6d58b;color:#8a5a00">❤️ Tu tá no modo grátis: ' + MAXH + ' vidas, cada erro gasta 1. Zerou: espera ou vê um anúncio. <b>Premium = vidas infinitas e sem anúncios.</b></div>';
  if (!STORE) { $('plans').innerHTML = '<div class="muted">Carregando planos… (precisa de internet)</div>'; return; }
  $('plans').innerHTML = STORE.plans.map(function (p) {
    var pm = p.price > 0 && p.months > 1 ? '<small>' + money(p.price / p.months) + '/mês</small>' : '';
    return '<button class="plan' + (selPlan === p.id ? ' sel' : '') + '" data-id="' + esc(p.id) + '"><div><b>' + esc(p.name) + '</b><small>' + p.months + (p.months > 1 ? ' meses' : ' mês') + ' · vidas ∞ · sem anúncios</small></div><div class="pr">' + (p.price > 0 ? money(p.price) : 'a definir') + '<br>' + pm + '</div></button>';
  }).join('');
  $('plans').querySelectorAll('.plan').forEach(function (b) { b.onclick = function () { selPlan = b.dataset.id; renderPlans(); renderPix(); setTimeout(function () { $('pixBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); }; });
  if (selPlan) renderPix();
}
/* Pix estático (BR Code EMV) */
function emv(id, v) { v = String(v); return id + (v.length < 10 ? '0' : '') + v.length + v; }
function crc16(s) { var c = 0xFFFF; for (var i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (var j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return ('000' + c.toString(16).toUpperCase()).slice(-4); }
function pixAscii(s, n) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, n); }
function pixPayload(key, name, city, amount, txid) {
  var p = emv('00', '01') + emv('01', '11') + emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', key.trim())) + emv('52', '0000') + emv('53', '986') +
    (amount > 0 ? emv('54', Number(amount).toFixed(2)) : '') + emv('58', 'BR') + emv('59', pixAscii(name, 25) || 'RECEBEDOR') + emv('60', pixAscii(city, 15) || 'MANAUS') +
    emv('62', emv('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')) + '6304';
  return p + crc16(p);
}
function renderPix() {
  var box = $('pixBox'), p = STORE && STORE.plans.filter(function (x) { return x.id === selPlan; })[0];
  if (!p) return;
  box.classList.add('on');
  if (!STORE.pix_key) { box.innerHTML = '<b>Pagamento ainda não configurado.</b><p class="muted">O dono do app ainda não cadastrou a chave Pix. Tenta mais tarde.</p>'; return; }
  var nick = ME ? ME.apelido : '';
  var code = pixPayload(STORE.pix_key, STORE.pix_name, STORE.pix_city, p.price, 'INM' + p.id.slice(0, 3).toUpperCase());
  var qr = qrcode(0, 'M'); qr.addData(code); qr.make();
  var msg = 'Oi! Paguei o plano ' + p.name + (p.price > 0 ? ' (' + money(p.price) + ')' : '') + ' do Idiomas na Marra. Meu apelido: ' + nick + '. Segue o comprovante.';
  var wa = STORE.whatsapp ? 'https://wa.me/' + STORE.whatsapp.replace(/\D/g, '') + '?text=' + encodeURIComponent(msg) : '';
  box.innerHTML = '<div class="kind">Pague com Pix · ' + esc(p.name) + (p.price > 0 ? ' · ' + money(p.price) : '') + '</div>' +
    '<div class="qr">' + qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) + '</div>' +
    '<div class="muted">Chave Pix' + (STORE.pix_name ? ' · ' + esc(STORE.pix_name) : '') + '</div>' +
    '<div class="copyrow"><code id="pixKey">' + esc(STORE.pix_key) + '</code><button class="btn sec" data-copy="pixKey">Copiar</button></div>' +
    '<div class="muted">Pix copia e cola</div>' +
    '<div class="copyrow"><code id="pixCode">' + esc(code) + '</code><button class="btn sec" data-copy="pixCode">Copiar</button></div>' +
    (p.price > 0 ? '' : '<p class="muted">Preço ainda não definido: combine o valor pelo WhatsApp.</p>') +
    '<ol class="muted" style="padding-left:18px;line-height:1.5"><li>Pague o Pix no app do teu banco.</li><li>Mande o comprovante' + (wa ? ' no WhatsApp' : '') + ' com teu apelido (<b>' + esc(nick) + '</b>).</li><li>Assim que confirmarem, as vidas infinitas liberam sozinhas (sem anúncios).</li></ol>' +
    (wa ? '<a class="btn wa" style="display:block;text-align:center;text-decoration:none;margin-top:8px" href="' + esc(wa) + '" target="_blank" rel="noopener" id="btnWa">📲 Enviar comprovante no WhatsApp</a>' : '') +
    '<button class="btn sec" id="btnCheckSub" style="width:100%;margin-top:12px">🔄 Já paguei, verificar</button>';
  box.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { copyText($(b.dataset.copy).textContent); }; });
  $('btnCheckSub').onclick = async function () { await refreshMe(); if (subActive()) { toast('Assinatura ativa! Bora estudar.'); renderPlans(); } else toast(S.set.xing ? 'Ainda não caiu, seu apressado. Espera confirmarem.' : 'Ainda não confirmado.'); };
}
function copyText(t) {
  var done = function () { toast('Copiado!'); };
  if (window.AndroidSpeech && window.AndroidSpeech.copy) { window.AndroidSpeech.copy(t); done(); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { fallback(); }); else fallback();
  function fallback() { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
}
$('btnAssBack').onclick = function () { goTab('home'); };

/* ---------- navegação ---------- */
function goTab(t) {
  stopRobot();
  if (t === 'home') { show('home'); renderHome(); return; }
  if (t === 'liga') { show('liga'); renderLiga(); return; }
  if (t === 'perfil') { show('perfil'); renderPerfil(); return; }
  if (t === 'chat') { openChat(); return; }
}
document.querySelectorAll('#nav button').forEach(function (b) { b.onclick = function () { goTab(b.dataset.go); }; });

/* ---------- liga ---------- */
var LG = null, cdTimer = null, clockSkew = 0;
async function renderLiga() {
  var body = $('ligaBody');
  if (!LG) body.innerHTML = '<div class="loading">Carregando…</div>';
  try { await flushXp(); LG = await rpc('get_league'); clockSkew = new Date(LG.now).getTime() - Date.now(); localStorage.setItem('inm_lg_' + UID, JSON.stringify(LG)); }
  catch (e) { try { LG = JSON.parse(localStorage.getItem('inm_lg_' + UID)); } catch (x) {} if (!LG) { body.innerHTML = '<div class="card2">Sem internet. A liga precisa de conexão.</div>'; return; } }
  var lg = LG.league || 0, rows = LG.rows || [], n = rows.length;
  var h = '<div class="card2"><div class="lgbar">' + LEAGUES.map(function (L, i) { return '<div class="lgi' + (i === lg ? ' on' : '') + '">' + shield(i, i === lg ? 34 : 26) + L[0] + '</div>'; }).join('') + '</div>' +
    '<div class="lghead">' + shield(lg, 52) + '<div><b>Liga ' + lgName(lg) + '</b><span class="cd" id="ligaCd2"></span></div></div>' +
    '<p class="muted" style="margin:10px 0 0">Top 3 ganham troféu e sobem de liga. Os 3 últimos ' + (lg > 0 ? 'caem pra ' + lgName(lg - 1) : 'levam esculacho (no Bronze não dá pra cair)') + '. Semana vai de segunda a domingo (horário de Manaus).</p></div>' + pontosCard();
  if (!n) {
    h += '<div class="card2" style="text-align:center"><div class="rb" id="lgRobot" style="width:120px;margin:0 auto"></div><b>Tu ainda não tá na liga desta semana.</b><p class="muted">Faz uma lição pra entrar num grupo e começar a disputa.</p><button class="btn" id="btnLgGo" style="width:100%">Fazer uma lição</button></div>';
  } else {
    h += '<div>';
    rows.forEach(function (r, i) {
      var up = r.pos <= 3, down = n >= 7 && r.pos > n - 3;
      if (i === 0) h += '<div class="zone up">⬆ Zona de promoção' + (lg === 5 ? ' (troféu)' : '') + '</div>';
      if (down && rows[i - 1] && !(rows[i - 1].pos > n - 3)) h += '<div class="zone down">⬇ Zona de rebaixamento</div>';
      var medal = r.pos === 1 ? '🥇' : r.pos === 2 ? '🥈' : r.pos === 3 ? '🥉' : r.pos;
      var av = r.bot ? '<span class="lav bot">🤖</span>' : '<span class="lav' + (r.avatar && !r.me && r.uid ? ' rep" data-uid="' + esc(r.uid) + '" data-nm="' + esc(r.name) : '') + '">' + avaInner(r.avatar, r.name) + '</span>';
      var tap = !r.bot && !r.me && r.uid;
      h += '<div class="rk' + (up ? ' up' : down ? ' down' : '') + (r.me ? ' me' : '') + (r.bot ? ' bot' : '') + (tap ? ' tap" data-dm="' + esc(r.uid) + '" data-nm="' + esc(r.name) + '" data-av="' + esc(r.avatar || '') : '') + '"><span class="ps">' + medal + '</span>' + av + '<span class="nm">' + esc(r.name) + (r.me ? ' (tu)' : '') + '</span><span class="xp">' + r.xp + ' XP</span>' + (tap ? '<span class="rkdm">💬</span>' : '') + '</div>';
      if (up && r.pos === 3 && n > 6) h += '<div style="border-top:2px dashed var(--line);margin:8px 0"></div>';
    });
    h += '</div><p class="muted" style="text-align:center">🤖 = robô rival (completa o grupo quando tem pouca gente). Robôs não ganham troféu.<br>Toca num aluno pra mandar mensagem no privado 💬. Foto imprópria? Toca na foto pra denunciar.</p>';
  }
  body.innerHTML = h;
  body.querySelectorAll('.lav.rep').forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); reportPhoto(b.dataset.uid, b.dataset.nm); }; });
  body.querySelectorAll('.rk.tap').forEach(function (b) { b.onclick = function () { openChat(b.dataset.dm, { uid: b.dataset.dm, name: b.dataset.nm, avatar: b.dataset.av || null }); }; });
  if ($('lgRobot')) { $('lgRobot').innerHTML = ROBOT_SVG; $('btnLgGo').onclick = function () { goTab('home'); $('btnGo').click(); }; }
  tickCd(); clearInterval(cdTimer); cdTimer = setInterval(tickCd, 1000);
}
function tickCd() {
  if (!LG || !$('liga').classList.contains('on')) { clearInterval(cdTimer); return; }
  var ms = new Date(LG.ends_at).getTime() - (Date.now() + clockSkew);
  if (ms <= 0) { $('ligaCd').textContent = 'encerrando…'; if ($('ligaCd2')) $('ligaCd2').textContent = ' · semana encerrada'; return; }
  var d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / 6e4), ss = Math.floor(ms % 6e4 / 1e3);
  var t = (d ? d + 'd ' : '') + hh + 'h ' + ('0' + mm).slice(-2) + 'm ' + ('0' + ss).slice(-2) + 's';
  $('ligaCd').textContent = '⏳ ' + t; if ($('ligaCd2')) $('ligaCd2').textContent = ' · termina em ' + t;
}

/* ---------- perfil ---------- */
function renderPerfil() {
  var m = ME || { apelido: '?', league: 0, trophies: [] }, tr = (m.trophies || []).slice().reverse();
  var sub = trialDaysLeft() ? '🎁 Teste (vidas ∞) até ' + fmtDate(m.sub.expires_at) + ' (' + trialDaysLeft() + ' dia(s))' : subActive() ? '💎 Premium até ' + fmtDate(m.sub.expires_at) + ' · vidas ∞' : '❤️ Grátis com ' + MAXH + ' vidas';
  var h = '<div class="card2"><div class="prof"><button class="ava avbtn" id="btnAva" aria-label="Trocar foto">' + avaInner(m.avatar_url, m.first_name || m.apelido) + '<span class="avcam">📷</span></button><div style="min-width:0"><b style="font-size:21px">' + esc(m.apelido) + '</b>' + (m.first_name ? '<div>' + esc(m.first_name) + '</div>' : '') + '<div class="muted">' + esc(EMAIL) + '</div><div style="margin-top:4px">' + shield(m.league, 22) + ' Liga ' + lgName(m.league) + '</div></div></div>' +
    '<div class="stats3"><div><b>⚡' + S.xp + '</b>XP total</div><div><b>🔥' + (streakAlive() ? S.streak : 0) + '</b>Sequência</div><div><b>🏆' + tr.length + '</b>Troféus</div></div></div>';
  h += pontosCard() + renderBadges();
  h += '<div class="card2"><div style="display:flex;align-items:center;gap:10px"><span style="flex:1">' + sub + '</span><button class="btn' + (subActive() ? ' sec' : ' ok') + '" id="btnPfSub"' + (PLAY ? ' hidden' : '') + ' style="flex:none;padding:9px 14px;font-size:13px">' + (subActive() && !trialDaysLeft() ? 'Renovar' : 'Assinar') + '</button></div></div>';
  h += '<div class="card2"><div class="kind" style="margin-bottom:10px">🏆 Troféus</div>' + (tr.length ? '<div class="tcase">' + tr.map(function (t) {
    var w = String(t.w).split('-'); return '<div class="tro ' + esc(t.m) + '"><i>' + (t.m === 'ouro' ? '🏆' : t.m === 'prata' ? '🥈' : '🥉') + '</i><b>' + t.p + 'º lugar</b><br>' + lgName(t.l) + '<br>sem. ' + w[2] + '/' + w[1] + '</div>';
  }).join('') + '</div>' : '<p class="muted">Nenhum troféu ainda. Tá esperando o quê, seu mula? Termina a semana no top 3.</p>') + '</div>';
  if (m.is_admin && /^https?:/.test(location.protocol)) h += '<a class="btn sec" href="admin.html" style="display:block;text-align:center;text-decoration:none;margin-bottom:12px">🛠️ Painel admin</a>';
  h += '<button class="btn bad" id="btnPfOut" style="width:100%">Sair da conta</button>';
  if (!m.is_admin) h += '<button class="btn sec" id="btnPfDel" style="width:100%;margin-top:10px;font-size:13px">🗑️ Excluir minha conta</button>';
  $('perfilBody').innerHTML = h;
  $('btnPfSub').onclick = function () { openPaywall(false); };
  $('btnAva').onclick = openPhoto;
  $('btnPfOut').onclick = function () { $('btnLogout').onclick(); };
  if ($('btnPfDel')) $('btnPfDel').onclick = deleteMyAccount;
  refreshMe().then(function () { if ($('perfil').classList.contains('on') && ME && (ME.trophies || []).length !== tr.length) renderPerfil(); });
}

/* ---------- resultado da semana ---------- */
function openWeek(r) {
  var promo = r.kind === 'promo', demote = r.kind === 'demote', medal = r.medal;
  $('wkIcon').textContent = medal ? (medal === 'ouro' ? '🏆' : medal === 'prata' ? '🥈' : '🥉') : demote ? '📉' : r.kind === 'bottom' ? '💩' : '😐';
  $('wkTitle').textContent = promo ? 'Subiu pra liga ' + lgName(r.to) + '!' : demote ? 'Rebaixado pra liga ' + lgName(r.to) + '!' : medal ? 'Troféu na liga ' + lgName(r.from) + '!' : 'Ficou na liga ' + lgName(r.to);
  $('wkTxt').textContent = 'Semana passada: ' + r.pos + 'º de ' + r.n + ' com ' + r.xp + ' XP' + (medal ? ' · troféu de ' + MEDAL[medal][1] : '') + '.';
  var cat = medal || promo ? 'trophy' : demote ? 'demote' : r.kind === 'bottom' ? 'bottom' : 'stay';
  var wp = $('wkPts');
  if (r.pontos > 0) { cat = 'pontos'; wp.style.display = ''; wp.innerHTML = '<span class="coin spin">🪙</span><b>+' + r.pontos + ' pontos da liga!</b><small>Saldo: ' + (r.saldo != null ? r.saldo : '') + '/' + (r.meta || 100) + ' → 1 mês grátis</small>'; }
  else wp.style.display = 'none';
  WK_LAST = r;
  mood('wkRobot', cat === 'trophy' || cat === 'pontos' ? 'smug' : cat === 'stay' ? null : 'angry');
  $('mWeek').classList.add('on');
  $('wkSay').textContent = playClip(cat, 'wkRobot');
}
var WK_LAST = null;
function openGift(r) {
  $('mGift').classList.add('on'); mood('gfRobot', 'smug');
  var m = r.meses || 1;
  $('gfTitle').textContent = m > 1 ? m + ' meses grátis!' : '1 mês grátis!';
  $('gfTxt').textContent = 'Tu juntou ' + (r.meta || 100) * m + ' pontos da liga. Acesso liberado até ' + (r.free_until ? fmtDate(r.free_until) : '—') + '. Sobraram ' + (r.saldo || 0) + ' pontos.';
  $('gfSay').textContent = playClip('mesgratis', 'gfRobot');
  var cf = $('gfConf'); cf.innerHTML = ''; for (var i = 0; i < 24; i++) { var s = document.createElement('i'); s.textContent = pick(['🎁', '🪙', '✨', '🎉']); s.style.left = rnd(100) + '%'; s.style.animationDelay = (Math.random()).toFixed(2) + 's'; cf.appendChild(s); }
}
$('btnGfOk').onclick = function () { $('mGift').classList.remove('on'); stopRobot(); renderHome(); setTimeout(function () { checkExpiry(true); }, 300); };
$('btnWkOk').onclick = function () {
  $('mWeek').classList.remove('on'); stopRobot();
  if (ME) { ME.last_result = null; cacheMe(); }
  if (sb) rpc('ack_result').catch(function () {});
  if (WK_LAST && WK_LAST.meses > 0) { var g = WK_LAST; WK_LAST = null; refreshMe().then(function () { openGift(g); }); return; }
  renderHome(); setTimeout(function () { checkExpiry(true); }, 300);
};

/* ---------- fala (Web Speech API no navegador; ponte Android no APK) ---------- */
var SR = (function () {
  var rec = null, cb = null, listening = false;
  window.__sr = {
    partial: function (t) { if (cb && cb.partial) cb.partial(t); },
    final: function (arr) { listening = false; var c = cb; cb = null; if (c) c.final(typeof arr === 'string' ? JSON.parse(arr) : arr); },
    error: function (code) { listening = false; var c = cb; cb = null; if (c) c.error(String(code)); },
    state: function (s) { if (cb && cb.state) cb.state(s); }
  };
  function native() { return window.AndroidSpeech && window.AndroidSpeech.available && window.AndroidSpeech.available(); }
  function webSR() { return window.SpeechRecognition || window.webkitSpeechRecognition; }
  return {
    supported: function () { return !!(native() || webSR()); },
    listening: function () { return listening; },
    start: function (c) {
      cb = c; listening = true;
      var asr = (CMETA[LANG] || {}).asr || 'en-US';
      if (native()) { window.AndroidSpeech.start(asr); return; }
      var R = webSR(); rec = new R(); rec.lang = asr; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = false;
      var got = null;
      rec.onresult = function (ev) {
        var res = ev.results[ev.results.length - 1];
        if (res.isFinal) { got = []; for (var i = 0; i < res.length; i++) got.push(res[i].transcript); }
        else window.__sr.partial(res[0].transcript);
      };
      rec.onerror = function (ev) { window.__sr.error(ev.error || 'erro'); };
      rec.onend = function () { if (got) window.__sr.final(got); else if (listening) window.__sr.error('no-speech'); };
      try { rec.start(); } catch (e) { window.__sr.error('start'); }
    },
    stop: function () { if (native()) { try { window.AndroidSpeech.stop(); } catch (e) {} } else if (rec) { try { rec.stop(); } catch (e) {} } },
    abort: function () { cb = null; listening = false; if (native()) { try { window.AndroidSpeech.cancel(); } catch (e) {} } else if (rec) { try { rec.abort(); } catch (e) {} } }
  };
})();
function speakOn() { return SR.supported() && S.set.speak !== false && Date.now() > (S.noSpeak || 0) && !((S.spOff || {})[LANG] > Date.now()); }
function stopListening() { if (SR.listening()) SR.abort(); }
var NUMW = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve', 20: 'twenty', 30: 'thirty', 100: 'one hundred' };
var SOUND = [['two', 'to', 'too'], ['four', 'for'], ['one', 'won'], ['eight', 'ate'], ['hi', 'high', 'hey'], ['bye', 'by', 'buy'], ['son', 'sun'], ['right', 'write'], ['night', 'knight'], ['i', 'eye'], ['okay', 'ok'], ['grey', 'gray'], ['mom', 'mum'], ['color', 'colour'], ['whats', 'what is'], ['red', 'read'], ['meat', 'meet'], ['week', 'weak'], ['beer', 'bear'], ['their', 'there']];
var NUMS = { en: NUMW,
  es: { 1: 'uno', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho', 9: 'nueve', 10: 'diez', 20: 'veinte', 30: 'treinta', 100: 'cien' },
  fr: { 1: 'un', 2: 'deux', 3: 'trois', 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept', 8: 'huit', 9: 'neuf', 10: 'dix', 20: 'vingt', 30: 'trente', 100: 'cent' },
  ru: { 1: 'один', 2: 'два', 3: 'три', 4: 'четыре', 5: 'пять', 6: 'шесть', 7: 'семь', 8: 'восемь', 9: 'девять', 10: 'десять', 20: 'двадцать', 30: 'тридцать', 100: 'сто' },
  ja: { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十', 20: '二十', 30: '三十', 100: '百' },
  zh: { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十', 20: '二十', 30: '三十', 100: '一百' } };
function spWords(s) {
  var nw = NUMS[LANG] || NUMW;
  s = String(s).replace(/\d+/g, function (d) { return nw[+d] || d; });
  if (CJK()) return norm(s, LANG).split('');   /* japonês/chinês: compara caractere a caractere */
  return norm(s, LANG).split(' ').filter(Boolean);
}
function sameW(a, b) {
  if (a === b) return true;
  if (LANG !== 'en') return a.length >= 5 && b.length >= 5 && lev(a, b) <= 1;
  for (var i = 0; i < SOUND.length; i++) if (SOUND[i].indexOf(a) >= 0 && SOUND[i].indexOf(b) >= 0) return true;
  return a.length >= 5 && b.length >= 5 && lev(a, b) <= 1;
}
/* alinha palavras ouvidas x alvo; retorna erros e marcação */
function alignW(heard, target) {
  var m = heard.length, n = target.length, d = [], i, j;
  for (i = 0; i <= m; i++) { d[i] = []; for (j = 0; j <= n; j++) d[i][j] = i === 0 ? j : j === 0 ? i : 0; }
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (sameW(heard[i - 1], target[j - 1]) ? 0 : 1));
  var marks = []; i = m; j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (sameW(heard[i - 1], target[j - 1]) ? 0 : 1)) { marks.unshift([heard[i - 1], sameW(heard[i - 1], target[j - 1]) ? 'ok' : 'no']); i--; j--; }
    else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { marks.unshift([heard[i - 1], 'no']); i--; }
    else { marks.unshift([target[j - 1], 'miss']); j--; }
  }
  return { err: d[m][n], marks: marks };
}
function speakJudge(alts, targets) {
  var best = null;
  alts.forEach(function (a, ai) {
    var hw = spWords(a);
    targets.forEach(function (t) {
      var tw = spWords(t), r = alignW(hw, tw); r.tol = Math.floor(tw.length / (CJK() ? 3 : 4)); r.heard = a; r.ai = ai;
      if (!best || r.err - r.tol < best.err - best.tol || (r.err - r.tol === best.err - best.tol && ai < best.ai)) best = r;
    });
  });
  best.ok = best.err <= best.tol;
  best.html = best.marks.map(function (x) { return '<span class="hw ' + x[1] + '">' + esc(x[0]) + '</span>'; }).join(CJK() ? '' : ' ');
  return best;
}
function setupSpeak(box, e) {
  $('btnCheck').style.display = 'none';
  var btn = $('micBtn'), lbl = $('micLbl'), heard = $('heard'); LS.heardHtml = null;
  var idle = function () { btn.classList.remove('rec'); lbl.textContent = 'Toque e fale'; };
  btn.onclick = function () {
    if (answered) return;
    if (SR.listening()) { SR.stop(); lbl.textContent = 'Processando…'; return; }
    stopRobot(); if (cur) { try { cur.pause(); } catch (x) {} }
    btn.classList.add('rec'); lbl.textContent = 'Ouvindo… fala agora (toque pra parar)'; heard.textContent = '';
    SR.start({
      partial: function (t) { if (LS && LS.q[LS.pos] === e) heard.textContent = t + '…'; },
      final: function (alts) {
        if (!LS || LS.q[LS.pos] !== e || answered) return; idle();
        alts = (alts || []).filter(function (x) { return x && String(x).trim(); });
        if (!alts.length) { heard.textContent = ''; toast(S.set.xing ? 'Não ouvi nada. Fala mais alto!' : 'Não ouvi nada. Tente de novo.'); return; }
        var r = speakJudge(alts, e.it.en); LS.heardHtml = r.html; heard.innerHTML = r.html;
        answered = true;
        if (r.ok) onCorrect(null, 'speak'); else onWrong(e, r.html);
      },
      error: function (code) {
        if (!LS || LS.q[LS.pos] !== e) return; idle(); heard.textContent = '';
        if (/erro-1[23]|language|unavailable|not-supported/i.test(code)) { skipSpeakLang(); return; }
        if (/not-allowed|permission|denied|service-not-allowed/i.test(code)) toast('Sem permissão do microfone. Libera nas configurações ou toca em “Não posso falar agora”.');
        else if (/no-speech|no-match|speech-timeout|aborted/.test(code)) toast(S.set.xing ? 'Não ouvi nada. Fala mais alto!' : 'Não ouvi nada. Tente de novo.');
        else if (/network/.test(code)) toast('O reconhecimento de voz precisa de internet.');
        else toast('Microfone deu erro (' + code + '). Tenta de novo.');
      },
      state: function (s) { if (s === 'ready') lbl.textContent = 'Ouvindo… fala agora'; }
    });
  };
  function skipSpeakLang() {  /* o celular não reconhece fala neste idioma: pula a fala sem castigo (volta a tentar amanhã) */
    S.spOff = S.spOff || {}; S.spOff[LANG] = Date.now() + 864e5; save();
    LS.q = LS.q.filter(function (x, k) { return k < LS.pos || x.type !== 'speak'; }); LS.total = Math.max(1, LS.q.length);
    toast('Reconhecimento de voz em ' + LN() + ' indisponível neste aparelho. Pulei a fala.');
    if (LS.pos >= LS.q.length) finish(); else renderEx();
  }
  $('skipSp').onclick = function () {
    stopListening(); S.noSpeak = Date.now() + 15 * 60 * 1000; save();
    var before = LS.q.length;
    LS.q = LS.q.filter(function (x, k) { return k < LS.pos || x.type !== 'speak'; });
    LS.total = Math.max(1, LS.total - (before - LS.q.length));
    mood('lessonRobot', 'smug'); $('lessonSay').textContent = playClip('snooze', 'lessonRobot');
    toast('Exercícios de fala pausados por 15 minutos.');
    if (LS.pos >= LS.q.length) finish(); else renderEx();
  };
}

/* ================= 2.7: IDIOMA DO CURSO ================= */
var LANG_READY = true;
function setCourse(code, persist) {
  if (!COURSES[code]) code = 'en';
  LANG = code; C = COURSES[code]; A2T = null;
  if (persist) { S.course = code; save(); syncProgress(); syncCourse(); }
  paintRobots(); remCourse();
  document.documentElement.setAttribute('data-course', code);
}
function remCourse() { try { if (window.AndroidRemind && window.AndroidRemind.setCourse) window.AndroidRemind.setCourse(LANG); } catch (e) {} }
function courseCount(code) { var d = code === 'en' ? S.done : ((S.by || {})[code] || {}).done; var n = 0; (COURSES[code] || []).forEach(function (U) { n += U.lessons.length; }); return [Object.keys(d || {}).length, n]; }
function openLangPick(first) {
  LANG_READY = !first;
  $('lpTitle').textContent = first ? 'Qual idioma tu quer aprender?' : 'Trocar de idioma';
  $('lpSay').textContent = first ? (S.set.xing ? 'Escolhe aí, que eu xingo em qualquer língua.' : 'Escolha o idioma do curso. Dá pra trocar depois no ⚙️.') : 'Teu progresso de cada idioma fica guardado. XP, liga e sequência são um só.';
  var order = ['en', 'es', 'fr', 'ru', 'ja', 'zh'];
  $('lpList').innerHTML = order.filter(function (c) { return COURSES[c]; }).map(function (c) {
    var m = CMETA[c] || {}, k = courseCount(c);
    return '<button class="lpb' + (c === LANG && !first ? ' on' : '') + '" data-c="' + c + '"><span class="lpf">' + (m.flag || '') + '</span><span class="lpn"><b>' + esc(m.name || c) + '</b><small>' + (k[0] ? k[0] + ' de ' + k[1] + ' lições feitas' : 'do zero · ' + k[1] + ' lições') + (c === 'ru' ? ' · alfabeto cirílico' : c === 'ja' ? ' · hiragana e katakana' : c === 'zh' ? ' · pinyin e tons' : c === 'es' ? ' · da Espanha' : '') + '</small></span></button>';
  }).join('');
  $('lpClose').style.display = first ? 'none' : '';
  $('mLang').classList.add('on'); mood('lpRobot', 'smug');
}
$('lpList').onclick = function (e) {
  var b = e.target.closest('.lpb'); if (!b) return;
  var c = b.dataset.c, changed = c !== LANG || !S.course, firstPick = !S.course;
  setCourse(c, true); LANG_READY = true; $('mLang').classList.remove('on'); $('mSettings').classList.remove('on');
  show('home'); renderHome(); scrollToCurrent();
  if (changed) { mood('homeRobot', 'smug'); $('homeSay').textContent = S.set.xing ? 'Agora é ' + LN() + ' na marra. Bora, ' + (roboKind() === 'bem' ? 'preguiçosinho!' : 'seu mula!') : 'Curso de ' + LN() + ' selecionado.'; toast((CMETA[c] || {}).flag + ' Curso de ' + LN()); }
  if (firstPick && !roboKind()) { S.set.roboPend = 1; save(); setTimeout(function () { openRoboPick(true); }, 350); }
};

/* ================= 2026-12-31: ESCOLHA DO ROBÔ (bem / mau) ================= */
var ROBO_NAME = { bem: '😇 Robônzinho do bem', mau: '😈 Robôrrento do mau' };
var RP_FIRST = false;
function rpStep(st) { $('rpPick').style.display = st === 'pick' ? '' : 'none'; $('rp18').style.display = st === '18' ? '' : 'none'; $('rpDone').style.display = st === 'done' ? '' : 'none'; $('rpClose').style.display = st === 'pick' && !RP_FIRST ? '' : 'none'; }
function openRoboPick(first) {
  RP_FIRST = !!first;
  $('rpBem').innerHTML = robotSVG(LANG, 'bem'); $('rpMau').innerHTML = robotSVG(LANG, 'mau');
  $('rpTitle').textContent = first ? 'Agora escolhe teu robô' : 'Trocar de robô';
  $('rpSay').textContent = first ? 'Quem vai te ensinar (e te zoar) quando tu errar?' : 'Agora: ' + (ROBO_NAME[roboKind()] || '🤖 Robô Xingador (padrão, pesado)') + '. Teu progresso não muda.';
  document.querySelectorAll('#rpPick .lpb').forEach(function (b) { b.classList.toggle('on', !first && b.dataset.r === roboKind()); });
  rpStep('pick'); $('mRobo').classList.add('on');
}
function rpConfetti(icons) {
  var cf = $('rpConf'); cf.innerHTML = '';
  for (var i = 0; i < 30; i++) { var e = document.createElement('i'); e.textContent = pick(icons); e.style.left = rnd(100) + '%'; e.style.animationDelay = (Math.random() * 1).toFixed(2) + 's'; e.style.animationDuration = (2 + Math.random() * 1.5).toFixed(2) + 's'; cf.appendChild(e); }
  setTimeout(function () { cf.innerHTML = ''; }, 4800);
}
function setRobo(k) {
  S.set.robo = k; delete S.set.roboPend; save(); paintRobots();
  var e = $('setRobo'); if (e) e.textContent = ROBO_NAME[k] || '';
  $('rpDoneRob').innerHTML = robotSVG(LANG, k);
  rpStep('done');
  var t = playClip(k === 'bem' ? 'pick' : 'mauok', 'rpDoneRob');
  $('rpDoneSay').textContent = t && t.indexOf('Bip') !== 0 ? t : (k === 'bem' ? 'Oba! Eu sou o Robônzinho do bem! Bora aprender juntinhos!' : 'Parabéns, otário! Então vai aprendendo na marra!');
  rpConfetti(k === 'bem' ? ['😇', '✨', '⭐', '🎉', '💛'] : ['😈', '🔥', '🎉', '💥', '🔱']);
  beep([[523, .1], [659, .1], [784, .1], [1046, .25]]);
}
$('rpPick').onclick = function (e) {
  var b = e.target.closest('.lpb'); if (!b) return;
  if (b.dataset.r === 'bem') setRobo('bem');
  else { stopRobot(); rpStep('18'); }
};
$('rpSim').onclick = function () { setRobo('mau'); };
$('rpNao').onclick = function () { rpStep('pick'); $('rpSay').textContent = 'Sem problema! O 😇 Robônzinho do bem é a tua cara: zoa de leve, sem palavrão.'; toast('O Robôrrento do mau é só pra maiores de 18'); };
$('rpGo').onclick = function () { stopRobot(); $('mRobo').classList.remove('on'); $('mSettings').classList.remove('on'); show('home'); renderHome(); scrollToCurrent(); mood('homeRobot', 'smug'); };
$('rpClose').onclick = function () { if (RP_FIRST) return; stopRobot(); $('mRobo').classList.remove('on'); };
$('btnRobo').onclick = function () { openRoboPick(false); };
$('lpClose').onclick = function () { if (!LANG_READY) return; $('mLang').classList.remove('on'); };
$('btnLang').onclick = function () { openLangPick(false); };
$('courseChip').onclick = function () { openLangPick(false); };

/* ================= 2.7: FOTO DE PERFIL ================= */
function avaInner(url, name) {
  var ch = esc(String(name || '?').trim().charAt(0).toUpperCase() || '?');
  return /^https:\/\//.test(url || '') ? '<img src="' + esc(url) + '" alt="" loading="lazy" decoding="async" onerror="this.replaceWith(document.createTextNode(\'' + ch + '\'))">' : ch;
}
var IS_APK = !!(window.AndroidSpeech || window.AndroidAds || window.AndroidUpdate || window.InmPlay);
function photoOk() { return !IS_APK || !!(window.AndroidPhoto && window.AndroidPhoto.available && window.AndroidPhoto.available()); }
function openPhoto() {
  if (!sb || !UID) { toast('Precisa de internet pra mexer na foto.'); return; }
  if (!photoOk()) {  /* APK 2.5/2.6: a WebView deles não abre galeria/câmera */
    toast(PLAY ? 'Atualiza o app na Play Store pra colocar foto.' : 'Atualiza o app pra versão 2.7 pra colocar foto (⚙️ → Procurar atualização).');
    if (window.AndroidUpdate && window.AndroidUpdate.check) { try { window.AndroidUpdate.check(); } catch (e) {} }
    return;
  }
  $('phRemove').style.display = ME && ME.avatar_url ? '' : 'none';
  $('mPhoto').classList.add('on');
}
$('phCam').onclick = function () { $('mPhoto').classList.remove('on'); $('fileCam').value = ''; $('fileCam').click(); };
$('phGal').onclick = function () { $('mPhoto').classList.remove('on'); $('fileGal').value = ''; $('fileGal').click(); };
$('phCancel').onclick = function () { $('mPhoto').classList.remove('on'); };
$('phRemove').onclick = function () {
  $('mPhoto').classList.remove('on');
  ask('Tirar tua foto do perfil?', async function () {
    try { await sb.storage.from('avatars').remove([UID + '.jpg']); } catch (e) {}
    try { await rpc('set_avatar', { p_url: null }); ME.avatar_url = null; cacheMe(); renderPerfil(); toast('Foto removida.'); } catch (e) { toast('Não consegui remover: ' + errMsg(e)); }
  });
};
['fileCam', 'fileGal'].forEach(function (id) { $(id).onchange = function () { var f = this.files && this.files[0]; if (f) uploadPhoto(f); }; });
/* recorta quadrado no centro, 256 px, JPEG ~30–60 KB */
function shrinkPhoto(file) {
  return new Promise(function (ok, bad) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var S0 = Math.min(img.naturalWidth, img.naturalHeight), sx = (img.naturalWidth - S0) / 2, sy = (img.naturalHeight - S0) / 2, N = 256;
      var c = document.createElement('canvas'); c.width = c.height = N;
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = 'high';
      g.drawImage(img, sx, sy, S0, S0, 0, 0, N, N); URL.revokeObjectURL(url);
      var q = 0.82;
      (function enc() {
        c.toBlob(function (b) {
          if (!b) { bad(new Error('não consegui ler a foto')); return; }
          if (b.size > 60000 && q > 0.45) { q -= 0.12; enc(); } else ok(b);
        }, 'image/jpeg', q);
      })();
    };
    img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('formato de imagem não suportado')); };
    img.src = url;
  });
}
async function uploadPhoto(file) {
  if (!/^image\//.test(file.type || 'image/')) { toast('Escolhe uma imagem.'); return; }
  toast('Enviando foto…');
  try {
    var blob = await shrinkPhoto(file);
    var up = await sb.storage.from('avatars').upload(UID + '.jpg', blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '31536000' });
    if (up.error) throw up.error;
    var pub = sb.storage.from('avatars').getPublicUrl(UID + '.jpg').data.publicUrl + '?v=' + Date.now();  /* v = hora do ENVIO, gravada no perfil (estável): com cache longo a foto não é baixada de novo */
    await rpc('set_avatar', { p_url: pub });
    ME.avatar_url = pub; cacheMe(); if ($('perfil').classList.contains('on')) renderPerfil();
    toast(S.set.xing ? 'Foto nova! Continua feio, mas agora com foto.' : 'Foto atualizada.');
  } catch (e) { toast('Não consegui enviar a foto: ' + errMsg(e)); }
}
function reportPhoto(uid, nm) {
  ask('Denunciar a foto de ' + (nm || 'este aluno') + ' como imprópria?', async function () {
    try { await rpc('report_avatar', { p_target: uid }); toast('Denúncia enviada. Valeu! O admin vai olhar.'); } catch (e) { toast('Não consegui denunciar: ' + errMsg(e)); }
  });
}

/* ================= 2.9.4: CHAT PRIVADO (1:1) =================
   A aba 💬 Chat abre direto na lista de alunos (foto + busca): primeiro quem já conversa contigo (última mensagem, não lidas),
   depois todos os outros. Toca no nome → conversa 1:1, com "Denunciar" e "Bloquear contato" no topo.
   Tudo pelas RPCs dm_* (013). O Realtime avisa numa linha-sinal só do aluno (dm_ping, sem texto) e o app busca de novo;
   sem Realtime, polling (4 s com a conversa aberta). Filtro de palavrão aqui é só prévia: quem manda de verdade é o servidor. */
var DM = { view: 'list', peer: null, P: null, home: null, studs: null, q: '', more: false, msgs: [], can: true, why: null, blocked: false,
  on: true, muted: false, open: true, ch: null, live: false, poll: null, upoll: null, busy: false, again: false, lastSend: 0, sig: '', unread: 0, err: '' };
var CHAT_RE = /^(porra|pora|porah|poha|pohra|caralh[a-z]*|karalh[a-z]*|carai|caraio|krl|crl|merd[a-z]*|fod[a-z]*|fud[a-z]*|fdp|vtnc|tnc|pqp|vsf|vtc|kct|cacete|caceta|put(a|as|o|os|inha|inhas|aria|arias|ao|eiro|eiros|ona)|[a-z]*daputa|buc?et[a-z]*|bct|cu|cus|cuz(ao|oes|inho|uda)|arombad[a-z]*|aronbad[a-z]*|bost(a|as|inha)|xoxot[a-z]*|xota|xotas|xereca|piroc[a-z]*|punhet[a-z]*|bronh[a-z]*|siririca|boquet[a-z]*|vagabund[a-z]*|desgracad[a-z]*|escrot[a-z]*|corn(o|os|ao|uda|udo)|chifrud[a-z]*|piranha|piranhas|vadia[a-z]*|babaca[a-z]*|otari[a-z]*|imbecil[a-z]*|viad(o|os|inho|inhos|a|as)|bichona|traveco[a-z]*|sapatao|retard|retards|retarded|retardad(o|a|os|as)|mongoloid[a-z]*|[a-z]*fuck[a-z]*|fuk|fuking|fcking|shit|shits|shity|shitty|bulshit|bullshit|bitch[a-z]*|bastard[a-z]*|ashole[a-z]*|asshole[a-z]*|ass|asses|arse|dick|dicks|dickhead|cock|cocks|cocksucker|cunt[a-z]*|pusy|pussy|pussies|whore[a-z]*|slut[a-z]*|wank[a-z]*|twat[a-z]*|nigger|niggers|nigga|niggas|stfu)$/;
function foldTxt(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function chatBad(w) {
  var a = foldTxt(w); if (!/[a-z]/.test(a)) return false;
  var n1 = a.replace(/[0134578@$]/g, function (c) { return { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's' }[c]; }).replace(/[^a-z]/g, '');
  if (!n1) return false;
  return CHAT_RE.test(n1) || CHAT_RE.test(n1.replace(/(.)\1+/g, '$1'));
}
function chatClean(t) {
  return String(t).replace(/[^\s,;:!?\/()"]+/g, function (w) {
    var pre = (w.match(/^[^A-Za-z0-9À-ÿ@$]*/) || [''])[0], rest = w.slice(pre.length), post = (rest.match(/[^A-Za-z0-9À-ÿ@$]*$/) || [''])[0], core = rest.slice(0, rest.length - post.length);
    return core && chatBad(core) ? pre + '***' + post : w;
  });
}
function chatBlockReason(t) {
  var a = foldTxt(t);
  if (/[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/.test(a) || /(^|\s)@[a-z0-9_.]{3,}/.test(a)) return 'sem_dados_pessoais';
  if (/(https?:\/\/|www\.|wa\.me|t\.me|bit\.ly|is\.gd|chat\.whatsapp)/.test(a) || /[a-z0-9-]\.(com|net|org|br|io|me|ly|gd|app|xyz|info|co|tk|site|online|link|gg|tv|to|biz|ru|cn|shop|store|club|top|live|vip)([^a-z]|$)/.test(a)) return 'sem_links';
  if (/([0-9][\s.()-]*){8,}/.test(a)) return 'sem_dados_pessoais';
  return null;
}
var CHAT_ERR = { muito_rapido: 'Calma! Uma mensagem a cada 3 segundos.', sem_links: 'Link não pode no chat.', sem_dados_pessoais: 'Nada de telefone, e-mail ou @ no chat. Protege teus dados!',
  msg_invalida: 'Mensagem vazia ou grande demais (máx. 300 letras).', chat_silenciado: 'Tu foi silenciado no chat pelo admin.', chat_desligado: 'O chat está desligado agora.',
  alvo_invalido: 'Não dá pra fazer isso.', msg_inexistente: 'Essa mensagem já saiu do ar.', nao_disponivel: 'Não dá pra mandar mensagem pra esse aluno.',
  nao_recebe: 'Esse aluno só recebe mensagem de quem já conversou com ele.', muitas_conversas: 'Calma! No máximo 20 conversas novas por dia.' };
function chatErr(e) { var m = String((e && e.message) || e || ''), k = Object.keys(CHAT_ERR).filter(function (x) { return m.indexOf(x) >= 0; })[0]; return k ? CHAT_ERR[k] : errMsg(e); }
function netErr(e) { return /fetch|network/i.test(String(e && e.message)); }
function chatTime(iso) {
  var d = new Date(iso), hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? hm : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + hm;
}
function dmSub(u) { return shield(u.league || 0, 16) + ' ' + lgName(u.league || 0) + (u.course && CMETA[u.course] ? ' · ' + CMETA[u.course].flag : '') + (u.adm ? ' <span class="cadm">admin</span>' : ''); }
function dmOn() { return $('chat').classList.contains('on'); }

/* ---------- abrir / navegar ---------- */
function openChat(peer, P) {
  show('chat');
  if (peer) { dmOpen(peer, P); } else if (DM.view === 'thread' && DM.peer) { dmOpen(DM.peer, DM.P); } else { dmView(); }
  dmLive();
  if (!MD.swept && sb && UID) { MD.swept = 1; rpc('dm_sweep_now').catch(function () {}); }  /* limpeza dos 7 dias "no uso" (além do pg_cron) */
  if (!localStorage.getItem('inm_dm_rules')) setTimeout(function () { $('mChatRules').classList.add('on'); }, 250);
}
function dmView() {
  DM.view = 'list'; DM.peer = null; DM.sig = '';
  $('dmLists').style.display = ''; $('dmThread').style.display = 'none';
  $('chatTitle').textContent = '💬 Chat';
  renderDm(); dmLoad();
}
function dmOpen(uid, P) {
  DM.view = 'thread'; DM.peer = uid; DM.P = P || DM.P && DM.P.uid === uid && DM.P || null; DM.msgs = []; DM.can = true; DM.why = null; DM.blocked = false; DM.sig = ''; DM.shown = false; DM.err = ''; DM.winFrom = null;
  $('dmLists').style.display = 'none'; $('dmThread').style.display = '';
  $('chatIn').value = ''; $('chatNote').textContent = ''; chatBtns(); $('stkPanel').classList.remove('on'); $('btnStk').classList.remove('on'); mdStopAudio();
  renderDm(); dmLoad();
}
function dmBack() { mdStopAudio(); dmView(); }
$('dmBack').onclick = dmBack;
var dmQT = null;
$('dmQ').oninput = function () { clearTimeout(dmQT); var v = this.value; dmQT = setTimeout(function () { DM.q = v.trim(); DM.studs = null; dmLoad(); }, 300); };

/* ---------- Realtime / polling / bolinha ---------- */
function chatStop() { clearInterval(DM.poll); DM.poll = null; }
function dmLive() {
  if (!sb || !UID) return;
  if (!DM.ch) {
    try {
      DM.ch = sb.channel('inm-dm-' + UID).on('postgres_changes', { event: '*', schema: 'public', table: 'dm_ping', filter: 'user_id=eq.' + UID }, function () { dmUnread(); if (dmOn()) dmLoad(); })
        .subscribe(function (st) { DM.live = st === 'SUBSCRIBED'; if (DM.live && dmOn()) dmLoad(); dmPollSet(); });
    } catch (e) { DM.ch = null; DM.live = false; }
  }
  dmPollSet();
}
/* 2.9.6 economia de dados: o poll não recarrega a conversa inteira (dm_get = até 100 mensagens) a cada 4 s. Confere só o contador
   dm_ping (1 número; muda a cada mensagem nova, envio ou "visto") e recarrega só se mudou. Recarga completa de segurança: 2 min
   sem Realtime, 5 min com. Se a leitura do dm_ping falhar, volta ao jeito antigo (recarrega). Só com a tela visível. */
async function dmPingN() {
  try { var r = await sb.from('dm_ping').select('n').eq('user_id', UID).maybeSingle(); if (!r || r.error) return null; return r.data ? +r.data.n || 0 : 0; } catch (e) { return null; }
}
async function dmTick() {
  if (!dmOn()) { dmPollSet(); return; }
  if (document.hidden || DM.busy) return;
  if (Date.now() - (DM.full || 0) < (DM.live ? 300000 : 120000)) { var n = await dmPingN(); if (n !== null && n === DM.pingN) return; if (n !== null) { dmLoad(n); return; } }
  dmLoad();
}
function dmPollSet() {  /* com a aba aberta: confere a cada 4 s sem Realtime (30 s com); fora da aba, a bolinha confere a cada 60 s sem Realtime */
  clearInterval(DM.poll); DM.poll = null;
  if (dmOn()) DM.poll = setInterval(dmTick, DM.live ? 30000 : 4000);
  clearInterval(DM.upoll); DM.upoll = setInterval(function () { if (UID && !document.hidden && !dmOn() && !DM.live) dmUnread(); }, 60000);
}
function dmStopAll() { chatStop(); clearInterval(DM.upoll); DM.upoll = null; if (DM.ch) { try { sb.removeChannel(DM.ch); } catch (e) {} DM.ch = null; } DM.live = false; DM.home = null; DM.studs = null; DM.view = 'list'; DM.peer = null; dmBadge(0); }
async function dmUnread() {
  if (!sb || !UID) return;
  try { dmBadge(await rpc('dm_unread')); } catch (e) {}
}
function dmBadge(n) {
  DM.unread = n || 0; var b = document.querySelector('#nav button[data-go="chat"]'); if (!b) return;
  var d = b.querySelector('.ndot'); if (!d) { d = document.createElement('span'); d.className = 'ndot'; b.appendChild(d); }
  d.textContent = n > 9 ? '9+' : n || ''; d.style.display = n > 0 ? '' : 'none';
}
function dmStart() { if (!sb || !UID) return; dmUnread(); dmLive(); }

/* ---------- carregar ---------- */
async function dmLoad(pn) {
  if (!sb || !UID) return;
  if (DM.busy) { DM.again = true; return; }
  DM.busy = true;
  var v = DM.view, peer = DM.peer;
  try {
    if (pn === undefined) pn = await dmPingN();  /* lido ANTES da recarga: o que chegar depois muda o contador e o poll pega */
    if (v === 'thread') {
      var r = await rpc('dm_get', { p_peer: peer });
      if (DM.view === 'thread' && DM.peer === peer) { DM.P = r.peer || DM.P; DM.msgs = r.msgs || []; DM.can = !!r.can; DM.why = r.why; DM.blocked = !!r.blocked; DM.on = r.on !== false; DM.muted = !!r.muted; DM.err = ''; if (r.media) MD.media = r.media; }
      dmUnread();
    } else {
      var q = DM.q, both = await Promise.all([rpc('dm_home'), rpc('dm_students', { p_q: q, p_offset: 0 })]);
      DM.home = both[0]; DM.on = DM.home.on !== false; DM.muted = !!DM.home.muted; DM.open = DM.home.open !== false; dmBadge(DM.home.unread); DM.err = '';
      if (DM.q === q) { DM.studs = both[1] || []; DM.more = (both[1] || []).length === 40; }
    }
    DM.pingN = pn; DM.full = Date.now();
  } catch (e) { DM.err = netErr(e) ? 'Sem internet. O chat precisa de conexão.' : chatErr(e); }
  DM.busy = false; if (dmOn()) renderDm();
  if (DM.again) { DM.again = false; dmLoad(); }
}
async function dmMore() {
  var b = $('dmMoreBtn'); if (b) b.disabled = true;
  try { var l = await rpc('dm_students', { p_q: DM.q, p_offset: (DM.studs || []).length }); DM.studs = (DM.studs || []).concat(l || []); DM.more = (l || []).length === 40; DM.sig = ''; renderDm(); }
  catch (e) { toast(chatErr(e)); if (b) b.disabled = false; }
}

/* ---------- desenhar ---------- */
function dmMatch(u, q) { q = foldTxt(q); return !q || foldTxt(u.name).indexOf(q) >= 0 || foldTxt(u.apelido).indexOf(q) >= 0; }
function renderDm() {
  $('chatSt').textContent = DM.live ? '● ao vivo' : '';
  if (DM.view === 'thread') return renderThread();
  var L = $('dmList'), h = '';
  var off = DM.home && DM.home.on === false && !(ME && ME.is_admin);
  var cv = DM.home ? (DM.home.convs || []).filter(function (c) { return dmMatch(c, DM.q); }) : null, st = DM.studs, seen = {};
  (cv || []).forEach(function (c) { seen[c.uid] = 1; });
  var rest = st ? st.filter(function (u) { return !seen[u.uid]; }) : null;
  var sig = JSON.stringify([off, DM.q, DM.err, DM.more, cv && cv.map(function (c) { return [c.uid, c.unread, c.last && c.last.at, c.avatar]; }), rest && rest.map(function (u) { return [u.uid, u.avatar, u.league]; })]);
  if (sig === DM.sig && L.children.length) return; DM.sig = sig;
  if (off) h += '<div class="cempty" style="margin:0 auto">🔇 O chat está desligado agora. Volta mais tarde.</div>';
  if (DM.err && !cv) h += '<div class="cempty">' + esc(DM.err) + '</div>';
  else if (!cv || !rest) h += '<div class="cempty">Carregando…</div>';
  else {
    if (cv.length) {
      h += '<div class="dmsec">💬 Tuas conversas</div>';
      cv.forEach(function (c) {
        var last = c.last ? (c.last.me ? 'Tu: ' : '') + c.last.body : '';
        h += '<button class="dmrow' + (c.unread ? ' new' : '') + '" data-uid="' + esc(c.uid) + '"><span class="lav">' + avaInner(c.avatar, c.name) + '</span><span class="dmi"><b>' + esc(c.name) + '</b><small>' + esc(last) + '</small></span>' +
          '<span class="dmr"><small>' + (c.last ? chatTime(c.last.at) : '') + '</small>' + (c.unread ? '<i class="dmu">' + (c.unread > 9 ? '9+' : c.unread) + '</i>' : '') + '</span></button>';
      });
    }
    if (rest.length) {
      h += '<div class="dmsec">👥 ' + (DM.q ? 'Alunos' : 'Todos os alunos') + '</div>';
      rest.forEach(function (u) {
        h += '<button class="dmrow" data-uid="' + esc(u.uid) + '"><span class="lav">' + avaInner(u.avatar, u.name) + '</span><span class="dmi"><b>' + esc(u.name) + '</b><small>' + dmSub(u) + '</small></span><span class="dmgo">💬</span></button>';
      });
      if (DM.more) h += '<button class="btn sec" id="dmMoreBtn" style="margin:6px auto">Ver mais alunos</button>';
    }
    if (!cv.length && !rest.length) h += '<div class="cempty">' + (DM.q ? 'Ninguém com esse nome.' : 'Nenhum aluno por aqui ainda.') + '</div>';
  }
  L.innerHTML = h;
  if ($('dmMoreBtn')) $('dmMoreBtn').onclick = dmMore;
}
$('dmList').onclick = function (ev) {
  var b = ev.target.closest('.dmrow'); if (!b) return;
  var uid = b.dataset.uid, P = null, all = ((DM.home && DM.home.convs) || []).concat(DM.studs || []);
  for (var i = 0; i < all.length; i++) if (all[i].uid === uid) { P = all[i]; break; }
  dmOpen(uid, P);
};
function renderThread() {
  var P = DM.P || { name: '…' }, L = $('chatList'), atBottom = L.scrollHeight - L.scrollTop - L.clientHeight < 80;
  $('chatTitle').textContent = '🔒 Privado';
  $('dmPeer').innerHTML = '<span class="lav">' + avaInner(P.avatar, P.name) + '</span><span class="dmi"><b>' + esc(P.name) + '</b><small>' + (P.uid ? dmSub(P) : '') + '</small></span>';
  $('dmActs').style.display = P.uid ? '' : 'none'; $('dmBlk').style.display = DM.blocked ? 'none' : '';
  var off = !DM.on && !(ME && ME.is_admin), lock = off || DM.muted || !DM.can;
  $('chatIn').disabled = $('btnChatSend').disabled = $('btnMic').disabled = $('btnAtt').disabled = $('btnStk').disabled = lock; if (lock) { $('stkPanel').classList.remove('on'); $('btnStk').classList.remove('on'); }
  $('chatIn').placeholder = off ? 'Chat desligado pelo admin' : DM.muted ? 'Tu foi silenciado no chat' : DM.blocked ? 'Tu bloqueou esse aluno' : !DM.can ? 'Não dá pra mandar mensagem' : 'Mensagem pra ' + (P.name || '') + '…';
  /* 2.9.6: desenha só as 50 mais recentes (menos fotos baixadas); as anteriores (já na memória) aparecem ao rolar pro topo */
  if (DM.winFrom == null && DM.msgs.length) DM.winFrom = DM.msgs.length > 50 ? DM.msgs[DM.msgs.length - 50].id : 0;
  var MS = DM.msgs.filter(function (m) { return !(m.id < (DM.winFrom || 0)); }), hidden = DM.msgs.length - MS.length;
  var sig = JSON.stringify(['t', DM.peer, DM.on, DM.muted, DM.can, DM.why, DM.blocked, DM.err, P.name, hidden, MS.map(function (m) { return [m.id, m.seen, m.st]; })]);
  if (sig === DM.sig && L.children.length) return;
  DM.sig = sig;
  var h = '<div class="crule">🔒 Conversa privada: só vocês dois veem. Palavrão vira ***. Nada de telefone, e-mail ou link.</div>';
  if (DM.err && !DM.msgs.length) h += '<div class="cempty">' + esc(DM.err) + '</div>';
  else if (off) h += '<div class="cempty">🔇 O chat está desligado agora. Volta mais tarde.</div>';
  else if (DM.blocked) h += '<div class="cempty">🚫 Tu bloqueou ' + esc(P.name) + '.<br><button class="btn sec" id="dmUnblk" style="margin-top:10px">Desbloquear</button></div>';
  else if (!DM.msgs.length) h += '<div class="cempty">' + (DM.can ? 'Manda o primeiro “oi” pra ' + esc(P.name) + '!' : esc(CHAT_ERR[DM.why] || CHAT_ERR.nao_disponivel)) + '</div>';
  var lastDay = '', lastMine = null;
  DM.msgs.forEach(function (m) { if (m.me) lastMine = m.id; });
  if (hidden > 0 && !DM.blocked && !off) h += '<button class="btn sec" id="dmOlder" style="align-self:center;padding:6px 14px;font-size:13px">⬆ Mensagens anteriores</button>';
  MS.forEach(function (m) {
    var d = new Date(m.at).toDateString();
    if (d !== lastDay) { lastDay = d; h += '<div class="cday">' + (d === new Date().toDateString() ? 'Hoje' : new Date(m.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })) + '</div>'; }
    var med = m.kind && m.kind !== 'text', bare = med && (m.kind === 'sticker' || m.kind === 'csticker') && m.st !== 'expired';
    h += '<div class="cm pm' + (m.me ? ' me' : '') + '" data-id="' + m.id + '"><div class="cb' + (bare ? ' bare' : '') + '">' + (med ? mdHtml(m) : '<div class="ct">' + esc(m.body) + '</div>') + '<div class="cn"><small>' + chatTime(m.at) + (m.me && m.id === lastMine && m.seen ? ' · visto' : '') + '</small></div>' +
      (m.me ? '' : '<div class="ca"><button data-a="rep" data-id="' + m.id + '">🚩 Denunciar</button></div>') + '</div></div>';
  });
  if (DM.msgs.length && !DM.can && !DM.blocked && !off) h += '<div class="cempty" style="margin:8px auto 0">' + esc(CHAT_ERR[DM.why] || CHAT_ERR.nao_disponivel) + '</div>';
  L.innerHTML = h; mdHydrate(L);
  if ($('dmUnblk')) $('dmUnblk').onclick = async function () { try { await rpc('unblock_chat_user', { p_target: DM.peer }); toast('Desbloqueado.'); DM.sig = ''; dmLoad(); } catch (e) { toast(chatErr(e)); } };
  if ($('dmOlder')) $('dmOlder').onclick = dmOlder;
  if (atBottom || !DM.shown) { L.scrollTop = L.scrollHeight; DM.shown = true; }
}
function dmOlder() {
  var L = $('chatList'), i = -1; DM.msgs.forEach(function (m, j) { if (i < 0 && !(m.id < (DM.winFrom || 0))) i = j; });
  if (i <= 0) return;
  var a = L.querySelector('.cm[data-id]'), top = a ? a.getBoundingClientRect().top : 0, aid = a && a.dataset.id;
  DM.winFrom = i - 50 <= 0 ? 0 : DM.msgs[i - 50].id; DM.sig = ''; renderThread();
  var b = aid && L.querySelector('.cm[data-id="' + aid + '"]'); if (b) L.scrollTop += b.getBoundingClientRect().top - top;
}
$('chatList').addEventListener('scroll', function () { if (DM.view === 'thread' && DM.shown && this.scrollTop < 60 && $('dmOlder')) dmOlder(); }, { passive: true });
$('chatList').onclick = function (ev) {
  var b = ev.target.closest('button[data-a="rep"]'); if (!b) return;
  ask('Denunciar esta mensagem? Ela sai da conversa na hora e vai pro admin olhar.', async function () {
    try { await rpc('dm_report', { p_id: +b.dataset.id }); toast('Denúncia enviada. Valeu!'); DM.sig = ''; dmLoad(); } catch (e) { toast(chatErr(e)); }
  });
};
$('dmRep').onclick = function () {
  var P = DM.P || {}, uid = DM.peer; if (!uid) return;
  ask('Denunciar ' + (P.name || 'este aluno') + '? O admin vai olhar a conversa de vocês. Se quiser, bloqueia também.', async function () {
    try { await rpc('dm_report_user', { p_target: uid }); toast('Denúncia enviada. Valeu! O admin vai olhar.'); } catch (e) { toast(chatErr(e)); }
  });
};
$('dmBlk').onclick = function () {
  var P = DM.P || {}; if (!DM.peer) return;
  ask('Bloquear contato ' + (P.name || 'este aluno') + '? Ele não vai mais conseguir te mandar mensagem e tu some da lista dele. Dá pra desbloquear no ⚙️.', async function () {
    try { await rpc('block_chat_user', { p_target: DM.peer }); toast((P.name || 'Contato') + ' bloqueado.'); DM.home = null; DM.studs = null; dmBack(); } catch (e) { toast(chatErr(e)); }
  });
};

/* ---------- mandar ---------- */
async function chatSend() {
  var inp = $('chatIn'), raw = inp.value.replace(/\s+/g, ' ').trim(), note = $('chatNote');
  if (!raw || !DM.peer) return;
  if (raw.length > 300) { toast(CHAT_ERR.msg_invalida); return; }
  var why = chatBlockReason(raw); if (why) { toast(CHAT_ERR[why]); return; }
  var wait = 3000 - (Date.now() - DM.lastSend); if (wait > 0) { toast('Calma! Espera ' + Math.ceil(wait / 1000) + ' s.'); return; }
  var b = $('btnChatSend'); b.disabled = true;
  try {
    var r = await rpc('dm_send', { p_peer: DM.peer, p_body: raw }); DM.lastSend = Date.now(); inp.value = ''; note.textContent = ''; chatBtns();
    if (r && r.body && r.body !== raw) toast('Palavrão vira *** aqui, viu?');
    DM.shown = false; DM.home = null; await dmLoad();
  } catch (e) { toast(chatErr(e)); }
  b.disabled = false; renderDm(); try { inp.focus(); } catch (e) {}
}
$('btnChatSend').onclick = chatSend;
$('chatIn').onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); chatSend(); } };
function chatBtns() { var t = !!$('chatIn').value.trim(); $('btnChatSend').style.display = t ? '' : 'none'; $('btnMic').style.display = t ? 'none' : ''; }
$('chatIn').oninput = function () {
  chatBtns();
  var v = this.value, n = $('chatNote'), why = chatBlockReason(v);
  n.textContent = why ? '⚠️ ' + CHAT_ERR[why] : chatClean(v) !== v ? '⚠️ Palavrão vai sair como ***' : v.length > 240 ? v.length + '/300' : '';
};
$('btnChatRules').onclick = function () { $('mChatRules').classList.add('on'); };
$('btnChatRulesOk').onclick = function () { try { localStorage.setItem('inm_dm_rules', '1'); } catch (e) {} $('mChatRules').classList.remove('on'); };

/* ---------- ⚙️: bloqueados + receber de qualquer aluno ---------- */
async function renderBlocks() {
  var box = $('blkList'); box.innerHTML = '<p class="muted">Carregando…</p>';
  try {
    var l = await rpc('my_chat_blocks');
    box.innerHTML = l.length ? l.map(function (u) { return '<div class="blk"><span class="lav">' + avaInner(u.avatar, u.name) + '</span><span class="nm">' + esc(u.name) + (u.apelido && u.apelido !== u.name ? ' <small class="muted">@' + esc(u.apelido) + '</small>' : '') + '</span><button class="btn sec" data-uid="' + esc(u.uid) + '" style="flex:none;padding:7px 12px;font-size:13px">Desbloquear</button></div>'; }).join('') : '<p class="muted">Ninguém bloqueado. Paz e amor.</p>';
  } catch (e) { box.innerHTML = '<p class="muted">' + esc(netErr(e) ? 'Sem internet.' : chatErr(e)) + '</p>'; }
}
$('blkList').onclick = async function (ev) {
  var b = ev.target.closest('button[data-uid]'); if (!b) return; b.disabled = true;
  try { await rpc('unblock_chat_user', { p_target: b.dataset.uid }); toast('Desbloqueado.'); renderBlocks(); DM.sig = ''; DM.home = null; DM.studs = null; } catch (e) { b.disabled = false; toast(chatErr(e)); }
};
$('btnBlocks').onclick = function () { $('mBlocks').classList.add('on'); renderBlocks(); };
$('btnBlkClose').onclick = function () { $('mBlocks').classList.remove('on'); };
function renderDmOpen() {
  var s = $('swDmOpen'); if (!s) return;
  s.classList.toggle('on', DM.open !== false);
  if (sb && UID) rpc('dm_home').then(function (h) { DM.home = h; DM.open = h.open !== false; s.classList.toggle('on', DM.open); }, function () {});
}
$('swDmOpen').onclick = async function () {
  var nv = !(DM.open !== false), s = this; s.classList.toggle('on', nv);
  try { DM.open = await rpc('dm_set_open', { p_open: nv }); toast(nv ? 'Qualquer aluno pode te mandar mensagem.' : 'Só quem já conversou contigo pode te mandar mensagem.'); }
  catch (e) { s.classList.toggle('on', !nv); toast(netErr(e) ? 'Sem internet.' : chatErr(e)); }
};
document.addEventListener('visibilitychange', function () { if (!document.hidden && UID) { if (dmOn()) dmLoad(); else dmUnread(); } });

/* ================= 2.9.5: MÍDIA NO CHAT PRIVADO =================
   Áudio (segura o 🎤, até 60 s, desliza pra cancelar), foto (~1280 px / ~200 KB), vídeo (até 15 s, ≤480p, ~3 MB),
   figurinhas do Robô (dentro do app; algumas com som) e "Minhas figurinhas" (foto recortada + texto + som de até 5 s).
   Servidor (014): dm_media_begin (ficha: confere bloqueio/teto/tipo/tamanho) → upload no bucket PRIVADO dm-media → dm_send_media.
   Quem recebe lê por URL assinada (só os dois da conversa; admin só a denunciada). Foto/vídeo/figurinha do aluno chegam
   BORRADAS até tocar. Tudo some em 7 dias ("mídia expirada"). Teto diário de mídia por aluno (padrão 50). */
var STK_PACK = [['r01', 1, 'Errou!'], ['r02', 1, 'Acertei!'], ['r03', 0, 'Bora estudar?'], ['r04', 1, 'Hello!'], ['r05', 0, '¡Hola!'], ['r06', 0, 'Bonjour!'],
  ['r07', 0, 'Ofensiva on'], ['r08', 1, 'Sem vidas'], ['r09', 0, '5 minutinhos...'], ['r10', 0, 'Thank you!'], ['r11', 1, 'Kkkkkkk'], ['r12', 1, 'Vai fugir, é?'],
  ['r13', 0, 'Pronúncia 10'], ['r14', 0, 'Cadê tu?'], ['r15', 0, 'Valeu!'], ['r16', 1, 'Liga Diamante'], ['r17', 1, 'Bip bop?'], ['r18', 0, 'Estudando...']];
var STK_SND = {}; STK_PACK.forEach(function (s) { if (s[1]) STK_SND[s[0]] = 1; });
var MD = { urls: {}, rev: {}, mine: null, tab: 'pack', edit: false, media: { cap: 50, used: 0 }, audio: null, aEl: null, busy: false };
try { MD.rev = JSON.parse(localStorage.getItem('inm_dm_rev') || '{}') || {}; } catch (e) { MD.rev = {}; }
try { MD.urls = JSON.parse(localStorage.getItem('inm_dm_urls') || '{}') || {}; } catch (e) { MD.urls = {}; }
Object.assign(CHAT_ERR, { teto_midia: 'Chegou no limite de mídias de hoje. Amanhã libera de novo!', midia_grande: 'Arquivo grande demais.',
  midia_longa: 'Muito longo! Áudio até 60 s, vídeo até 15 s.', midia_invalida: 'Esse tipo de arquivo não pode.', espaco_cheio: 'O espaço de mídia do app lotou. Tenta mais tarde.',
  upload_falhou: 'O envio falhou. Confere a internet e tenta de novo.', ficha_invalida: 'Demorou demais pra enviar. Tenta de novo.',
  figurinhas_cheio: 'Tu já tem 30 figurinhas. Apaga alguma pra criar outra.', teto_figurinhas: 'Calma! No máximo 20 figurinhas novas por dia.' });
function mdBare(m) { return String(m || '').split(';')[0].trim().toLowerCase(); }
function mdFmt(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
function mdApkOld() { return !!(window.AndroidApp && !(window.AndroidApp.code && window.AndroidApp.code() >= 27)); }
function mdSaveRev() { try { var k = Object.keys(MD.rev); if (k.length > 400) k.slice(0, k.length - 300).forEach(function (x) { delete MD.rev[x]; }); localStorage.setItem('inm_dm_rev', JSON.stringify(MD.rev)); } catch (e) {} }

/* ---------- URLs assinadas (2.9.6: 7 dias, guardadas no aparelho; reaproveita até faltar 1 dia → mesma URL = cache do navegador/sw.js) ---------- */
async function mdSign(paths, bucket) {
  bucket = bucket || 'dm-media';
  var now = Date.now(), out = {}, miss = [];
  paths.forEach(function (p) { if (!p) return; var k = bucket + ':' + p, c = MD.urls[k]; if (c && c[1] > now + 86400000) out[p] = c[0]; else if (miss.indexOf(p) < 0) miss.push(p); });
  if (miss.length && sb) {
    try {
      var r = await sb.storage.from(bucket).createSignedUrls(miss, 604800);
      (r.data || []).forEach(function (x) { if (x && x.signedUrl && !x.error) { out[x.path] = x.signedUrl; MD.urls[bucket + ':' + x.path] = [x.signedUrl, now + 604800000]; } });
      var ks = Object.keys(MD.urls); ks.forEach(function (k) { if (MD.urls[k][1] < now) delete MD.urls[k]; });
      if (ks.length > 700) ks.slice(0, ks.length - 600).forEach(function (k) { delete MD.urls[k]; });
      localStorage.setItem('inm_dm_urls', JSON.stringify(MD.urls));
    } catch (e) {}
  }
  return out;
}
async function mdHydrate(root) {
  var els = root.querySelectorAll('[data-p]'); if (!els.length) return;
  var ps = []; els.forEach(function (e) { ps.push(e.dataset.p); });
  var u = await mdSign(ps);
  els.forEach(function (e) {
    var url = u[e.dataset.p]; if (!url) { if (e.tagName === 'IMG') e.alt = '⚠️'; return; }
    if (e.tagName === 'IMG') { if (e.src !== url) { e.loading = 'lazy'; e.decoding = 'async'; e.src = url; } } else e.dataset.url = url;
  });
}

/* ---------- desenhar uma mensagem de mídia ---------- */
function mdWave(w, n) { w = (w && w.length ? w : [3, 5, 4, 6, 3, 7, 5, 4, 6, 3, 5, 4, 6, 5, 3, 4, 6, 4, 3, 5]); var h = ''; for (var i = 0; i < w.length; i++) h += '<i style="height:' + (16 + w[i] * 9) + '%"></i>'; return h; }
function mdHtml(m) {
  var k = m.kind, me = m.me, meta = m.meta || {};
  if (k === 'sticker') return '<span class="stkb" data-stk="' + esc(m.stk) + '"><img src="stickers/' + esc(m.stk) + '.webp" alt="figurinha" loading="lazy" decoding="async">' + (STK_SND[m.stk] ? '<i class="snd">🔊</i>' : '') + '</span>';
  if (m.st !== 'ok') return '<div class="mexp">⌛ mídia expirada</div>';
  var bl = !me && !MD.rev[m.id] ? ' blur' : '', rv = '<button class="reveal" data-a="rev" data-id="' + m.id + '">👁️<br>Toque pra ver</button>';
  if (k === 'audio') return '<div class="mau" data-a="au" data-p="' + esc(m.p) + '" data-dur="' + (meta.dur || 0) + '"><button class="aup" data-a="au">▶</button><span class="wv">' + mdWave(meta.wave) + '</span><small>' + mdFmt(meta.dur) + '</small></div>';
  if (k === 'image') return '<div class="mbox' + bl + '" data-a="img" data-id="' + m.id + '"><img data-p="' + esc(m.p) + '" alt="foto">' + rv + '</div>' + (m.cap ? '<div class="mcap">' + esc(m.cap) + '</div>' : '');
  if (k === 'video') return '<div class="mbox' + bl + '" data-a="vid" data-id="' + m.id + '" data-p="' + esc(m.p) + '">' + (m.t ? '<img data-p="' + esc(m.t) + '" alt="vídeo">' : '<img alt="">') +
    '<span class="play">▶<small>🎬 ' + mdFmt(meta.dur) + '</small></span>' + rv + '</div>' + (m.cap ? '<div class="mcap">' + esc(m.cap) + '</div>' : '');
  if (k === 'csticker') return '<span class="stkb' + (meta.shape === 'circle' ? ' circ' : '') + bl + '" data-a="cst" data-id="' + m.id + '"' + (m.s ? ' data-s="' + esc(m.s) + '"' : '') + '><img data-p="' + esc(m.p) + '" alt="figurinha">' + (m.s ? '<i class="snd">🔊</i>' : '') + rv + '</span>';
  return '<div class="ct">' + esc(m.body) + '</div>';
}

/* ---------- tocar ---------- */
function mdStopAudio() { if (MD.audio) { try { MD.audio.pause(); } catch (e) {} } if (MD.aEl) { var b = MD.aEl.querySelector('.aup'); if (b) b.textContent = '▶'; MD.aEl.querySelectorAll('.wv i').forEach(function (i) { i.classList.remove('p'); }); } MD.audio = null; MD.aEl = null; }
function mdPlayUrl(url, onEnd) {
  mdStopAudio(); var a = new Audio(url); a.volume = Math.max(0.2, vol()); MD.audio = a;
  a.onended = function () { if (MD.audio === a) MD.audio = null; if (onEnd) onEnd(); };
  var p = a.play(); if (p && p.catch) p.catch(function (e) { if (MD.audio === a) MD.audio = null; if (e && e.name === 'NotSupportedError') toast('Esse som não toca neste aparelho (formato).'); else if (e && e.name !== 'AbortError') toast('Não consegui tocar.'); if (onEnd) onEnd(); });
  a.onerror = function () { toast('Esse áudio não toca neste aparelho (formato).'); if (onEnd) onEnd(); };
  return a;
}
async function mdToggleAudio(el) {
  if (MD.aEl === el && MD.audio) { mdStopAudio(); return; }
  var url = el.dataset.url; if (!url) { await mdHydrate(el.parentNode); url = el.dataset.url; }
  if (!url) { toast('Não consegui baixar o áudio.'); return; }
  var bars = el.querySelectorAll('.wv i'), lbl = el.querySelector('small'), dur = +el.dataset.dur || 0, btn = el.querySelector('.aup');
  var a = mdPlayUrl(url, function () { btn.textContent = '▶'; bars.forEach(function (i) { i.classList.remove('p'); }); lbl.textContent = mdFmt(dur); if (MD.aEl === el) MD.aEl = null; });
  MD.aEl = el; btn.textContent = '⏸';
  a.ontimeupdate = function () { var d = isFinite(a.duration) && a.duration > 0 ? a.duration : dur || 1, f = a.currentTime / d, n = Math.round(f * bars.length);
    bars.forEach(function (i, j) { i.classList.toggle('p', j < n); }); lbl.textContent = mdFmt(a.currentTime); };
}
async function mdOpenView(kind, url) {
  if (!url) return;
  $('mvBox').innerHTML = kind === 'video' ? '<video controls autoplay playsinline src="' + esc(url) + '"></video>' : '<img src="' + esc(url) + '" alt="">';
  var v = $('mvBox').querySelector('video'); if (v) v.onerror = function () { toast('Esse vídeo não toca neste aparelho (formato).'); };
  $('mView').classList.add('on');
}
$('mvX').onclick = function () { $('mView').classList.remove('on'); $('mvBox').innerHTML = ''; };
$('mView').onclick = function (ev) { if (ev.target === this) $('mvX').onclick(); };
async function mdClick(ev) {
  var t = ev.target, a = t.closest('[data-a]'); if (!a) return false;
  var act = a.dataset.a;
  if (act === 'rev') { var box = a.closest('.blur'); if (box) box.classList.remove('blur'); MD.rev[a.dataset.id] = 1; mdSaveRev(); return true; }
  if (act === 'au') { mdToggleAudio(a.closest('.mau')); return true; }
  if (act === 'img') { if (a.classList.contains('blur')) return true; var im = a.querySelector('img'); mdOpenView('image', im && im.src); return true; }
  if (act === 'vid') { if (a.classList.contains('blur')) return true; if (!a.dataset.url) await mdHydrate(a.parentNode); mdOpenView('video', a.dataset.url); return true; }
  if (act === 'cst') { if (a.classList.contains('blur')) return true; if (a.dataset.s) { var u = await mdSign([a.dataset.s]); if (u[a.dataset.s]) mdPlayUrl(u[a.dataset.s]); } return true; }
  return false;
}
$('chatList').addEventListener('click', function (ev) {
  var s = ev.target.closest('.stkb[data-stk]'); if (s && STK_SND[s.dataset.stk]) { mdPlayUrl('stickers/' + s.dataset.stk + '.mp3'); return; }
  mdClick(ev);
});

/* ---------- enviar (ficha → upload → mensagem) ---------- */
function mdNote(t) { $('chatNote').textContent = t || ''; }
async function mdSend(kind, blob, mime, meta, opt) {
  opt = opt || {}; mime = mdBare(mime);
  if (!DM.peer) return false;
  if (MD.busy) { toast('Espera o envio anterior terminar.'); return false; }
  MD.busy = true; var peer = DM.peer, lbl = { audio: 'áudio', image: 'foto', video: 'vídeo', csticker: 'figurinha' }[kind];
  mdNote('⏳ Enviando ' + lbl + '…');
  try {
    var t = await rpc('dm_media_begin', { p_peer: peer, p_kind: kind, p_mime: mime, p_size: blob.size, p_thumb: !!opt.thumb, p_snd_mime: opt.snd ? mdBare(opt.smime) : null });
    var st = sb.storage.from('dm-media'), u;
    u = await st.upload(t.path, blob, { contentType: mime, cacheControl: '31536000', upsert: false }); if (u.error) throw new Error('upload_falhou');
    if (opt.thumb && t.thumb) { u = await st.upload(t.thumb, opt.thumb, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }); if (u.error) throw new Error('upload_falhou'); }
    if (opt.snd && t.snd) { u = await st.upload(t.snd, opt.snd, { contentType: mdBare(opt.smime), cacheControl: '31536000', upsert: false }); if (u.error) throw new Error('upload_falhou'); }
    var wait = 3100 - (Date.now() - DM.lastSend); if (wait > 0) await new Promise(function (r) { setTimeout(r, wait); });
    var r;
    try { r = await rpc('dm_send_media', { p_ticket: t.ticket, p_caption: opt.cap || '', p_meta: meta || {} }); }
    catch (e) { if (/muito_rapido/.test(String(e && e.message))) { await new Promise(function (ok) { setTimeout(ok, 3100); }); r = await rpc('dm_send_media', { p_ticket: t.ticket, p_caption: opt.cap || '', p_meta: meta || {} }); } else throw e; }
    MD.media.used = t.used || MD.media.used + 1; DM.lastSend = Date.now(); mdNote('');
    if (r && opt.cap && r.body && r.body !== opt.cap) toast('Palavrão vira *** aqui, viu?');
    if (DM.peer === peer) { DM.shown = false; DM.home = null; await dmLoad(); }
    MD.busy = false; return true;
  } catch (e) { mdNote(''); toast(chatErr(e)); MD.busy = false; return false; }
}
async function mdSendSticker(id) {
  if (!DM.peer) return;
  var wait = 3000 - (Date.now() - DM.lastSend); if (wait > 0) { toast('Calma! Espera ' + Math.ceil(wait / 1000) + ' s.'); return; }
  try { await rpc('dm_send_sticker', { p_peer: DM.peer, p_sticker: id }); DM.lastSend = Date.now(); DM.shown = false; DM.home = null; await dmLoad(); }
  catch (e) { toast(chatErr(e)); }
}

/* ---------- foto ---------- */
function mdLoadImg(file) { return new Promise(function (ok, bad) { var url = URL.createObjectURL(file), img = new Image(); img.onload = function () { ok(img); }; img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('formato de imagem não suportado')); }; img.src = url; }); }
function mdBlob(c, type, q) { return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, type, q); }); }
async function mdShrink(file, maxSide, target, q0) {
  var img = await mdLoadImg(file), W = img.naturalWidth, H = img.naturalHeight, s = Math.min(1, maxSide / Math.max(W, H)), b = null;
  for (var round = 0; round < 4; round++) {
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * s)); c.height = Math.max(1, Math.round(H * s));
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    for (var q = q0 || 0.82; q >= 0.44; q -= 0.12) { b = await mdBlob(c, 'image/jpeg', q); if (b && b.size <= target) return { blob: b, w: c.width, h: c.height }; }
    s *= 0.75;
  }
  if (b && b.size <= 400000) return { blob: b, w: Math.round(W * s / 0.75), h: Math.round(H * s / 0.75) };
  throw new Error('midia_grande');
}
var MDP = null;  // prévia esperando "Enviar"
function mdPreview(html, info) { $('mvPrev').innerHTML = html; $('mvInfo').textContent = info || ''; $('mvCap').value = ''; $('mvProg').style.display = 'none'; $('mvYes').disabled = false; $('mMediaPrev').classList.add('on'); }
$('dmPhotoIn').onchange = async function () {
  var f = this.files && this.files[0]; this.value = ''; if (!f) return;
  if (!/^image\//.test(f.type || '')) { toast('Escolhe uma foto.'); return; }
  try {
    var r = await mdShrink(f, 1080, 200000, 0.72), url = URL.createObjectURL(r.blob);
    MDP = { kind: 'image', blob: r.blob, mime: 'image/jpeg', meta: { w: r.w, h: r.h } };
    mdPreview('<img src="' + url + '" alt="">', 'Foto ' + r.w + '×' + r.h + ' · ' + Math.round(r.blob.size / 1024) + ' KB · chega borrada pra quem recebe');
  } catch (e) { toast(chatErr(e)); }
};

/* ---------- vídeo: até 15 s, ≤480p, ~3 MB (refaz no aparelho com canvas + MediaRecorder; corta nos 15 s) ---------- */
function mdPickMime(list) { if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return ''; for (var i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])) return list[i]; return ''; }
function mdEv(el, ev, ms) { return new Promise(function (ok, bad) { var t = setTimeout(function () { bad(new Error('timeout')); }, ms || 15000); el.addEventListener(ev, function h() { clearTimeout(t); el.removeEventListener(ev, h); ok(); }); }); }
async function mdPrepVideo(file, prog) {
  var url = URL.createObjectURL(file), v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url;
  try { await mdEv(v, 'loadedmetadata', 15000); } catch (e) { throw new Error('Não consegui abrir esse vídeo.'); }
  var dur = v.duration;
  if (!isFinite(dur)) { v.currentTime = 1e7; try { await mdEv(v, 'seeked', 5000); } catch (e) {} dur = isFinite(v.duration) ? v.duration : 15; v.currentTime = 0; }
  var W = v.videoWidth || 480, H = v.videoHeight || 360, sc = Math.min(1, 480 / Math.min(W, H), 854 / Math.max(W, H));
  var w = Math.max(2, Math.round(W * sc / 2) * 2), h = Math.max(2, Math.round(H * sc / 2) * 2);
  // capa
  v.currentTime = Math.min(0.4, dur / 2); try { await mdEv(v, 'seeked', 5000); } catch (e) {}
  var tc = document.createElement('canvas'), ts = Math.min(1, 320 / Math.max(W, H)); tc.width = Math.round(W * ts); tc.height = Math.round(H * ts);
  tc.getContext('2d').drawImage(v, 0, 0, tc.width, tc.height); var thumb = await mdBlob(tc, 'image/jpeg', 0.6);
  var type = mdBare(file.type), cut = dur > 15.5;
  if (!cut && file.size <= 3200000 && sc >= 0.999 && /^video\/(mp4|webm|quicktime)$/.test(type)) return { blob: file, mime: type, thumb: thumb, dur: dur, w: W, h: H, cut: false };
  var mime = mdPickMime(['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']);
  var c = document.createElement('canvas'); c.width = w; c.height = h;
  if (!mime || !c.captureStream) {
    if (!cut && file.size <= 3200000 && /^video\/(mp4|webm|quicktime)$/.test(type)) return { blob: file, mime: type, thumb: thumb, dur: dur, w: W, h: H, cut: false };
    throw new Error('Esse aparelho não consegue diminuir o vídeo. Grava um mais curto (até 15 s) em qualidade baixa.');
  }
  var g = c.getContext('2d'), stream = c.captureStream(24), ac = null;
  try { var A = window.AudioContext || window.webkitAudioContext; ac = new A(); var src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); }); v.muted = false; } catch (e) { v.muted = true; }
  var lim = Math.min(dur, 15), chunks = [], rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 900000, audioBitsPerSecond: 64000 });
  rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
  v.currentTime = 0; try { await mdEv(v, 'seeked', 5000); } catch (e) {}
  var done = new Promise(function (ok) { rec.onstop = ok; });
  rec.start(500);
  try { await v.play(); } catch (e) { rec.stop(); throw new Error('Não consegui processar o vídeo.'); }
  var draw = setInterval(function () {
    g.drawImage(v, 0, 0, w, h); if (prog) prog(Math.min(1, v.currentTime / lim));
    if (v.currentTime >= lim || v.ended) { clearInterval(draw); try { v.pause(); } catch (e) {} if (rec.state !== 'inactive') rec.stop(); }
  }, 40);
  await done; clearInterval(draw); try { if (ac) ac.close(); } catch (e) {} URL.revokeObjectURL(url);
  var blob = new Blob(chunks, { type: mdBare(mime) });
  if (blob.size > 3200000) throw new Error('O vídeo ficou grande demais. Tenta um mais curto.');
  return { blob: blob, mime: mdBare(mime), thumb: thumb, dur: lim, w: w, h: h, cut: cut };
}
$('dmVideoIn').onchange = async function () {
  var f = this.files && this.files[0]; this.value = ''; if (!f) return;
  if (!/^video\//.test(f.type || '')) { toast('Escolhe um vídeo.'); return; }
  mdPreview('<div class="cempty">🎬 Preparando o vídeo…</div>', 'Diminuindo pra mandar rápido (até 15 s)…'); $('mvYes').disabled = true; $('mvProg').style.display = '';
  try {
    var r = await mdPrepVideo(f, function (p) { $('mvProg').firstChild.style.width = Math.round(p * 100) + '%'; });
    var url = URL.createObjectURL(r.blob);
    MDP = { kind: 'video', blob: r.blob, mime: r.mime, thumb: r.thumb, meta: { dur: Math.round(r.dur * 10) / 10, w: r.w, h: r.h } };
    mdPreview('<video src="' + url + '" controls playsinline></video>', (r.cut ? '✂️ Cortado nos primeiros 15 s · ' : '') + mdFmt(r.dur) + ' · ' + (r.blob.size / 1048576).toFixed(1) + ' MB · chega borrado pra quem recebe');
  } catch (e) { $('mMediaPrev').classList.remove('on'); toast(e && e.message && !/^[a-z_]+$/.test(e.message) ? e.message : chatErr(e)); }
};
$('mvNo').onclick = function () { MDP = null; $('mMediaPrev').classList.remove('on'); $('mvPrev').innerHTML = ''; };
$('mvYes').onclick = async function () {
  if (!MDP) return; var p = MDP, cap = $('mvCap').value.replace(/\s+/g, ' ').trim();
  if (cap) { var why = chatBlockReason(cap); if (why) { toast(CHAT_ERR[why]); return; } }
  MDP = null; $('mMediaPrev').classList.remove('on'); $('mvPrev').innerHTML = '';
  await mdSend(p.kind, p.blob, p.mime, p.meta, { cap: cap, thumb: p.thumb });
};

/* ---------- 📎 menu ---------- */
$('btnAtt').onclick = function () {
  if (mdApkOld()) { toast('Atualiza o app (2.9.5) pra mandar foto, vídeo e figurinha.'); }
  $('attName').textContent = (DM.P && DM.P.name) || '';
  var adm = MD.media.adm; $('attInfo').textContent = 'Foto e vídeo chegam borrados: a pessoa toca pra ver. Toda mídia some em 7 dias.' + (adm ? '' : ' Hoje: ' + MD.media.used + '/' + MD.media.cap + ' mídias.');
  $('mAttach').classList.add('on');
};
$('attCancel').onclick = function () { $('mAttach').classList.remove('on'); };
$('attPhoto').onclick = function () { $('mAttach').classList.remove('on'); $('dmPhotoIn').click(); };
$('attVideo').onclick = function () { $('mAttach').classList.remove('on'); $('dmVideoIn').click(); };
$('attStk').onclick = function () { $('mAttach').classList.remove('on'); stkOpen(); };

/* ---------- 🎤 segura pra gravar (estilo WhatsApp) ---------- */
var RC = null;
function recMime() { return mdPickMime(['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']); }
async function recOpen(maxSec, onTick) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) throw new Error(mdApkOld() ? 'Atualiza o app (2.9.5) pra gravar áudio.' : 'Este navegador não grava áudio.');
  var stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { throw new Error(mdApkOld() ? 'Atualiza o app (2.9.5) pra gravar áudio.' : 'Sem permissão do microfone.'); }
  var mime = recMime(), opts = { audioBitsPerSecond: 32000 }; if (mime) opts.mimeType = mime;
  var mr = new MediaRecorder(stream, opts), R = { mr: mr, stream: stream, chunks: [], t0: Date.now(), lv: [], cancel: false, max: maxSec };
  mr.ondataavailable = function (e) { if (e.data && e.data.size) R.chunks.push(e.data); };
  try { var A = window.AudioContext || window.webkitAudioContext; R.ac = new A(); var an = R.ac.createAnalyser(); an.fftSize = 512; R.ac.createMediaStreamSource(stream).connect(an); R.an = an; R.buf = new Uint8Array(an.fftSize); } catch (e) {}
  R.done = new Promise(function (ok) { mr.onstop = ok; });
  mr.start(250);
  R.iv = setInterval(function () {
    var lvl = 0; if (R.an) { R.an.getByteTimeDomainData(R.buf); var s = 0; for (var i = 0; i < R.buf.length; i++) { var x = (R.buf[i] - 128) / 128; s += x * x; } lvl = Math.min(1, Math.sqrt(s / R.buf.length) * 4); }
    R.lv.push(lvl); var el = (Date.now() - R.t0) / 1000; if (onTick) onTick(el, lvl);
    if (el >= R.max) recFinish(R);
  }, 100);
  return R;
}
function recFinish(R) { if (R.fin) return R.done; R.fin = true; clearInterval(R.iv); try { if (R.mr.state !== 'inactive') R.mr.stop(); } catch (e) {} return R.done.then(function () { R.stream.getTracks().forEach(function (t) { t.stop(); }); try { if (R.ac) R.ac.close(); } catch (e) {} }); }
function recWave(lv, n) { var out = [], step = Math.max(1, lv.length / n); for (var i = 0; i < n && i * step < lv.length; i++) { var a = lv.slice(Math.floor(i * step), Math.floor((i + 1) * step)), m = 0; a.forEach(function (x) { if (x > m) m = x; }); out.push(Math.round(Math.min(9, m * 9))); } return out; }
function recUI(on) { $('recBar').classList.toggle('on', on); $('recBar').classList.remove('cancel'); $('chatIn').style.display = on ? 'none' : ''; $('btnStk').style.display = $('btnAtt').style.display = on ? 'none' : ''; $('btnMic').classList.toggle('rec', on); if (on) { $('recW').innerHTML = ''; $('recT').textContent = '0:00'; $('recHint').textContent = '◀ deslize pra cancelar'; } }
var mic = $('btnMic');
mic.addEventListener('contextmenu', function (e) { e.preventDefault(); });
mic.addEventListener('pointerdown', async function (ev) {
  ev.preventDefault(); if (mic.disabled || RC) return;
  try { mic.setPointerCapture(ev.pointerId); } catch (e) {}
  var st = { x: ev.clientX, up: false, pid: ev.pointerId }; RC = { st: st };
  stopRobot(); mdStopAudio(); recUI(true);
  try {
    var R = await recOpen(60, function (el, lvl) { $('recT').textContent = mdFmt(el); var i = document.createElement('i'); i.style.height = (12 + lvl * 88) + '%'; var w = $('recW'); w.appendChild(i); if (w.children.length > 70) w.removeChild(w.firstChild); });
    RC.R = R;
    if (st.up) { R.cancel = true; await recFinish(R); recUI(false); RC = null; toast('Segura o 🎤 enquanto fala. Solta pra mandar.'); return; }
    R.done.then(function () { if (RC && RC.R === R && !st.up) recEnd(false); });  // 60 s: manda sozinho
  } catch (e) { recUI(false); RC = null; toast(e.message || 'Não consegui gravar.'); }
});
mic.addEventListener('pointermove', function (ev) {
  if (!RC || RC.st.up) return; var dx = RC.st.x - ev.clientX;
  $('recBar').classList.toggle('cancel', dx > 50); $('recHint').textContent = dx > 50 ? '✖ solta pra cancelar' : '◀ deslize pra cancelar';
  RC.st.cancel = dx > 90;
});
function recEndEv(ev) { if (!RC || RC.st.up) return; RC.st.up = true; if (RC.R) recEnd(!!RC.st.cancel || ev.type === 'pointercancel'); }
mic.addEventListener('pointerup', recEndEv); mic.addEventListener('pointercancel', recEndEv);
async function recEnd(cancel) {
  var X = RC; if (!X || !X.R || X.ending) return; X.ending = true; var R = X.R;
  await recFinish(R); recUI(false); RC = null;
  var dur = (Date.now() - R.t0) / 1000; dur = Math.min(dur, 60);
  if (cancel) { toast('Áudio cancelado.'); return; }
  if (dur < 0.8) { toast('Muito curto. Segura o 🎤 enquanto fala.'); return; }
  var mime = mdBare(R.mr.mimeType || (R.chunks[0] && R.chunks[0].type) || 'audio/webm'), blob = new Blob(R.chunks, { type: mime });
  await mdSend('audio', blob, mime, { dur: Math.round(dur * 10) / 10, wave: recWave(R.lv, 40) });
}

/* ---------- 😀 figurinhas ---------- */
$('btnStk').onclick = function () { var p = $('stkPanel'), on = !p.classList.contains('on'); p.classList.toggle('on', on); this.classList.toggle('on', on); if (on) stkRender(); };
document.querySelectorAll('.stktabs button').forEach(function (b) { b.onclick = function () { MD.tab = b.dataset.t; MD.edit = false; document.querySelectorAll('.stktabs button').forEach(function (x) { x.classList.toggle('on', x === b); }); stkRender(); }; });
async function stkLoadMine(force) {
  if (MD.mine && !force) return MD.mine;
  try { MD.mine = await rpc('my_stickers'); } catch (e) { MD.mine = MD.mine || []; }
  return MD.mine;
}
async function stkRender() {
  var G = $('stkGrid');
  if (MD.tab === 'pack') { G.innerHTML = STK_PACK.map(function (s) { return '<button data-pk="' + s[0] + '" title="' + esc(s[2]) + '"><img src="stickers/' + s[0] + '.webp" alt="' + esc(s[2]) + '" loading="lazy">' + (s[1] ? '<i class="snd">🔊</i>' : '') + '</button>'; }).join(''); return; }
  G.innerHTML = '<div class="cempty" style="grid-column:1/-1">Carregando…</div>';
  var L = await stkLoadMine(); if (MD.tab !== 'mine') return;
  var h = '<button class="new" id="stkNew">＋<br>Criar</button>';
  L.forEach(function (s) { h += '<button data-my="' + esc(s.id) + '"><img data-sp="' + esc(s.img) + '" alt="" style="' + (s.shape === 'circle' ? 'border-radius:50%' : 'border-radius:12px') + '">' + (s.snd ? '<i class="snd">🔊</i>' : '') + (MD.edit ? '<i class="del">✕</i>' : '') + '</button>'; });
  if (L.length) h += '<button class="new" id="stkEdit" style="font-size:12px">' + (MD.edit ? '✔️<br>Pronto' : '🗑️<br>Apagar') + '</button>';
  G.innerHTML = h;
  var ps = L.map(function (s) { return s.img; }), u = await mdSign(ps, 'dm-stickers');
  G.querySelectorAll('img[data-sp]').forEach(function (i) { if (u[i.dataset.sp]) i.src = u[i.dataset.sp]; });
}
$('stkGrid').onclick = async function (ev) {
  var b = ev.target.closest('button'); if (!b) return;
  if (b.id === 'stkNew') { stkOpen(); return; }
  if (b.id === 'stkEdit') { MD.edit = !MD.edit; stkRender(); return; }
  if (b.dataset.pk) { mdSendSticker(b.dataset.pk); return; }
  if (b.dataset.my) {
    var s = (MD.mine || []).filter(function (x) { return x.id === b.dataset.my; })[0]; if (!s) return;
    if (MD.edit) { ask('Apagar esta figurinha das tuas?', async function () { try { await rpc('sticker_delete', { p_id: s.id }); try { await sb.storage.from('dm-stickers').remove([s.img].concat(s.snd ? [s.snd] : [])); } catch (e) {} MD.mine = MD.mine.filter(function (x) { return x.id !== s.id; }); stkRender(); } catch (e) { toast(chatErr(e)); } }); return; }
    try {
      var u = await mdSign([s.img].concat(s.snd ? [s.snd] : []), 'dm-stickers');
      var img = await (await fetch(u[s.img])).blob(), snd = s.snd ? await (await fetch(u[s.snd])).blob() : null;
      await mdSend('csticker', img, s.imime, { shape: s.shape, dur: snd ? 5 : undefined }, snd ? { snd: snd, smime: s.smime } : {});
    } catch (e) { toast(chatErr(e)); }
  }
};

/* ---------- ⭐ criar figurinha: foto recortada (quadrada/redonda) + texto + som de até 5 s ---------- */
var SK = { img: null, z: 1, ox: 0, oy: 0, circle: false, snd: null, smime: null, rec: null };
function stkOpen() {
  SK = { img: null, z: 1, ox: 0, oy: 0, circle: false, snd: null, smime: null, rec: null };
  $('stkZoom').value = 100; $('stkTxt').value = ''; $('stkShape').textContent = '⚪ Redonda'; stkSndUI(); stkDraw(); $('mStk').classList.add('on');
}
function stkDraw(out) {
  var c = out || $('stkCv'), N = c.width, g = c.getContext('2d'); g.clearRect(0, 0, N, N);
  g.save();
  if (SK.circle) { g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 1, 0, Math.PI * 2); g.clip(); } else { var r = N * 0.08; g.beginPath(); g.moveTo(r, 0); g.arcTo(N, 0, N, N, r); g.arcTo(N, N, 0, N, r); g.arcTo(0, N, 0, 0, r); g.arcTo(0, 0, N, 0, r); g.closePath(); g.clip(); }
  if (SK.img) {
    var iw = SK.img.naturalWidth, ih = SK.img.naturalHeight, base = N / Math.min(iw, ih), s = base * SK.z, k = N / 280;
    g.drawImage(SK.img, N / 2 - iw * s / 2 + SK.ox * k, N / 2 - ih * s / 2 + SK.oy * k, iw * s, ih * s);
  } else { g.fillStyle = '#e8ecf1'; g.fillRect(0, 0, N, N); g.fillStyle = '#8a8f9c'; g.font = '900 ' + Math.round(N / 14) + 'px sans-serif'; g.textAlign = 'center'; g.fillText('Escolhe uma foto', N / 2, N / 2); }
  g.restore();
  var t = $('stkTxt').value.trim().toUpperCase();
  if (t) { var fs = Math.round(N * (t.length > 12 ? 0.09 : 0.12)); g.font = '900 ' + fs + 'px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = fs * 0.22; g.strokeStyle = '#1b2430'; g.fillStyle = '#fff'; var y = N * (SK.circle ? 0.8 : 0.88); g.strokeText(t, N / 2, y, N * 0.9); g.fillText(t, N / 2, y, N * 0.9); }
}
$('stkPick').onclick = function () { $('stkPhotoIn').click(); };
$('stkPhotoIn').onchange = async function () { var f = this.files && this.files[0]; this.value = ''; if (!f) return; try { SK.img = await mdLoadImg(f); SK.z = 1; SK.ox = SK.oy = 0; $('stkZoom').value = 100; stkDraw(); } catch (e) { toast('Não consegui abrir essa foto.'); } };
$('stkShape').onclick = function () { SK.circle = !SK.circle; this.textContent = SK.circle ? '⬛ Quadrada' : '⚪ Redonda'; stkDraw(); };
$('stkZoom').oninput = function () { SK.z = this.value / 100; stkDraw(); };
$('stkTxt').oninput = function () { stkDraw(); };
(function () {
  var cv = $('stkCv'), d = null;
  cv.addEventListener('pointerdown', function (e) { d = { x: e.clientX, y: e.clientY, ox: SK.ox, oy: SK.oy }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  cv.addEventListener('pointermove', function (e) { if (!d) return; var k = 280 / cv.getBoundingClientRect().width; SK.ox = d.ox + (e.clientX - d.x) * k; SK.oy = d.oy + (e.clientY - d.y) * k; stkDraw(); });
  cv.addEventListener('pointerup', function () { d = null; }); cv.addEventListener('pointercancel', function () { d = null; });
})();
function stkSndUI() { $('stkPlay').style.display = $('stkDelSnd').style.display = SK.snd ? '' : 'none'; $('stkRec').textContent = SK.rec ? '⏹ Parar (' + mdFmt((Date.now() - SK.rec.t0) / 1000) + ')' : SK.snd ? '🎤 Gravar de novo' : '🎤 Gravar som (até 5 s)'; }
$('stkRec').onclick = async function () {
  if (SK.rec) { var R = SK.rec; await recFinish(R); SK.rec = null; var mime = mdBare(R.mr.mimeType || 'audio/webm'), b = new Blob(R.chunks, { type: mime }); if (b.size > 500) { SK.snd = b; SK.smime = mime; } stkSndUI(); return; }
  try { SK.rec = await recOpen(5, function () { stkSndUI(); }); SK.rec.done.then(function () { if (SK.rec) $('stkRec').onclick(); }); stkSndUI(); }
  catch (e) { SK.rec = null; toast(e.message || 'Não consegui gravar.'); }
};
$('stkPlay').onclick = function () { if (SK.snd) mdPlayUrl(URL.createObjectURL(SK.snd)); };
$('stkDelSnd').onclick = function () { SK.snd = null; SK.smime = null; stkSndUI(); };
$('stkNo').onclick = function () { if (SK.rec) { recFinish(SK.rec); SK.rec = null; } $('mStk').classList.remove('on'); };
$('stkSave').onclick = async function () {
  if (!SK.img) { toast('Escolhe uma foto primeiro.'); return; }
  var t = $('stkTxt').value.trim(); if (t && (chatClean(t) !== t || chatBlockReason(t))) { toast('Texto não pode ter palavrão, link nem telefone.'); return; }
  if (SK.rec) await $('stkRec').onclick();
  var b = this; b.disabled = true;
  try {
    var c = document.createElement('canvas'); c.width = c.height = 320; stkDraw(c);
    var blob = await mdBlob(c, 'image/webp', 0.82), mime = 'image/webp';
    if (!blob || blob.type !== 'image/webp') { blob = await mdBlob(c, 'image/png'); mime = 'image/png'; }
    if (blob.size > 240000) { c.width = c.height = 256; stkDraw(c); blob = await mdBlob(c, mime === 'image/png' ? 'image/png' : 'image/webp', 0.7); }
    if (blob.size > 240000) throw new Error('midia_grande');
    if (SK.snd && SK.snd.size > 150000) throw new Error('midia_grande');
    var r = await rpc('sticker_begin', { p_mime: mime, p_size: blob.size, p_shape: SK.circle ? 'circle' : 'square', p_snd_mime: SK.snd ? SK.smime : null });
    var st = sb.storage.from('dm-stickers'), u = await st.upload(r.img, blob, { contentType: mime, cacheControl: '31536000', upsert: false }); if (u.error) throw new Error('upload_falhou');
    if (SK.snd && r.snd) { u = await st.upload(r.snd, SK.snd, { contentType: SK.smime, cacheControl: '31536000', upsert: false }); if (u.error) throw new Error('upload_falhou'); }
    var s = await rpc('sticker_commit', { p_id: r.id });
    MD.mine = [s].concat(MD.mine || []); $('mStk').classList.remove('on'); toast('Figurinha salva em ⭐ Minhas!');
    MD.tab = 'mine'; document.querySelectorAll('.stktabs button').forEach(function (x) { x.classList.toggle('on', x.dataset.t === 'mine'); });
    if (DM.view === 'thread') { $('stkPanel').classList.add('on'); $('btnStk').classList.add('on'); stkRender(); }
  } catch (e) { toast(chatErr(e)); }
  b.disabled = false;
};

/* ================= v2.1: FASES ESPECIAIS (história + mini-jogos + mistério) ================= */
var FZ = window.FASES || [], FS = null;
function faseOf(u) { if (LANG !== 'en') return null; for (var i = 0; i < FZ.length; i++) if (FZ[i].u === u) return FZ[i]; return null; }
function faseDone(u) { return !!(S.fases && S.fases[u]); }
function faseUnlocked(u) { return !payLocked(u) && isDone(u, C[u].lessons.length - 1); }
function anyDoneIn(u) { for (var l = 0; l < C[u].lessons.length; l++) if (isDone(u, l)) return true; return false; }
var FASE_XP = 50, FASE_PERFECT = 10, FASE_REPLAY = 10;

function startFase(u) {
  var F = faseOf(u); if (!F) return;
  if (!faseUnlocked(u)) { toast(S.set.xing ? 'Termina as 5 lições primeiro, apressadinho.' : 'Fase bloqueada.'); return; }
  if (noLives()) { openHearts(false); return; }
  var ck = (!faseDone(u) && S.faseCk && S.faseCk[u] != null) ? S.faseCk[u] : 0;
  if (ck >= F.scenes.length) ck = 0;
  FS = { u: u, F: F, i: ck, ck: ck, wrong: 0, done: false, replay: faseDone(u) };
  show('fase'); paintHearts();
  $('fStage').style.setProperty('--b1', F.bg[0]); $('fStage').style.setProperty('--b2', F.bg[1]);
  $('fTitle').textContent = F.ic + ' ' + F.t;
  mood('faseRobot', 'smug');
  $('faseSay').textContent = ck > 0 ? (S.set.xing ? 'Voltando do checkpoint, seu mula. Não estraga de novo.' : 'Continuando do checkpoint.') : playClip('fintro', 'faseRobot');
  if (ck > 0) toast('📍 Voltando do último checkpoint');
  renderScene(ck > 0 ? 0 : 1400);
}
function fBtn(label, cls, fn) { var b = $('fBtn'); b.style.display = ''; b.textContent = label; b.className = 'btn ' + (cls || ''); b.disabled = false; b.onclick = fn; }
function fBtnHide() { $('fBtn').style.display = 'none'; }
function fProgress() { $('fProg').style.width = Math.round(FS.i / FS.F.scenes.length * 100) + '%'; }
function charOf(sc) { return sc.who ? FS.F.chars[sc.who] : null; }
var fTimers = [];
function fClear() { fTimers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); fTimers = []; stopListening(); }
function fLater(fn, ms) { var t = setTimeout(fn, ms); fTimers.push(t); return t; }
function playFaseLine(sc, slow) { if (sc && sc.a) playEn(sc.a, slow); }

function stageHtml(sc, opts) {
  opts = opts || {};
  var ch = charOf(sc), F = FS.F;
  var h = '<div class="fhead"><div class="fplace">📍 ' + esc(F.place) + '</div><div class="fdeco">' + F.deco + '</div></div>';
  if (ch && (sc.en || opts.hideText)) {
    h += '<div class="fchar"><div class="fe">' + ch.e + '</div><div class="fn">' + esc(ch.n) + '</div></div>' +
      '<div class="fsay"><button class="say fsp" aria-label="Ouvir">🔊</button>' + (opts.hideText ? '<span class="fhid" id="fLine">🎧 Escuta a pista…</span>' : '<b id="fLine">' + esc(sc.en) + '</b>') +
      '<div class="fpt' + (opts.hidePt ? '' : ' on') + '" id="fPt">' + esc(sc.pt || '') + '</div></div>';
  } else {
    h += '<div class="fbig">' + (opts.big || F.ic) + '</div>';
  }
  return h;
}
function renderScene(delay) {
  fClear(); fBtnHide(); $('fSheet').className = 'fsheet';
  var sc = FS.F.scenes[FS.i]; FS.sc = sc; fProgress();
  if (sc.ck) { FS.ck = FS.i; S.faseCk = S.faseCk || {}; S.faseCk[FS.u] = FS.i; save(); syncProgress(); }
  $('fbody').scrollTop = 0;
  var hideText = sc.k === 'listen', hidePt = (sc.k === 'story' && sc.q && sc.q.type === 'mean') || sc.k === 'listen';
  var stage = $('fStage'), box = $('fx');
  var big = { scramble: '🔒', memory: '🧠', build: '🧩', rush: '⏱️', solve: '🕵️' }[sc.k];
  var noLine = sc.k === 'solve' || sc.k === 'speak' || sc.k === 'build' || !sc.en;
  if (noLine && charOf(sc) && sc.k !== 'solve') big = charOf(sc).e + ' ' + (big || '🎤');
  stage.innerHTML = stageHtml(noLine ? { who: null } : sc, { hideText: hideText, hidePt: hidePt, big: big });
  stage.querySelectorAll('.fsp').forEach(function (b) { b.onclick = function () { playFaseLine(sc); }; });
  $('fNar').innerHTML = (sc.ck ? '<span class="ckp">📍 Checkpoint</span> ' : '') + esc(sc.nar || '');
  box.innerHTML = '';
  ({ story: sStory, listen: sListen, scramble: sScramble, memory: sMemory, build: sBuild, rush: sRush, speak: sSpeak, solve: sSolve })[sc.k](sc, box);
  if (sc.a && (sc.k === 'story' || sc.k === 'listen')) fLater(function () { playFaseLine(sc); }, delay != null ? delay : 350);
}
function nextScene() {
  fClear(); mood('faseRobot', null);
  FS.i++;
  if (FS.i >= FS.F.scenes.length) { finishFase(); return; }
  renderScene();
}
function fRight(say) {
  mood('faseRobot', 'smug');
  if (say) { $('faseSay').textContent = say; return; }
  if (Math.random() < 0.4) $('faseSay').textContent = playClip('praise', 'faseRobot');
  else { beep([[784, .07, 'triangle'], [1175, .12, 'triangle']]); $('faseSay').textContent = S.set.xing ? pick(['Hm. Passou.', 'Tá, acertou.', 'Sorte.', 'Ok, detetive.']) : 'Correto.'; }
}
/* erro numa escolha/frase: perde 1 coração, robô xinga (nome ≈50%), tenta de novo */
function fWrong(cat) {
  FS.wrong++;
  spendLife();
  mood('faseRobot', 'angry');
  $('faseSay').textContent = insultClip('faseRobot', cat || 'insult');
  if (noLives()) { fLater(faseGameOver, 1300); return false; }
  return true;
}
/* falha de mini-jogo: perde 1 coração e volta pro último checkpoint */
function fFail(why) {
  fClear(); FS.wrong++;
  spendLife();
  mood('faseRobot', 'angry');
  var t = insultClip('faseRobot', 'ffail'); $('faseSay').textContent = t;
  var sh = $('fSheet'); sh.className = 'fsheet on bad';
  sh.innerHTML = '<h3>💥 ' + esc(why || 'Missão fracassada!') + '</h3><div class="sub">“' + esc(t) + '”</div><div>' + (!noLives() ? 'Voltando pro 📍 checkpoint.' : 'Acabaram as vidas.') + '</div>';
  if (noLives()) { fLater(faseGameOver, 1300); return; }
  fBtn('Tentar de novo', 'bad', function () { FS.i = FS.ck; mood('faseRobot', null); renderScene(); });
}
function faseGameOver() {
  fClear(); stopRobot();
  openHearts('fase');
}
function optsHtml(opts) { return '<div class="opts">' + opts.map(function (o) { return '<button class="opt" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>'; }
/* pergunta de múltipla escolha: toca e já confere */
function askChoice(box, ask, opts, ok, onOk, kindLbl) {
  var good = opts[ok], sh = shuffle(opts);
  box.insertAdjacentHTML('beforeend', '<div class="kind">' + (kindLbl || 'Escolha') + '</div><div class="q fq">' + esc(ask) + '</div>' + optsHtml(sh));
  var done = false;
  box.querySelectorAll('.opt').forEach(function (b) {
    b.onclick = function () {
      if (done || b.disabled) return;
      if (b.dataset.v === good) { done = true; b.classList.add('good'); box.querySelectorAll('.opt').forEach(function (x) { if (x !== b) x.disabled = true; }); onOk(); }
      else { b.classList.add('wrong'); b.disabled = true; fWrong(); }
    };
  });
}
function revealLine(sc) { var l = $('fLine'), p = $('fPt'); if (l && sc.en) { l.outerHTML = '<b id="fLine">' + esc(sc.en) + '</b>'; } if (p) p.classList.add('on'); }

/* ---- cenas ---- */
function sStory(sc, box) {
  if (!sc.q) { fBtn('Continuar', '', nextScene); return; }
  askChoice(box, sc.q.ask, sc.q.opts, sc.q.ok, function () { revealLine(sc); fRight(); fBtn('Continuar', 'ok', nextScene); }, sc.q.type === 'say' ? '💬 O que tu diz?' : '🤔 O que significa?');
}
function sListen(sc, box) {
  box.innerHTML = '<div class="speak"><button class="play" id="fPlay">🔊</button><button class="play slow" id="fSlow">🐢</button></div>';
  $('fPlay').onclick = function () { playFaseLine(sc); }; $('fSlow').onclick = function () { playFaseLine(sc, true); };
  askChoice(box, sc.ask, sc.opts, sc.ok, function () { revealLine(sc); fRight(); fBtn('Continuar', 'ok', nextScene); }, '🎧 Escuta a pista');
}
function sScramble(sc, box) {
  var w = sc.word.toUpperCase(), letters = w.split(''), mix;
  do { mix = shuffle(letters); } while (mix.join('') === w && w.length > 1);
  var picked = [], tries = sc.tries || 3;
  box.innerHTML = '<div class="kind">🔐 Desembaralha a palavra pra abrir o cadeado</div><div class="q fq">Dica: “' + esc(sc.hint) + '”</div>' +
    '<div class="lock" id="sLock">🔒</div><div class="slots" id="sSlots"></div><div class="bank" id="sBank"></div>' +
    '<div class="fmeta"><button class="tile" id="sDel">⌫ Apagar</button><span id="sTries"></span></div>';
  var draw = function () {
    $('sSlots').innerHTML = letters.map(function (_, k) { return '<span class="slot">' + (picked[k] != null ? mix[picked[k]] : '') + '</span>'; }).join('');
    $('sBank').innerHTML = mix.map(function (c, k) { return '<button class="tile let' + (picked.indexOf(k) >= 0 ? ' ghost' : '') + '" data-k="' + k + '">' + c + '</button>'; }).join('');
    $('sTries').textContent = 'Tentativas: ' + tries;
  };
  draw();
  $('sBank').onclick = function (ev) {
    var b = ev.target.closest('.tile'); if (!b || FS.sc !== sc || picked.length >= letters.length) return;
    picked.push(+b.dataset.k); draw();
    if (picked.length === letters.length) {
      var got = picked.map(function (k) { return mix[k]; }).join('');
      if (got === w) {
        $('sLock').textContent = '🔓'; $('sLock').classList.add('open'); $('sSlots').classList.add('ok');
        var it = findItemByEn(sc.word.toLowerCase()); if (it) playEn(it.a);
        fRight(); fBtn('Abrir! Continuar', 'ok', nextScene);
      } else {
        tries--; $('sSlots').classList.add('no'); mood('faseRobot', 'angry'); beep([[520, .14], [330, .22]]);
        if (tries <= 0) { fLater(function () { fFail('O cadeado travou!'); }, 600); return; }
        $('faseSay').textContent = S.set.xing ? pick(['Errou a palavra, seu mula. Mais ' + tries + '!', 'Isso nem é palavra, jumento!', 'Tenta de novo, cabeça de bagre.']) : 'Incorreto. Tente de novo.';
        fLater(function () { picked = []; $('sSlots').classList.remove('no'); draw(); }, 700);
      }
    }
  };
  $('sDel').onclick = function () { if (picked.length < letters.length) { picked.pop(); draw(); } };
}
function sMemory(sc, box) {
  var cards = [];
  sc.pairs.forEach(function (p, i) { cards.push({ id: i, side: 'en', t: p[0], a: p[2] }); cards.push({ id: i, side: 'pt', t: p[1] }); });
  cards = shuffle(cards);
  var open = [], left = sc.pairs.length, miss = 0, max = sc.maxMiss || 7, lock = false;
  box.innerHTML = '<div class="kind">🧠 Jogo da memória: inglês ↔ português</div><div class="fmeta"><span id="mMiss"></span></div><div class="mem" id="mGrid">' +
    cards.map(function (c, k) { return '<button class="mc" data-k="' + k + '"><span class="back">?</span><span class="front ' + c.side + '">' + esc(c.t) + '</span></button>'; }).join('') + '</div>';
  var upd = function () { $('mMiss').textContent = 'Erros: ' + miss + ' / ' + max; };
  upd();
  $('mGrid').onclick = function (ev) {
    var b = ev.target.closest('.mc'); if (!b || lock || b.classList.contains('up') || FS.sc !== sc) return;
    var c = cards[+b.dataset.k]; b.classList.add('up'); open.push([b, c]);
    if (c.a) playEn(c.a);
    if (open.length < 2) return;
    var A = open[0], B = open[1]; open = [];
    if (A[1].id === B[1].id && A[1].side !== B[1].side) {
      A[0].classList.add('ok'); B[0].classList.add('ok'); left--;
      if (left === 0) { fRight(); fBtn('Destrancado! Continuar', 'ok', nextScene); }
    } else {
      miss++; upd(); lock = true; A[0].classList.add('no'); B[0].classList.add('no');
      if (miss > max) { fLater(function () { fFail('Errou demais na memória!'); }, 700); return; }
      if (miss === max) $('faseSay').textContent = S.set.xing ? 'Mais um erro e tu volta pro checkpoint, seu mula!' : 'Último erro permitido.';
      fLater(function () { A[0].classList.remove('up', 'no'); B[0].classList.remove('up', 'no'); lock = false; }, 800);
    }
  };
}
function sBuild(sc, box) {
  var ans = sc.en.replace(/[?!.,]/g, '').split(' '), tiles = shuffle(ans.concat(sc.extra || [])), picked = [];
  box.innerHTML = '<div class="kind">🧩 Monta a frase-código em inglês</div><div class="q fq">“' + esc(sc.pt) + '”</div><div class="answer" id="bRow"></div><div class="bank" id="bBank"></div>';
  var draw = function () {
    $('bRow').innerHTML = picked.map(function (i, k) { return '<button class="tile" data-k="' + k + '">' + esc(tiles[i]) + '</button>'; }).join('');
    $('bBank').innerHTML = tiles.map(function (t, i) { return '<button class="tile' + (picked.indexOf(i) >= 0 ? ' ghost' : '') + '" data-i="' + i + '">' + esc(t) + '</button>'; }).join('');
    if (!FS.bdone) fBtn('Verificar', '', check); $('fBtn').disabled = !picked.length;
  };
  var check = function () {
    var got = picked.map(function (i) { return tiles[i]; }).join(' ');
    if (judge(got, [sc.en], 'en') === 'ok') {
      FS.bdone = true; $('bRow').classList.add('ok'); playFaseLine(sc); fRight(); fBtn('Código aceito! Continuar', 'ok', function () { FS.bdone = false; nextScene(); });
    } else {
      $('bRow').classList.add('no');
      if (fWrong()) fLater(function () { picked = []; $('bRow').classList.remove('no'); draw(); }, 900);
    }
  };
  FS.bdone = false; draw();
  $('bBank').onclick = function (ev) { var b = ev.target.closest('.tile'); if (!b || FS.bdone) return; picked.push(+b.dataset.i); draw(); };
  $('bRow').onclick = function (ev) { var b = ev.target.closest('.tile'); if (!b || FS.bdone) return; picked.splice(+b.dataset.k, 1); draw(); };
}
function sRush(sc, box) {
  var need = sc.need || 7, secs = sc.secs || 30, hits = 0, end = 0, cur = null, last = -1, started = false;
  box.innerHTML = '<div class="kind">⚡ Corrida contra o relógio</div><div class="q fq">Acerta ' + need + ' antes do tempo acabar! Erro tira 3 segundos.</div>' +
    '<div class="rush"><div class="rbar"><i id="rBar"></i></div><div class="rinfo"><span id="rHits">0/' + need + '</span><span id="rTime">' + secs + 's</span></div>' +
    '<div class="rword" id="rWord">Pronto?</div><div class="ropts" id="rOpts"></div></div>';
  var nextQ = function () {
    var k; do { k = rnd(sc.pairs.length); } while (k === last && sc.pairs.length > 1); last = k; cur = sc.pairs[k];
    var others = shuffle(sc.pairs.filter(function (p) { return p !== cur; })).slice(0, 3).map(function (p) { return p[1]; });
    $('rWord').textContent = cur[0];
    $('rOpts').innerHTML = shuffle(others.concat([cur[1]])).map(function (o) { return '<button class="opt ro" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('');
  };
  var tick = function () {
    var ms = end - Date.now(), left = Math.max(0, ms);
    $('rBar').style.width = (left / (secs * 1000) * 100) + '%'; $('rTime').textContent = Math.ceil(left / 1000) + 's';
    if (left <= 0 && FS && FS.sc === sc) { fClear(); fFail('O tempo acabou!'); }
  };
  var go = function () {
    started = true; end = Date.now() + secs * 1000; nextQ();
    var t = setInterval(tick, 100); fTimers.push(t);
  };
  fBtn('▶ Começar', '', function () { fBtnHide(); go(); });
  FS.rush = { start: function () { if (!started) { fBtnHide(); go(); } }, cur: function () { return cur; }, hits: function () { return hits; }, end: function (v) { if (v != null) end = v; return end; } };
  $('rOpts').onclick = function (ev) {
    var b = ev.target.closest('.ro'); if (!b || !started || !cur || hits >= need) return;
    if (b.dataset.v === cur[1]) {
      hits++; $('rHits').textContent = hits + '/' + need; beep([[880, .05, 'triangle']]);
      if (hits >= need) { fClear(); $('rWord').textContent = '🏁'; $('rOpts').innerHTML = ''; fRight(); fBtn('Chegou a tempo! Continuar', 'ok', nextScene); return; }
      nextQ();
    } else {
      end -= 3000; b.classList.add('wrong'); $('rWord').classList.remove('shk'); void $('rWord').offsetWidth; $('rWord').classList.add('shk'); beep([[300, .12]]);
      mood('faseRobot', 'angry'); $('faseSay').textContent = S.set.xing ? pick(['Menos 3 segundos, lerdo!', 'Errou correndo, seu jumento!', 'Mais rápido e mais certo, mula!']) : 'Incorreto: −3 s.';
    }
  };
}
function sSpeak(sc, box) {
  var ch = charOf(sc);
  box.innerHTML = '<div class="kind">🎤 Fala em inglês pra convencer ' + esc(ch ? ch.n : 'o personagem') + '</div><div class="q">' + (sc.a ? sayBtn(sc.a) : '') + '“' + esc(sc.en) + '”</div><div class="muted" style="margin:-8px 0 10px">' + esc(sc.pt) + '</div>';
  box.querySelectorAll('.say').forEach(function (b) { b.onclick = function () { playEn(b.dataset.src); }; });
  var pass = function (why) { fRight(why); fBtn('Continuar', 'ok', nextScene); };
  if (!speakOn()) {
    box.insertAdjacentHTML('beforeend', '<div class="subok" style="margin-top:6px">🔇 ' + (SR.supported() ? 'Fala pausada agora.' : 'Microfone indisponível aqui.') + ' Repete a frase em voz baixa e segue.</div>');
    pass(S.set.xing ? 'Sem microfone, né? Vou fingir que tu falou. Segue.' : 'Exercício de fala pulado.');
    return;
  }
  box.insertAdjacentHTML('beforeend', '<div class="mic"><button class="mb" id="fMic" aria-label="Toque e fale">🎤</button><div class="ml" id="fMicLbl">Toque e fale</div></div><div class="heard" id="fHeard"></div><button class="skipsp" id="fSkip">Não posso falar agora</button>');
  var btn = $('fMic'), lbl = $('fMicLbl'), heard = $('fHeard'), done = false;
  var idle = function () { btn.classList.remove('rec'); lbl.textContent = 'Toque e fale'; };
  btn.onclick = function () {
    if (done) return;
    if (SR.listening()) { SR.stop(); lbl.textContent = 'Processando…'; return; }
    stopRobot(); if (cur) { try { cur.pause(); } catch (x) {} }
    btn.classList.add('rec'); lbl.textContent = 'Ouvindo… fala agora'; heard.textContent = '';
    SR.start({
      partial: function (t) { if (FS && FS.sc === sc) heard.textContent = t + '…'; },
      final: function (alts) {
        if (!FS || FS.sc !== sc || done) return; idle();
        alts = (alts || []).filter(function (x) { return x && String(x).trim(); });
        if (!alts.length) { toast(S.set.xing ? 'Não ouvi nada. Fala mais alto!' : 'Não ouvi nada.'); return; }
        var r = speakJudge(alts, [sc.en]); heard.innerHTML = r.html;
        if (r.ok) { done = true; $('fSkip').style.display = 'none'; pass(); }
        else fWrong(Math.random() < 0.6 ? 'speakbad' : 'insult');
      },
      error: function (code) {
        if (!FS || FS.sc !== sc) return; idle();
        toast(/not-allowed|permission|denied/i.test(code) ? 'Sem permissão do microfone. Toca em “Não posso falar agora”.' : (S.set.xing ? 'Não ouvi nada. Fala mais alto!' : 'Não ouvi nada.'));
      }
    });
  };
  $('fSkip').onclick = function () {
    stopListening(); S.noSpeak = Date.now() + 15 * 60 * 1000; save(); done = true;
    mood('faseRobot', 'smug'); $('faseSay').textContent = playClip('snooze', 'faseRobot');
    toast('Exercícios de fala pausados por 15 minutos.');
    $('fSkip').style.display = 'none'; $('fMic').disabled = true;
    fBtn('Continuar', 'ok', nextScene);
  };
}
function sSolve(sc, box) {
  askChoice(box, sc.ask, sc.opts, sc.ok, function () {
    var ch = charOf(sc);
    $('fStage').innerHTML = stageHtml(sc, {}); $('fStage').querySelectorAll('.fsp').forEach(function (b) { b.onclick = function () { playFaseLine(sc); }; });
    playFaseLine(sc); fRight(S.set.xing ? 'Hm. Acertou o culpado. Vai lá pegar tua medalha.' : 'Mistério resolvido.');
    fBtn('🏅 Pegar a medalha', 'ok', function () { FS.i = FS.F.scenes.length; finishFase(); });
  }, '🕵️ Mistério: ' + esc(FS.F.mist));
}

function finishFase() {
  fClear(); stopRobot();
  var u = FS.u, first = !faseDone(u), perfect = FS.wrong === 0;
  var xp = first ? FASE_XP + (perfect ? FASE_PERFECT : 0) : FASE_REPLAY;
  S.fases = S.fases || {}; S.badges = S.badges || {};
  S.fases[u] = true;
  if (!S.badges[u] || (perfect && !S.badges[u].p)) S.badges[u] = { d: today(), p: perfect || !!(S.badges[u] && S.badges[u].p) };
  if (S.faseCk) delete S.faseCk[u];
  addXp(xp); markDay(); save(); syncProgress();
  FS.done = true; $('fProg').style.width = '100%';
  show('faseEnd'); mood('feRobot', 'smug');
  $('feMedal').textContent = FS.F.ic; $('feName').textContent = '🏅 ' + FS.F.medal + (perfect ? ' ⭐' : '');
  $('feTitle').textContent = 'Mistério resolvido!';
  $('feSay').textContent = playClip('fsolved', 'feRobot');
  $('feXp').textContent = '+' + xp; $('feAcc').textContent = perfect ? 'Perfeita' : FS.wrong + (FS.wrong > 1 ? ' erros' : ' erro');
  var nu = u + 1 < C.length ? C[u + 1] : null;
  $('feNext').innerHTML = first ? (nu ? '🔓 Unidade ' + (u + 2) + ' liberada: <b>' + esc(nu.i + ' ' + nu.t) + '</b>' : '🏆 Tu terminou o curso todo!') : 'Fase refeita (+' + FASE_REPLAY + ' XP).';
  var cf = $('confetti'); cf.innerHTML = '';
  for (var i = 0; i < 36; i++) { var s = document.createElement('i'); s.textContent = pick(['🎉', '⭐', '✨', '🎊', FS.F.ic]); s.style.left = rnd(100) + '%'; s.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's'; s.style.animationDuration = (2.2 + Math.random() * 1.6).toFixed(2) + 's'; cf.appendChild(s); }
  beep([[523, .1], [659, .1], [784, .1], [1046, .25]]);
}
$('btnFeOk').onclick = function () { stopRobot(); FS = null; show('home'); renderHome(); scrollToCurrent(); if (shouldAskRem()) setTimeout(openRemAsk, 400); };
$('btnFQuit').onclick = function () {
  confirmExit('fase', function () {
    fClear(); stopRobot(); FS = null; show('home'); renderHome(); scrollToCurrent();
  });
};
function renderBadges() {
  var n = 0, h = FZ.map(function (F) {
    var b = S.badges && S.badges[F.u]; if (b) n++;
    return '<div class="bdg' + (b ? ' on' : '') + '"><i>' + (b ? F.ic : '🔒') + '</i><b>' + esc(F.medal) + (b && b.p ? ' ⭐' : '') + '</b><small>Unid. ' + (F.u + 1) + '</small></div>';
  }).join('');
  return '<div class="card2"><div class="kind" style="margin-bottom:10px">🏅 Medalhas das fases especiais · ' + n + '/' + FZ.length + '</div><div class="bcase">' + h + '</div></div>';
}

/* ---------- Pontos da Liga (automático: pódio semanal dá pontos; a cada meta, 1 mês grátis) ---------- */
function pontosOf() {
  var c = (ME && ME.pontos_cfg) || (STORE && STORE.pontos_cfg) || {};
  return { p: (ME && ME.pontos) || 0, p1: c.p1 != null ? c.p1 : 25, p2: c.p2 != null ? c.p2 : 15, p3: c.p3 != null ? c.p3 : 5, meta: c.meta || 100 };
}
function pontosCard() {
  var P = pontosOf(), cur = Math.min(P.p, P.meta), pct = Math.min(100, Math.round(cur / P.meta * 100));
  return '<div class="card2 pts"><div class="ptsh"><span class="coin">🪙</span><div><b id="ptsVal">' + P.p + '</b> pontos da liga<small>Pódio da semana: 1º +' + P.p1 + ' · 2º +' + P.p2 + ' · 3º +' + P.p3 + '</small></div></div>' +
    '<div class="ptsbar"><div class="bar"><i style="width:' + pct + '%"></i></div><span id="ptsProg">' + cur + '/' + P.meta + ' pontos → 1 mês grátis</span></div>' +
    '<div class="muted" style="margin-top:6px">Chegou em ' + P.meta + ', o mês grátis entra sozinho na virada da semana. Os pontos nunca vencem.</div></div>';
}

/* ---------- inicialização ---------- */
(async function boot() {
  setAuthMode('in');
  if (!sb) { showAuthForm(); $('authErr').textContent = 'Não consegui carregar o sistema de contas.'; return; }
  var sess = null;
  try { var r = await sb.auth.getSession(); sess = r.data && r.data.session; } catch (e) {}
  if (!sess) {
    // offline com sessão salva: entra com o cache local
    var raw = null; try { raw = JSON.parse(localStorage.getItem('inm-auth')); } catch (e) {}
    if (raw && raw.user && !navigator.onLine) { await onLogin(raw.user, false); return; }
    showAuthForm(); return;
  }
  await onLogin(sess.user, false);
})();
sb && sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && UID) { ME = null; UID = null; showAuthForm(); } });
setInterval(function () {
  if (!UID || document.hidden) return;  /* 2.9.6: em segundo plano não faz nada (ao voltar, o visibilitychange atualiza) */
  if (S.pendLoss > 0) flushLives();
  if ($('home').classList.contains('on')) { regen(); save(); renderHome(); }
  checkExpiry(false);
}, 30000);
setInterval(function () { // contador de espera ao vivo no mapa (sem redesenhar o mapa)
  if (!UID || document.hidden || unlimited() || !(S.hearts <= 0) || !$('home').classList.contains('on')) return;
  if (S.refillAt && srvNow() >= S.refillAt) { regen(); save(); renderHome(); return; }
  var w = fmtWait(waitLeftMs()); $('hHearts').textContent = '0 ⏳' + w; var bb = $('trialBadge').querySelector('b'); if (bb) bb.textContent = w;
}, 1000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && UID && ONLINE_OK) refreshMe().then(function () { checkExpiry(false); if ($('home').classList.contains('on')) renderHome(); }); });
if ($('btnUpd')) $('btnUpd').onclick = function () { try { window.AndroidUpdate.check(); toast('Procurando atualização…'); } catch (e) {} };
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
  /* 2.9.5: confere sw.js novo a cada abertura; quando a versão nova assume, o próprio sw.js recarrega as abas abertas */
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) { try { r.update(); } catch (e) {} }).catch(function () {});
}
window.__INM = { chatClean: chatClean, chatBlockReason: chatBlockReason, openChat: openChat, dmOpen: dmOpen, dmView: dmView, DM: function () { return DM; }, setCourse: setCourse, LANG: function () { return LANG; }, PG: PG, latCanon: latCanon, C: function () { return C; }, COURSES: COURSES, confirmExit: confirmExit, openLangPick: openLangPick, openRoboPick: openRoboPick, setRobo: setRobo, roboKind: roboKind, rcat: rcat, robotSVG: robotSVG, openPhoto: openPhoto, renderPerfil: renderPerfil, startLesson: function (u, l) { startLesson(u, l); }, syncNow: function () { var p = { by: S.by, course: S.course, done: S.done }; return p; }, clipsOf: clipsOf, remCfg: function () { return REM ? remCfg() : null; }, renderRem: renderRem, openRemAsk: openRemAsk, shouldAskRem: shouldAskRem, padDay: padDay, renderPromo: renderPromo, playPromoVideo: playPromoVideo, vidOk: vidOk, pvidCfg: pvidCfg, insultClip: insultClip, nkey: nkey, hasName: function (n) { return !!NAMESET[nkey(n)]; }, ttsKind: ttsKind, trialDaysLeft: trialDaysLeft,  S: function () { return S; }, LS: function () { return LS; }, ME: function () { return ME; }, norm: norm, judge: judge, speakJudge: speakJudge, pixPayload: pixPayload, crc16: crc16, openWeek: openWeek, openPay: openPay, refreshMe: refreshMe, goTab: goTab, checkExpiry: checkExpiry, applyLives: applyLives, skipEx: function () { if (LS) { LS.pos = (LS.pos + 1) % LS.q.length; $('sheet').className = 'sheet'; renderEx(); } }, LV: function () { return LV; }, spendLife: spendLife, noLives: noLives, openHearts: openHearts, refreshLives: refreshLives, unlimited: unlimited, speakOn: speakOn, subActive: subActive, renderHome: function () { renderHome(); }, FS: function () { return FS; }, startFase: function (u) { startFase(u); }, faseOf: faseOf, nextLesson: nextLesson, unlocked: unlocked, setS: function (k, v) { S[k] = v; save(); }, openGift: openGift };
window.__INM.MD = function () { return MD; }; window.__INM.recMime = recMime; window.__INM.mdHtml = mdHtml;  /* 2.9.5 (testes) */

})();
