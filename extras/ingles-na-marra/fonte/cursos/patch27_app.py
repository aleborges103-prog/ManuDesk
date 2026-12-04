# -*- coding: utf-8 -*-
# Patch 2.7 no web/app.js: cursos multi-idioma, fantasia do robô, confirmação de saída, foto de perfil.
import re, sys
P = '/workspace/work/ingles-na-marra/web/app.js'
s = open(P, encoding='utf-8').read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n < 1 or (count == 1 and n != 1): sys.exit('PATCH FALHOU (%d ocorrências): %r' % (n, old[:90]))
    s = s.replace(old, new) if count != 1 else s.replace(old, new, 1)

# ---------- cursos ----------
rep("var C = window.COURSE, CL = window.CLIPS;",
"""var COURSES = window.COURSES || { en: window.COURSE }, CMETA = window.COURSE_META || { en: { name: 'Inglês', flag: '🇺🇸', asr: 'en-US', tts: 'en-US' } };
var LANG = 'en', C = COURSES.en, CL = window.CLIPS;
var LNAME = { en: 'inglês', es: 'espanhol', fr: 'francês', ru: 'russo', ja: 'japonês', zh: 'chinês' };
function LN() { return LNAME[LANG] || 'inglês'; }
function CJK() { return LANG === 'ja' || LANG === 'zh'; }
function NONLAT() { return LANG === 'ru' || CJK(); }
function disp(t) { t = String(t == null ? '' : t); return CJK() ? t.replace(/ /g, '') : t; }
/* progresso do curso atual: inglês continua em S.done/S.mistakes (compatível com a 2.6); os outros em S.by[idioma] */
function PG() { if (LANG === 'en') return S; S.by = S.by || {}; var b = S.by[LANG] || (S.by[LANG] = { done: {}, mistakes: {} }); b.done = b.done || {}; b.mistakes = b.mistakes || {}; return b; }""")
rep("pendXp: 0, noSpeak: 0, fases: {}, badges: {}, faseCk: {} }; }",
    "pendXp: 0, noSpeak: 0, fases: {}, badges: {}, faseCk: {}, course: '', by: {}, spOff: {} }; }")

# norm por idioma
rep("""var CONTR = { "i'm\"""", """var CONTR_PT = { 'tá': 'esta', 'pra': 'para', 'pro': 'para o' };
var CONTR = { "i'm\"""")
rep("""function norm(s, lang) {
  s = String(s).toLowerCase().replace(/[’`´]/g, "'").trim();
  s = s.split(/\\s+/).map(function (w) { var c = w.replace(/^[^\\w'à-ú]+|[^\\w'à-ú]+$/g, ''); return CONTR[c] || w; }).join(' ');
  s = s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
  s = s.replace(/-/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\\s+/g, ' ').trim();
  if (lang === 'pt') s = s.replace(/^(eu|nos|a gente) /, '');
  return s;
}""", """function norm(s, lang) {
  var L = lang === 'pt' ? 'pt' : LANG;
  s = String(s).toLowerCase().replace(/[’`´]/g, "'").trim();
  /* contrações do inglês só no curso de inglês; as do português só no português */
  var map = L === 'en' ? CONTR : L === 'pt' ? CONTR_PT : null;
  if (map) s = s.split(/\\s+/).map(function (w) { var c = w.replace(/^[^\\w'à-ú]+|[^\\w'à-ú]+$/g, ''); return map[c] || w; }).join(' ');
  s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ё/g, 'е');
  s = s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
  /* mantém cirílico, kana e hanzi (antes eram apagados) */
  s = s.replace(/-/g, ' ').replace(/[^a-z0-9 \\u0400-\\u04ff\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff]/g, '').replace(/\\s+/g, ' ').trim();
  if (L !== 'pt' && (L === 'ja' || L === 'zh')) s = s.replace(/ /g, '');
  if (L === 'pt') s = s.replace(/^(eu|nos|a gente) /, '');
  return s;
}
/* digitou em letras latinas (russo transliterado, romaji, pinyin com ou sem tom): forma canônica pra comparar */
function latCanon(s, L) {
  s = String(s).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[’'`´]/g, '');
  if (L === 'ja') {
    s = (' ' + s.replace(/[^a-z]+/g, ' ') + ' ').replace(/ ha /g, ' wa ').replace(/ wo /g, ' o ').replace(/ he /g, ' e ').replace(/ ha /g, ' wa ').replace(/\\s+/g, '');
    [[/sy([auo])/g, 'sh$1'], [/ty([auo])/g, 'ch$1'], [/z?jy([auo])/g, 'j$1'], [/zy([auo])/g, 'j$1'], [/si/g, 'shi'], [/ti/g, 'chi'], [/tu/g, 'tsu'], [/(^|[^sc])hu/g, '$1fu'], [/zi/g, 'ji'], [/cch/g, 'tch'], [/ou/g, 'o'], [/([aeiou])\\1+/g, '$1'], [/n+/g, 'n']].forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }
  if (L === 'zh') return s.replace(/[0-9]/g, '').replace(/v/g, 'u').replace(/[^a-z]/g, '');
  if (L === 'ru') {
    s = s.replace(/[^a-z]/g, '');
    [[/shch|sch|sh/g, 'S'], [/zh/g, 'Z'], [/kh/g, 'H'], [/ch/g, 'C'], [/tz|ts/g, 'C'], [/c/g, 'C'], [/j/g, 'y'], [/w/g, 'v'], [/x/g, 'H'], [/h/g, 'H'], [/ye/g, 'e'], [/i?y([aueo])/g, 'y$1'], [/iy$|yy$|ij$/g, 'i'], [/(.)\\1+/g, '$1']].forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }
  return s.replace(/[^a-z]/g, '');
}
function plainLat(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/\\(.*?\\)/g, '').replace(/[^a-z]/g, ''); }""")
rep("""function judge(input, alts, lang) {
  var n = norm(input, lang); if (!n) return false;
  var best = 99;
  for (var i = 0; i < alts.length; i++) { var a = norm(alts[i], lang); if (a === n) return 'ok'; best = Math.min(best, lev(a, n)); }
  var L = n.length, tol = L >= 12 ? 2 : L >= 5 ? 1 : 0;
  return best <= tol ? 'typo' : false;
}""", """function judge(input, alts, lang, it) {
  var n = norm(input, lang); if (!n) return false;
  var best = 99, L = n.length;
  for (var i = 0; i < alts.length; i++) { var a = norm(alts[i], lang); if (a === n) return 'ok'; best = Math.min(best, lev(a, n)); }
  var cjk = lang !== 'pt' && CJK() && !/[a-z]/.test(n);
  var tol = cjk ? (L >= 8 ? 1 : 0) : L >= 12 ? 2 : L >= 5 ? 1 : 0;
  if (lang !== 'pt' && it && NONLAT() && /[a-z]/i.test(input)) {
    var pairs = [];
    (it.r || []).forEach(function (r) { pairs.push([latCanon(input, LANG), latCanon(r, LANG)]); });
    if (it.h) pairs.push(LANG === 'ru' ? [plainLat(input), plainLat(it.h)] : [latCanon(input, LANG), latCanon(String(it.h).replace(/\\(.*?\\)/g, ''), LANG)]);
    for (var k = 0; k < pairs.length; k++) {
      if (!pairs[k][1]) continue;
      if (pairs[k][0] === pairs[k][1]) return 'ok';
      var d = lev(pairs[k][0], pairs[k][1]), LL = pairs[k][1].length;
      if (d <= (LL >= 12 ? 2 : LL >= 5 ? 1 : 0)) best = Math.min(best, -1);
    }
    if (best === -1) return 'typo';
  }
  return best <= tol ? 'typo' : false;
}""")

