# -*- coding: utf-8 -*-
# Conteudo do curso "Ingles na Marra" e falas do Robo Xingador.
# Itens: (ingles, portugues). Alternativas aceitas separadas por "|" (a primeira e a principal).

UNITS = [
 {"t": "Cumprimentos", "i": "👋", "lessons": [
   ("Oi e tchau", [("hello|hi", "olá|oi"), ("welcome", "bem-vindo|bem-vinda"), ("goodbye|bye", "tchau|adeus"), ("good morning", "bom dia"), ("good night", "boa noite"), ("thank you|thanks", "obrigado|obrigada")]),
   ("Educação", [("please", "por favor"), ("yes", "sim"), ("no", "não"), ("sorry|I'm sorry", "desculpa|desculpe"), ("excuse me", "com licença"), ("you're welcome", "de nada")]),
   ("Como vai?", [("How are you?", "Como você está?|Como vai você?|Como vai?"), ("I am fine|I'm fine", "Eu estou bem|Estou bem"), ("Nice to meet you", "Prazer em te conhecer|Prazer em conhecer você|Prazer"), ("See you later", "Até mais|Até logo|Te vejo depois"), ("Good afternoon", "Boa tarde"), ("What's up?", "E aí?|Beleza?")]),
   ("Apresentação", [("What is your name?|What's your name?", "Qual é o seu nome?|Qual o seu nome?|Como você se chama?"), ("My name is Ana", "Meu nome é Ana|Eu me chamo Ana"), ("I am from Brazil|I'm from Brazil", "Eu sou do Brasil|Sou do Brasil"), ("Where are you from?", "De onde você é?"), ("I am Brazilian|I'm Brazilian", "Eu sou brasileiro|Sou brasileiro|Eu sou brasileira")]),
   ("Revisão: conversa", [("Good morning, how are you?", "Bom dia, como você está?|Bom dia, como vai?"), ("Thank you very much|Thanks a lot", "Muito obrigado|Muito obrigada"), ("Hello, my name is Pedro|Hi, my name is Pedro", "Olá, meu nome é Pedro|Oi, meu nome é Pedro"), ("Goodbye, see you tomorrow|Bye, see you tomorrow", "Tchau, até amanhã"), ("I am very sorry|I'm very sorry", "Eu sinto muito|Sinto muito")]),
 ]},
 {"t": "Números e cores", "i": "🎨", "lessons": [
   ("Um a seis", [("one", "um|uma"), ("two", "dois|duas"), ("three", "três"), ("four", "quatro"), ("five", "cinco"), ("six", "seis")]),
   ("Sete a cem", [("seven", "sete"), ("eight", "oito"), ("nine", "nove"), ("ten", "dez"), ("twenty", "vinte"), ("one hundred|a hundred", "cem")]),
   ("Cores básicas", [("red", "vermelho|vermelha"), ("blue", "azul"), ("green", "verde"), ("yellow", "amarelo|amarela"), ("black", "preto|preta"), ("white", "branco|branca")]),
   ("Mais cores", [("pink", "rosa"), ("purple", "roxo|roxa"), ("brown", "marrom"), ("gray|grey", "cinza"), ("orange", "laranja"), ("color|colour", "cor")]),
   ("Frases com números", [("I have two cats", "Eu tenho dois gatos|Tenho dois gatos"), ("The car is red", "O carro é vermelho"), ("I am thirty years old|I'm thirty years old", "Eu tenho trinta anos|Tenho trinta anos"), ("The sky is blue", "O céu é azul"), ("Three green apples", "Três maçãs verdes")]),
 ]},
 {"t": "Família", "i": "👨‍👩‍👧", "lessons": [
   ("Pais e filhos", [("mother|mom", "mãe"), ("father|dad", "pai"), ("brother", "irmão"), ("sister", "irmã"), ("son", "filho"), ("daughter", "filha")]),
   ("A família toda", [("grandmother|grandma", "avó"), ("grandfather|grandpa", "avô"), ("uncle", "tio"), ("aunt", "tia"), ("cousin", "primo|prima"), ("family", "família")]),
   ("Gente da casa", [("husband", "marido"), ("wife", "esposa|mulher"), ("baby", "bebê"), ("friend", "amigo|amiga"), ("boy", "menino|garoto"), ("girl", "menina|garota")]),
   ("Apresentando", [("This is my mother", "Esta é minha mãe|Essa é minha mãe|Esta é a minha mãe|Essa é a minha mãe"), ("I have a brother", "Eu tenho um irmão|Tenho um irmão"), ("My father is tall", "Meu pai é alto"), ("She is my sister|She's my sister", "Ela é minha irmã|Ela é a minha irmã"), ("We are a family|We're a family", "Nós somos uma família|Somos uma família")]),
   ("Falando da família", [("My uncle is funny", "Meu tio é engraçado"), ("Do you have children?|Do you have kids?", "Você tem filhos?"), ("My son is ten years old", "Meu filho tem dez anos"), ("I love my family", "Eu amo minha família|Amo minha família|Eu amo a minha família"), ("His wife is a doctor", "A esposa dele é médica|A mulher dele é médica")]),
 ]},
 {"t": "Comida", "i": "🍔", "lessons": [
   ("O básico", [("water", "água"), ("bread", "pão"), ("rice", "arroz"), ("beans", "feijão"), ("meat", "carne"), ("chicken", "frango|galinha")]),
   ("Bebidas e mais", [("coffee", "café"), ("milk", "leite"), ("juice", "suco"), ("beer", "cerveja"), ("egg", "ovo"), ("cheese", "queijo")]),
   ("Na cozinha", [("fish", "peixe"), ("apple", "maçã"), ("sugar", "açúcar"), ("salt", "sal"), ("fruit", "fruta"), ("breakfast", "café da manhã")]),
   ("Fome e sede", [("I am hungry|I'm hungry", "Eu estou com fome|Estou com fome"), ("I am thirsty|I'm thirsty", "Eu estou com sede|Estou com sede"), ("I want water", "Eu quero água|Quero água"), ("I like coffee", "Eu gosto de café|Gosto de café"), ("I don't eat meat|I do not eat meat", "Eu não como carne|Não como carne")]),
   ("No restaurante", [("The bill, please|The check, please", "A conta, por favor"), ("Can I have a beer?", "Pode me dar uma cerveja?|Posso pedir uma cerveja?|Posso tomar uma cerveja?"), ("This is delicious|This is very good", "Isto está delicioso|Isso está delicioso|Está delicioso"), ("I would like rice and beans|I'd like rice and beans", "Eu gostaria de arroz e feijão|Gostaria de arroz e feijão"), ("Lunch is ready", "O almoço está pronto")]),
 ]},
 {"t": "Rotina", "i": "⏰", "lessons": [
   ("Verbos do dia", [("wake up", "acordar"), ("sleep", "dormir"), ("eat", "comer"), ("drink", "beber"), ("work", "trabalhar"), ("study", "estudar")]),
   ("Quando?", [("today", "hoje"), ("tomorrow", "amanhã"), ("yesterday", "ontem"), ("morning", "manhã"), ("night", "noite"), ("week", "semana")]),
   ("Meu dia", [("I wake up early", "Eu acordo cedo|Acordo cedo"), ("I take a shower", "Eu tomo banho|Tomo banho"), ("I go to work", "Eu vou para o trabalho|Vou para o trabalho|Eu vou pro trabalho|Vou trabalhar"), ("I eat lunch at noon|I have lunch at noon", "Eu almoço ao meio-dia|Almoço ao meio-dia|Eu almoço meio-dia"), ("I go to bed late", "Eu vou dormir tarde|Vou dormir tarde|Eu deito tarde")]),
   ("Dias da semana", [("Monday", "segunda-feira|segunda"), ("Friday", "sexta-feira|sexta"), ("Saturday", "sábado"), ("Sunday", "domingo"), ("weekend", "fim de semana"), ("every day|everyday", "todo dia|todos os dias")]),
   ("Rotina completa", [("I study English every day", "Eu estudo inglês todo dia|Eu estudo inglês todos os dias|Estudo inglês todo dia"), ("She works on Monday|She works on Mondays", "Ela trabalha na segunda-feira|Ela trabalha na segunda|Ela trabalha segunda-feira"), ("We sleep at night", "Nós dormimos à noite|Dormimos à noite|A gente dorme à noite"), ("He drinks coffee in the morning", "Ele bebe café de manhã|Ele toma café de manhã|Ele bebe café pela manhã"), ("I don't work on Sunday|I do not work on Sunday|I don't work on Sundays", "Eu não trabalho no domingo|Não trabalho no domingo|Eu não trabalho domingo")]),
 ]},
 {"t": "Verbos To Be e To Have", "i": "💪", "lessons": [
   ("To be: ser/estar", [("I am|I'm", "eu sou|eu estou"), ("you are|you're", "você é|você está"), ("he is|he's", "ele é|ele está"), ("she is|she's", "ela é|ela está"), ("we are|we're", "nós somos|nós estamos|a gente é"), ("they are|they're", "eles são|eles estão|elas são|elas estão")]),
   ("Usando o to be", [("I am happy|I'm happy", "Eu estou feliz|Estou feliz|Eu sou feliz"), ("You are tired|You're tired", "Você está cansado|Você está cansada"), ("He is a teacher|He's a teacher", "Ele é professor|Ele é um professor"), ("She is at home|She's at home", "Ela está em casa"), ("They are my friends|They're my friends", "Eles são meus amigos|Elas são minhas amigas")]),
   ("To have: ter", [("I have", "eu tenho"), ("you have", "você tem"), ("he has", "ele tem"), ("she has", "ela tem"), ("we have", "nós temos|a gente tem"), ("they have", "eles têm|elas têm|eles tem")]),
   ("Usando o to have", [("I have a car", "Eu tenho um carro|Tenho um carro"), ("She has two dogs", "Ela tem dois cachorros|Ela tem dois cães"), ("We have time", "Nós temos tempo|Temos tempo|A gente tem tempo"), ("He has a problem", "Ele tem um problema"), ("Do you have money?", "Você tem dinheiro?")]),
   ("Negativa e pergunta", [("I am not hungry|I'm not hungry", "Eu não estou com fome|Não estou com fome"), ("Are you ready?", "Você está pronto?|Você está pronta?|Tá pronto?"), ("She is not here|She isn't here|She's not here", "Ela não está aqui"), ("They have a big house", "Eles têm uma casa grande|Elas têm uma casa grande"), ("It is cold today|It's cold today", "Está frio hoje|Hoje está frio|Tá frio hoje")]),
 ]},
 {"t": "Perguntas", "i": "❓", "lessons": [
   ("Palavras de pergunta", [("what", "o que|o quê|qual"), ("where", "onde"), ("when", "quando"), ("who", "quem"), ("why", "por que|por quê"), ("how", "como")]),
   ("Perguntas curtas", [("What is this?|What's this?", "O que é isto?|O que é isso?"), ("Where is the bathroom?|Where's the bathroom?", "Onde fica o banheiro?|Onde é o banheiro?|Onde está o banheiro?"), ("What time is it?", "Que horas são?"), ("Who is he?", "Quem é ele?"), ("Why are you sad?", "Por que você está triste?")]),
   ("Perguntas úteis", [("How much is it?|How much is this?", "Quanto custa?|Quanto é?"), ("How old are you?", "Quantos anos você tem?"), ("Do you speak English?", "Você fala inglês?"), ("Can you help me?", "Você pode me ajudar?|Pode me ajudar?"), ("Where do you live?", "Onde você mora?")]),
   ("Puxando papo", [("What do you want?", "O que você quer?"), ("When is the party?", "Quando é a festa?"), ("Do you like music?", "Você gosta de música?"), ("Is it far?", "É longe?|Fica longe?"), ("Are you okay?|Are you ok?", "Você está bem?|Tá tudo bem?|Você tá bem?")]),
   ("Quando não entende", [("I don't understand|I do not understand", "Eu não entendo|Não entendo|Eu não entendi"), ("Can you repeat, please?", "Você pode repetir, por favor?|Pode repetir, por favor?"), ("Speak slowly, please", "Fale devagar, por favor|Fala devagar, por favor"), ("What does it mean?", "O que isso significa?|O que significa isso?|O que significa?"), ("How do you say it in English?", "Como se diz isso em inglês?|Como se fala isso em inglês?")]),
 ]},
 {"t": "Viagem e compras", "i": "✈️", "lessons": [
   ("Viajando", [("ticket", "passagem|bilhete|ingresso"), ("passport", "passaporte"), ("airport", "aeroporto"), ("bus", "ônibus"), ("street", "rua"), ("beach", "praia")]),
   ("Comprando", [("store|shop", "loja"), ("money", "dinheiro"), ("price", "preço"), ("cheap", "barato|barata"), ("expensive", "caro|cara"), ("card", "cartão")]),
   ("Se virando", [("I need a taxi", "Eu preciso de um táxi|Preciso de um táxi"), ("Where is the hotel?|Where's the hotel?", "Onde fica o hotel?|Onde é o hotel?|Onde está o hotel?"), ("I have a reservation", "Eu tenho uma reserva|Tenho uma reserva"), ("Turn left", "Vire à esquerda|Vira à esquerda|Vire a esquerda"), ("Go straight ahead|Go straight", "Siga em frente|Vá em frente|Vai reto|Siga reto")]),
   ("Na loja", [("How much does it cost?", "Quanto isso custa?|Quanto custa isso?|Quanto custa?"), ("It is too expensive|It's too expensive", "Está caro demais|É caro demais|Está muito caro"), ("Can I pay by card?|Can I pay with card?", "Posso pagar com cartão?|Posso pagar no cartão?"), ("I'm just looking|I am just looking", "Só estou olhando|Estou só olhando|Tô só olhando"), ("I will take it|I'll take it", "Vou levar|Eu vou levar")]),
   ("Perrengue de viagem", [("I lost my passport", "Eu perdi meu passaporte|Perdi meu passaporte|Eu perdi o meu passaporte"), ("One ticket to New York, please", "Uma passagem para Nova York, por favor|Uma passagem pra Nova York, por favor"), ("My flight is late|My flight is delayed", "Meu voo está atrasado|O meu voo está atrasado"), ("Where can I buy a ticket?", "Onde posso comprar uma passagem?|Onde eu posso comprar uma passagem?|Onde posso comprar um bilhete?"), ("I want to go to the beach", "Eu quero ir à praia|Quero ir à praia|Eu quero ir para a praia|Eu quero ir pra praia")]),
 ]},
]

