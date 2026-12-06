/* FireLove — filtro de números (ESPELHO EXATO de public.fl_tem_numero / fl_num_conta no banco, sql/05_seguranca_plataforma.sql).
   Regra (1.4.1): NENHUM número em chat, posts, comentários, bio, apelido, lives.
   1) Qualquer dígito bloqueia: 0-9 (também 9@2@9, 9.2.9, 9 2 9, 9-a-2), largura total ０-９, ①②, ❶, 𝟗 (matemáticos),
      sobrescritos/subscritos ²³¹⁴₉, keycap 9️⃣ e 🔟, romanos unicode Ⅻ, árabe/devanágari etc.
   2) Texto normalizado: minúsculas, sem acento, tudo que não é letra vira separador.
   3) Números por extenso: bloqueia SEQUÊNCIA de 2+ palavras-número ("nove dois", "dez e meia", "nove e dois"),
      ou 3+ palavras "fortes" na mesma mensagem. Palavras fracas (um, uma, meia, cem, mil) SOZINHAS passam
      ("um beijo", "comprei uma meia", "mil beijos"); par de fracas só bloqueia com um/meia ("um um", "meia um", "um meia").
   4) Letras soltas (n.o.v.e, n o v e, n-o-v-e): 3+ letras seguidas são juntadas; se contiver palavra-número forte, bloqueia.
   5) Palavras quebradas ("no ve do is", "se te oi to"): pedaços curtos (até 3 letras) seguidos são juntados; bloqueia se
      formarem 2+ palavras-número ("se te" sozinho = 1 palavra, passa). Palavras coladas ("novedois") também bloqueiam.
   6) Mensagens seguidas (chat): as do mesmo casal para o mesmo casal nos últimos 2 min + a nova somando 3+
      dígitos/palavras-número fortes (ou mensagens só com números) bloqueiam a nova (número picado em várias mensagens).
   "o"→"0" (leet) não precisa de regra: qualquer dígito já bloqueia. */