# ---------- robô com fantasia por idioma (só roupa/acessório) ----------
rep("""var ROBOT_SVG = '<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg"><g class="rob">' +""",
"""var ROBOT_HEAD = '<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg"><g class="rob">' +""")
rep(""" '<rect x="52" y="148" width="96" height="66" rx="18" fill="#ff7a1a" stroke="#2b3440" stroke-width="5"/>' +
 '<rect x="70" y="162" width="60" height="30" rx="8" fill="#1b2430"/><text x="100" y="183" text-anchor="middle" font-family="monospace" font-weight="900" font-size="15" fill="#ffcf3d">EN</text>' +
 '<rect x="30" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="#2b3440" stroke-width="4"/><rect x="150" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="#2b3440" stroke-width="4"/>' +
 '</g></svg>';""", """ '<rect x="52" y="148" width="96" height="66" rx="18" fill="#ff7a1a" stroke="#2b3440" stroke-width="5"/>';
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
function robotSVG(lang) {
  var o = OUTFIT[lang] || OUTFIT.en, code = String(lang || 'en').toUpperCase();
  return ROBOT_HEAD + (o.stripes || '') + (o.body || '') +
    '<rect x="70" y="162" width="60" height="30" rx="8" fill="#1b2430"/><text x="100" y="183" text-anchor="middle" font-family="monospace" font-weight="900" font-size="15" fill="#ffcf3d">' + code + '</text>' +
    ROBOT_ARMS + (o.top || '') + (o.side || '') + '</g></svg>';
}
var ROBOT_SVG = robotSVG('en');
var ROBOT_IDS = ['homeRobot', 'lessonRobot', 'resRobot', 'ghRobot', 'authRobot', 'payRobot', 'wkRobot', 'mpRobot', 'faseRobot', 'feRobot', 'gfRobot', 'exRobot', 'lpRobot'];
function paintRobots() { ROBOT_SVG = robotSVG(LANG); ROBOT_IDS.forEach(function (id) { var e = $(id); if (e) e.innerHTML = ROBOT_SVG; }); }""")
rep("""['homeRobot', 'lessonRobot', 'resRobot', 'ghRobot', 'authRobot', 'payRobot', 'wkRobot', 'mpRobot', 'faseRobot', 'feRobot', 'gfRobot'].forEach(function (id) { $(id).innerHTML = ROBOT_SVG; });""",
    "paintRobots();")