# Xingamentos (resposta errada). Os 3 primeiros sao exemplos do proprio usuario, ao pe da letra.
INSULTS = [
 "Seu arrombado!",
 "Cuzão!",
 "Pau no cu!",
 "Errou até o hello, seu jumento!",
 "Minha torradeira fala inglês melhor que tu!",
 "Puta que pariu, que resposta foi essa?",
 "Caralho, tu é burro pra cacete, hein!",
 "Vai estudar, sua anta!",
 "Nem o tradutor do Google aguenta tu, seu porra!",
 "Tá de sacanagem comigo, né, seu merda?",
 "Meu processador até travou com essa burrice!",
 "Tu fala inglês igual um tijolo, seu bosta!",
 "Errou de novo, seu cabeça de bagre!",
 "Até um papagaio já tinha aprendido, seu jegue!",
 "Tu tá chutando, né, seu filho da mãe?",
 "Isso não é inglês, isso é grunhido, seu ogro!",
 "Mané, tu tá de brincadeira com a minha cara!",
 "Vai catar coquinho, seu toupeira!",
 "Com esse inglês tu não pede nem um copo d'água em Miami!",
 "Larga o celular e vai capinar um lote, vai!",
 "Que merda foi essa, meu irmão?",
 "Tu é a prova viva de que burrice não tem cura!",
 "Puta merda, nem eu acredito que tu errou essa!",
 "Se burrice voasse, tu era um avião, seu otário!",
 "Errou o básico do básico. Patético, seu bocó!",
 "Teu cérebro tá em modo avião, é?",
 "Vou pedir demissão. Não aguento tu, seu cuzão!",
 "Até o corretor automático tá rindo da tua cara!",
 "Errou feio, errou rude, seu imbecil!",
 "Que porra é essa? Lê a pergunta, caralho!",
 "Tu tá jogando com o cotovelo, seu animal?",
 "Minha nossa, que jumentice!",
 "Vai pro cantinho pensar no que tu fez, seu porra!",
 "Tu é tão burro que errou com a resposta na cara!",
 "Parabéns, conseguiu errar o impossível, seu desgraçado!",
 "Teu inglês é igual Wi-Fi de rodoviária: não funciona!",
 "Seu pangaré, até minha bateria descarregou de desgosto!",
 "Volta pro maternal, seu bebezão!",
 "Não é possível, tu errou de propósito, seu sacana!",
 "Essa doeu nos meus circuitos, seu energúmeno!",
 "Tu fala inglês igual um GPS quebrado, seu perdido!",
 "Errou! Bem feito, cuzão!",
 "Ô seu burro, presta atenção, porra!",
 "Que fase, hein, seu mula. Que fase!",
]

