# Respostas do Play Console — Idiomas na Marra (br.inglesnamarra.app)

Respostas honestas para o build do Play (versionCode 6; atualizado para a 2.8, versionCode 16; a 2.8 só troca o nome, nada muda aqui). Copie item por item.

## A. Conteúdo do app (menu "Política e programas → Conteúdo do app")

| Seção | Resposta |
|---|---|
| Política de privacidade | https://aleborges103-prog.github.io/ManuDesk/privacidade.html |
| Acesso ao app | **Algumas funcionalidades são restritas** → precisa de login. Crie uma conta de teste para o revisor (ex.: um e-mail seu extra), **não admin**, e informe e-mail + senha + "Toque em Entrar". Sem isso o app é rejeitado. |
| Anúncios | **Sim, contém anúncios** (anúncio premiado do AdMob, opcional, para recarregar vidas) |
| ID de publicidade | **Sim**, usa o ID de publicidade. Finalidade: **Publicidade ou marketing** (+ Prevenção contra fraudes). O SDK do AdMob declara a permissão AD_ID. |
| Classificação do conteúdo | ver seção C |
| Público-alvo | **Somente 18+**. O app **não** é destinado a crianças. "Pode atrair crianças sem querer?" → **Não** (palavrões, aviso na descrição) |
| App de notícias | Não |
| Apps de saúde | Não |
| Recursos financeiros | Nenhum |
| App governamental | Não |
| Rastreamento de contatos/COVID | Não |
| Segurança dos dados | ver seção B |
| Exclusão de conta — URL | https://aleborges103-prog.github.io/ManuDesk/excluir-conta.html |

### Permissões novas na 2.6 (versionCode 12): lembrete diário
- `POST_NOTIFICATIONS` (Android 13+): o app só pede depois de explicar ("Posso te encher o saco todo dia?"), quando o aluno termina uma lição ou liga o lembrete no ⚙️. Uso: 1 notificação local por dia chamando pra praticar. Não é push de servidor, não usa Firebase.
- `RECEIVE_BOOT_COMPLETED`: só para reagendar o lembrete depois que o celular reinicia (e depois de atualizar o app).
- Nada disso coleta dado novo: o horário, o último dia praticado e o primeiro nome ficam só no celular (SharedPreferences). **A seção "Segurança dos dados" não muda.**
- Não usa `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM` (alarme inexato `setAndAllowWhileIdle`), então não há declaração de alarme exato no Play Console.

### Novo na 2.7 (versionCode 14): idiomas, foto de perfil, confirmação de saída
- `CAMERA`: só é pedida quando o aluno toca em **"📷 Tirar foto"** para a foto do perfil (pedido em tempo de execução; quem escolhe a galeria nunca vê o pedido). A galeria usa o seletor do Android (ACTION_GET_CONTENT) — **sem** permissão de ler fotos/mídia (`READ_MEDIA_IMAGES` não é usada), então não há declaração de "Fotos e vídeos" no Console.
- A foto é recortada quadrada e reduzida para ~256 px (JPEG) **no celular** antes de enviar; fica no Supabase Storage (bucket público `avatars`, arquivo `<id>.jpg`) e é vista pelos outros alunos na liga. O aluno pode **remover** a foto a qualquer momento; ela também é apagada ao excluir a conta.
- **Conteúdo gerado pelo usuário (UGC)**: a foto é visível para outros → há **denúncia** ("🚩 Denunciar foto" na liga; 3 denúncias tiram a foto do ar até o admin olhar) e o admin tem **"Remover foto"**. Responda à política de UGC: termos aceitos implicitamente + moderação manual pelo admin + denúncia no app.
- Idioma do curso escolhido (en/es/fr/ru/ja/zh) é salvo no perfil (é "Interações no app", já declarado).
- **Segurança dos dados muda**: acrescente a linha **Fotos e vídeos → Fotos** (tabela abaixo).

### Novo na 2.9.3 (versionCode 24): chat entre alunos (conteúdo gerado pelo usuário)
- Aba **💬 Chat**: uma sala aberta só para alunos logados. Texto (até 300 caracteres), primeiro nome + foto do perfil, hora. Sem permissão nova no Android.
- **Política de UGC do Google Play** — tudo presente no app: regras mostradas na 1ª vez que abre o chat ("nada de conteúdo ofensivo e nada de dados pessoais") e numa linha fixa no topo da sala; **filtro de palavrão** no servidor (vira ***); **links, telefone, e-mail e @perfil são recusados** (anti-spam e proteção de dados pessoais); limite de 1 mensagem a cada 3 s; **"🚩 Denunciar"** em cada mensagem (3 alunos diferentes tiram a mensagem do ar sozinho); **"🚫 Bloquear"** (some para quem bloqueou; desbloqueio no ⚙️); **moderação pelo admin** (apagar, restaurar, silenciar aluno, desligar o chat inteiro).
- **Segurança dos dados muda**: acrescente a linha **Mensagens → Outras mensagens no app** (tabela abaixo). As mensagens ficam no Supabase e são apagadas junto com a conta.
- Questionário de conteúdo: "Interação entre usuários" continua **Sim** (agora com chat).