# ---------- clipes do robô filtrados pelo idioma ----------
rep("function pickIdx(cat) { var arr = CL[cat], i;", "function clipsOf(cat) { var a = (CL[cat] || []).filter(function (c) { return !c.L || c.L === LANG; }); return a.length ? a : (CL[cat] || []); }\nfunction pickIdx(cat) { var arr = clipsOf(cat), i;")
rep("""  if (!S.set.xing) { beep(BEEPS[cat] || BEEPS.praise); return MILD[cat] || 'Bip.'; }
  var arr = CL[cat], i;""", """  if (!S.set.xing) { beep(BEEPS[cat] || BEEPS.praise); return MILD[cat] || 'Bip.'; }
  var arr = clipsOf(cat), i; if (!arr.length) return '';""")
rep("var MILD = { fintro:", "var MILD = { exit: 'Bip. Deseja mesmo sair?', quitlesson: 'Bip. Sair da lição? O progresso dela será perdido.', fintro:")

# ---------- áudio da lição com fallback de voz do aparelho no idioma do curso ----------
rep("""function playEn(src, slow) {
  stopRobot();
  if (cur) { try { cur.pause(); } catch (e) {} }
  var a = new Audio(src); a.volume = vol(); if (slow) { a.playbackRate = 0.65; a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = true; }
  cur = a; var p = a.play(); if (p && p.catch) p.catch(function () {});
}""", """var A2T = null;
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
}""")

# ---------- progresso por idioma ----------
rep("function isDone(u, l) { return !!S.done[u + '.' + l]; }", "function isDone(u, l) { return !!PG().done[u + '.' + l]; }")
rep("  var nm = Object.keys(S.mistakes).length;", "  var nm = Object.keys(PG().mistakes).length;")
rep("""  var ids = Object.keys(S.mistakes).sort(function (a, b) { return S.mistakes[b] - S.mistakes[a]; }).slice(0, 8), items = [];
  ids.forEach(function (id) { var p = id.split('.').map(Number); var L = C[p[0]] && C[p[0]].lessons[p[1]]; if (L && L.items[p[2]]) items.push(Object.assign({ id: id }, L.items[p[2]])); else delete S.mistakes[id]; });
  var pool = poolFor(C.length - 1);
  return shuffle(items).map(function (it) { var s = isSentence(it); return mkEx(pick(s ? ['tiles_pt2en', 'type_pt2en', 'listen_type'] : ['mc_pt2en', 'type_pt2en', 'listen_type', 'listen_pick']), it, pool); });""",
"""  var MS = PG().mistakes, ids = Object.keys(MS).sort(function (a, b) { return MS[b] - MS[a]; }).slice(0, 8), items = [];
  ids.forEach(function (id) { var p = id.split('.').map(Number); var L = C[p[0]] && C[p[0]].lessons[p[1]]; if (L && L.items[p[2]]) items.push(Object.assign({ id: id }, L.items[p[2]])); else delete MS[id]; });
  var pool = poolFor(C.length - 1), kpool = poolFor(C.length - 1, true);
  return shuffle(items).map(function (it) {
    if (it.k) return mkEx(pick(['mc_pt2en', 'mc_en2pt', 'listen_pick']), it, kpool);
    var s = isSentence(it); return mkEx(pick(s ? ['tiles_pt2en', 'type_pt2en', 'listen_type'] : ['mc_pt2en', 'type_pt2en', 'listen_type', 'listen_pick']), it, pool);
  });""")
rep("  if (id) S.mistakes[id] = (S.mistakes[id] || 0) + 1;", "  if (id) { var MS = PG().mistakes; MS[id] = (MS[id] || 0) + 1; }")
rep("  if (LS.review && e.it && S.mistakes[e.it.id]) { S.mistakes[e.it.id]--; if (S.mistakes[e.it.id] <= 0) delete S.mistakes[e.it.id]; save(); }",
    "  var MS = PG().mistakes; if (LS.review && e.it && MS[e.it.id]) { MS[e.it.id]--; if (MS[e.it.id] <= 0) delete MS[e.it.id]; save(); }")
rep("  if (!LS.review) S.done[LS.u + '.' + LS.l] = true;", "  if (!LS.review) PG().done[LS.u + '.' + LS.l] = true;")
rep("    var prog = { done: S.done, mistakes: S.mistakes, lastDay: S.lastDay, streak: S.streak, daily: S.daily, fases: S.fases || {}, badges: S.badges || {}, faseCk: S.faseCk || {} };",
    "    var prog = { done: S.done, mistakes: S.mistakes, lastDay: S.lastDay, streak: S.streak, daily: S.daily, fases: S.fases || {}, badges: S.badges || {}, faseCk: S.faseCk || {}, by: S.by || {}, course: S.course || '' };")
