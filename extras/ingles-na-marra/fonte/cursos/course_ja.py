# -*- coding: utf-8 -*-
# Japonês do zero para brasileiros (voz ja-JP). Itens: (japonês|alternativas, português|alternativas[, dica])
# O texto principal é em kana, com espaço entre as palavras (o app junta na tela e usa os pedaços no "monte a frase").
# As alternativas com kanji servem pra quem digita com teclado japonês e pro reconhecimento de voz (que devolve kanji).
# Sem dica: o build gera o romaji (Hepburn) a partir do kana, e o romaji também vale como resposta digitada.
# Lições com "k" = kana: só múltipla escolha, escuta e pares; o "português" é a leitura.
UNITS = [
 {"t": "Hiragana 1", "i": "あ", "lessons": [
   ("あ い う え お", [("あ", "a"), ("い", "i"), ("う", "u"), ("え", "e"), ("お", "o"), ("あい", "ai (amor)")], "k"),
   ("か き く け こ", [("か", "ka"), ("き", "ki"), ("く", "ku"), ("け", "ke"), ("こ", "ko"), ("かお", "kao (rosto)")], "k"),
   ("さ し す せ そ", [("さ", "sa"), ("し", "shi (xi)"), ("す", "su"), ("せ", "se"), ("そ", "so"), ("すし", "sushi")], "k"),
   ("た ち つ て と", [("た", "ta"), ("ち", "chi (tchi)"), ("つ", "tsu"), ("て", "te"), ("と", "to"), ("たこ", "tako (polvo)")], "k"),
   ("Revisão: palavras", [("あさ", "asa (manhã)"), ("いえ", "ie (casa)"), ("えき", "eki (estação)"), ("かさ", "kasa (guarda-chuva)"), ("した", "shita (embaixo)"), ("くつ", "kutsu (sapato)")], "k"),
 ]},
 {"t": "Hiragana 2", "i": "の", "lessons": [
   ("な に ぬ ね の", [("な", "na"), ("に", "ni"), ("ぬ", "nu"), ("ね", "ne"), ("の", "no"), ("ねこ", "neko (gato)")], "k"),
   ("は ひ ふ へ ほ", [("は", "ha"), ("ひ", "hi (rri aspirado)"), ("ふ", "fu"), ("へ", "he"), ("ほ", "ho"), ("はな", "hana (flor)")], "k"),
   ("ま み む め も", [("ま", "ma"), ("み", "mi"), ("む", "mu"), ("め", "me"), ("も", "mo"), ("みみ", "mimi (orelha)")], "k"),
   ("や ゆ よ わ を ん", [("や", "ya (iá)"), ("ゆ", "yu (iú)"), ("よ", "yo (iô)"), ("わ", "wa (uá)"), ("を", "o (partícula wo)"), ("ん", "n")], "k"),
   ("ら り る れ ろ", [("ら", "ra (r fraco de 'cara')"), ("り", "ri"), ("る", "ru"), ("れ", "re"), ("ろ", "ro"), ("さくら", "sakura (cerejeira)")], "k"),
 ]},
 {"t": "Sons extras e katakana", "i": "ア", "lessons": [
   ("Tenten: が ざ だ ば", [("が", "ga"), ("ぎ", "gi (gui)"), ("ざ", "za"), ("じ", "ji (dji)"), ("だ", "da"), ("ば", "ba")], "k"),
   ("ぱ, sons juntos e っ", [("ぱ", "pa"), ("きゃ", "kya (kiá)"), ("しゃ", "sha (xá)"), ("ちゅ", "chu (tchu)"), ("きって", "kitte (selo; っ = pausa)"), ("がっこう", "gakkō (escola)")], "k"),
   ("Katakana: ア イ ウ エ オ", [("ア", "a (katakana)"), ("イ", "i (katakana)"), ("ウ", "u (katakana)"), ("エ", "e (katakana)"), ("オ", "o (katakana)"), ("コーヒー", "kōhī (café; ー = som longo)")], "k"),
   ("Palavras em katakana", [("パン", "pan (pão)"), ("テレビ", "terebi (televisão)"), ("ホテル", "hoteru (hotel)"), ("タクシー", "takushī (táxi)"), ("バス", "basu (ônibus)"), ("ブラジル", "Burajiru (Brasil)")], "k"),
   ("Mais katakana", [("カメラ", "kamera (câmera)"), ("アイス", "aisu (sorvete)"), ("ビール", "bīru (cerveja)"), ("ジュース", "jūsu (suco)"), ("サッカー", "sakkā (futebol)"), ("ラーメン", "rāmen (lámen)")], "k"),
 ]},
 {"t": "Cumprimentos", "i": "👋", "lessons": [
   ("Oi e tchau", [("こんにちは", "olá|oi|boa tarde"), ("さようなら", "tchau|adeus"), ("おはよう", "bom dia"), ("こんばんは", "boa noite (ao chegar)|boa noite"), ("ありがとう", "obrigado|obrigada"), ("じゃ また|じゃあ また|では また", "até mais|até logo|tchau")]),
   ("Educação", [("はい", "sim"), ("いいえ", "não"), ("すみません", "com licença|desculpe"), ("ごめんなさい", "desculpa|me desculpe"), ("おねがいします|お願いします", "por favor"), ("どういたしまして", "de nada")]),
   ("Como vai?", [("おげんき です か|お元気ですか", "Como vai?|Tudo bem?|Você está bem?"), ("げんき です|元気です", "Estou bem|Eu estou bem|Tudo bem"), ("はじめまして|初めまして", "Muito prazer|Prazer"), ("また あした|また明日", "Até amanhã"), ("おやすみなさい|お休みなさい", "Boa noite (ao dormir)|Boa noite|Durma bem")]),
   ("Apresentação", [("おなまえ は なん です か|お名前は何ですか", "Qual é o seu nome?|Como você se chama?|Qual o seu nome?"), ("わたし は アナ です|私はアナです", "Eu sou a Ana|Meu nome é Ana|Eu sou Ana"), ("ブラジル から きました|ブラジルから来ました", "Eu sou do Brasil|Venho do Brasil|Eu vim do Brasil"), ("どこ から きました か|どこから来ましたか", "De onde você é?|De onde você veio?"), ("わたし は ブラジルじん です|私はブラジル人です", "Eu sou brasileiro|Sou brasileiro|Eu sou brasileira|Sou brasileira")]),
   ("Revisão: conversa", [("おはよう ございます|おはようございます", "Bom dia (formal)|Bom dia"), ("ありがとう ございます|ありがとうございます", "Muito obrigado|Muito obrigada|Obrigado"), ("こんにちは、 わたし は ケン です|こんにちは、私はケンです", "Olá, eu sou o Ken|Olá, meu nome é Ken|Oi, eu sou o Ken"), ("さようなら、 また あした|さようなら、また明日", "Tchau, até amanhã|Adeus, até amanhã"), ("ほんとう に ごめんなさい|本当にごめんなさい", "Sinto muito|Me desculpe mesmo|Desculpa mesmo")]),
 ]},
 {"t": "Números e cores", "i": "🎨", "lessons": [
   ("Um a seis", [("いち|一|1", "um"), ("に|二|2", "dois"), ("さん|三|3", "três"), ("よん|四|し|4", "quatro"), ("ご|五|5", "cinco"), ("ろく|六|6", "seis")]),
   ("Sete a cem", [("なな|七|しち|7", "sete"), ("はち|八|8", "oito"), ("きゅう|九|く|9", "nove"), ("じゅう|十|10", "dez"), ("にじゅう|二十|20", "vinte"), ("ひゃく|百|100", "cem")]),
   ("Cores", [("あか|赤", "vermelho"), ("あお|青", "azul"), ("しろ|白", "branco"), ("くろ|黒", "preto"), ("きいろ|黄色", "amarelo"), ("みどり|緑", "verde")]),
   ("Frases com números", [("ねこ が にひき います|猫が二匹います|猫が2匹います", "Tem dois gatos|Há dois gatos|Tenho dois gatos"), ("くるま は あかい です|車は赤いです", "O carro é vermelho"), ("わたし は さんじゅっさい です|私は三十歳です|私は30歳です", "Eu tenho trinta anos|Tenho trinta anos"), ("そら は あおい です|空は青いです", "O céu é azul"), ("あかい くるま|赤い車", "carro vermelho|um carro vermelho")]),
   ("Preço e idade", [("ひゃく えん です|百円です|100円です", "São cem ienes|Custa cem ienes|É cem ienes"), ("なんさい です か|何歳ですか", "Quantos anos você tem?"), ("でんわ ばんごう|電話番号", "número de telefone"), ("ごじ です|五時です|5時です", "São cinco horas|É cinco horas"), ("いくら です か|いくらですか", "Quanto é?|Quanto custa?")]),
 ]},
 {"t": "Família", "i": "👨‍👩‍👧", "lessons": [
   ("Pais e irmãos", [("おかあさん|お母さん", "mãe"), ("おとうさん|お父さん", "pai"), ("おにいさん|お兄さん", "irmão mais velho|irmão"), ("おねえさん|お姉さん", "irmã mais velha|irmã"), ("おとうと|弟", "irmão mais novo"), ("いもうと|妹", "irmã mais nova")]),
   ("A família toda", [("おばあさん|おばあちゃん", "avó"), ("おじいさん|おじいちゃん", "avô"), ("おじさん", "tio"), ("おばさん", "tia"), ("かぞく|家族", "família"), ("ともだち|友達", "amigo|amiga")]),
   ("Apresentando", [("これ は はは です|これは母です", "Esta é minha mãe|Essa é minha mãe|Esta é a minha mãe"), ("あに が います|兄がいます", "Eu tenho um irmão mais velho|Tenho um irmão mais velho|Tenho um irmão"), ("ちち は せ が たかい です|父は背が高いです", "Meu pai é alto"), ("かのじょ は いもうと です|彼女は妹です", "Ela é minha irmã mais nova|Ela é minha irmã"), ("わたしたち は かぞく です|私たちは家族です", "Nós somos uma família|Somos uma família")]),
   ("Gente da casa", [("おっと|夫", "marido"), ("つま|妻", "esposa|mulher"), ("あかちゃん|赤ちゃん", "bebê"), ("こども|子供|子ども", "criança|filho|filhos"), ("おとこのこ|男の子", "menino|garoto"), ("おんなのこ|女の子", "menina|garota")]),
   ("Falando da família", [("おじ は おもしろい です|叔父は面白いです", "Meu tio é engraçado"), ("こども が います か|子供がいますか|子どもがいますか", "Você tem filhos?"), ("むすこ は じゅっさい です|息子は十歳です|息子は10歳です", "Meu filho tem dez anos"), ("かぞく が だいすき です|家族が大好きです", "Eu amo minha família|Amo minha família|Eu amo a minha família"), ("かれ の おくさん は いしゃ です|彼の奥さんは医者です", "A esposa dele é médica|A mulher dele é médica")]),
 ]},
 {"t": "Comida", "i": "🍙", "lessons": [
   ("O básico", [("みず|水", "água"), ("ごはん|ご飯", "arroz|comida"), ("にく|肉", "carne"), ("さかな|魚", "peixe"), ("とりにく|鶏肉", "frango"), ("たまご|卵", "ovo")]),
   ("Bebidas", [("おちゃ|お茶", "chá"), ("ぎゅうにゅう|牛乳", "leite"), ("みそしる|味噌汁|みそ汁", "sopa de missô|missoshiru"), ("おさけ|お酒", "bebida alcoólica|saquê"), ("こうちゃ|紅茶", "chá preto"), ("おゆ|お湯", "água quente")]),
   ("Fome e sede", [("おなか が すきました|お腹が空きました|おなかがすきました", "Estou com fome|Eu estou com fome"), ("のど が かわきました|喉が渇きました|のどがかわきました", "Estou com sede|Eu estou com sede"), ("みず を ください|水をください", "Água, por favor|Me dá água, por favor|Quero água"), ("コーヒー が すき です|コーヒーが好きです", "Eu gosto de café|Gosto de café"), ("にく は たべません|肉は食べません", "Eu não como carne|Não como carne")]),
   ("À mesa", [("いただきます", "bom apetite|vamos comer"), ("ごちそうさま|ごちそうさまでした|ご馳走様", "obrigado pela comida|obrigado pela refeição"), ("おいしい|美味しい", "gostoso|delicioso"), ("りんご|林檎", "maçã"), ("しお|塩", "sal"), ("あさごはん|朝ご飯", "café da manhã")]),
   ("No restaurante", [("おかいけい おねがいします|お会計お願いします", "A conta, por favor"), ("ビール を ください|ビールをください", "Uma cerveja, por favor|Cerveja, por favor"), ("とても おいしい です|とても美味しいです", "Está muito gostoso|Está delicioso|Muito gostoso"), ("ラーメン を ひとつ ください|ラーメンを一つください", "Um lámen, por favor|Um ramen, por favor"), ("ひるごはん が できました|昼ご飯ができました", "O almoço está pronto")]),
 ]},
 {"t": "Perguntas", "i": "❓", "lessons": [
   ("Palavras de pergunta", [("なに|何|なん", "o que|o quê"), ("どこ", "onde"), ("いつ", "quando"), ("だれ|誰", "quem"), ("どうして|なぜ", "por que|por quê"), ("どう", "como")]),
   ("Perguntas curtas", [("これ は なん です か|これは何ですか", "O que é isto?|O que é isso?"), ("トイレ は どこ です か|トイレはどこですか", "Onde fica o banheiro?|Onde é o banheiro?|Onde está o banheiro?"), ("いま なんじ です か|今何時ですか", "Que horas são agora?|Que horas são?"), ("あの ひと は だれ です か|あの人は誰ですか", "Quem é aquela pessoa?|Quem é ele?|Quem é ela?"), ("どうして かなしい です か|どうして悲しいですか", "Por que você está triste?")]),
   ("Perguntas úteis", [("にほんご を はなせます か|日本語を話せますか", "Você fala japonês?"), ("てつだって くれます か|手伝ってくれますか", "Você pode me ajudar?|Pode me ajudar?"), ("どこ に すんで います か|どこに住んでいますか", "Onde você mora?"), ("だいじょうぶ です か|大丈夫ですか", "Você está bem?|Tudo bem?"), ("えき は とおい です か|駅は遠いですか", "A estação é longe?|É longe?")]),
   ("Quando não entende", [("わかりません|分かりません", "Eu não entendo|Não entendo|Não sei"), ("もう いちど おねがいします|もう一度お願いします", "Mais uma vez, por favor|Pode repetir, por favor?"), ("ゆっくり はなして ください|ゆっくり話してください", "Fale devagar, por favor|Fala devagar, por favor"), ("どういう いみ です か|どういう意味ですか", "O que significa?|O que isso significa?"), ("にほんご で なん と いいます か|日本語で何と言いますか", "Como se diz em japonês?")]),
   ("Puxando papo", [("おんがく が すき です か|音楽が好きですか", "Você gosta de música?"), ("なに が ほしい です か|何が欲しいですか", "O que você quer?"), ("パーティー は いつ です か|パーティーはいつですか", "Quando é a festa?"), ("とおい です か|遠いですか", "É longe?|Fica longe?"), ("どこ へ いきます か|どこへ行きますか|どこに行きますか", "Aonde você vai?|Para onde você vai?")]),
 ]},
 {"t": "Viagem e compras", "i": "✈️", "lessons": [
   ("Viajando", [("きっぷ|切符", "passagem|bilhete"), ("パスポート", "passaporte"), ("くうこう|空港", "aeroporto"), ("でんしゃ|電車", "trem"), ("みち|道", "rua|caminho"), ("うみ|海", "praia|mar")]),
   ("Comprando", [("みせ|店", "loja"), ("おかね|お金", "dinheiro"), ("ねだん|値段", "preço"), ("やすい|安い", "barato"), ("たかい|高い", "caro"), ("カード", "cartão")]),
   ("Se virando", [("タクシー を よんで ください|タクシーを呼んでください", "Chame um táxi, por favor|Chama um táxi, por favor"), ("ホテル は どこ です か|ホテルはどこですか", "Onde fica o hotel?|Onde é o hotel?|Onde está o hotel?"), ("よやく して います|予約しています", "Eu tenho uma reserva|Tenho uma reserva"), ("ひだり に まがって ください|左に曲がってください", "Vire à esquerda, por favor|Vire à esquerda"), ("まっすぐ いって ください|まっすぐ行ってください", "Siga em frente, por favor|Siga em frente|Vá em frente")]),
   ("Na loja", [("これ は いくら です か|これはいくらですか", "Quanto custa isto?|Quanto custa?|Quanto é isso?"), ("たかすぎます|高すぎます", "É caro demais|Está caro demais"), ("カード で はらえます か|カードで払えますか", "Posso pagar com cartão?|Posso pagar no cartão?"), ("みて いる だけ です|見ているだけです", "Só estou olhando|Estou só olhando"), ("これ に します|これにします", "Vou levar este|Vou levar|Vou ficar com este")]),
   ("Perrengue de viagem", [("パスポート を なくしました|パスポートをなくしました|パスポートを無くしました", "Eu perdi meu passaporte|Perdi meu passaporte|Eu perdi o passaporte"), ("とうきょう まで いちまい ください|東京まで一枚ください", "Uma passagem para Tóquio, por favor|Um bilhete para Tóquio, por favor"), ("ひこうき が おくれて います|飛行機が遅れています", "O avião está atrasado|Meu voo está atrasado"), ("きっぷ は どこ で かえます か|切符はどこで買えますか", "Onde posso comprar a passagem?|Onde compro a passagem?|Onde posso comprar uma passagem?"), ("うみ に いきたい です|海に行きたいです", "Eu quero ir à praia|Quero ir à praia|Eu quero ir para a praia")]),
 ]},
]