### Novo na 2.9.4 (versionCode 26): o chat vira PRIVADO (1:1)
- A sala aberta da 2.9.3 saiu. A aba **💬 Chat** abre direto na **lista de alunos** (foto, primeiro nome, liga, busca por nome); quem já conversa com o aluno aparece no topo com as não lidas. Toca no nome → conversa **só entre os dois** (também dá pra abrir tocando num aluno de verdade no ranking da Liga). Sem permissão nova no Android.
- **Mensagens privadas**: só remetente e destinatário veem (as mensagens só saem do servidor por funções que conferem quem pede; nenhuma tabela é lida direto). Texto até 300 caracteres; guarda as últimas 100 por conversa; apagadas junto com a conta.
- **Política de UGC do Google Play** — tudo no app: regras na 1ª vez que abre o chat e numa linha fixa no topo de cada conversa; **filtro de palavrão** no servidor (vira ***); **links, telefone, e-mail e @perfil recusados**; 1 mensagem a cada 3 s e no máximo 20 conversas novas por dia (anti-spam); **"🚩 Denunciar"** em cada mensagem recebida (sai do ar na hora e vai pro admin) e **"🚩 Denunciar" o contato** no topo da conversa; **"🚫 Bloquear contato"** (o bloqueado não manda mais mensagem e quem bloqueou some da lista dele; desbloqueio no ⚙️); opção no ⚙️ **"Receber mensagens de qualquer aluno"** (desligada = só quem já conversou com ele); 3 alunos diferentes denunciando a mesma pessoa a silenciam automaticamente; **moderação pelo admin** (vê só o que foi denunciado, com poucas linhas de contexto; apagar, restaurar, resolver, silenciar aluno, desligar o chat).
- **Segurança dos dados**: a linha **Mensagens → Outras mensagens no app** continua (agora mensagens privadas entre alunos). Coletado: Sim; Compartilhado: Não; Opcional; Funcionalidade do app. Nada muda nas outras linhas.

### Novo na 2.9.5 (versionCode 28): áudio, foto, vídeo e figurinhas no chat privado
- No chat privado o aluno pode mandar **áudio** (segura o 🎤, até 60 s), **foto** (câmera ou galeria; comprimida no aparelho, ~1280 px/~200 KB), **vídeo** (até 15 s, ≤480p, ~3 MB) e **figurinhas**: o pacote pronto do Robô (arte e sons originais do app, alguns com som) e **"Minhas figurinhas"** (o aluno recorta uma foto, põe texto e, se quiser, grava um som de até 5 s).
- **Permissões**: `RECORD_AUDIO` (já existia para o exercício de fala; agora também grava o áudio do chat, pedido em tempo de execução só quando o aluno segura o 🎤), `CAMERA` (já existia; agora também para gravar vídeo), `MODIFY_AUDIO_SETTINGS` (normal, exigida pela WebView para gravar áudio). Galeria continua pelo seletor do Android (ACTION_GET_CONTENT) — **sem** `READ_MEDIA_IMAGES`/`READ_MEDIA_VIDEO`, então **não** há declaração de "Fotos e vídeos" (permissões) no Console. Continua **sem** `REQUEST_INSTALL_PACKAGES`.
- **Armazenamento**: bucket **privado** do Supabase; só os dois da conversa leem (link assinado temporário); o administrador só vê mídia **denunciada**. **Toda mídia é apagada em 7 dias** (a mensagem mostra "mídia expirada"); mídia denunciada fica guardada só até o administrador resolver. Apagada também junto com a conta.
- **UGC**: foto, vídeo e figurinha feita pelo aluno chegam **borradas** até quem recebe tocar em "Toque pra ver"; **Denunciar** em cada mídia (sai do ar na hora e vai pro admin com a mídia para revisão); bloqueio, silêncio e chat desligado valem para mídia; legenda passa pelo mesmo filtro; limite de 1 envio a cada 3 s e **teto diário de mídias por aluno** (padrão 50).
- **Segurança dos dados muda** (tabela abaixo): acrescente **Fotos e vídeos → Vídeos** e **Áudio → Gravações de voz ou som**; a linha **Fotos** passa a incluir fotos do chat e figurinhas; **Mensagens → Outras mensagens no app** continua. Todas: Coletado Sim; Compartilhado Não; **Opcional**; Funcionalidade do app.

## B. Segurança dos dados (Data safety)

**Visão geral**
- O app coleta ou compartilha algum dos tipos de dados obrigatórios? **Sim**
- Todos os dados são criptografados em trânsito? **Sim** (HTTPS: Supabase e Google)
- Oferece forma de pedir exclusão dos dados? **Sim** — no app (Perfil → Excluir minha conta) e pela URL acima
- Login: **por nome de usuário + senha** (e-mail e senha). Sem login social.