rep("""  if (src.daily && src.daily.day === today() && (!dst.daily || dst.daily.day !== today() || src.daily.xp > dst.daily.xp)) dst.daily = src.daily;
}""", """  if (src.daily && src.daily.day === today() && (!dst.daily || dst.daily.day !== today() || src.daily.xp > dst.daily.xp)) dst.daily = src.daily;
  dst.by = dst.by || {};
  Object.keys(src.by || {}).forEach(function (lg) {
    var a = dst.by[lg] || (dst.by[lg] = { done: {}, mistakes: {} }), b = src.by[lg] || {};
    a.done = a.done || {}; a.mistakes = a.mistakes || {};
    Object.keys(b.done || {}).forEach(function (k) { a.done[k] = true; });
    if (b.mistakes && !Object.keys(a.mistakes).length) a.mistakes = b.mistakes;
  });
  if (!dst.course && src.course) dst.course = src.course;
}""")

# fases especiais: só no inglês
rep("function faseOf(u) { for (var i = 0; i < FZ.length; i++)", "function faseOf(u) { if (LANG !== 'en') return null; for (var i = 0; i < FZ.length; i++)")

# ---------- exercícios: lições de alfabeto (k), rótulos no idioma, dica de pronúncia ----------
rep("function poolFor(u) { var p = []; for (var x = 0; x <= Math.min(C.length - 1, u + 1); x++) C[x].lessons.forEach(function (L, l) { p = p.concat(itemsOf(x, l)); }); return p; }",
    "function poolFor(u, k) { var p = []; for (var x = 0; x <= Math.min(C.length - 1, u + 1); x++) C[x].lessons.forEach(function (L, l) { p = p.concat(itemsOf(x, l)); }); return p.filter(function (it) { return !!it.k === !!k; }); }")
rep("function words(s) { return s.split(' ').length; }", "function words(s) { return String(s).split(' ').filter(Boolean).length; }")
rep("""  var ans = it[lang][0].replace(/[?!.,]/g, '').split(' ');""", """  var ans = it[lang][0].replace(/[?!.,¿¡？！。、，]/g, '').split(' ').filter(Boolean);""")
rep("""  shuffle(pool).forEach(function (p) { p[lang][0].replace(/[?!.,]/g, '').split(' ').forEach(function (w) {""",
    """  shuffle(pool).forEach(function (p) { p[lang][0].replace(/[?!.,¿¡？！。、，]/g, '').split(' ').filter(Boolean).forEach(function (w) {""")
rep("""function genLesson(items, pool, sp) {
  var r1 = [], r2 = [];""", """function genLesson(items, pool, sp, k) {
  var r1 = [], r2 = [];
  if (k) { /* alfabeto/kana/tons: só múltipla escolha, escuta e pares */
    items.forEach(function (it, i) { r1.push(mkEx(['mc_en2pt', 'listen_pick'][i % 2], it, pool)); r2.push(mkEx(['mc_pt2en', 'listen_pick', 'mc_en2pt'][i % 3], it, pool)); });
    var o = shuffle(r1); if (items.length >= 4) o.push({ type: 'match', items: shuffle(items).slice(0, 5) });
    return o.concat(shuffle(r2));
  }""")
rep("  LS = { u: u, l: l, review: false, q: genLesson(itemsOf(u, l), poolFor(u), C[u].lessons[l].sp), pos: 0, right: 0, wrong: 0, xp: 0 };",
    "  var KL = !!C[u].lessons[l].k;\n  LS = { u: u, l: l, review: false, q: genLesson(itemsOf(u, l), poolFor(u, KL), C[u].lessons[l].sp, KL), pos: 0, right: 0, wrong: 0, xp: 0 };")
