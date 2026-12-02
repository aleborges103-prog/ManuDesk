/* Inglês na Marra — app.js (sem dependências) */
(function () {
'use strict';
var C = window.COURSE, CL = window.CLIPS;
var $ = function (id) { return document.getElementById(id); };
var KEY = 'inm_v1', MAXH = 5, REGEN_MS = 20 * 60 * 1000, GOAL = 30;
var UNIT_COLORS = [['#ff7a1a', '#d9600a'], ['#3a8dde', '#2667a8'], ['#e0559b', '#b13a78'], ['#3dbb5b', '#2b9446'], ['#8e5cf0', '#6a3fc4'], ['#f2a516', '#c47f00'], ['#16b3b3', '#0e8585'], ['#e5484d', '#b8323a']];

/* ---------- estado ---------- */
function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function yesterday() { var d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function fresh() { return { done: {}, xp: 0, streak: 0, lastDay: '', hearts: MAXH, heartTs: Date.now(), mistakes: {}, daily: { day: today(), xp: 0 }, set: { xing: true, vol: 90 } }; }
var S;
try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
var F = fresh(); for (var k in F) if (S[k] === undefined) S[k] = F[k];
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function regen() {
  if (S.hearts >= MAXH) { S.heartTs = Date.now(); return; }
  var n = Math.floor((Date.now() - S.heartTs) / REGEN_MS);
  if (n > 0) { S.hearts = Math.min(MAXH, S.hearts + n); S.heartTs += n * REGEN_MS; if (S.hearts >= MAXH) S.heartTs = Date.now(); }
}
function streakAlive() { return S.lastDay === today() || S.lastDay === yesterday(); }
function addXp(n) { if (S.daily.day !== today()) S.daily = { day: today(), xp: 0 }; S.daily.xp += n; S.xp += n; }
function markDay() {
  if (S.lastDay === today()) return;
  S.streak = (S.lastDay === yesterday()) ? S.streak + 1 : 1; S.lastDay = today();
}

/* ---------- utilidades ---------- */
function rnd(n) { return Math.floor(Math.random() * n); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function pick(a) { return a[rnd(a.length)]; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var CONTR = { "i'm": 'i am', "you're": 'you are', "he's": 'he is', "she's": 'she is', "it's": 'it is', "we're": 'we are', "they're": 'they are', "don't": 'do not', "doesn't": 'does not', "isn't": 'is not', "aren't": 'are not', "can't": 'can not', 'cannot': 'can not', "won't": 'will not', "i'll": 'i will', "you'll": 'you will', "what's": 'what is', "where's": 'where is', "that's": 'that is', "i've": 'i have', "i'd": 'i would', "let's": 'let us', "didn't": 'did not', 'im': 'i am', 'youre': 'you are', 'hes': 'he is', 'shes': 'she is', 'its': 'it is', 'were': 'we are', 'theyre': 'they are', 'dont': 'do not', 'doesnt': 'does not', 'isnt': 'is not', 'arent': 'are not', 'cant': 'can not', 'wont': 'will not', 'ill': 'i will', 'whats': 'what is', 'wheres': 'where is', 'thats': 'that is', 'ive': 'i have', 'id': 'i would', 'lets': 'let us', 'didnt': 'did not', 'ok': 'okay', 'tá': 'esta', 'pra': 'para', 'pro': 'para o' };
function norm(s, lang) {
  s = String(s).toLowerCase().replace(/[’`´]/g, "'").trim();
  s = s.split(/\s+/).map(function (w) { var c = w.replace(/^[^\w'à-ú]+|[^\w'à-ú]+$/g, ''); return CONTR[c] || w; }).join(' ');
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/-/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  if (lang === 'pt') s = s.replace(/^(eu|nos|a gente) /, '');
  return s;
}
function lev(a, b) {
  var m = a.length, n = b.length, d = [], i, j; if (!m) return n; if (!n) return m;
  for (i = 0; i <= m; i++) d[i] = [i];
  for (j = 0; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
/* retorna 'ok', 'typo' ou false */
function judge(input, alts, lang) {
  var n = norm(input, lang); if (!n) return false;
  var best = 99;
  for (var i = 0; i < alts.length; i++) { var a = norm(alts[i], lang); if (a === n) return 'ok'; best = Math.min(best, lev(a, n)); }
  var L = n.length, tol = L >= 12 ? 2 : L >= 5 ? 1 : 0;
  return best <= tol ? 'typo' : false;
}
function toast(t) { var e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('on'); }, 2200); }

/* ---------- robô (SVG próprio) ---------- */
var ROBOT_SVG = '<svg viewBox="0 0 200 230" xmlns="http://www.w3.org/2000/svg"><g class="rob">' +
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
 '<rect x="52" y="148" width="96" height="66" rx="18" fill="#ff7a1a" stroke="#2b3440" stroke-width="5"/>' +
 '<rect x="70" y="162" width="60" height="30" rx="8" fill="#1b2430"/><text x="100" y="183" text-anchor="middle" font-family="monospace" font-weight="900" font-size="15" fill="#ffcf3d">EN</text>' +
 '<rect x="30" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="#2b3440" stroke-width="4"/><rect x="150" y="156" width="20" height="44" rx="10" fill="#9db0c4" stroke="#2b3440" stroke-width="4"/>' +
 '</g></svg>';
['homeRobot', 'lessonRobot', 'resRobot', 'ghRobot'].forEach(function (id) { $(id).innerHTML = ROBOT_SVG; });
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
var BEEPS = { insult: [[520, .14], [330, .22]], gameover: [[440, .16], [370, .16], [300, .16], [220, .3]], praise: [[660, .08], [990, .12]], end: [[523, .1], [659, .1], [784, .1], [1046, .2]], perfect: [[523, .1], [659, .1], [784, .1], [1046, .2]], greet: [[700, .08], [900, .08]], refill: [[600, .08], [800, .08], [1000, .1]] };
var MILD = { insult: 'Bip-bop. Resposta incorreta.', gameover: 'Bip. Corações esgotados.', praise: 'Bip! Correto.', end: 'Bip-bip! Lição concluída.', perfect: 'Bip-bip! Lição perfeita.', greet: 'Bip-bop. Olá, aluno.', refill: 'Bip. Corações recarregados.' };
function stopRobot() { if (curRobot) { try { curRobot.pause(); } catch (e) {} curRobot = null; } document.querySelectorAll('.rob.talk').forEach(function (r) { r.classList.remove('talk'); }); }
/* toca um clipe aleatório da categoria sem repetir o anterior; retorna o texto (legenda) */
function playClip(cat, robotId) {
  stopRobot();
  if (!S.set.xing) { beep(BEEPS[cat] || BEEPS.praise); return MILD[cat] || 'Bip.'; }
  var arr = CL[cat], i;
  do { i = rnd(arr.length); } while (arr.length > 1 && i === last[cat]);
  last[cat] = i;
  var a = new Audio(arr[i].a); a.volume = vol(); curRobot = a;
  var r = robotId ? rob(robotId) : null;
  if (r) { a.addEventListener('playing', function () { if (curRobot === a) r.classList.add('talk'); }); var off = function () { r.classList.remove('talk'); }; a.addEventListener('ended', off); a.addEventListener('pause', off); a.addEventListener('error', off); }
  var p = a.play(); if (p && p.catch) p.catch(function () {});
  return arr[i].t;
}
function playEn(src, slow) {
  stopRobot();
  if (cur) { try { cur.pause(); } catch (e) {} }
  var a = new Audio(src); a.volume = vol(); if (slow) { a.playbackRate = 0.65; a.preservesPitch = a.mozPreservesPitch = a.webkitPreservesPitch = true; }
  cur = a; var p = a.play(); if (p && p.catch) p.catch(function () {});
}

/* ---------- home / mapa ---------- */
var HOME_SAYS = ['E aí, vai estudar ou vai ficar me olhando?', 'Toca na lição que tá piscando, gênio.', 'Cada erro, um xingamento. Bora?', 'Inglês na marra: do jeito que tu merece.', 'Hoje eu tô com o xingamento afiado.'];
function gIndex(u, l) { var g = 0; for (var i = 0; i < u; i++) g += C[i].lessons.length; return g + l; }
function isDone(u, l) { return !!S.done[u + '.' + l]; }
function unlocked(u, l) {
  if (u === 0 && l === 0) return true;
  if (l > 0) return isDone(u, l - 1);
  return isDone(u - 1, C[u - 1].lessons.length - 1);
}
function nextLesson() { for (var u = 0; u < C.length; u++) for (var l = 0; l < C[u].lessons.length; l++) if (!isDone(u, l)) return [u, l]; return null; }
function renderHome() {
  regen(); save();
  $('hStreak').textContent = streakAlive() ? S.streak : 0;
  $('hXp').textContent = S.xp; $('hHearts').textContent = S.hearts;
  var dx = S.daily.day === today() ? S.daily.xp : 0;
  $('goalBar').style.width = Math.min(100, dx / GOAL * 100) + '%'; $('goalTxt').textContent = Math.min(dx, 999) + '/' + GOAL + ' XP';
  $('homeSay').textContent = S.set.xing ? pick(HOME_SAYS) : 'Bip-bop. Pronto para estudar?';
  var nx = nextLesson(), off = [0, 56, 80, 56, 0, -56, -80, -56], h = '';
  C.forEach(function (U, u) {
    var col = UNIT_COLORS[u % UNIT_COLORS.length], ul = unlocked(u, 0);
    h += '<div class="unit' + (ul ? '' : ' locked') + '" style="background:' + col[0] + '"><div class="ui">' + U.i + '</div><div><small>Unidade ' + (u + 1) + '</small><b>' + esc(U.t) + '</b></div></div><div class="path">';
    U.lessons.forEach(function (L, l) {
      var d = isDone(u, l), un = unlocked(u, l), c = nx && nx[0] === u && nx[1] === l;
      var cls = d ? 'done' : un ? (c ? 'cur' : '') : 'locked';
      var ic = d ? '✔' : un ? (l === U.lessons.length - 1 ? '🏆' : '★') : '🔒';
      h += '<button class="node ' + cls + '" data-u="' + u + '" data-l="' + l + '" style="--c:' + col[0] + ';--c2:' + col[1] + ';transform:translateX(' + off[gIndex(u, l) % off.length] + 'px)" aria-label="' + esc(L.t) + '">' + ic + (c ? '<span class="tip">COMEÇAR</span>' : '') + '<span class="lbl">' + esc(L.t) + '</span></button>';
    });
    h += '</div>';
  });
  $('map').innerHTML = h;
  var nm = Object.keys(S.mistakes).length;
  $('btnReview').textContent = '🔁 Revisar' + (nm ? ' (' + nm + ')' : '');
  $('btnReview').disabled = !nm;
  $('btnGo').textContent = nx ? 'Continuar' : 'Refazer';
}
$('map').addEventListener('click', function (e) {
  var b = e.target.closest('.node'); if (!b) return;
  var u = +b.dataset.u, l = +b.dataset.l;
  if (!unlocked(u, l)) { toast(S.set.xing ? 'Trancada, apressadinho. Termina a anterior.' : 'Lição bloqueada.'); return; }
  startLesson(u, l);
});
$('btnGo').onclick = function () { var nx = nextLesson() || [0, 0]; startLesson(nx[0], nx[1]); };
$('btnReview').onclick = function () { startReview(); };
function scrollToCurrent() { var n = document.querySelector('.node.cur'), sc = $('homeScroll'); if (!n) return; var y = n.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 280; sc.scrollTop = y < 250 ? 0 : y; }

function show(id) { document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); }); }

/* ---------- geração de exercícios ---------- */
function itemsOf(u, l) { return C[u].lessons[l].items.map(function (it, i) { return Object.assign({ id: u + '.' + l + '.' + i }, it); }); }
function poolFor(u) { var p = []; for (var x = 0; x <= Math.min(C.length - 1, u + 1); x++) C[x].lessons.forEach(function (L, l) { p = p.concat(itemsOf(x, l)); }); return p; }
function words(s) { return s.split(' ').length; }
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
  var ans = it[lang][0].replace(/[?!.,]/g, '').split(' ');
  var have = {}; ans.forEach(function (w) { have[w.toLowerCase()] = 1; });
  var extra = [];
  shuffle(pool).forEach(function (p) { p[lang][0].replace(/[?!.,]/g, '').split(' ').forEach(function (w) { if (!have[w.toLowerCase()] && extra.length < 3 && words(p[lang][0]) > 1) { have[w.toLowerCase()] = 1; extra.push(w); } }); });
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
function genLesson(items, pool) {
  var r1 = [], r2 = [];
  items.forEach(function (it, i) {
    var s = isSentence(it), E = s ? EASY_S : EASY_W, H = s ? HARD_S : HARD_W;
    r1.push(mkEx(E[i % E.length], it, pool));
    r2.push(mkEx(H[(i + 1) % H.length], it, pool));
  });
  var out = shuffle(r1);
  if (items.length >= 4) out.push({ type: 'match', items: shuffle(items).slice(0, 5) });
  return out.concat(shuffle(r2));
}
function genReview() {
  var ids = Object.keys(S.mistakes).sort(function (a, b) { return S.mistakes[b] - S.mistakes[a]; }).slice(0, 8), items = [];
  ids.forEach(function (id) { var p = id.split('.').map(Number); var L = C[p[0]] && C[p[0]].lessons[p[1]]; if (L && L.items[p[2]]) items.push(Object.assign({ id: id }, L.items[p[2]])); else delete S.mistakes[id]; });
  var pool = poolFor(C.length - 1);
  return shuffle(items).map(function (it) { var s = isSentence(it); return mkEx(pick(s ? ['tiles_pt2en', 'type_pt2en', 'listen_type'] : ['mc_pt2en', 'type_pt2en', 'listen_type', 'listen_pick']), it, pool); });
}

/* ---------- lição ---------- */
var LS = null; // estado da lição em andamento
function startLesson(u, l) {
  regen();
  if (S.hearts <= 0) { openHearts(false); return; }
  LS = { u: u, l: l, review: false, q: genLesson(itemsOf(u, l), poolFor(u)), pos: 0, right: 0, wrong: 0, xp: 0 };
  LS.total = LS.q.length; beginLesson(C[u].lessons[l].t);
}
function startReview() {
  var q = genReview(); if (!q.length) { toast('Sem erros pra revisar. Milagre.'); return; }
  LS = { review: true, q: q, pos: 0, right: 0, wrong: 0, xp: 0, total: q.length }; beginLesson('Revisão de erros');
}
function beginLesson(title) {
  show('lesson'); $('lHearts').textContent = S.hearts; mood('lessonRobot', null);
  var ft = LS.q[0].type, auto = ft === 'listen_pick' || ft === 'listen_type' || ft === 'mc_en2pt';
  var g = (!auto && Math.random() < 0.6) ? playClip('greet', 'lessonRobot') : (S.set.xing ? 'Lição: ' + title + '. Não me decepciona.' : 'Lição: ' + title + '.');
  $('lessonSay').textContent = g;
  renderEx();
}
var answered = false, getAnswer = null;
function setReady(v) { $('btnCheck').disabled = !v; }
function progress() { $('progBar').style.width = Math.min(100, LS.right / LS.total * 100) + '%'; }
function sayBtn(src) { return '<button class="say" data-src="' + esc(src) + '" aria-label="Ouvir">🔊</button>'; }
function renderEx() {
  progress(); answered = false; getAnswer = null; setReady(false);
  $('sheet').className = 'sheet'; $('btnCheck').style.display = '';
  var e = LS.q[LS.pos], it = e.it, h = '', box = $('ex');
  $('lbody').scrollTop = 0;
  if (e.type === 'mc_pt2en') {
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
  } else if (e.type === 'match') {
    var L = shuffle(e.items), R = shuffle(e.items);
    h = '<div class="kind">Junte os pares</div><div class="q">Toque no inglês e no português que combinam</div><div class="match">';
    for (var i = 0; i < L.length; i++) h += '<button class="tile" data-side="en" data-id="' + L[i].id + '" data-a="' + esc(L[i].a) + '">' + esc(L[i].en[0]) + '</button><button class="tile" data-side="pt" data-id="' + R[i].id + '">' + esc(R[i].pt[0]) + '</button>';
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
        var t = playClip('insult', 'lessonRobot'); $('lessonSay').textContent = t;
        if (!penalized) { penalized = true; loseHeart(a.dataset.id); if (S.hearts <= 0) { answered = true; setTimeout(gameOver, 900); } }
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
  else res = judge(ans, e.it[lang], lang);
  if (e.opts) $('ex').querySelectorAll('.opt').forEach(function (b) { if (b.dataset.v === correctText(e)) b.classList.add('good'); else if (b.classList.contains('sel') && !res) b.classList.add('wrong'); });
  var ta = $('inp'); if (ta) ta.readOnly = true;
  if (res) onCorrect(res === 'typo' ? correctText(e) : null, e.type); else onWrong(e);
}
function loseHeart(id) {
  S.hearts = Math.max(0, S.hearts - 1); if (S.hearts < MAXH && S.heartTs > Date.now() - 1000) S.heartTs = Date.now();
  if (id) S.mistakes[id] = (S.mistakes[id] || 0) + 1;
  $('lHearts').textContent = S.hearts; LS.wrong++; save();
}
function onCorrect(typoFix, type) {
  LS.right++; LS.xp += 2; progress();
  var e = LS.q[LS.pos];
  if (LS.review && e.it && S.mistakes[e.it.id]) { S.mistakes[e.it.id]--; if (S.mistakes[e.it.id] <= 0) delete S.mistakes[e.it.id]; save(); }
  mood('lessonRobot', 'smug');
  var say = '';
  if (Math.random() < 0.38) say = playClip('praise', 'lessonRobot'); else { beep([[784, .07, 'triangle'], [1175, .12, 'triangle']]); say = pick(['Hm.', 'Ok, passou.', 'Tá.', 'Certo. Próxima.', 'Sorte.']); if (!S.set.xing) say = 'Correto.'; }
  $('lessonSay').textContent = say;
  var sh = $('sheet'); sh.className = 'sheet on good';
  $('shTitle').innerHTML = '✅ ' + pick(['Mandou bem!', 'Acertou!', 'Isso aí!', 'Correto!']);
  $('shSub').textContent = say.length > 8 ? '“' + say + '”' : '';
  $('shAns').className = 'ans' + (typoFix ? ' on' : ''); $('shAns').innerHTML = typoFix ? 'Quase perfeito, cuidado com a escrita:<b>' + esc(typoFix) + '</b>' : '';
  $('btnNext').className = 'btn ok'; $('btnCheck').style.display = 'none';
  if (type === 'match') $('shSub').textContent = 'Todos os pares certos.';
}
function onWrong(e) {
  loseHeart(e.it.id);
  if (S.hearts > 0) LS.q.push(Object.assign({}, e)); // volta no fim da lição
  mood('lessonRobot', 'angry');
  var t = playClip('insult', 'lessonRobot');
  $('lessonSay').textContent = t;
  var sh = $('sheet'); sh.className = 'sheet on bad';
  $('shTitle').innerHTML = '❌ ' + (S.set.xing ? 'Errou!' : 'Incorreto');
  $('shSub').textContent = '“' + t + '”';
  var lang = (e.type === 'mc_en2pt' || e.type === 'tiles_en2pt') ? 'pt' : 'en';
  $('shAns').className = 'ans'; $('shAns').innerHTML = 'Resposta certa:<b>' + esc(correctText(e)) + '</b>' + (lang === 'en' ? '' : '<span style="font-size:14px;opacity:.8">(' + esc(e.it.en[0]) + ')</span>');
  setTimeout(function () { $('shAns').classList.add('on'); }, 700);
  $('btnNext').className = 'btn bad'; $('btnCheck').style.display = 'none';
}
$('btnNext').onclick = function () {
  if (S.hearts <= 0 && !LS.review) { gameOver(); return; }
  if (S.hearts <= 0 && LS.review) { gameOver(); return; }
  mood('lessonRobot', null);
  LS.pos++;
  if (LS.pos >= LS.q.length) finish(); else renderEx();
};
$('btnQuit').onclick = function () {
  ask(S.set.xing ? 'Vai fugir, é, arregão? Sair da lição?' : 'Sair da lição? O progresso desta lição será perdido.', function () {
  stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent();
  });
};
function gameOver() {
  stopRobot();
  $('ghTitle').textContent = 'Acabaram os corações!';
  openHearts(true);
}
function openHearts(fromLesson) {
  $('mHearts').classList.add('on'); mood('ghRobot', 'angry');
  var t = playClip('gameover', 'ghRobot');
  $('ghTxt').textContent = '“' + t + '” — Os corações voltam sozinhos, 1 a cada 20 minutos.';
  $('btnGhReview').style.display = Object.keys(S.mistakes).length ? '' : 'none';
  $('mHearts').dataset.from = fromLesson ? '1' : '';
}
$('btnBeg').onclick = function () {
  S.hearts = MAXH; S.heartTs = Date.now(); save(); mood('ghRobot', 'smug');
  var t = playClip('refill', 'ghRobot'); $('ghTxt').textContent = '“' + t + '”';
  setTimeout(function () { $('mHearts').classList.remove('on'); if (LS && $('mHearts').dataset.from) { $('lHearts').textContent = S.hearts; LS.pos++; if (LS.pos >= LS.q.length) finish(); else { mood('lessonRobot', null); renderEx(); } } else { renderHome(); } }, 1600);
};
$('btnGhReview').onclick = function () { $('mHearts').classList.remove('on'); stopRobot(); LS = null; startReviewForHeart(); };
$('btnGhHome').onclick = function () { $('mHearts').classList.remove('on'); stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent(); };
function startReviewForHeart() { var q = genReview(); if (!q.length) { show('home'); renderHome(); return; } LS = { review: true, heartBonus: true, q: q, pos: 0, right: 0, wrong: 0, xp: 0, total: q.length }; if (S.hearts <= 0) S.hearts = 1; beginLesson('Revisão de erros'); }
function finish() {
  var perfect = LS.wrong === 0, xp = LS.xp + (LS.review ? 0 : 10) + (perfect && !LS.review ? 5 : 0);
  addXp(xp); markDay();
  if (!LS.review) S.done[LS.u + '.' + LS.l] = true; else if (S.hearts < MAXH) S.hearts++;
  save();
  show('result'); mood('resRobot', 'smug');
  var t = playClip(perfect && !LS.review ? 'perfect' : 'end', 'resRobot');
  $('resTitle').textContent = LS.review ? 'Revisão feita!' : (perfect ? 'Lição perfeita!' : 'Lição concluída!');
  $('resSay').textContent = t;
  $('resXp').textContent = '+' + xp;
  var tot = LS.right + LS.wrong; $('resAcc').textContent = (tot ? Math.round(LS.right / tot * 100) : 100) + '%';
  $('resStreak').textContent = '🔥 ' + S.streak;
}
$('btnResOk').onclick = function () { stopRobot(); LS = null; show('home'); renderHome(); scrollToCurrent(); };

/* ---------- configurações ---------- */
function renderSet() { $('swXing').classList.toggle('on', S.set.xing); $('vol').value = S.set.vol; }
$('btnSettings').onclick = function () { renderSet(); $('mSettings').classList.add('on'); };
$('btnCloseSet').onclick = function () { $('mSettings').classList.remove('on'); stopRobot(); renderHome(); };
$('mSettings').onclick = function (e) { if (e.target === $('mSettings')) $('btnCloseSet').onclick(); };
$('swXing').onclick = function () { S.set.xing = !S.set.xing; save(); renderSet(); };
$('vol').oninput = function () { S.set.vol = +this.value; save(); if (curRobot) curRobot.volume = vol(); };
$('btnTest').onclick = function () { toast(playClip('insult')); };
$('btnReset').onclick = function () {
  ask('Zerar todo o progresso? Não tem volta.', function () {
  var set = S.set; S = fresh(); S.set = set; save(); $('mSettings').classList.remove('on'); renderHome(); toast('Progresso zerado. Do zero, igual teu inglês.');
  });
};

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
  if (m) { if (m.id === 'mSettings') $('btnCloseSet').onclick(); else if (m.id === 'mHearts') $('btnGhHome').onclick(); else m.classList.remove('on'); return true; }
  if ($('lesson').classList.contains('on')) { $('btnQuit').onclick(); return true; }
  if ($('result').classList.contains('on')) { $('btnResOk').onclick(); return true; }
  return false;
};

/* ---------- inicialização ---------- */
renderHome(); scrollToCurrent();
setInterval(function () { if ($('home').classList.contains('on')) { var h = S.hearts; regen(); if (h !== S.hearts) { save(); $('hHearts').textContent = S.hearts; } } }, 30000);
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});
window.__INM = { S: function () { return S; }, LS: function () { return LS; }, norm: norm, judge: judge };
})();
