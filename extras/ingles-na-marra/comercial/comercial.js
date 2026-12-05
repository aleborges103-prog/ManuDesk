/* Idiomas na Marra — gerador do comercial "como funciona" (painel admin).
   Base pré-renderizada (vídeo) + final desenhado em <canvas> com os preços salvos no banco,
   falados com clipes pré-gravados (pt-BR-AntonioNeural). Grava com MediaRecorder (mp4 quando dá, senão webm).
   Também roda no Node só pra calcular a fala/linha do tempo (testes). */
(function (root) {
'use strict';
var W0 = 1080, H0 = 1920;
var OR = '#ff7a1a', OR2 = '#d9600a', INK = '#2b2f38', YEL = '#ffd640', WHITE = '#ffffff', GREEN = '#2b9446', RED = '#e5484d';
var DOTS = [[257.002, 1044.92, 18.879, 0.442, 3.93], [70.771, 25.283, 30.099, 0.304, 1.472], [1075.296, 902.906, 30.075, 0.391, 4.013], [162.666, 1218.932, 30.833, 0.409, 4.655], [725.124, 122.94, 28.198, 0.436, 1.892], [33.493, 1661.812, 21.346, 0.488, 5.519], [771.26, 1768.509, 19.479, 0.52, 2.792], [1010.434, 1687.424, 12.339, 0.254, 1.363], [1042.719, 837.431, 25.04, 0.32, 3.185], [416.736, 673.748, 24.042, 0.434, 5.678], [736.541, 1783.576, 30.554, 0.596, 4.216], [176.148, 1652.424, 33.151, 0.562, 3.574], [770.922, 405.36, 29.959, 0.429, 1.79], [68.537, 1639.57, 33.755, 0.235, 5.028], [443.299, 289.47, 17.053, 0.508, 5.481], [47.725, 1179.902, 11.079, 0.487, 2.078]];
var DEF_LINKS = { apk: 'is.gd/idiomasnamarraapk', web: 'is.gd/idiomasnamarraapp' };  // 2.9.5: web = link permanente (segue o main)
var PLAN_CLIP = { mensal: 'p_mensal', semestral: 'p_semestral', anual: 'p_anual' };

/* ---------------------------------------------------------------- utilidades */
function clamp(x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.max(a, Math.min(b, x)); }
function easeOut(x) { x = clamp(x); return 1 - Math.pow(1 - x, 3); }
function easeIn(x) { x = clamp(x); return x * x * x; }
function back(x) { x = clamp(x); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
function pmod(a, n) { return ((a % n) + n) % n; }
function money(v) { var c = Math.round(Number(v || 0) * 100); return 'R$ ' + Math.floor(c / 100) + ',' + ('0' + (c % 100)).slice(-2); }

/* ---------------------------------------------------------------- fala dos preços */
// Sequência de clipes que fala um preço: "quarenta e nove reais" + "e noventa centavos"
function priceClips(price) {
  var c = Math.round(Number(price || 0) * 100), r = Math.floor(c / 100), ce = c % 100, out = [];
  if (!(c > 0)) return ['gratis'];
  if (r >= 1000) return ['e_tela'];
  if (r > 0) {
    if (r < 100) out.push('r' + r);
    else { var h = Math.floor(r / 100), rr = r % 100; if (rr === 0) out.push('h' + h + 'r'); else { out.push('h' + h + 'e'); out.push('r' + rr); } }
  }
  if (ce > 0) out.push((r > 0 ? 'c' : 'k') + ce); // abaixo de R$ 1: "cinquenta centavos" (sem o "e")
  return out;
}
function normPlans(plans) {
  return (plans || []).filter(function (p) { return p && p.price != null && !isNaN(Number(p.price)); }).slice(0, 4).map(function (p) {
    return { id: String(p.id || ''), name: String(p.name || p.id || 'Plano'), months: Number(p.months) || 1, price: Number(p.price) };
  });
}
// Linha do tempo do final (segundos a partir do corte): eventos de áudio + deixas visuais
function schedule(plans, vox) {
  var C = vox.clips, ev = [], t = 0, P = normPlans(plans);
  function d(k) { return C[k] ? C[k][1] : 0; }
  function say(k, at) { if (C[k]) ev.push({ t: at, k: k }); return at + d(k); }
  ev.push({ t: 0, k: 'sfx_whoosh', sfx: 1 });
  t = say('e_intro', 0.3) + 0.15;
  var cards = [], spoken = [];
  P.forEach(function (p, i) {
    cards.push(t); ev.push({ t: t, k: 'sfx_pop', sfx: 1 });
    var nm = PLAN_CLIP[p.id.toLowerCase()] || PLAN_CLIP[p.name.toLowerCase()];
    var seq = (nm ? [nm] : []).concat(priceClips(p.price)); spoken.push(seq);
    seq.forEach(function (k, j) { t = say(k, t + (j === 0 ? 0 : (j === 1 && nm ? 0.06 : 0.02))); });
    t += 0.3;
  });
  var pix = t; t = say('e_pix', t) + 0.3;
  var cta = t; ev.push({ t: cta - 0.18, k: 'sfx_whoosh', sfx: 1 }); ev.push({ t: cta + 0.05, k: 'sfx_fanfare', sfx: 1 });
  t = say('e_cta', cta + 0.4);
  var dur = t + 1.5;
  return { ev: ev, cards: cards, pix: pix, cta: cta, dur: Math.round(dur * 1000) / 1000, spoken: spoken, plans: P };
}

/* ---------------------------------------------------------------- desenho (coordenadas lógicas 1080x1920) */
var A = { bg: null, icon: null, fontOk: false };
var FA = '"INMAnton", Impact, "Arial Black", sans-serif', FM = '"INMMont", "Montserrat", Arial, sans-serif';
var FE = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
var cache = {};
function mkCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && !root.document) return new OffscreenCanvas(w, h);
  var c = root.document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function background(ctx, T) {
  if (A.bg) ctx.drawImage(A.bg, 0, 0, W0, H0);
  else { var g = ctx.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, OR); g.addColorStop(1, OR2); ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0); }
  var P = 160, off = Math.floor(pmod(T * 70, P)), s = P - off, L = H0 + 2 * P;
  ctx.fillStyle = 'rgba(255,236,200,' + (22 / 255) + ')';
  ctx.beginPath();
  for (var x = -H0 - 2 * P; x < W0 + 2 * P; x += P) {
    ctx.moveTo(x - s, -s); ctx.lineTo(x + 60 - s, -s); ctx.lineTo(x + 60 + L - s, L - s); ctx.lineTo(x + L - s, L - s); ctx.closePath();
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,' + (38 / 255) + ')';
  DOTS.forEach(function (D) {
    var yy = pmod(D[1] - T * 60 * D[3], H0 + 100) - 50, xx = D[0] + 20 * Math.sin(T * D[3] * 2 + D[4]);
    ctx.beginPath(); ctx.arc(xx, yy, D[2], 0, Math.PI * 2); ctx.fill();
  });
}
// legenda grandona: *palavra* = amarelo; [e:😀] = emoji
function parse(line) {
  return line.split(' ').map(function (p) {
    if (p.indexOf('[e:') === 0) return { k: 'e', s: p.slice(3, -1) };
    return { k: (p.charAt(0) === '*' || p.charAt(p.length - 1) === '*') ? 'h' : 'n', s: p.replace(/^\*|\*$/g, '') };
  });
}
function captionImg(line, size, o) {
  o = o || {}; var font = o.font === 'mont' ? FM : FA, weight = o.font === 'mont' ? '800 ' : '', stroke = o.stroke == null ? 12 : o.stroke, maxw = o.maxw || 980;
  var key = [line, size, o.font, stroke, maxw, o.color || '', A.fontOk].join('|');
  if (cache[key]) return cache[key];
  var m = mkCanvas(4, 4).getContext('2d'), toks = parse(line), ws, sp, tw;
  while (true) {
    m.font = weight + size + 'px ' + font; sp = m.measureText(' ').width;
    ws = toks.map(function (t) { if (t.k === 'e') return size * 0.95; return m.measureText(t.s).width; });
    tw = ws.reduce(function (a, b) { return a + b; }, 0) + sp * (ws.length - 1);
    if (tw + 2 * stroke <= maxw || size < 40) break;
    size -= 4;
  }
  var lh = Math.round(size * (o.font === 'mont' ? 1.36 : 1.5)), cw = Math.ceil(tw + 2 * stroke + 10), ch = lh + 2 * stroke + 10;
  var c = mkCanvas(cw, ch), g = c.getContext('2d'); var x = (cw - tw) / 2, y = stroke + 5 + lh / 2;
  g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
  toks.forEach(function (t, i) {
    if (t.k === 'e') { g.font = Math.round(size * 0.8) + 'px ' + FE; g.fillStyle = '#000'; g.fillText(t.s, x, y); }
    else {
      g.font = weight + size + 'px ' + font;
      if (stroke) { g.lineWidth = stroke * 2; g.strokeStyle = INK; g.strokeText(t.s, x, y); }
      g.fillStyle = t.k === 'h' ? (o.hl || YEL) : (o.color || WHITE); g.fillText(t.s, x, y);
    }
    x += ws[i] + sp;
  });
  cache[key] = c; return c;
}
function putCenter(ctx, img, cx, cy, s, rot, alpha) {
  if (s <= 0.01 || alpha === 0) return;
  ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(-rot * Math.PI / 180); if (alpha != null) ctx.globalAlpha = clamp(alpha);
  ctx.scale(s, s); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
}
function pop(ctx, img, cx, cy, u, start, end, rot) {
  var k = (u - start) / 0.28; if (k < 0) return;
  var s = k < 1 ? back(k) : 1;
  if (end != null && u > end - 0.18) s *= clamp((end - u) / 0.18);
  putCenter(ctx, img, cx, cy, s, rot || 0);
}
function linesPop(ctx, lines, cx, top, u, start, end, size, stagger, rot, o) {
  var y = top; stagger = stagger == null ? 0.09 : stagger; rot = rot == null ? -2 : rot;
  lines.forEach(function (ln, i) {
    var img = captionImg(ln, size, o); pop(ctx, img, cx, y + img.height / 2, u, start + i * stagger, end, rot); y += img.height - 18;
  });
}
function iconImg(size) {
  var key = 'icon' + size; if (cache[key] || !A.icon) return cache[key] || null;
  var c = mkCanvas(size, size), g = c.getContext('2d'); rrect(g, 0, 0, size, size, size * 0.22); g.clip(); g.drawImage(A.icon, 0, 0, size, size);
  cache[key] = c; return c;
}
function planSub(p) {
  if (p.months <= 1) return '1 mês de acesso';
  return p.months + ' meses · ' + money(p.price / p.months) + '/mês';
}
function priceCard(p, hot) {
  var key = 'card|' + p.name + '|' + p.months + '|' + p.price + '|' + hot + '|' + A.fontOk;
  if (cache[key]) return cache[key];
  var w = 960, h = 228, c = mkCanvas(w + 16, h + 18), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.31)'; rrect(g, 10, 14, w, h, 40); g.fill();
  g.fillStyle = WHITE; rrect(g, 3, 3, w - 6, h - 6, 40); g.fill(); g.lineWidth = hot ? 12 : 7; g.strokeStyle = hot ? YEL : INK; g.stroke();
  if (hot) { g.lineWidth = 5; g.strokeStyle = INK; rrect(g, 9, 9, w - 18, h - 18, 34); g.stroke(); }
  g.textBaseline = 'middle'; g.fillStyle = INK;
  var nm = String(p.name).toUpperCase(), fs = 82; g.font = fs + 'px ' + FA; while (g.measureText(nm).width > 420 && fs > 40) { fs -= 4; g.font = fs + 'px ' + FA; }
  g.fillText(nm, 50, h / 2 - 26);
  g.font = '700 34px ' + FM; g.fillStyle = '#787c86'; g.fillText(planSub(p), 52, h / 2 + 52);
  var pr = money(p.price), ps = 128; g.font = ps + 'px ' + FA; while (g.measureText(pr).width > 460 && ps > 60) { ps -= 4; g.font = ps + 'px ' + FA; }
  g.textAlign = 'right'; g.fillStyle = GREEN; g.fillText(pr, w - 44, h / 2 + 2);
  cache[key] = c; return c;
}
function linkCard(lab, link) {
  var key = 'link|' + lab + '|' + link + '|' + A.fontOk; if (cache[key]) return cache[key];
  var w = 960, h = 210, c = mkCanvas(w + 14, h + 16), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.31)'; rrect(g, 10, 14, w, h, 44); g.fill();
  g.fillStyle = WHITE; rrect(g, 3, 3, w - 6, h - 6, 44); g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
  g.font = '48px ' + FA; var lw = g.measureText(lab).width;
  g.fillStyle = INK; rrect(g, 34, 26, lw + 40, 66, 18); g.fill();
  g.textBaseline = 'middle'; g.fillStyle = YEL; g.fillText(lab, 54, 60);
  var s = 76; g.font = '800 ' + s + 'px ' + FM; while (g.measureText(link).width > w - 70 && s > 30) { s -= 2; g.font = '800 ' + s + 'px ' + FM; }
  g.textAlign = 'center'; g.fillStyle = OR2; g.fillText(link, w / 2, 152);
  cache[key] = c; return c;
}
function priceStrip(P) {
  var key = 'strip|' + JSON.stringify(P) + '|' + A.fontOk; if (cache[key]) return cache[key];
  var parts = P.map(function (p) { return [p.name, money(p.price)]; });
  var w = 1000, c0 = mkCanvas(4, 4).getContext('2d'), fs = 44, tw;
  function measure() { c0.font = '800 ' + fs + 'px ' + FM; var t = 0; parts.forEach(function (q, i) { t += c0.measureText(q[0] + ' ').width + c0.measureText(q[1]).width + (i ? 60 : 0); }); return t; }
  tw = measure(); while (tw > w - 70 && fs > 22) { fs -= 2; tw = measure(); }
  var h = fs * 2.1, c = mkCanvas(w + 14, Math.ceil(h) + 16), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.31)'; rrect(g, 10, 14, w, h, 30); g.fill();
  g.fillStyle = INK; rrect(g, 3, 3, w - 6, h - 6, 30); g.fill();
  g.textBaseline = 'middle'; g.font = '800 ' + fs + 'px ' + FM; var x = (w - tw) / 2, y = h / 2 + 1;
  parts.forEach(function (q, i) {
    if (i) { g.fillStyle = OR; g.fillText('•', x + 18, y); x += 60; }
    g.fillStyle = WHITE; g.fillText(q[0] + ' ', x, y); x += g.measureText(q[0] + ' ').width;
    g.fillStyle = YEL; g.fillText(q[1], x, y); x += g.measureText(q[1]).width;
  });
  cache[key] = c; return c;
}
function bubbleImg(text) {
  var key = 'bub|' + text + '|' + A.fontOk; if (cache[key]) return cache[key];
  var fs = 50, maxw = 900, m = mkCanvas(4, 4).getContext('2d'); m.font = '800 ' + fs + 'px ' + FM;
  var words = text.split(' '), lines = [], cur = '';
  words.forEach(function (w) { var t = (cur + ' ' + w).trim(); if (m.measureText(t).width <= maxw - 90) cur = t; else { lines.push(cur); cur = w; } }); if (cur) lines.push(cur);
  var lh = Math.round(fs * 1.3), bw = Math.ceil(Math.max.apply(null, lines.map(function (l) { return m.measureText(l).width; })) + 90), bh = lh * lines.length + 70;
  var c = mkCanvas(bw + 40, bh + 120), g = c.getContext('2d'), ox = 10, oy = 40;
  g.fillStyle = 'rgba(0,0,0,0.27)'; rrect(g, ox + 6, oy + 10, bw, bh, 40); g.fill();
  g.fillStyle = WHITE; g.strokeStyle = INK; g.lineWidth = 6; rrect(g, ox, oy, bw, bh, 40); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(ox + 90, oy + bh - 1); g.lineTo(ox + 80, oy + bh + 40); g.lineTo(ox + 150, oy + bh - 1); g.fill(); g.stroke();
  g.fillRect(ox + 93, oy + bh - 8, 52, 6);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.font = '800 ' + fs + 'px ' + FM;
  lines.forEach(function (l, i) { g.fillText(l, ox + bw / 2, oy + 40 + i * lh + lh / 2); });
  g.font = '46px ' + FA; var lw = g.measureText('ROBÔ:').width + 44;
  g.fillStyle = RED; rrect(g, ox + 30, 0, lw, 64, 18); g.fill(); g.lineWidth = 5; g.stroke();
  g.fillStyle = WHITE; g.fillText('ROBÔ:', ox + 30 + lw / 2, 33);
  cache[key] = c; return c;
}
// quadro do final no instante u (s desde o corte); T = tempo absoluto do comercial (fundo contínuo)
function drawEnd(ctx, u, T, S, links) {
  links = links || DEF_LINKS; var P = S.plans, n = P.length;
  background(ctx, T);
  if (u < S.cta) {
    var outK = easeIn(clamp((u - (S.cta - 0.25)) / 0.25)), dx = -W0 * 1.1 * outK;
    linesPop(ctx, ['VIDAS INFINITAS', 'E *SEM ANÚNCIOS:*'], W0 / 2 + dx, 80, u, 0.1, null, 122);
    var gap = n >= 4 ? 232 : 262, y0 = n >= 4 ? 520 : 600;
    for (var i = 0; i < n; i++) {
      var st = S.cards[i] - 0.06, k = clamp((u - st) / 0.32); if (k <= 0) continue;
      var nextT = i + 1 < n ? S.cards[i + 1] : S.pix, hot = u >= S.cards[i] && u < nextT;
      var x = W0 / 2 + (k < 1 ? W0 * (1 - back(k)) : 0) + dx, sc = (n >= 4 ? 0.88 : 1) * (hot ? 1 + 0.03 * Math.sin((u - S.cards[i]) * 9) + 0.02 : 1);
      putCenter(ctx, priceCard(P[i], hot), x, y0 + i * gap, sc, 0);
    }
    var ic = iconImg(300); if (ic) putCenter(ctx, ic, W0 / 2 + dx, 1690 + Math.sin(u * 4) * 10, back(clamp((u - 0.2) / 0.4)) * 0.85, Math.sin(u * 3) * 3);
    if (u >= S.pix) {
      var pk = clamp((u - S.pix) / 0.3), img = captionImg('TUDO NO *PIX!* [e:⚡]', 140);
      putCenter(ctx, img, W0 / 2 + dx, y0 + n * gap - 40, pk < 1 ? back(pk) : 1, -3 + Math.sin(u * 5) * 1.5);
    }
    return;
  }
  var v = u - S.cta, ic2 = iconImg(330);
  if (ic2) putCenter(ctx, ic2, W0 / 2, 330 + Math.sin(v * 3) * 10, back(clamp(v / 0.4)), 0);
  pop(ctx, captionImg('IDIOMAS NA *MARRA*', 140), W0 / 2, 610, v, 0.15);
  pop(ctx, captionImg('o app de idiomas que te xinga', 56, { font: 'mont', stroke: 6 }), W0 / 2, 730, v, 0.3);
  pop(ctx, captionImg('[e:🎁] *GRÁTIS COM VIDAS*', 80, { stroke: 9 }), W0 / 2, 840, v, 0.45, null, -3 + Math.sin(v * 5) * 1.5);
  pop(ctx, linkCard('ANDROID', links.apk), W0 / 2, 1060, v, 0.6);
  pop(ctx, linkCard('IPHONE / PC', links.web), W0 / 2, 1310, v, 0.75);
  pop(ctx, captionImg('BAIXA *AGORA!* [e:👆]', 96), W0 / 2, 1520, v, 0.95);
  if (n) pop(ctx, priceStrip(P), W0 / 2, 1720, v, 1.1);
}