**Tipos de dados** (marque só estes):

| Categoria → tipo | Coletado | Compartilhado | Opcional? | Finalidades |
|---|---|---|---|---|
| Informações pessoais → **Nome** (primeiro nome e apelido) | Sim | Não | Obrigatório | Funcionalidade do app, Personalização |
| Informações pessoais → **Endereço de e-mail** | Sim | Não | Obrigatório | Funcionalidade do app, Gerenciamento da conta |
| Informações pessoais → **IDs do usuário** (ID da conta no Supabase) | Sim | Não | Obrigatório | Funcionalidade do app, Gerenciamento da conta |
| Atividade no app → **Interações no app** (lições, XP, liga, vidas) | Sim | Não | Obrigatório | Funcionalidade do app |
| Atividade no app → **Interações no app** (via AdMob: visualização/toque em anúncios) | Sim | **Sim** (Google) | Opcional (só quem vê anúncio) | Publicidade ou marketing, Análise, Prevenção de fraudes |
| Local → **Local aproximado** (pelo IP, via AdMob) | Sim | **Sim** (Google) | Opcional | Publicidade ou marketing, Análise, Prevenção de fraudes |
| Informações e desempenho do app → **Registros de falhas / Diagnóstico** (AdMob) | Sim | **Sim** (Google) | Opcional | Análise, Prevenção de fraudes |
| IDs do dispositivo ou outros → **ID de publicidade / ID do dispositivo** (AdMob) | Sim | **Sim** (Google) | Opcional | Publicidade ou marketing, Análise, Prevenção de fraudes |
| Fotos e vídeos → **Fotos** (foto do perfil, 2.7; fotos e figurinhas do chat, 2.9.5 — apagadas em 7 dias) | Sim | Não | **Opcional** | Funcionalidade do app, Personalização |
| Fotos e vídeos → **Vídeos** (vídeos do chat até 15 s, 2.9.5 — apagados em 7 dias) | Sim | Não | **Opcional** | Funcionalidade do app |
| Áudio → **Gravações de voz ou som** (áudios do chat até 60 s e som das figurinhas até 5 s, 2.9.5 — apagados em 7 dias) | Sim | Não | **Opcional** | Funcionalidade do app |
| Mensagens → **Outras mensagens no app** (chat privado 1:1 entre alunos, 2.9.4; com mídia desde a 2.9.5; antes sala aberta na 2.9.3) | Sim | Não | **Opcional** (só quem escreve no chat) | Funcionalidade do app |

O Supabase é **prestador de serviço** (processa em seu nome) → não conta como "compartilhado".

**Áudio**: desde a 2.9.5 marque **Gravações de voz ou som** (linha acima) por causa dos áudios do chat. O exercício de fala continua usando o reconhecedor do Android (o app só recebe o texto).
Também NÃO: localização precisa, contatos, arquivos, e-mails/SMS, info financeira, saúde, histórico de navegação.

**Pagamentos**: o build do Play **não tem compra nem Pix** dentro do app (botões escondidos). Não marque "Informações financeiras".

## C. Classificação do conteúdo (questionário IARC)

- E-mail de contato: aleborges103@gmail.com
- Categoria: **Referência, notícias ou educação**
- Violência: **Não** (tudo Não)
- Medo/horror: Não
- Sexualidade/nudez: **Não**
- **Linguagem: SIM** — "O app contém palavrões ou linguagem chula?" → **Sim**. Se perguntar a intensidade: **palavrões fortes** (ex.: "porra", "caralho", "puta que pariu", "merda"), usados como humor, dirigidos ao próprio usuário. Não há ofensas a grupos (raça, religião, gênero, orientação).
- Humor grosseiro/grosseria: **Sim**
- Discriminação / discurso de ódio: **Não**
- Drogas, álcool, tabaco: **Não** (só vocabulário neutro, ex.: "cerveja" numa lição de restaurante; nada de incentivo)
- Apostas/jogos de azar (simulados ou reais): **Não** (anúncio premiado ≠ aposta; nada de loot box)
- Interação entre usuários / troca de conteúdo: **Sim** — desde a 2.9.4 há um **chat privado (1:1) entre os alunos** (texto e, desde a 2.9.5, áudio, foto, vídeo e figurinhas; foto/vídeo chegam borrados até tocar, mídia some em 7 dias) (filtro de palavrão, links/telefone bloqueados, denunciar mensagem e contato, bloquear contato, moderação do admin; na 2.9.3 era uma sala aberta) e, desde a 2.7, **foto de perfil** vista pelos outros alunos na liga (denúncia de foto + remoção pelo admin).
- Compartilha localização do usuário com outros: Não
- Compras digitais dentro do app: **Não**
- É navegador web / mecanismo de busca: Não

**Resultado esperado** (aproximado): Brasil ClassInd **14–16** (linguagem imprópria), PEGI 12–16, ESRB Teen/Mature. É o esperado; mentir aqui dá remoção do app.
