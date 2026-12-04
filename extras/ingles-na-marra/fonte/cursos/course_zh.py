# -*- coding: utf-8 -*-
# Chinês (mandarim, caracteres simplificados) do zero para brasileiros (voz zh-CN).
# Itens: (chinês|alternativas, português|alternativas[, pinyin])  — espaço separa as palavras (o app junta na tela).
# Sem pinyin: o build gera com pypinyin (PINYIN_FIX corrige). Pinyin com ou sem acento de tom vale como resposta digitada.
# Lições com "k" = sons/tons/caracteres: só múltipla escolha, escuta e pares; o "português" é a leitura + sentido.
UNITS = [
 {"t": "Pinyin e os 4 tons", "i": "🎵", "lessons": [
   ("Os quatro tons", [("妈", "mā · mãe (1º tom: alto e reto)"), ("麻", "má · cânhamo (2º tom: sobe)"), ("马", "mǎ · cavalo (3º tom: desce e sobe)"), ("骂", "mà · xingar (4º tom: cai seco)"), ("吗", "ma · partícula de pergunta (tom neutro)")], "k"),
   ("Tons em palavras", [("一", "yī · um (1º tom)"), ("鱼", "yú · peixe (2º tom)"), ("五", "wǔ · cinco (3º tom)"), ("四", "sì · quatro (4º tom)"), ("书", "shū · livro (1º tom)"), ("茶", "chá · chá (2º tom)")], "k"),
   ("Sons difíceis: x q j zh ch sh r", [("谢", "xiè · agradecer (x = 'ch' sorrindo)"), ("七", "qī · sete (q = 'tch' sorrindo)"), ("九", "jiǔ · nove (j = 'dj')"), ("吃", "chī · comer (ch = 'tch' com língua pra trás)"), ("是", "shì · ser (sh = 'ch' com língua pra trás)"), ("人", "rén · pessoa (r = quase 'j')")], "k"),
   ("Sons difíceis: z c s ü", [("在", "zài · estar em (z = 'dz')"), ("菜", "cài · prato, verdura (c = 'ts')"), ("三", "sān · três"), ("女", "nǚ · mulher (ü = 'i' com bico de 'u')"), ("绿", "lǜ · verde"), ("去", "qù · ir (u depois de q = ü)")], "k"),
   ("Duas sílabas", [("你好", "nǐ hǎo · olá (3º+3º: o 1º vira 2º tom)"), ("谢谢", "xièxie · obrigado"), ("中国", "Zhōngguó · China"), ("巴西", "Bāxī · Brasil"), ("老师", "lǎoshī · professor"), ("朋友", "péngyou · amigo")], "k"),
 ]},
 {"t": "Primeiros caracteres", "i": "字", "lessons": [
   ("Caracteres-desenho", [("口", "kǒu · boca"), ("日", "rì · sol, dia"), ("月", "yuè · lua, mês"), ("山", "shān · montanha"), ("水", "shuǐ · água"), ("火", "huǒ · fogo")], "k"),
   ("Posição e tamanho", [("大", "dà · grande"), ("小", "xiǎo · pequeno"), ("上", "shàng · em cima"), ("下", "xià · embaixo"), ("中", "zhōng · meio"), ("木", "mù · árvore, madeira")], "k"),
   ("Eu, você, ele", [("我", "wǒ · eu"), ("你", "nǐ · você"), ("他", "tā · ele"), ("好", "hǎo · bom, bem"), ("不", "bù · não"), ("很", "hěn · muito")], "k"),
   ("Coisas de casa", [("爱", "ài · amar"), ("家", "jiā · casa, família"), ("猫", "māo · gato"), ("狗", "gǒu · cachorro"), ("车", "chē · carro"), ("门", "mén · porta")], "k"),
   ("Juntando caracteres", [("我们", "wǒmen · nós"), ("你们", "nǐmen · vocês"), ("小狗", "xiǎogǒu · cachorrinho"), ("火山", "huǒshān · vulcão (fogo+montanha)"), ("日本", "Rìběn · Japão"), ("中文", "Zhōngwén · língua chinesa")], "k"),
 ]},
 {"t": "Cumprimentos", "i": "👋", "lessons": [
   ("Oi e tchau", [("你好", "olá|oi"), ("再见", "tchau|adeus|até logo"), ("早上好", "bom dia"), ("晚上好", "boa noite (ao chegar)|boa noite"), ("谢谢", "obrigado|obrigada"), ("欢迎", "bem-vindo|bem-vinda")]),
   ("Educação", [("请", "por favor"), ("对", "certo|sim|correto"), ("不是", "não é|não"), ("对不起", "desculpa|desculpe"), ("没关系", "não tem problema|tudo bem|não foi nada"), ("不客气", "de nada")]),
   ("Como vai?", [("你 好 吗?|你好吗", "Como vai?|Tudo bem?|Você está bem?"), ("我 很 好|我很好", "Eu estou bem|Estou bem|Estou muito bem"), ("认识 你 很 高兴|认识你很高兴", "Prazer em te conhecer|Muito prazer|Prazer"), ("明天 见|明天见", "Até amanhã"), ("晚安", "boa noite (ao dormir)|boa noite|durma bem")]),
   ("Apresentação", [("你 叫 什么 名字?|你叫什么名字", "Como você se chama?|Qual é o seu nome?|Qual o seu nome?"), ("我 叫 安娜|我叫安娜", "Meu nome é Ana|Eu me chamo Ana|Me chamo Ana"), ("我 是 巴西人|我是巴西人", "Eu sou brasileiro|Sou brasileiro|Eu sou brasileira|Sou brasileira"), ("你 是 哪 国 人?|你是哪国人", "De que país você é?|De onde você é?"), ("我 来自 巴西|我来自巴西", "Eu sou do Brasil|Venho do Brasil|Sou do Brasil")]),
   ("Revisão: conversa", [("老师 好|老师好", "Olá, professor|Bom dia, professor|Olá, professora"), ("非常 感谢|非常感谢", "Muito obrigado|Muito obrigada"), ("你好, 我 叫 王明|你好，我叫王明", "Olá, meu nome é Wang Ming|Oi, eu me chamo Wang Ming|Olá, eu me chamo Wang Ming"), ("再见, 明天 见|再见，明天见", "Tchau, até amanhã"), ("真 对不起|真对不起", "Sinto muito|Desculpa mesmo|Me desculpe mesmo")]),
 ]},
 {"t": "Números e cores", "i": "🎨", "lessons": [
   ("Um a seis", [("一|1", "um"), ("二|2", "dois"), ("三|3", "três"), ("四|4", "quatro"), ("五|5", "cinco"), ("六|6", "seis")]),
   ("Sete a cem", [("七|7", "sete"), ("八|8", "oito"), ("九|9", "nove"), ("十|10", "dez"), ("二十|20", "vinte"), ("一百|100", "cem")]),
   ("Cores", [("红色|红", "vermelho"), ("蓝色|蓝", "azul"), ("绿色|绿", "verde"), ("黄色|黄", "amarelo"), ("黑色|黑", "preto"), ("白色|白", "branco")]),
   ("Frases com números", [("我 有 两 只 猫|我有两只猫|我有2只猫", "Eu tenho dois gatos|Tenho dois gatos"), ("车 是 红色 的|车是红色的|车是红的", "O carro é vermelho"), ("我 三十 岁|我三十岁|我30岁|我今年三十岁", "Eu tenho trinta anos|Tenho trinta anos"), ("天空 是 蓝色 的|天空是蓝色的|天是蓝的", "O céu é azul"), ("三 个 苹果|三个苹果|3个苹果", "Três maçãs")]),
   ("Preço e horas", [("多少 钱?|多少钱", "Quanto custa?|Quanto é?"), ("十 块 钱|十块钱|10块钱", "Dez yuans|São dez yuans|Custa dez yuans"), ("现在 两 点|现在两点|现在2点", "São duas horas agora|Agora são duas horas"), ("你 几 岁?|你几岁|你多大", "Quantos anos você tem?"), ("电话 号码|电话号码", "número de telefone")]),
 ]},
 {"t": "Família", "i": "👨‍👩‍👧", "lessons": [
   ("Pais e irmãos", [("妈妈", "mãe|mamãe"), ("爸爸", "pai|papai"), ("哥哥", "irmão mais velho|irmão"), ("姐姐", "irmã mais velha|irmã"), ("弟弟", "irmão mais novo"), ("妹妹", "irmã mais nova")]),
   ("A família toda", [("奶奶", "avó (paterna)|avó"), ("爷爷", "avô (paterno)|avô"), ("叔叔", "tio"), ("阿姨", "tia"), ("家人", "família|parentes"), ("朋友", "amigo|amiga")]),
   ("Apresentando", [("这 是 我 妈妈|这是我妈妈", "Esta é minha mãe|Essa é minha mãe|Esta é a minha mãe|Essa é a minha mãe"), ("我 有 一 个 哥哥|我有一个哥哥", "Eu tenho um irmão mais velho|Tenho um irmão mais velho"), ("我 爸爸 很 高|我爸爸很高", "Meu pai é alto|Meu pai é muito alto"), ("她 是 我 妹妹|她是我妹妹", "Ela é minha irmã mais nova|Ela é minha irmã"), ("我们 是 一 家人|我们是一家人", "Nós somos uma família|Somos uma família")]),
   ("Gente da casa", [("丈夫|老公", "marido"), ("妻子|老婆", "esposa|mulher"), ("宝宝|婴儿", "bebê"), ("孩子", "criança|filho|filhos"), ("男孩|男孩子", "menino|garoto"), ("女孩|女孩子", "menina|garota")]),
   ("Falando da família", [("我 叔叔 很 有意思|我叔叔很有意思", "Meu tio é engraçado|Meu tio é divertido"), ("你 有 孩子 吗?|你有孩子吗", "Você tem filhos?"), ("我 儿子 十 岁|我儿子十岁|我儿子10岁", "Meu filho tem dez anos"), ("我 爱 我 的 家人|我爱我的家人|我爱我的家", "Eu amo minha família|Amo minha família|Eu amo a minha família"), ("他 妻子 是 医生|他妻子是医生|他的妻子是医生", "A esposa dele é médica|A mulher dele é médica")]),
 ]},
 {"t": "Comida", "i": "🥟", "lessons": [
   ("O básico", [("米饭", "arroz"), ("面包", "pão"), ("肉", "carne"), ("鸡肉", "frango"), ("面条", "macarrão|lámen"), ("饺子", "guioza|pastelzinho chinês")]),
   ("Bebidas e mais", [("咖啡", "café"), ("牛奶", "leite"), ("果汁", "suco"), ("啤酒", "cerveja"), ("鸡蛋", "ovo"), ("开水", "água fervida|água quente")]),
   ("Fome e sede", [("我 饿 了|我饿了", "Estou com fome|Eu estou com fome"), ("我 渴 了|我渴了", "Estou com sede|Eu estou com sede"), ("我 要 水|我要水|我要喝水", "Eu quero água|Quero água"), ("我 喜欢 咖啡|我喜欢咖啡", "Eu gosto de café|Gosto de café"), ("我 不 吃 肉|我不吃肉", "Eu não como carne|Não como carne")]),
   ("Na cozinha", [("苹果", "maçã"), ("糖", "açúcar"), ("盐", "sal"), ("水果", "fruta"), ("早饭|早餐", "café da manhã"), ("好吃", "gostoso|delicioso")]),
   ("No restaurante", [("买单|结账", "A conta, por favor|A conta"), ("来 一 瓶 啤酒|来一瓶啤酒", "Uma cerveja, por favor|Traz uma cerveja"), ("很 好吃|很好吃", "Está muito gostoso|Muito gostoso|Está delicioso"), ("我 要 米饭 和 鸡肉|我要米饭和鸡肉", "Eu quero arroz e frango|Quero arroz e frango"), ("午饭 好 了|午饭好了", "O almoço está pronto")]),
 ]},
 {"t": "Perguntas", "i": "❓", "lessons": [
   ("Palavras de pergunta", [("什么", "o que|o quê|qual"), ("哪里|哪儿", "onde"), ("什么 时候|什么时候", "quando"), ("谁", "quem"), ("为什么", "por que|por quê"), ("怎么", "como")]),
   ("Perguntas curtas", [("这 是 什么?|这是什么", "O que é isto?|O que é isso?"), ("洗手间 在 哪里?|洗手间在哪里|厕所在哪里|洗手间在哪儿", "Onde fica o banheiro?|Onde é o banheiro?|Onde está o banheiro?"), ("现在 几 点?|现在几点", "Que horas são agora?|Que horas são?"), ("他 是 谁?|他是谁", "Quem é ele?"), ("你 为什么 难过?|你为什么难过", "Por que você está triste?")]),
   ("Perguntas úteis", [("你 会 说 中文 吗?|你会说中文吗", "Você fala chinês?"), ("你 能 帮 我 吗?|你能帮我吗", "Você pode me ajudar?|Pode me ajudar?"), ("你 住 在 哪里?|你住在哪里|你住哪儿", "Onde você mora?"), ("你 还好 吗?|你还好吗|你没事吧", "Você está bem?|Tudo bem?"), ("远 吗?|远吗", "É longe?|Fica longe?")]),
   ("Quando não entende", [("我 听 不 懂|我听不懂|我不懂", "Eu não entendo|Não entendo"), ("请 再 说 一遍|请再说一遍", "Repita, por favor|Pode repetir, por favor?"), ("请 说 慢 一点|请说慢一点|请慢一点说", "Fale devagar, por favor|Fala devagar, por favor"), ("这 是 什么 意思?|这是什么意思", "O que isso significa?|O que significa?"), ("中文 怎么 说?|中文怎么说|用中文怎么说", "Como se diz em chinês?")]),
   ("Puxando papo", [("你 要 什么?|你要什么", "O que você quer?"), ("聚会 什么 时候?|聚会什么时候|派对什么时候", "Quando é a festa?"), ("你 喜欢 音乐 吗?|你喜欢音乐吗", "Você gosta de música?"), ("你 去 哪里?|你去哪里|你去哪儿", "Aonde você vai?|Para onde você vai?"), ("你 是 老师 吗?|你是老师吗", "Você é professor?|Você é professora?")]),
 ]},
 {"t": "Viagem e compras", "i": "✈️", "lessons": [
   ("Viajando", [("票", "passagem|bilhete|ingresso"), ("护照", "passaporte"), ("机场", "aeroporto"), ("公交车|公共汽车", "ônibus"), ("地铁", "metrô"), ("海滩", "praia")]),
   ("Comprando", [("商店", "loja"), ("钱", "dinheiro"), ("价格", "preço"), ("便宜", "barato"), ("贵", "caro"), ("银行卡|卡", "cartão|cartão do banco")]),
   ("Se virando", [("我 要 打车|我要打车", "Eu quero pegar um táxi|Preciso de um táxi|Eu preciso de um táxi"), ("酒店 在 哪里?|酒店在哪里|酒店在哪儿", "Onde fica o hotel?|Onde é o hotel?|Onde está o hotel?"), ("我 有 预订|我有预订", "Eu tenho uma reserva|Tenho uma reserva"), ("往 左 拐|往左拐|左转", "Vire à esquerda|Vira à esquerda"), ("一直 走|一直走|一直往前走", "Siga em frente|Vá reto|Vai reto")]),
   ("Na loja", [("这个 多少 钱?|这个多少钱", "Quanto custa isso?|Quanto custa?|Quanto custa isto?"), ("太 贵 了|太贵了", "É caro demais|Está muito caro|Caro demais"), ("可以 刷卡 吗?|可以刷卡吗", "Posso pagar com cartão?|Posso pagar no cartão?"), ("我 只是 看看|我只是看看|我随便看看", "Só estou olhando|Estou só olhando"), ("我 要 这个|我要这个", "Vou levar este|Quero este|Vou levar")]),
   ("Perrengue de viagem", [("我 的 护照 丢 了|我的护照丢了|我护照丢了", "Eu perdi meu passaporte|Perdi meu passaporte"), ("一 张 去 北京 的 票|一张去北京的票", "Uma passagem para Pequim|Um bilhete para Pequim"), ("我 的 航班 晚点 了|我的航班晚点了", "Meu voo está atrasado|O meu voo está atrasado"), ("在 哪里 买 票?|在哪里买票|在哪儿买票", "Onde compro a passagem?|Onde posso comprar uma passagem?"), ("我 想 去 海滩|我想去海滩", "Eu quero ir à praia|Quero ir à praia")]),
 ]},
]
# correções de pinyin (palavra -> pinyin com tom), aplicadas por cima do pypinyin
PINYIN_FIX = {"谢谢": "xièxie", "朋友": "péngyou", "妈妈": "māma", "爸爸": "bàba", "哥哥": "gēge", "姐姐": "jiějie", "弟弟": "dìdi", "妹妹": "mèimei",
  "奶奶": "nǎinai", "爷爷": "yéye", "叔叔": "shūshu", "宝宝": "bǎobao", "孩子": "háizi", "男孩": "nánhái", "女孩": "nǚhái", "男孩子": "nánháizi", "女孩子": "nǚháizi",
  "丈夫": "zhàngfu", "妻子": "qīzi", "名字": "míngzi", "什么": "shénme", "怎么": "zěnme", "我们": "wǒmen", "你们": "nǐmen", "认识": "rènshi", "意思": "yìsi",
  "有意思": "yǒu yìsi", "面条": "miàntiáo", "饺子": "jiǎozi", "了": "le", "的": "de", "吗": "ma", "个": "ge", "一遍": "yí biàn", "一点": "yìdiǎn", "一直": "yìzhí",
  "不客气": "bú kèqi", "对不起": "duìbuqǐ", "没关系": "méi guānxi", "哪里": "nǎli", "哪儿": "nǎr", "不是": "bú shì", "太": "tài", "觉得": "juéde",
  "一张": "yì zhāng", "一瓶": "yì píng", "一家人": "yì jiā rén", "一个": "yí gè", "一百": "yìbǎi", "还好": "hái hǎo", "时候": "shíhou", "看看": "kànkan", "晚上": "wǎnshang", "只": "zhī", "晚安": "wǎn'ān", "中文": "Zhōngwén", "你好": "nǐ hǎo", "喜欢": "xǐhuan", "谁": "shéi", "早上好": "zǎoshang hǎo", "晚上好": "wǎnshang hǎo", "北京": "Běijīng", "巴西": "Bāxī", "巴西人": "Bāxīrén", "王明": "Wáng Míng", "安娜": "Ānnà"}