/* ---------------------------------------------------------------- carregamento */
function assetBase() {
  if (root.INM_COMERCIAL_BASE) return root.INM_COMERCIAL_BASE;
  var l = root.location;
  if (l && /^https?:/.test(l.protocol)) return 'comercial/';
  return 'https://raw.githubusercontent.com/aleborges103-prog/ManuDesk/main/extras/ingles-na-marra/comercial/';
}
function fetchBuf(url, onp) {
  return fetch(url, { cache: 'force-cache' }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status + ' em ' + url.split('/').pop());
    var tot = +r.headers.get('content-length') || 0;
    if (!onp || !r.body || !r.body.getReader) return r.arrayBuffer();
    var rd = r.body.getReader(), parts = [], got = 0;
    function pump() { return rd.read().then(function (x) { if (x.done) { var b = new Uint8Array(got), o = 0; parts.forEach(function (p) { b.set(p, o); o += p.length; }); return b.buffer; } parts.push(x.value); got += x.value.length; onp(got, tot); return pump(); }); }
    return pump();
  });
}
function loadImg(buf, type) {
  return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { bad(new Error('imagem')); }; im.src = URL.createObjectURL(new Blob([buf], { type: type })); });
}
var LOADED = null;
function pickBase(man) {
  var v = root.document.createElement('video'), forced = root.INM_COMERCIAL_FORCE;
  if (forced) return man.base[forced];
  if (man.base.mp4 && v.canPlayType('video/mp4; codecs="avc1.4D401F, mp4a.40.2"')) return man.base.mp4;
  if (man.base.webm && v.canPlayType('video/webm; codecs="vp9, opus"')) return man.base.webm;
  return man.base.mp4 || man.base.webm;
}
function load(onp) {
  if (LOADED) return LOADED;
  var base = assetBase(), prog = {}, report = function (k, frac, w) { prog[k] = [frac, w]; if (onp) { var a = 0, b = 0; Object.keys(prog).forEach(function (q) { a += prog[q][0] * prog[q][1]; b += prog[q][1]; }); onp(a / b); } };
  LOADED = fetch(base + 'manifest.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); }).then(function (man) {
    var bv = pickBase(man);
    var fonts = Promise.all([['INMAnton', man.fonts.anton, 'normal'], ['INMMont', man.fonts.mont, '100 900']].map(function (f) {
      return fetchBuf(base + f[1]).then(function (b) { var ff = new FontFace(f[0], b, { weight: f[2] }); return ff.load().then(function (x) { root.document.fonts.add(x); }); });
    })).then(function () { A.fontOk = true; }, function () { A.fontOk = false; });
    var imgs = Promise.all([fetchBuf(base + man.bg).then(function (b) { return loadImg(b, 'image/jpeg'); }), fetchBuf(base + man.icon).then(function (b) { return loadImg(b, 'image/png'); })]).then(function (r) { A.bg = r[0]; A.icon = r[1]; });
    var vox = Promise.all([fetch(base + man.voz.json).then(function (r) { return r.json(); }), fetchBuf(base + man.voz.mp3, function (g, t) { report('voz', t ? g / t : 0, 2); })]);
    var vid = fetchBuf(base + bv.file, function (g, t) { report('video', t ? g / t : 0, 10); }).then(function (b) { return URL.createObjectURL(new Blob([b], { type: bv.type })); });
    var bed = fetchBuf(base + man.bed, function (g, t) { report('bed', t ? g / t : 0, 1); });
    return Promise.all([fonts, imgs, vox, vid, bed]).then(function (r) {
      return { man: man, vox: r[2][0], voxBuf: r[2][1], videoUrl: r[3], bedBuf: r[4], baseType: bv.type };
    });
  });
  LOADED.catch(function () { LOADED = null; });
  return LOADED;
}