rep("function sayBtn(src) {", "function hintH(it) { return it && it.h && !it.k ? '<div class=\"hint\">🗣️ ' + esc(it.h) + '</div>' : ''; }\nfunction optH(o) { return '<button class=\"opt\" data-v=\"' + esc(o) + '\">' + esc(disp(o)) + '</button>'; }\nfunction sayBtn(src) {")
rep("""  if (e.type === 'mc_pt2en') {
    h = '<div class="kind">Escolha a tradução</div><div class="q">Como se diz “' + esc(it.pt[0]) + '”?</div><div class="opts">' + e.opts.map(function (o) { return '<button class="opt" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
  } else if (e.type === 'mc_en2pt') {
    h = '<div class="kind">O que significa?</div><div class="q">' + sayBtn(it.a) + '“' + esc(it.en[0]) + '”</div><div class="opts">' + e.opts.map(function (o) { return '<button class="opt" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
  } else if (e.type === 'listen_pick') {
    h = '<div class="kind">Escute e escolha</div><div class="q">O que tu ouviu?</div><div class="speak"><button class="play">🔊</button><button class="play slow">🐢</button></div><div class="opts">' + e.opts.map(function (o) { return '<button class="opt" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
  } else if (e.type === 'listen_type') {
    h = '<div class="kind">Escute e escreva em inglês</div><div class="speak"><button class="play">🔊</button><button class="play slow">🐢</button></div><textarea class="inp" id="inp" placeholder="Digite o que ouviu…" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>';
  } else if (e.type === 'type_pt2en') {
    h = '<div class="kind">Escreva em inglês</div><div class="q">“' + esc(it.pt[0]) + '”</div><textarea class="inp" id="inp" placeholder="Digite em inglês…" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false"></textarea>';
  } else if (e.type === 'tiles_pt2en' || e.type === 'tiles_en2pt') {
    var toEn = e.type === 'tiles_pt2en';
    h = '<div class="kind">Traduza esta frase</div><div class="q">' + (toEn ? '“' + esc(it.pt[0]) + '”' : sayBtn(it.a) + '“' + esc(it.en[0]) + '”') + '</div><div class="answer" id="ansRow"></div><div class="bank" id="bank">' + e.tiles.map(function (t, i) { return '<button class="tile" data-i="' + i + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  } else if (e.type === 'speak') {
    h = '<div class="kind">🎤 Fale em inglês</div><div class="q">' + sayBtn(it.a) + '“' + esc(it.en[0]) + '”</div><div class="muted" style="margin:-8px 0 10px">' + esc(it.pt[0]) + '</div>' +""",
"""  var lat = NONLAT() ? ' (vale em letras latinas)' : '';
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
    h = '<div class="kind">🎤 Fale em ' + LN() + '</div><div class="q">' + sayBtn(it.a) + '<span class="tg">“' + esc(disp(it.en[0])) + '”</span></div>' + hintH(it) + '<div class="muted" style="margin:-4px 0 10px">' + esc(it.pt[0]) + '</div>' +""")
rep("""    h = '<div class="kind">Junte os pares</div><div class="q">Toque no inglês e no português que combinam</div><div class="match">';
    for (var i = 0; i < L.length; i++) h += '<button class="tile" data-side="en" data-id="' + L[i].id + '" data-a="' + esc(L[i].a) + '">' + esc(L[i].en[0]) + '</button>""",
"""    h = '<div class="kind">Junte os pares</div><div class="q">' + (e.items[0] && e.items[0].k ? 'Junte a escrita com a leitura' : 'Toque no ' + LN() + ' e no português que combinam') + '</div><div class="match">';
    for (var i = 0; i < L.length; i++) h += '<button class="tile" data-side="en" data-id="' + L[i].id + '" data-a="' + esc(L[i].a) + '">' + esc(disp(L[i].en[0])) + '</button>""")
rep("""  else if (e.tiles) res = judge(ans, e.it[lang], lang) === 'ok' ? 'ok' : false;
  else res = judge(ans, e.it[lang], lang);""", """  else if (e.tiles) res = judge(ans, e.it[lang], lang) === 'ok' ? 'ok' : false;
  else res = judge(ans, e.it[lang], lang, e.it);""")
rep("""$('shAns').innerHTML = typoFix ? 'Quase perfeito, cuidado com a escrita:<b>' + esc(typoFix) + '</b>' : '';""",
    """$('shAns').innerHTML = typoFix ? 'Quase perfeito, cuidado com a escrita:<b>' + esc(disp(typoFix)) + '</b>' + (e && e.it && e.it.h && !e.it.k && e.type !== 'mc_en2pt' && e.type !== 'tiles_en2pt' ? '<span style="font-size:14px;opacity:.8">🗣️ ' + esc(e.it.h) + '</span>' : '') : '';""")
rep("""(e.type === 'speak' ? 'O certo era:' : 'Resposta certa:') + '<b>' + esc(correctText(e)) + '</b>' + (lang === 'en' ? '' : '<span style="font-size:14px;opacity:.8">(' + esc(e.it.en[0]) + ')</span>');""",
    """(e.type === 'speak' ? 'O certo era:' : 'Resposta certa:') + '<b>' + esc(disp(correctText(e))) + '</b>' + (lang === 'en' ? (e.it.h && !e.it.k ? '<span style="font-size:14px;opacity:.8">🗣️ ' + esc(e.it.h) + '</span>' : '') : '<span style="font-size:14px;opacity:.8">(' + esc(disp(e.it.en[0])) + ')</span>');""")

# ---------- fala no idioma do curso ----------
rep("      if (native()) { window.AndroidSpeech.start('en-US'); return; }\n      var R = webSR(); rec = new R(); rec.lang = 'en-US';",
    "      var asr = (CMETA[LANG] || {}).asr || 'en-US';\n      if (native()) { window.AndroidSpeech.start(asr); return; }\n      var R = webSR(); rec = new R(); rec.lang = asr;")
rep("function speakOn() { return SR.supported() && S.set.speak !== false && Date.now() > (S.noSpeak || 0); }",
    "function speakOn() { return SR.supported() && S.set.speak !== false && Date.now() > (S.noSpeak || 0) && !((S.spOff || {})[LANG] > Date.now()); }")