PRAISE = [
 "Até que enfim, hein!",
 "Nem tu acreditou nessa, né?",
 "Acertou. Milagre!",
 "Chutou e acertou, né, safado?",
 "Olha só, o jumento aprendeu!",
 "Não se acostuma, não.",
 "Uau. Um neurônio funcionando!",
 "Tá, acertou. Não vou bater palma.",
 "Até relógio parado acerta duas vezes por dia.",
 "Hum. Sorte de principiante.",
 "Caramba, tu sabe ler!",
 "Acertou, mas eu vi que tu demorou.",
 "Isso aí, mula. Continua assim.",
 "Tô quase orgulhoso. Quase.",
 "Finalmente fez o mínimo!",
 "Que milagre foi esse? Alguém te soprou?",
 "Beleza, mas não vai se achar fluente agora.",
 "Acertou. Agora acerta a próxima, se for capaz.",
 "Parabéns, tu é menos burro do que eu pensava.",
 "Até minha avó robô acertava essa, mas tudo bem.",
 "O miserável é um gênio!",
]

LESSON_END = [
 "Terminou a lição. Nem acredito que tu chegou até o fim!",
 "Lição concluída. Teu inglês saiu do nível tijolo pro nível telha.",
 "Acabou! Vai beber uma água, que tu suou pra isso, hein.",
 "Fim da lição. Até que foi, seu arrombado.",
 "Mandou bem... pra um jumento.",
 "Lição feita! Volta amanhã, senão eu te xingo em dobro.",
]