/* ---------------------------------------------------------------- formato de saída */
var MIMES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,opus',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  if (root.INM_COMERCIAL_MIME) return root.INM_COMERCIAL_MIME;
  for (var i = 0; i < MIMES.length; i++) if (MediaRecorder.isTypeSupported(MIMES[i])) return MIMES[i];
  return '';
}
function supported() {
  var c = root.document && root.document.createElement('canvas');
  return !!(c && c.captureStream && typeof MediaRecorder !== 'undefined' && (root.AudioContext || root.webkitAudioContext) && root.fetch);
}
// WebM do MediaRecorder sai sem "Duration": injeta no Segment/Info pra os players mostrarem o tempo
function fixWebmDuration(blob, ms) {
  var HEAD = Math.min(blob.size, 65536);
  return blob.slice(0, HEAD).arrayBuffer().then(function (ab) {
    var b = new Uint8Array(ab);
    function vlen(x) { for (var i = 0; i < 8; i++) if (x & (0x80 >> i)) return i + 1; return 0; }
    function readSize(p) { var l = vlen(b[p]), v = b[p] & (0xff >> l), unk = v === (0xff >> l); for (var i = 1; i < l; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) unk = false; } return { len: l, val: v, unk: unk }; }
    function readId(p) { var l = vlen(b[p]), v = 0; for (var i = 0; i < l; i++) v = v * 256 + b[p + i]; return { len: l, val: v }; }
    var p = 0, id = readId(p), sz = readSize(p + id.len); if (id.val !== 0x1A45DFA3) return blob;
    p += id.len + sz.len + sz.val;
    id = readId(p); if (id.val !== 0x18538067) return blob;
    var segSz = readSize(p + id.len), segSzPos = p + id.len; p += id.len + segSz.len;
    while (p < b.length - 12) {
      id = readId(p); sz = readSize(p + id.len);
      if (id.val === 0x1549A966) {
        var ps = p + id.len + sz.len, pe = ps + sz.val, q = ps;
        while (q < pe) { var i2 = readId(q), s2 = readSize(q + i2.len); if (i2.val === 0x4489) return blob; q += i2.len + s2.len + s2.val; }
        var dur = new Uint8Array(11); dur[0] = 0x44; dur[1] = 0x89; dur[2] = 0x88; new DataView(dur.buffer).setFloat64(3, ms);
        var newSize = sz.val + 11, hdr = new Uint8Array(id.len + 8); hdr.set(b.subarray(p, p + id.len)); hdr[id.len] = 0x01;
        for (var k = 0; k < 7; k++) hdr[id.len + 1 + k] = Math.floor(newSize / Math.pow(256, 6 - k)) % 256;
        var parts = [b.subarray(0, p), hdr, b.subarray(ps, pe), dur, b.subarray(pe), blob.slice(HEAD)];
        if (!segSz.unk) { // Segment com tamanho conhecido: soma os bytes inseridos
          var add = (hdr.length + 11) - (id.len + sz.len), nv = segSz.val + add, head = new Uint8Array(b.subarray(0, p)), l = segSz.len;
          for (var j = l - 1; j >= 0; j--) { head[segSzPos + j] = (j === 0 ? (0x80 >> (l - 1)) : 0) | (nv % 256); nv = Math.floor(nv / 256); }
          parts[0] = head;
        }
        return new Blob(parts, { type: blob.type });
      }
      if (sz.unk) break;
      p += id.len + sz.len + sz.val;
    }
    return blob;
  }).catch(function () { return blob; });
}