rep("""function spWords(s) {
  s = String(s).replace(/\\b\\d+\\b/g, function (d) { return NUMW[+d] || d; });
  return norm(s, 'en').split(' ').filter(Boolean);
}
function sameW(a, b) {
  if (a === b) return true;
  for (var i = 0; i < SOUND.length; i++)""", """var NUMS = { en: NUMW,
  es: { 1: 'uno', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis', 7: 'siete', 8: 'ocho', 9: 'nueve', 10: 'diez', 20: 'veinte', 30: 'treinta', 100: 'cien' },
  fr: { 1: 'un', 2: 'deux', 3: 'trois', 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept', 8: 'huit', 9: 'neuf', 10: 'dix', 20: 'vingt', 30: 'trente', 100: 'cent' },
  ru: { 1: 'один', 2: 'два', 3: 'три', 4: 'четыре', 5: 'пять', 6: 'шесть', 7: 'семь', 8: 'восемь', 9: 'девять', 10: 'десять', 20: 'двадцать', 30: 'тридцать', 100: 'сто' },
  ja: { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十', 20: '二十', 30: '三十', 100: '百' },
  zh: { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十', 20: '二十', 30: '三十', 100: '一百' } };
function spWords(s) {
  var nw = NUMS[LANG] || NUMW;
  s = String(s).replace(/\\d+/g, function (d) { return nw[+d] || d; });
  if (CJK()) return norm(s, LANG).split('');   /* japonês/chinês: compara caractere a caractere */
  return norm(s, LANG).split(' ').filter(Boolean);
}
function sameW(a, b) {
  if (a === b) return true;
  if (LANG !== 'en') return a.length >= 5 && b.length >= 5 && lev(a, b) <= 1;
  for (var i = 0; i < SOUND.length; i++)""")
rep("      var tw = spWords(t), r = alignW(hw, tw); r.tol = Math.floor(tw.length / 4);",
    "      var tw = spWords(t), r = alignW(hw, tw); r.tol = Math.floor(tw.length / (CJK() ? 3 : 4));")
rep("""  best.html = best.marks.map(function (x) { return '<span class="hw ' + x[1] + '">' + esc(x[0]) + '</span>'; }).join(' ');""",
    """  best.html = best.marks.map(function (x) { return '<span class="hw ' + x[1] + '">' + esc(x[0]) + '</span>'; }).join(CJK() ? '' : ' ');""")
rep("""        if (/not-allowed|permission|denied|service-not-allowed/i.test(code)) toast(""",
"""        if (/erro-1[23]|language|unavailable|not-supported/i.test(code)) { skipSpeakLang(); return; }
        if (/not-allowed|permission|denied|service-not-allowed/i.test(code)) toast(""")
rep("""  $('skipSp').onclick = function () {""", """  function skipSpeakLang() {  /* o celular não reconhece fala neste idioma: pula a fala sem castigo (volta a tentar amanhã) */
    S.spOff = S.spOff || {}; S.spOff[LANG] = Date.now() + 864e5; save();
    LS.q = LS.q.filter(function (x, k) { return k < LS.pos || x.type !== 'speak'; }); LS.total = Math.max(1, LS.q.length);
    toast('Reconhecimento de voz em ' + LN() + ' indisponível neste aparelho. Pulei a fala.');
    if (LS.pos >= LS.q.length) finish(); else renderEx();
  }
  $('skipSp').onclick = function () {""")
rep("""  $('spInfo').textContent = SR.supported() ? (Date.now() < (S.noSpeak || 0) ? 'Pausado até ' + new Date(S.noSpeak).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Fale em inglês no microfone')""",
    """  $('spInfo').textContent = SR.supported() ? (Date.now() < (S.noSpeak || 0) ? 'Pausado até ' + new Date(S.noSpeak).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Fale em ' + LN() + ' no microfone')""")
rep("toast('Progresso zerado. Do zero, igual teu inglês.');", "toast('Progresso zerado. Do zero, igual teu ' + LN() + '.');")
rep("""  var set = S.set, xp = S.xp; S = fresh(); S.set = set; S.xp = xp; save(); syncProgress();""",
    """  if (LANG !== 'en') { S.by[LANG] = { done: {}, mistakes: {} }; save(); syncProgress(); $('mSettings').classList.remove('on'); renderHome(); toast('Progresso de ' + LN() + ' zerado.'); return; }
  var set = S.set, xp = S.xp, by = S.by, crs = S.course; S = fresh(); S.set = set; S.xp = xp; S.by = by; S.course = crs; save(); syncProgress();""")

# ---------- config: idioma + foto ----------
rep("  $('setAcc').textContent = ME ? ME.apelido + (EMAIL ? ' · ' + EMAIL : '') : '—';",
    "  $('setAcc').textContent = ME ? ME.apelido + (EMAIL ? ' · ' + EMAIL : '') : '—';\n  $('setLang').textContent = (CMETA[LANG] || {}).flag + ' ' + (CMETA[LANG] || {}).name;")