PERFECT = [
 "Lição sem nenhum erro? Tu colou, né, safado?",
 "Zero erros. Tô desconfiado de tu.",
]

GAME_OVER = [
 "Acabaram os corações. Parabéns, seu mula, conseguiu morrer no inglês!",
 "Game over, cuzão! Vai tomar um café e volta.",
 "Zerou as vidas. Nem videogame de camelô é tão difícil assim.",
 "Sem corações. Tu matou o inglês, e eu de desgosto.",
 "Acabou pra tu, seu arrombado. Começa de novo.",
]

GREET = [
 "Bora, seu mula. Hora de aprender inglês na marra.",
 "Voltou, é? Achei que tinha desistido.",
 "Hoje tu não escapa, seu jumento.",
]

REFILL = [
 "Tá, toma teus corações de volta. Mas vê se não desperdiça, seu pidão.",
 "Implorou, né? Toma, seu chorão. Agora estuda.",
]

# ---------- v2: ligas, troféus, fala ----------
# Resultado da semana: ganhou troféu (top 3) e/ou subiu de liga
TROPHY = [
 "Troféu?! Pra tu?! Alguém hackeou esse ranking, só pode. Sobe de liga, seu sortudo!",
 "Pódio, caralho! Tô orgulhoso, mas não espalha. Sobe aí, jumento promovido!",
 "Ganhou troféu, seu safado! Os robôs da liga tão chorando no cantinho.",
 "Olha ele subindo de liga! Nem parece aquele mula que errava o hello.",
 "Top três! Pega teu troféu e vai se exibir pra família, seu metido.",
 "Subiu de liga! Agora a porrada vai ser maior. Aproveita enquanto dura.",
]
# Rebaixamento: xingamento pesado (sempre mirando só o usuário)
DEMOTE = [
 "Rebaixado, seu arrombado! Volta pra liga de baixo e pensa no que tu fez!",
 "Caiu de liga, cuzão! Até os robôs de mentira te humilharam!",
 "Puta que pariu, rebaixado! Tu é uma vergonha pros meus circuitos!",
 "Zona de rebaixamento, seu bosta! Tu joga inglês igual time de várzea!",
 "Desceu de liga, seu merda! Parabéns, conseguiu piorar o que já era ruim!",
 "Rebaixado! Vai chorar no banho, seu frouxo, e volta estudando!",
 "Tu caiu de liga, seu jumento! Eu devia era te desinstalar!",
 "Rebaixado de novo? Que porra de semana foi essa, seu preguiçoso?",
]
# Ficou na mesma liga
STAY = [
 "Ficou na mesma liga. Nem fede nem cheira, igual teu inglês.",
 "Meio da tabela. Medíocre, como eu esperava de tu.",
 "Não subiu, não caiu. Um morno, isso que tu é.",
 "Mesma liga. Faz mais lição essa semana, seu preguiçoso.",
]
# Lanterna no Bronze (não tem pra onde cair)
BOTTOM = [
 "Lanterninha do Bronze! Só não caiu porque não existe nada abaixo do fundo do poço, seu mula!",
 "Último lugar no Bronze, seu arrombado. Se tivesse liga de barro, tu tava nela.",
 "Tu ficou atrás até dos robôs mais burros. Que vergonha, seu cuzão!",
]
# Errou o exercício de fala
SPEAK_BAD = [
 "Isso foi inglês ou tu engasgou com farofa?",
 "Que sotaque é esse, seu jumento? Parece motor de fusca!",
 "Nem o microfone entendeu essa merda!",
 "Tu falou inglês ou leu a bula do remédio?",
 "Fala direito, porra! Tá com a boca cheia de pão?",
 "Meus ouvidos de robô sangraram, seu pangaré!",
 "Isso aí nem o Google Tradutor decifra, seu mula!",
 "Tu pronuncia igual rádio fora da estação, seu bosta!",
 "Abre essa boca, caralho! Fala igual gente!",
 "Até papagaio fala inglês melhor, seu cabeça de bagre!",
]
# Depois de cadastrar/entrar
WELCOME = [
 "Mais um otário cadastrado. Bem-vindo ao inferno do inglês!",
 "Cadastrou, é? Agora não tem volta, seu mula.",
 "Entrou! Tava com saudade de te xingar, seu jumento.",
 "Voltou pra apanhar, né? Bora.",
]
# "Não posso falar agora"
SNOOZE = [
 "Não pode falar agora? Tá com vergonha do teu sotaque, né? Quinze minutos, hein.",
]
# Assinatura vencida
PAY = [
 "Tua assinatura venceu, seu caloteiro! Vai pagar ou vai ficar burro pra sempre?",
 "Acabou a mamata! Paga o Pix, seu pão-duro, senão nada de inglês.",
 "Venceu o plano, seu mão de vaca! Sem pagar, tu volta a ser jumento monolíngue.",
 "Quer aprender de graça, é? Paga logo, seu muquirana!",
]
# Tocou numa unidade bloqueada sem assinatura
PAYWALL = [
 "Daqui pra frente é só pra assinante, seu liso! Vai pagar ou vai ficar burro pra sempre?",
 "A unidade um foi de graça. O resto custa, seu pão-duro!",
 "Sem assinatura, sem inglês. Abre a carteira, seu muquirana!",
]

