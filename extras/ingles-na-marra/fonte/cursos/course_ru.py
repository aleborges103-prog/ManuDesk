# -*- coding: utf-8 -*-
# Russo do zero para brasileiros (voz ru-RU). Itens: (russo|alternativas, português|alternativas, dica PT-BR)
# Dica: escrita "à brasileira", acento = sílaba forte. "rr" = R de garganta (letra Х), "j" = Ж, "ch" = Ш, "tch" = Ч,
# "y" = Ы (um "i" com a língua puxada pra trás), apóstrofo = Ь (amolece a consoante).
# Lições com "k" = alfabeto: só múltipla escolha, escuta e pares. Ali o "português" é a leitura em letras latinas.
UNITS = [
 {"t": "Alfabeto 1: letras amigas", "i": "🔤", "lessons": [
   ("Letras iguais ao português", [("а", "a"), ("о", "o"), ("ма", "ma"), ("ка", "ka"), ("та", "ta"), ("ко", "ko")], "k"),
   ("Primeiras palavras", [("мама", "mama (mamãe)"), ("кот", "kot (gato)"), ("так", "tak (assim)"), ("там", "tam (lá)"), ("кто", "kto (quem)"), ("атом", "atom (átomo)")], "k"),
   ("Letras traiçoeiras", [("ва", "va (В = v)"), ("на", "na (Н = n)"), ("ра", "ra (Р = r)"), ("са", "sa (С = s)"), ("ха", "rra (Х = r de garganta)"), ("ну", "nu (У = u)")], "k"),
   ("Palavras traiçoeiras", [("нос", "nos (nariz)"), ("рот", "rot (boca)"), ("сок", "sok (suco)"), ("суп", "sup (sopa)"), ("вот", "vot (eis aqui)"), ("утро", "útra (manhã)")], "k"),
   ("Revisão: lendo de verdade", [("Москва", "Maskvá (Moscou)"), ("такси", "taksí (táxi)"), ("метро", "mitró (metrô)"), ("ресторан", "ristarán (restaurante)"), ("касса", "kássa (caixa)"), ("сахар", "sárrar (açúcar)")], "k"),
 ]},
 {"t": "Alfabeto 2: letras novas", "i": "🧩", "lessons": [
   ("Б Д П Л З Г", [("ба", "ba (Б = b)"), ("да", "da (Д = d)"), ("па", "pa (П = p)"), ("ла", "la (Л = l)"), ("за", "za (З = z)"), ("га", "ga (Г = g de 'gato')")], "k"),
   ("Ф И Ы Э", [("фа", "fa (Ф = f)"), ("и", "i (И = i)"), ("ы", "y (Ы = i travado)"), ("э", "e (Э = é)"), ("ли", "li"), ("мы", "my (nós)")], "k"),
   ("Я Ю Ё Е Й", [("я", "ia (Я)"), ("ю", "iu (Ю)"), ("ё", "io (Ё)"), ("е", "ie (Е)"), ("й", "i curto (Й, de 'pai')"), ("мой", "moi (meu)")], "k"),
   ("Ж Ш Ч Щ Ц", [("жа", "ja (Ж = j de 'já')"), ("ша", "cha (Ш = ch de 'chá')"), ("ча", "tcha (Ч = tch)"), ("ща", "chcha (Щ = ch longo e macio)"), ("ца", "tsa (Ц = ts)"), ("чай", "tchai (chá)")], "k"),
   ("Palavras com letras novas", [("нет", "niet (não)"), ("папа", "papa (papai)"), ("банан", "banan (banana)"), ("лампа", "lampa (lâmpada)"), ("друг", "druk (amigo)"), ("школа", "chkóla (escola)")], "k"),
 ]},
 {"t": "Alfabeto 3: sons e acento", "i": "🔊", "lessons": [
   ("Sinal mole Ь", [("мать", "mat' (mãe)"), ("день", "dien' (dia)"), ("соль", "sol' (sal)"), ("брат", "brat (irmão)"), ("сын", "syn (filho)"), ("жить", "jyt' (viver)")], "k"),
   ("O sem acento vira A", [("молоко", "malakó (leite)"), ("хорошо", "rrarachó (bem)"), ("спасибо", "spassíba (obrigado)"), ("окно", "aknó (janela)"), ("собака", "sabáka (cachorro)")], "k"),
   ("Palavras do dia a dia", [("привет", "priviét (oi)"), ("пока", "paká (tchau)"), ("дом", "dom (casa)"), ("хлеб", "rrliep (pão)"), ("вода", "vadá (água)")], "k"),
   ("Nomes e lugares", [("Россия", "Rassíia (Rússia)"), ("Бразилия", "Brazília (Brasil)"), ("Анна", "Ánna"), ("Иван", "Iván"), ("Ольга", "Ól'ga"), ("музыка", "múzyka (música)")], "k"),
   ("Palavras que tu já conhece", [("кофе", "kófie (café)"), ("пицца", "pítsa (pizza)"), ("телефон", "tilifón (telefone)"), ("футбол", "futból (futebol)"), ("парк", "park (parque)"), ("банк", "bank (banco)")], "k"),
 ]},
 {"t": "Cumprimentos", "i": "👋", "lessons": [
   ("Oi e tchau", [("Привет", "oi|olá", "priviét"), ("Здравствуйте", "olá (formal)|olá|bom dia", "zdrástvuitie"), ("Пока", "tchau", "paká"), ("До свидания", "adeus|tchau|até logo", "da svidánia"), ("Спасибо", "obrigado|obrigada", "spassíba"), ("Пожалуйста", "por favor|de nada", "pajálsta")]),
   ("Educação", [("Да", "sim", "da"), ("Нет", "não", "niét"), ("Извините", "desculpe|com licença", "izviníti"), ("Хорошо", "bem|está bem|tá bom", "rrarachó"), ("Доброе утро", "bom dia", "dóbraie útra"), ("Добрый вечер", "boa noite (ao chegar)|boa noite|boa tarde", "dóbryi viétchir")]),
   ("Como vai?", [("Как дела?", "Como vai?|Tudo bem?|Como você está?", "kak dilá"), ("Хорошо, спасибо", "Bem, obrigado|Bem, obrigada|Tudo bem, obrigado", "rrarachó, spassíba"), ("Очень приятно", "Muito prazer|Prazer", "ótchin priiátna"), ("До завтра", "Até amanhã", "da záftra"), ("Спокойной ночи", "Boa noite (ao dormir)|Boa noite|Durma bem", "spakóinai nótchi")]),
   ("Apresentação", [("Как тебя зовут?", "Como você se chama?|Qual é o seu nome?|Qual o seu nome?", "kak tibiá zavút"), ("Меня зовут Анна", "Meu nome é Anna|Eu me chamo Anna|Me chamo Anna", "miniá zavút Ánna"), ("Я из Бразилии", "Eu sou do Brasil|Sou do Brasil", "iá iz Brazílii"), ("Откуда ты?", "De onde você é?", "atkúda ty"), ("Я бразилец|Я бразильянка", "Eu sou brasileiro|Sou brasileiro|Eu sou brasileira|Sou brasileira", "iá brazíliets")]),
   ("Revisão: conversa", [("Привет, как дела?", "Oi, como vai?|Oi, tudo bem?|Olá, como vai?", "priviét, kak dilá"), ("Большое спасибо", "Muito obrigado|Muito obrigada", "bal'chóie spassíba"), ("Привет, меня зовут Иван", "Oi, meu nome é Ivan|Olá, meu nome é Ivan|Oi, eu me chamo Ivan", "priviét, miniá zavút Iván"), ("Пока, до завтра", "Tchau, até amanhã", "paká, da záftra"), ("Извините, пожалуйста", "Desculpe, por favor|Com licença, por favor", "izviníti, pajálsta")]),
 ]},
 {"t": "Números e cores", "i": "🎨", "lessons": [
   ("Um a seis", [("один", "um", "adín"), ("два", "dois", "dva"), ("три", "três", "tri"), ("четыре", "quatro", "tchitýri"), ("пять", "cinco", "piát'"), ("шесть", "seis", "chést'")]),
   ("Sete a cem", [("семь", "sete", "siém'"), ("восемь", "oito", "vóssim'"), ("девять", "nove", "diéviat'"), ("десять", "dez", "diéssiat'"), ("двадцать", "vinte", "dvátsat'"), ("сто", "cem", "sto")]),
   ("Cores básicas", [("красный", "vermelho", "krásnyi"), ("синий", "azul", "sínii"), ("зелёный", "verde", "ziliónyi"), ("жёлтый", "amarelo", "jóltyi"), ("чёрный", "preto", "tchórnyi"), ("белый", "branco", "biélyi")]),
   ("Mais cores", [("розовый", "rosa", "rózavyi"), ("серый", "cinza", "siéryi"), ("оранжевый", "laranja", "aránjivyi"), ("коричневый", "marrom", "karítchnivyi"), ("фиолетовый", "roxo", "fialiétavyi"), ("цвет", "cor", "tsviét")]),
   ("Frases com números", [("У меня два кота", "Eu tenho dois gatos|Tenho dois gatos", "u miniá dva katá"), ("Машина красная", "O carro é vermelho", "machýna krásnaia"), ("Мне тридцать лет", "Eu tenho trinta anos|Tenho trinta anos", "mnié trítsat' liét"), ("Небо голубое", "O céu é azul", "niéba galubóie"), ("Пять белых котов", "Cinco gatos brancos", "piát' biélyrr katóf")]),
 ]},
 {"t": "Família", "i": "👨‍👩‍👧", "lessons": [
   ("Pais e filhos", [("мама", "mãe|mamãe", "máma"), ("папа", "pai|papai", "pápa"), ("брат", "irmão", "brat"), ("сестра", "irmã", "sistrá"), ("сын", "filho", "syn"), ("дочь", "filha", "dotch'")]),
   ("A família toda", [("бабушка", "avó", "bábuchka"), ("дедушка", "avô", "diéduchka"), ("дядя", "tio", "diádia"), ("тётя", "tia", "tiótia"), ("друг", "amigo", "druk"), ("семья", "família", "simiá")]),
   ("Apresentando", [("Это моя мама", "Esta é minha mãe|Essa é minha mãe|Esta é a minha mãe|Essa é a minha mãe", "éta maiá máma"), ("У меня есть брат", "Eu tenho um irmão|Tenho um irmão", "u miniá iest' brat"), ("Мой папа высокий", "Meu pai é alto", "moi pápa vyssókii"), ("Она моя сестра", "Ela é minha irmã|Ela é a minha irmã", "aná maiá sistrá"), ("Мы семья", "Nós somos uma família|Somos uma família", "my simiá")]),
   ("Gente da casa", [("муж", "marido", "much"), ("жена", "esposa|mulher", "jyná"), ("ребёнок", "criança|bebê", "ribiónak"), ("мальчик", "menino|garoto", "mál'tchik"), ("девочка", "menina|garota", "diévatchka"), ("дети", "filhos|crianças", "diéti")]),
   ("Falando da família", [("Мой дядя смешной", "Meu tio é engraçado", "moi diádia smichnói"), ("У тебя есть дети?", "Você tem filhos?", "u tibiá iest' diéti"), ("Моему сыну десять лет", "Meu filho tem dez anos", "maiimú sýnu diéssiat' liét"), ("Я люблю мою семью", "Eu amo minha família|Amo minha família|Eu amo a minha família", "iá liubliú maiú simiú"), ("Его жена врач", "A esposa dele é médica|A mulher dele é médica", "ievó jyná vratch")]),
 ]},
 {"t": "Comida", "i": "🍔", "lessons": [
   ("O básico", [("вода", "água", "vadá"), ("хлеб", "pão", "rrliép"), ("рис", "arroz", "ris"), ("мясо", "carne", "miássa"), ("курица", "frango", "kúritsa"), ("рыба", "peixe", "rýba")]),
   ("Bebidas e mais", [("кофе", "café", "kófie"), ("чай", "chá", "tchái"), ("молоко", "leite", "malakó"), ("сок", "suco", "sok"), ("пиво", "cerveja", "píva"), ("сыр", "queijo", "syr")]),
   ("Fome e sede", [("Я хочу есть", "Eu estou com fome|Estou com fome|Eu quero comer", "iá rratchú iést'"), ("Я хочу пить", "Eu estou com sede|Estou com sede|Eu quero beber", "iá rratchú pit'"), ("Я хочу воды", "Eu quero água|Quero água", "iá rratchú vadý"), ("Я люблю кофе", "Eu gosto de café|Gosto de café|Eu amo café", "iá liubliú kófie"), ("Я не ем мясо", "Eu não como carne|Não como carne", "iá ni iém miássa")]),
   ("Na cozinha", [("яблоко", "maçã", "iáblaka"), ("сахар", "açúcar", "sárrar"), ("соль", "sal", "sól'"), ("яйцо", "ovo", "iitsó"), ("суп", "sopa", "sup"), ("завтрак", "café da manhã", "záftrak")]),
   ("No restaurante", [("Счёт, пожалуйста", "A conta, por favor", "chchót, pajálsta"), ("Пиво, пожалуйста", "Uma cerveja, por favor|Cerveja, por favor", "píva, pajálsta"), ("Очень вкусно", "Muito gostoso|Está muito gostoso|Está delicioso", "ótchin fkúsna"), ("Я хочу рис и курицу", "Eu quero arroz e frango|Quero arroz e frango", "iá rratchú ris i kúritsu"), ("Обед готов", "O almoço está pronto", "abiét gatóf")]),
 ]},
 {"t": "Perguntas", "i": "❓", "lessons": [
   ("Palavras de pergunta", [("что", "o que|o quê", "chto"), ("где", "onde", "gdié"), ("когда", "quando", "kagdá"), ("кто", "quem", "kto"), ("почему", "por que|por quê", "patchimú"), ("как", "como", "kak")]),
   ("Perguntas curtas", [("Что это?", "O que é isto?|O que é isso?", "chto éta"), ("Где туалет?", "Onde fica o banheiro?|Onde é o banheiro?|Onde está o banheiro?", "gdié tualiét"), ("Который час?", "Que horas são?", "katóryi tchas"), ("Кто это?", "Quem é?|Quem é esse?|Quem é ele?", "kto éta"), ("Сколько стоит?", "Quanto custa?|Quanto é?", "skól'ka stóit")]),
   ("Perguntas úteis", [("Ты говоришь по-русски?", "Você fala russo?", "ty gavarích pa-rúski"), ("Ты можешь мне помочь?", "Você pode me ajudar?|Pode me ajudar?", "ty mójych mnié pamótch"), ("Где ты живёшь?", "Onde você mora?", "gdié ty jyvióch"), ("Сколько тебе лет?", "Quantos anos você tem?", "skól'ka tibié liét"), ("Ты в порядке?", "Você está bem?|Tá tudo bem?", "ty f pariádki")]),
   ("Quando não entende", [("Я не понимаю", "Eu não entendo|Não entendo", "iá ni panimáiu"), ("Повторите, пожалуйста", "Repita, por favor|Pode repetir, por favor?", "paftaríti, pajálsta"), ("Говорите медленно, пожалуйста", "Fale devagar, por favor|Fala devagar, por favor", "gavaríti miédlina, pajálsta"), ("Что это значит?", "O que isso significa?|O que significa?", "chto éta znátchit"), ("Как сказать по-русски?", "Como se diz em russo?", "kak skazát' pa-rúski")]),
   ("Puxando papo", [("Что ты хочешь?", "O que você quer?", "chto ty rrótchich"), ("Когда вечеринка?", "Quando é a festa?", "kagdá vitchirínka"), ("Ты любишь музыку?", "Você gosta de música?", "ty liúbich múzyku"), ("Это далеко?", "É longe?|Fica longe?", "éta dalikó"), ("Куда ты идёшь?", "Aonde você vai?|Para onde você vai?", "kudá ty idióch")]),
 ]},
 {"t": "Viagem e compras", "i": "✈️", "lessons": [
   ("Viajando", [("билет", "passagem|bilhete|ingresso", "biliét"), ("паспорт", "passaporte", "páspart"), ("аэропорт", "aeroporto", "aerapórt"), ("автобус", "ônibus", "aftóbus"), ("улица", "rua", "úlitsa"), ("гостиница", "hotel", "gastínitsa")]),
   ("Comprando", [("магазин", "loja", "magazín"), ("деньги", "dinheiro", "dién'gui"), ("цена", "preço", "tsyná"), ("дёшево", "barato", "dióchyva"), ("дорого", "caro", "dóraga"), ("карта", "cartão", "kárta")]),
   ("Se virando", [("Мне нужно такси", "Eu preciso de um táxi|Preciso de um táxi", "mnié nújna taksí"), ("Где гостиница?", "Onde fica o hotel?|Onde é o hotel?|Onde está o hotel?", "gdié gastínitsa"), ("У меня бронь", "Eu tenho uma reserva|Tenho uma reserva", "u miniá bron'"), ("Налево", "À esquerda|Vire à esquerda|Para a esquerda", "naliéva"), ("Прямо", "Em frente|Siga em frente|Reto", "priáma")]),
   ("Na loja", [("Сколько это стоит?", "Quanto custa isso?|Quanto isso custa?|Quanto custa isto?", "skól'ka éta stóit"), ("Это очень дорого", "É muito caro|Está muito caro", "éta ótchin dóraga"), ("Можно картой?", "Posso pagar com cartão?|Pode ser no cartão?|Posso pagar no cartão?", "mójna kártai"), ("Я просто смотрю", "Só estou olhando|Estou só olhando|Tô só olhando", "iá prósta smatriú"), ("Я возьму это", "Vou levar|Eu vou levar|Vou levar isso", "iá vaz'mú éta")]),
   ("Perrengue de viagem", [("Я потерял паспорт|Я потеряла паспорт", "Eu perdi meu passaporte|Perdi meu passaporte|Eu perdi o passaporte", "iá patiriál páspart"), ("Один билет до Москвы, пожалуйста", "Uma passagem para Moscou, por favor|Uma passagem pra Moscou, por favor", "adín biliét da maskvý, pajálsta"), ("Мой рейс задерживается", "Meu voo está atrasado|O meu voo está atrasado", "moi réis zadiérjyvaitsa"), ("Где купить билет?", "Onde posso comprar uma passagem?|Onde comprar uma passagem?|Onde posso comprar um bilhete?", "gdié kupít' biliét"), ("Я хочу на пляж", "Eu quero ir à praia|Quero ir à praia|Eu quero ir pra praia", "iá rratchú na pliách")]),
 ]},
]
