/* FireLove — filtro de números (mesma regra do banco: public.fl_tem_numero).
   Bloqueia dígitos (inclusive unicode/emoji), números por extenso em sequência,
   letras soltas formando número (n.o.v.e) e palavras coladas (novedois). */
(function (root) {
  var FORTE = ['zero', 'dois', 'duas', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'catorze', 'quinze', 'dezesseis', 'dezasseis', 'dezessete', 'dezoito', 'dezenove', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  var FRACO = ['um', 'uma', 'meia', 'cem', 'mil'];
  var RX_ALL = /^(zero|um|uma|dois|duas|tres|quatro|cinco|seis|meia|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezasseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|mil|one|two|three|four|five|six|seven|eight|nine|ten|e)+$/;
  var RX_FORTE = /(zero|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quinze|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|one|two|three|four|five|six|seven|eight|nine)/;
  var RX_DIG;
  try { RX_DIG = new RegExp('[\\p{N}\\u{1F51F}\\u{1F100}-\\u{1F10C}\\u3007]', 'u'); } catch (e) { RX_DIG = /[0-9\uFF10-\uFF19\u00B2\u00B3\u00B9\u2070-\u2089\u2460-\u249B\u24EA-\u24FF\u2776-\u2793\u0660-\u0669\u06F0-\u06F9\u0966-\u096F]/; }
  function semAcento(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function temNumero(t) {
    if (!t) return false;
    t = String(t);
    if (RX_DIG.test(t)) return true;
    var toks = semAcento(t).toLowerCase().replace(/[^a-z]+/g, ' ').split(' ').filter(Boolean);
    var merged = [], run = '';
    function fecha() { if (run.length >= 3) merged.push('#' + run); else for (var i = 0; i < run.length; i++) merged.push(run[i]); run = ''; }
    toks.forEach(function (k) { if (k.length === 1) run += k; else { fecha(); merged.push(k); } });
    fecha();
    var forte = 0, seq = 0, seqForte = false;
    for (var i = 0; i < merged.length; i++) {
      var k = merged[i];
      if (k[0] === '#') { if (RX_FORTE.test(k.slice(1))) return true; seq = 0; seqForte = false; continue; }
      if (k === 'e' && seq > 0) continue;
      if (FORTE.indexOf(k) >= 0) { forte++; seq++; seqForte = true; }
      else if (FRACO.indexOf(k) >= 0) seq++;
      else if (k.length >= 6 && RX_ALL.test(k) && RX_FORTE.test(k)) return true;
      else { seq = 0; seqForte = false; }
      if ((seq >= 2 && seqForte) || seq >= 3) return true;
      if (forte >= 3) return true;
    }
    return false;
  }
  var Filtro = { temNumero: temNumero, MSG: 'Números não são permitidos (nem por extenso, separados ou em emoji). Telefones e contatos são proibidos no FireLove.' };
  root.Filtro = Filtro;
  if (typeof module !== 'undefined' && module.exports) module.exports = Filtro;
})(typeof window !== 'undefined' ? window : globalThis);