# ---------- saída: confirmação no tom do robô ----------
rep("""$('btnLogout').onclick = function () { ask(S.set.xing ? 'Vai sair, arregão? Teu progresso fica salvo na nuvem.' : 'Sair da conta?', function () { $('mSettings').classList.remove('on'); logout(); }); };""",
    """$('btnLogout').onclick = function () { confirmExit('logout', function () { $('mSettings').classList.remove('on'); logout(); }); };""")
rep("""  ask(S.set.xing ? 'Vai fugir, é, arregão? Sair da lição?' : 'Sair da lição? O progresso desta lição será perdido.', function () {
  stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent();
  });""", """  confirmExit('lesson', function () {
  stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent();
  });""")
rep("""  ask(S.set.xing ? 'Vai fugir do mistério, arregão? Tu volta do último checkpoint.' : 'Sair da fase? Tu volta do último checkpoint.', function () {""",
    """  confirmExit('fase', function () {""")
rep("""function ask(text, yes) {""", """/* 2.7: "Ficar" (destacado, padrão) / "Sair", com o robô falando */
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
function ask(text, yes) {""")
rep("""  if (m) { if (m.id === 'mSettings')""", """  if (m && m.id === 'mLang' && !LANG_READY) return true;
  if (m) { if (m.id === 'mExit') $('exStay').onclick(); else if (m.id === 'mSettings')""")
rep("""  if ($('liga').classList.contains('on') || $('perfil').classList.contains('on') || $('assinar').classList.contains('on')) { goTab('home'); return true; }
  return false;
};""", """  if ($('liga').classList.contains('on') || $('perfil').classList.contains('on') || $('assinar').classList.contains('on')) { goTab('home'); return true; }
  /* tela inicial: APK 2.7+ pergunta antes de fechar (ponte AndroidApp); APK antigo fecha direto como antes */
  if (window.AndroidApp && window.AndroidApp.exit) { confirmExit('app', function () { try { window.AndroidApp.exit(); } catch (e) {} }); return true; }
  return false;
};""")

# ---------- login: idioma do curso + foto ----------
rep("""    S.xp = ME.xp_total + (S.pendXp || 0);
    save(); syncProgress(); flushXp(); flushLives(); loadStore();""", """    S.xp = ME.xp_total + (S.pendXp || 0);
    loadExtra();
    save(); syncProgress(); flushXp(); flushLives(); loadStore();""")
rep("""function enterApp(interactive) {
  $('authLoading').style.display = 'none';""", """function enterApp(interactive) {
  $('authLoading').style.display = 'none';
  /* curso: quem já estudava inglês continua no inglês; aluno novo escolhe o idioma */
  if (!S.course && Object.keys(S.done || {}).length) { S.course = 'en'; save(); }
  setCourse(S.course || 'en', false);
  if (!S.course) { setTimeout(function () { openLangPick(true); }, interactive ? 2700 : 300); }""")
rep("""async function refreshMe() {
  var was = subActive();
  try { var me = await rpc('get_me'); if (me) { ME = me; cacheMe(); } } catch (e) {}""", """async function refreshMe() {
  var was = subActive(), av = ME ? ME.avatar_url : undefined;
  try { var me = await rpc('get_me'); if (me) { ME = me; if (me.avatar_url === undefined && av !== undefined) ME.avatar_url = av; cacheMe(); } } catch (e) {}""")
rep("""function syncProgress() {
  remSync();""", """function syncCourse() { if (sb && UID) sb.from('profiles').update({ course: LANG }).eq('id', UID).then(function () {}, function () {}); }
async function loadExtra() {  /* foto (coluna avatar_url, 2.7) — fora do get_me pra não mexer nele */
  try { var r = await sb.from('profiles').select('avatar_url,course').eq('id', UID).single(); if (r && r.data && ME) { ME.avatar_url = r.data.avatar_url || null; cacheMe(); } } catch (e) {}
}
function syncProgress() {
  remSync();""")

# ---------- perfil: foto ----------
rep("""  var h = '<div class="card2"><div class="prof"><div class="ava">' + esc((m.first_name || m.apelido || '?').charAt(0).toUpperCase()) + '</div>""",
    """  var h = '<div class="card2"><div class="prof"><button class="ava avbtn" id="btnAva" aria-label="Trocar foto">' + avaInner(m.avatar_url, m.first_name || m.apelido) + '<span class="avcam">📷</span></button>""")
rep("""  $('btnPfSub').onclick = function () { openPaywall(false); };""", """  $('btnPfSub').onclick = function () { openPaywall(false); };
  $('btnAva').onclick = openPhoto;""")