/* ---------------------------------------------------------------- gravação em tempo real */
function generate(opts) {
  opts = opts || {};
  var onp = opts.onProgress || function () { }, links = opts.links || DEF_LINKS, OW = opts.width || 720, OH = Math.round(OW * H0 / W0);
  if (!supported()) return Promise.reject(new Error('Este navegador não grava vídeo (sem MediaRecorder/canvas).'));
  var mime = pickMime();
  return load(function (f) { onp('Baixando o comercial…', f * 0.25); }).then(function (L) {
    var S = schedule(opts.plans, L.vox), baseDur = L.man.base_dur, total = baseDur + S.dur;
    var AC = root.AudioContext || root.webkitAudioContext, ac = new AC();
    return Promise.all([ac.resume(), ac.decodeAudioData(L.voxBuf.slice(0)), ac.decodeAudioData(L.bedBuf.slice(0))]).then(function (r) {
      var voxBuf = r[1], bedBuf = r[2];
      var cv = root.document.createElement('canvas'); cv.width = OW; cv.height = OH; var ctx = cv.getContext('2d');
      var video = root.document.createElement('video'); video.src = L.videoUrl; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto'; video.crossOrigin = 'anonymous';
      var dest = ac.createMediaStreamDestination(), master = ac.createGain(), lim = ac.createDynamicsCompressor();
      lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.08;
      master.connect(lim); lim.connect(dest); if (opts.monitor) lim.connect(ac.destination);
      var msrc = ac.createMediaElementSource(video); msrc.connect(master);
      var stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
      var ro = { videoBitsPerSecond: opts.vbps || 4500000, audioBitsPerSecond: 128000 }; if (mime) ro.mimeType = mime;
      var rec = new MediaRecorder(stream, ro), chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      var G = L.man.gain || {}, endStart = null, done = false, t0 = null, lastDraw = 0;
      function scheduleEnd(at) {
        endStart = at;
        var bed = ac.createBufferSource(), bg = ac.createGain(); bed.buffer = bedBuf; bed.connect(bg); bg.connect(master);
        bg.gain.setValueAtTime(1, at);
        S.ev.forEach(function (e) {
          var c = L.vox.clips[e.k]; if (!c) return;
          var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = voxBuf; s.connect(g); g.connect(master);
          g.gain.value = e.sfx ? (G.sfx || 0.8) : (G.voice || 1);
          s.start(at + e.t, c[0], c[1] + 0.03);
          if (!e.sfx) { // abaixa a música enquanto fala
            var a = at + e.t; bg.gain.setTargetAtTime(G.duck || 0.45, Math.max(at, a - 0.05), 0.04); bg.gain.setTargetAtTime(1, a + c[1] + 0.05, 0.12);
          }
        });
        var fadeAt = at + S.dur - 1.2; bg.gain.setValueAtTime(1, fadeAt); bg.gain.linearRampToValueAtTime(0.0001, at + S.dur);
        bed.start(at); bed.stop(at + S.dur + 0.1);
      }
      return new Promise(function (resolve, reject) {
        function draw() {
          if (done) return;
          var now = ac.currentTime; lastDraw = Date.now();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          if (endStart == null || now < endStart) {
            if (video.readyState >= 2) ctx.drawImage(video, 0, 0, OW, OH);
            var vt = video.currentTime || 0;
            if (endStart == null && (video.ended || vt >= baseDur - 0.25)) scheduleEnd(now + Math.max(0.02, baseDur - vt));
            onp('Gravando o vídeo…', 0.25 + 0.75 * clamp(vt / total));
          } else {
            var u = now - endStart; ctx.setTransform(OW / W0, 0, 0, OH / H0, 0, 0);
            drawEnd(ctx, Math.min(u, S.dur), baseDur + u, S, links);
            onp('Gravando o vídeo…', 0.25 + 0.75 * clamp((baseDur + u) / total));
            if (u >= S.dur) { done = true; setTimeout(function () { rec.stop(); }, 120); return; }
          }
          root.requestAnimationFrame(draw);
        }
        var watchdog = setInterval(function () { if (done) { clearInterval(watchdog); return; } if (Date.now() - lastDraw > 120) draw(); }, 60);
        rec.onstop = function () {
          clearInterval(watchdog); try { video.pause(); } catch (e) { } try { ac.close(); } catch (e) { }
          var type = (rec.mimeType || mime || 'video/webm').split(';')[0], blob = new Blob(chunks, { type: type });
          var isWebm = /webm/.test(type), fin = isWebm ? fixWebmDuration(blob, total * 1000) : Promise.resolve(blob);
          fin.then(function (b) { onp('Pronto!', 1); resolve({ blob: b, type: type, ext: isWebm ? 'webm' : 'mp4', mime: rec.mimeType || mime, duration: total, schedule: S, width: OW, height: OH }); });
        };
        rec.onerror = function (e) { done = true; reject(new Error('Falha na gravação: ' + ((e && e.error && e.error.message) || 'erro'))); };
        video.onerror = function () { done = true; try { rec.stop(); } catch (e) { } reject(new Error('Não consegui tocar o vídeo base neste aparelho.')); };
        video.oncanplay = function () {
          video.oncanplay = null;
          ctx.drawImage(video, 0, 0, OW, OH);
          rec.start(1000);
          video.play().then(function () { root.requestAnimationFrame(draw); }, function (e) { done = true; try { rec.stop(); } catch (x) { } reject(new Error('O aparelho bloqueou o vídeo: ' + e.message)); });
        };
        video.load();
      });
    });
  });
}

var API = { schedule: schedule, priceClips: priceClips, normPlans: normPlans, drawEnd: drawEnd, background: background, load: load, generate: generate,
  pickMime: pickMime, supported: supported, fixWebmDuration: fixWebmDuration, money: money, assets: A, W: W0, H: H0, DEF_LINKS: DEF_LINKS,
  setAssets: function (o) { for (var k in o) A[k] = o[k]; cache = {}; } };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.INMComercial = API;
})(typeof window !== 'undefined' ? window : globalThis);