# ---------- v2.1: mais xingamentos, xingamentos com o nome do usuário, fim do teste grátis ----------
INSULTS += [
 "Caramba, tu errou com estilo, seu otário!",
 "Teu inglês tem menos sinal que celular no mato!",
 "Se errar fosse esporte, tu era campeão mundial!",
 "Tu é tão lento que a lição envelheceu!",
 "Errou? Claro que errou. É tu, né?",
 "Que tristeza de resposta, seu banana!",
 "Até um tamagotchi aprendia mais rápido!",
 "Vou contar pros outros robôs que tu errou essa!",
 "Teu cérebro ainda tá carregando, é?",
 "Tu é o motivo da minha dor de cabeça, seu porra!",
 "Mais perdido que turista sem GPS, seu jumento!",
 "Errou tanto que já virou tradição!",
 "Puta merda, tu é teimoso pra errar, hein!",
 "Essa até o cachorro do vizinho sabia!",
 "Vai lavar uma louça, que inglês não é pra tu!",
 "Tu é burro igual uma porta, só que a porta pelo menos abre!",
 "Que inglês de quinta categoria, seu bosta!",
 "Tu fala inglês igual quem engasgou com pão de queijo!",
 "Ô desgraça, de novo?!",
 "Isso foi um chute de bico, seu perna de pau!",
 "Minha paciência acabou, e minha bateria também!",
 "Errou e ainda fez cara de inteligente, né?",
 "Burro demais! Até o Wi-Fi caiu de vergonha!",
 "Tu não tem jeito, seu cabeça oca!",
 "Mais uma dessa e eu me desligo sozinho!",
 "Vai treinar, seu preguiçoso do caralho!",
 "Que fiasco, hein, seu mané!",
 "Tu erra tão bem que devia dar aula de como errar!",
 # 2.9: falas do usuário (manauaras); saíram as de política (petista / fazer o L)
 # 2.9.1: saíram "Nem com reza braba..." e "...Disney e volta mudo!" (e no SNOOZE a do "seu mudo")
 "Tu é abestado, é?",
 "Tu é leso, é?",
 "Tu bem dança boi",
 "Por isso que a tua mãe te batia!",
 "Tu quer entrar na zona de rebaixamento igual ao Vasco?",
 # 2.9.x (2026-12-12): pedidas pelo dono
 "Tu bem come tambaqui sem espinha!",
 "Seu verme maldito!",
 "Tu não é burro, tu é analfabeto mesmo!",
 "Tá explicado por que tu é corno!",
]
# Tocam DEPOIS do vocativo "Ô Fulano!"
NAME_FIRST = [
 "Tu é burro pra caramba!",
 "Até minha avó robô acertava essa!",
 "Errou de novo, seu jumento!",
 "Que vergonha, hein!",
 "Presta atenção, porra!",
 "Teu inglês é uma piada!",
 "Vai estudar, seu mula!",
 "Tá de sacanagem comigo, né?",
 "Nem o Google te salva!",
 "Tu é a decepção da família!",
 "Essa doeu nos meus circuitos!",
 "Larga de ser burro, caralho!",
 "Tu fala inglês igual um tijolo!",
 "Errou feio, seu pangaré!",
 "Eu desisto de tu!",
 "Que resposta de merda foi essa?",
 "Tu nasceu pra errar, né?",
 "Assim tu não pede nem um café em Londres!",
 "Tá tirando onda com a minha cara?",
 "Volta pro maternal, seu bebezão!",
 "Meu processador travou com tanta burrice!",
 "Tu tá chutando, seu safado!",
 "Abre o olho, seu cabeça de bagre!",
 "Se burrice desse dinheiro, tu tava rico!",
 "Toma vergonha nessa cara!",
]
# Tocam ANTES do nome ("..., Fulano!")
NAME_LAST = [
 "Que burrice foi essa,",
 "Tu é muito jumento,",
 "Errou de novo, seu mula,",
 "Puta que pariu,",
 "Assim não dá,",
 "Vai estudar, caralho,",
 "Que vergonha alheia,",
 "Tu me decepciona todo dia,",
 "Nem meu ventilador erra tanto,",
 "Para de chutar,",
 "Isso não é inglês nem aqui nem na China,",
 "Tu tá de brincadeira comigo,",
]
# Fim do teste grátis de 7 dias
TRIAL_END = [
 "Acabou teu teste grátis, seu aproveitador! Vai pagar ou vai ficar burro pra sempre?",
 "Sete dias de mamata acabaram. Paga logo, seu pão-duro!",
]