# ---------- liga: foto + denunciar ----------
rep("""      h += '<div class="rk' + (up ? ' up' : down ? ' down' : '') + (r.me ? ' me' : '') + (r.bot ? ' bot' : '') + '"><span class="ps">' + medal + '</span><span class="nm">' + esc(r.name) + (r.me ? ' (tu)' : '') + '</span><span class="xp">' + r.xp + ' XP</span></div>';""",
    """      var av = r.bot ? '<span class="lav bot">🤖</span>' : '<span class="lav' + (r.avatar && !r.me && r.uid ? ' rep" data-uid="' + esc(r.uid) + '" data-nm="' + esc(r.name) : '') + '">' + avaInner(r.avatar, r.name) + '</span>';
      h += '<div class="rk' + (up ? ' up' : down ? ' down' : '') + (r.me ? ' me' : '') + (r.bot ? ' bot' : '') + '"><span class="ps">' + medal + '</span>' + av + '<span class="nm">' + esc(r.name) + (r.me ? ' (tu)' : '') + '</span><span class="xp">' + r.xp + ' XP</span></div>';""")
rep("""  body.innerHTML = h;
  if ($('lgRobot'))""", """  body.innerHTML = h;
  body.querySelectorAll('.lav.rep').forEach(function (b) { b.onclick = function () { reportPhoto(b.dataset.uid, b.dataset.nm); }; });
  if ($('lgRobot'))""")
rep("""    h += '</div><p class="muted" style="text-align:center">🤖 = robô rival (completa o grupo quando tem pouca gente). Robôs não ganham troféu.</p>';""",
    """    h += '</div><p class="muted" style="text-align:center">🤖 = robô rival (completa o grupo quando tem pouca gente). Robôs não ganham troféu.<br>Foto imprópria? Toca nela pra denunciar.</p>';""")

# ---------- blocos novos (antes das fases) ----------
rep("""/* ================= v2.1: FASES ESPECIAIS""", r"""/* ================= 2.7: IDIOMA DO CURSO ================= */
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
    return '<button class="lpb' + (c === LANG && !first ? ' on' : '') + '" data-c="' + c + '"><span class="lpf">' + (m.flag || '') + '</span><span class="lpn"><b>' + esc(m.name || c) + '</b><small>' + (k[0] ? k[0] + ' de ' + k[1] + ' lições feitas' : 'do zero · ' + k[1] + ' lições') + (c === 'ru' ? ' · alfabeto cirílico' : c === 'ja' ? ' · hiragana e katakana' : c === 'zh' ? ' · mandarim, pinyin e tons' : c === 'es' ? ' · da Espanha' : '') + '</small></span></button>';
  }).join('');
  $('lpClose').style.display = first ? 'none' : '';
  $('mLang').classList.add('on'); mood('lpRobot', 'smug');
}
$('lpList').onclick = function (e) {
  var b = e.target.closest('.lpb'); if (!b) return;
  var c = b.dataset.c, changed = c !== LANG || !S.course;
  setCourse(c, true); LANG_READY = true; $('mLang').classList.remove('on'); $('mSettings').classList.remove('on');
  show('home'); renderHome(); scrollToCurrent();
  if (changed) { mood('homeRobot', 'smug'); $('homeSay').textContent = S.set.xing ? 'Agora é ' + LN() + ' na marra. Bora, seu mula!' : 'Curso de ' + LN() + ' selecionado.'; toast((CMETA[c] || {}).flag + ' Curso de ' + LN()); }
};
$('lpClose').onclick = function () { if (!LANG_READY) return; $('mLang').classList.remove('on'); };
$('btnLang').onclick = function () { openLangPick(false); };

/* ================= 2.7: FOTO DE PERFIL ================= */
function avaInner(url, name) {
  var ch = esc(String(name || '?').trim().charAt(0).toUpperCase() || '?');
  return /^https:\/\//.test(url || '') ? '<img src="' + esc(url) + '" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode(\'' + ch + '\'))">' : ch;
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
    var up = await sb.storage.from('avatars').upload(UID + '.jpg', blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '60' });
    if (up.error) throw up.error;
    var pub = sb.storage.from('avatars').getPublicUrl(UID + '.jpg').data.publicUrl + '?v=' + Date.now();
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

/* ================= v2.1: FASES ESPECIAIS""")

# home: chip do curso
rep("""  $('homeSay').textContent = S.set.xing ? pick(HOME_SAYS) : 'Bip-bop. Pronto para estudar?';""",
    """  $('homeSay').textContent = S.set.xing ? pick(HOME_SAYS) : 'Bip-bop. Pronto para estudar?';
  var cm = CMETA[LANG] || {}; $('courseChip').innerHTML = (cm.flag || '') + ' Curso de <b>' + esc(cm.name || '') + '</b><span>trocar</span>';""")
rep("var HOME_SAYS = ['E aí, vai estudar ou vai ficar me olhando?', 'Toca na lição que tá piscando, gênio.', 'Cada erro, um xingamento. Bora?', 'Inglês na marra: do jeito que tu merece.',",
    "var HOME_SAYS = ['E aí, vai estudar ou vai ficar me olhando?', 'Toca na lição que tá piscando, gênio.', 'Cada erro, um xingamento. Bora?', 'Idioma na marra: do jeito que tu merece.',")
open(P, 'w', encoding='utf-8').write(s)
print('ok', len(s))
