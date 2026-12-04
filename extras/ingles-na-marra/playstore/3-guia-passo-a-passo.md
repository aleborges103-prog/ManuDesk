# Idiomas na Marra no Google Play — passo a passo (pra você, Alex)

> O app se chamava **Inglês na Marra** até a 2.7. Os nomes de arquivo (InglesNaMarra-play.aab) e o pacote `br.inglesnamarra.app` continuam iguais de propósito.

Tudo que dava pra preparar já está pronto. O que falta só você pode fazer (conta, pagamento e documento são seus).

**Arquivos prontos**
- App para o Play (AAB): https://github.com/aleborges103-prog/ManuDesk/raw/main/extras/ingles-na-marra/playstore/out/InglesNaMarra-play.aab (sempre a versão mais nova; hoje 2.8, código 16)
- Ícone, imagem de destaque e 8 capturas: pasta `extras/ingles-na-marra/playstore/` do repositório (assets/ e screenshots/)
- Textos da loja: `1-ficha-da-loja.md` · Respostas de dados e classificação: `2-seguranca-dados-e-classificacao.md`
- Política de privacidade: https://aleborges103-prog.github.io/ManuDesk/privacidade.html
- Excluir conta: https://aleborges103-prog.github.io/ManuDesk/excluir-conta.html

---

## 1. Criar a conta de desenvolvedor (uma vez só) — US$ 25
1. No computador, abra **play.google.com/console** e entre com **aleborges103@gmail.com**.
2. Escolha **"Você mesmo" (conta pessoal)**.
3. Preencha: nome público de desenvolvedor (ex.: *Alex Borges* ou *Idiomas na Marra*), e-mail de contato e telefone. Confirme o e-mail e o telefone com os códigos.
4. Responda as perguntas de experiência (pode dizer que é seu primeiro app).
5. Pague a taxa única de **US$ 25** com cartão de crédito internacional (cartão de débito virtual de banco digital costuma funcionar se for "internacional").
6. **Verificação de identidade**: envie foto do **RG ou CNH** (frente e verso) com o nome igualzinho ao da conta de pagamento (Alexssandro Protásio da Silva). Pode levar de algumas horas a alguns dias.
7. **Verificação do aparelho**: instale o app **Google Play Console** num celular Android seu, entre com a mesma conta e siga o aviso de "verificar dispositivo".
8. Espere o e-mail "identidade verificada" antes de seguir.

## 2. Criar o app
1. Console → **Criar app**.
2. Nome: **Idiomas na Marra** · Idioma padrão: **Português (Brasil)** · **App** (não jogo) · **Gratuito**.
3. Marque as duas declarações (políticas e leis de exportação) → **Criar app**.

## 3. Preencher "Configurar seu app" (painel principal)
Siga o arquivo `2-seguranca-dados-e-classificacao.md`, item por item:
- Política de privacidade, Acesso ao app (**crie antes uma conta de teste comum no app**, não use a sua de admin, e coloque e-mail/senha ali), Anúncios = Sim, ID de publicidade = Sim, Classificação (questionário), Público-alvo = **18+**, Segurança dos dados, Exclusão de conta (link acima), Categoria = **Educação**, contato.
- **Ficha principal da loja**: copie nome, descrição curta e completa de `1-ficha-da-loja.md`; envie `icon-512.png`, `feature-graphic-1024x500.png` e as 8 capturas na ordem.

## 4. Assinatura do app
Na primeira vez que enviar o AAB, aceite **"Assinatura de apps do Google Play"** (o padrão). O AAB já vem assinado com sua **chave de upload** (`inglesnamarra.keystore`, guarde esse arquivo e a senha para sempre — sem ela você não atualiza o app).
⚠️ Depois disso, a versão do Play e o APK que você distribui por link têm assinaturas diferentes: quem tem o APK do link precisa **desinstalar** antes de instalar pela loja (o progresso não se perde, fica na conta).

## 5. Teste fechado com 12 testadores (obrigatório para conta pessoal nova)
1. Menu **Testar e lançar → Teste → Teste fechado** → **Criar faixa** (ou use a "Alpha").
2. **Testadores** → **Criar lista de e-mails** → cole os **Gmails** (os da conta Google do celular) de **pelo menos 12 pessoas** (coloque 15–20 pra ter folga, sempre tem quem desinstale).
3. **Criar versão** → envie `InglesNaMarra-play.aab` → nome da versão "2.3" → notas: "Primeira versão de teste" → **Revisar versão** → **Iniciar lançamento para teste fechado**.
4. Espere a análise (horas a alguns dias). Depois copie o **link de participação** (em Testadores → "Como os testadores participam") e mande no WhatsApp com o texto de `4-convite-whatsapp.txt`.
5. Cada testador: abre o link, toca **"Quero participar"**, instala pela Play Store e **deixa instalado por 14 dias seguidos** (de preferência usando um pouquinho).
6. O relógio de **14 dias** só conta com **12+ testadores ativos ao mesmo tempo**. Acompanhe no painel ("Pedir acesso à produção" mostra o progresso).
7. Durante esses dias, se corrigir algo, envie uma versão nova no mesmo teste fechado (versionCode 7, 8…). Isso conta a favor.

## 6. Pedir acesso à produção
1. Depois dos 14 dias: Painel → **Solicitar acesso à produção**.
2. Responda o questionário com sinceridade: como recrutou os testadores (amigos e família pelo WhatsApp), o que eles acharam, o que mudou por causa do teste, para quem é o app (adultos que querem aprender inglês com humor), quantas instalações espera no 1º ano.
3. A resposta sai em até ~7 dias. Aprovado → **Produção → Criar versão** → use o mesmo AAB (ou um mais novo) → países: somente Brasil (por causa da declaração de não comerciante) → lançar.

## 7. Ligar o app no AdMob
1. Quando o app estiver **publicado na produção**, abra **admob.google.com** → **Apps** → Idiomas na Marra → **Configurações do app** → **Adicionar dados da app store / Vincular** → procure "Idiomas na Marra" ou `br.inglesnamarra.app` → confirme.
2. Na Ficha da loja do Play, o **Site** precisa ser o mesmo do app-ads.txt (veja o item 8).
3. Enquanto isso, **nunca clique nos seus próprios anúncios** — o app já te mostra anúncio de TESTE quando você está logado como admin.

## 8. app-ads.txt (recomendado pelo AdMob, não obrigatório)
O AdMob procura o arquivo na **raiz do site do desenvolvedor**. Hoje ele está em `https://aleborges103-prog.github.io/ManuDesk/app-ads.txt`, mas a raiz é `https://aleborges103-prog.github.io/` — eu não consigo criar esse repositório pela integração. Pra resolver (grátis, 2 minutos, no github.com com seu login):
1. github.com → **New repository** → nome exatamente **`aleborges103-prog.github.io`** → Public → Create.
2. **Add file → Create new file** → nome `app-ads.txt` → conteúdo:
   `google.com, pub-7808976267585539, DIRECT, f08c47fec0942fa0` → Commit.
3. Settings → Pages → Source: branch **main** / root → Save. Depois de alguns minutos `https://aleborges103-prog.github.io/app-ads.txt` abre.
4. No Play, ponha como **Site**: `https://aleborges103-prog.github.io/ManuDesk/` (o AdMob acha o app-ads.txt na raiz do mesmo domínio).
Me avise quando criar o repositório que eu coloco os arquivos lá por você.