(function (root) {
  var FORTE = ['zero', 'dois', 'duas', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'catorze', 'quinze', 'dezesseis', 'dezasseis', 'dezessete', 'dezoito', 'dezenove', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  var FRACO = ['um', 'uma', 'meia', 'cem', 'mil'];
  var PAR_FRACO = ['um', 'meia'];
  var PALAVRAS = 'quatrocentos|seiscentos|setecentos|oitocentos|novecentos|quinhentos|trezentos|dezasseis|dezesseis|dezessete|cinquenta|duzentos|quarenta|catorze|quatorze|dezenove|noventa|sessenta|setenta|oitenta|dezoito|quatro|cinco|trinta|eleven|twelve|cento|treze|quinze|vinte|three|seven|eight|zero|dois|duas|tres|seis|meia|sete|oito|nove|onze|doze|four|five|nine|uma|dez|cem|mil|one|two|six|ten|um|e';
  var RX_ALL = new RegExp('^(' + PALAVRAS + ')+$');
  var RX_PAL = new RegExp('(' + PALAVRAS + ')', 'g');
  var RX_FORTE = /(zero|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quinze|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|one|two|three|four|five|six|seven|eight|nine)/;
  var RX_DIG, RX_DIG_G;
  try { RX_DIG_G = new RegExp('[\\p{N}\\u20E3\\u{1F51F}\\u{1F100}-\\u{1F10C}\\u3007]', 'gu'); }
  catch (e) { RX_DIG_G = /[0-9\uFF10-\uFF19\u00B2\u00B3\u00B9\u2070\u2074-\u2079\u2080-\u2089\u2460-\u249B\u24EA-\u24FF\u2776-\u2793\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u20E3\u3007]|\uD835[\uDFCE-\uDFFF]|\uD83D\uDD1F/g; }
  RX_DIG = new RegExp(RX_DIG_G.source, RX_DIG_G.flags.replace('g', ''));
  function semAcento(s) { return String(s).normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function nPal(s) { var m = s.match(RX_PAL) || []; return m.filter(function (x) { return x !== 'e'; }).length; }
  function tokens(t) { return semAcento(t).toLowerCase().replace(/[^a-z]+/g, ' ').split(' ').filter(Boolean); }
  /* junta 3+ letras soltas seguidas em '#run' */
  function juntar(toks) {
    var merged = [], run = '';
    function fecha() { if (run.length >= 3) merged.push('#' + run); else for (var i = 0; i < run.length; i++) merged.push(run[i]); run = ''; }
    toks.forEach(function (k) { if (k.length === 1) run += k; else { fecha(); merged.push(k); } });
    fecha();
    return merged;
  }
  /* pedaços curtos (<=3 letras) seguidos que juntos formam 2+ palavras-número ("no ve do is") */
  function quebradas(toks) {
    var run = [], achou = false;
    function fecha() {
      if (run.length >= 2) { var j = run.join(''); if (RX_ALL.test(j) && RX_FORTE.test(j) && nPal(j) >= 2) achou = true; }
      run = [];
    }
    toks.forEach(function (k) { if (k.length <= 3) run.push(k); else fecha(); });
    fecha();
    return achou;
  }
  function temNumero(t) {
    if (!t) return false;
    t = String(t);
    if (RX_DIG.test(t)) return true;
    var toks = tokens(t);
    if (quebradas(toks)) return true;
    var merged = juntar(toks);
    var forte = 0, seq = 0, seqForte = false, ant = '';
    for (var i = 0; i < merged.length; i++) {
      var k = merged[i];
      if (k[0] === '#') { if (RX_FORTE.test(k.slice(1))) return true; seq = 0; seqForte = false; ant = ''; continue; }
      if (k === 'e' && seq > 0) continue;
      if (FORTE.indexOf(k) >= 0) { forte++; seq++; seqForte = true; }
      else if (FRACO.indexOf(k) >= 0) {
        if (seq > 0 && PAR_FRACO.indexOf(k) >= 0 && PAR_FRACO.indexOf(ant) >= 0) return true;   /* um um / meia um / um meia */
        seq++;
      }
      else if (k.length >= 6 && RX_ALL.test(k) && RX_FORTE.test(k)) return true;
      else { seq = 0; seqForte = false; }
      ant = k;
      if ((seq >= 2 && seqForte) || seq >= 3) return true;
      if (forte >= 3) return true;
    }
    return false;
  }
  /* quanto "número" há numa mensagem (para o número picado em várias mensagens) */
  function contaNumero(t) {
    if (!t) return 0;
    t = String(t);
    var d = (t.match(RX_DIG_G) || []).length;
    var toks = tokens(t), merged = juntar(toks), n = 0, so = merged.length > 0;
    merged.forEach(function (k) {
      if (k[0] === '#') { var c = nPal(k.slice(1)); if (c && RX_FORTE.test(k.slice(1))) n += c; else so = false; return; }
      if (FORTE.indexOf(k) >= 0) n++;
      else if (FRACO.indexOf(k) >= 0 || k === 'e') { /* fraca: só conta se a mensagem for só números */ }
      else if (k.length >= 4 && RX_ALL.test(k) && RX_FORTE.test(k)) n += nPal(k);
      else if (toks.length > 0) so = false;
    });
    if (so) n += merged.filter(function (k) { return FRACO.indexOf(k) >= 0; }).length;
    return d + n;
  }
  /* recentes: textos do mesmo casal, na mesma conversa, nos últimos 2 min */
  function picado(recentes, novo) {
    var n = contaNumero(novo); if (!n) return false;
    (recentes || []).forEach(function (r) { n += contaNumero(r); });
    return n >= 3;
  }
  var Filtro = { temNumero: temNumero, contaNumero: contaNumero, picado: picado, JANELA_MS: 120000, MSG: 'Não é permitido enviar números no FireLove.' };
  root.Filtro = Filtro;
  if (typeof module !== 'undefined' && module.exports) module.exports = Filtro;
})(typeof window !== 'undefined' ? window : globalThis);