# 2026-12-31: escolha de robô. "Robônzinho do bem" (anjo): xingamento LEVE, sem palavrão pesado, sem sexo,
# sem política, sem preconceito. Chaves viram CLIPS['b'+chave]. Categoria sem versão do bem = bip + texto neutro (MILD).
BEM_INSULTS = [
 "Tu é leso, é?", "Égua, errou feio, hein!", "Ai, ai, ai... que cabecinha de vento!", "Tu tá dormindo acordado, é?",
 "Errou, seu cabeça de bagre!", "Tu é muito abestado, visse!", "Égua, mano, nem o papagaio da vizinha erra essa!",
 "Tá com a cabeça na lua, é?", "Chuta mais não, meu filho, que tá feio!", "Tu é enrolado igual rede de dormir!",
 "Errou! Vai tomar um açaí pra ver se clareia as ideias!", "Que moleza é essa, preguiçosinho?",
 "Tu bem que podia prestar atenção, né, seu lesado?", "Até minha auréola entortou com essa!",
 "Minhas asinhas até murcharam com essa!", "Tu tá mais perdido que turista no Centro!", "Errou de novo, seu pamonha!",
 "Tu é mais lerdo que tracajá na areia!", "Égua, tu viajou na maionese!", "Ô cabeça oca, tenta de novo!",
 "Tu tá de brincadeira comigo, né?", "Bora acordar, dorminhoco!", "Errou bonito, seu bocó!",
 "Presta atenção, seu palerma!", "Eita, que tu é desligado, hein!",
]
BEM = {
 'insult': BEM_INSULTS,
 'praise': ["Égua, acertou! Tô orgulhoso de ti!", "Isso aí, gênio! Brilhou!", "Arrasou! Minhas asinhas até bateram de alegria!",
            "Tá vendo? Tu não é leso não!", "Mandou bem demais, parente!", "Acertou! Ganhou um abraço de robô!",
            "Que orgulho! Continua assim!", "Certinho! Tu é fera!", "Égua, tu tá voando!", "Perfeito! Até minha auréola brilhou mais!"],
 'namefirst': BEM_INSULTS[:14],
 'namelast': ["Tu é leso, é,", "Presta atenção,", "Égua, errou de novo,", "Acorda pra vida,", "Tá viajando, é,", "Ai, ai, ai,"],
 'speakbad': ["Isso foi idioma ou tu tava bocejando?", "Fala mais alto, tímido, que eu não entendi nadinha!", "Égua, enrolou a língua toda!",
              "Tenta de novo, devagarzinho, que tu consegue!", "Parece que tu falou com a boca cheia de tapioca!"],
 'gameover': ["Acabaram os corações! Descansa um pouquinho e volta, tá?", "Égua, zerou as vidas! Respira e tenta de novo depois.",
              "Sem corações, leso! Mas eu acredito em ti."],
 'end': ["Lição concluída! Tô muito orgulhoso de ti!", "Terminou! Viu como tu consegue?", "Acabou a lição! Vai beber uma água, campeão!",
         "Lição feita! Amanhã tem mais, hein!"],
 'perfect': ["Nenhum errinho? Tu é um anjo!", "Lição perfeita! Égua, que orgulho!"],
 'greet': ["Oi, oi! Bora aprender hoje?", "Voltou! Que alegria!", "Bora estudar, preguiçosinho!"],
 'welcome': ["Bem-vindo de volta! Bora estudar?", "Oba, tu voltou! Tava com saudade!", "Entrou! Hoje a gente arrasa!"],
 'refill': ["Toma teus coraçõezinhos de volta! Cuida bem deles!", "Corações recarregados! Agora vai, campeão!"],
 'exit': ["Já vai embora? Fica mais um pouquinho!", "Vai me deixar sozinho, é? Tem certeza?"],
 'quitlesson': ["Vai largar a lição no meio? Perde o progresso dela, hein!"],
 'pick': ["Oba! Eu sou o Robônzinho do bem! Vou pegar leve contigo, mas se errar eu te chamo de leso!",
          "Eba! Escolheu certo! Bora aprender juntinhos!"],
}
# Robôrrento do mau: fala ao confirmar que tem 18 anos (voz do robô pesado)
MAU_OK = ["Parabéns, otário! Então vai aprendendo na marra!",
          "Maior de idade, é? Então se prepara, seu jumento, que eu não vou pegar leve!"]
