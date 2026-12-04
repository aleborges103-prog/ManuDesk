# Idiomas na Marra (ex-Inglês na Marra) 2.2 — vidas + anúncio premiado (AdMob)

## Como funciona
- Grátis: 5 vidas. Cada erro gasta 1. Com 0 vidas: esperar (30 min na 1ª vez do dia, +5 min a cada nova vez: 30, 35, 40…; o aumento zera à meia-noite de Manaus), **ou** ver um anúncio premiado (só no APK Android, volta 5 vidas na hora), **ou** assinar.
- Assinante (qualquer plano ativo): vidas infinitas, sem anúncios.
- Tudo é controlado no Supabase (migration `007_vidas_anuncios.sql`: tabela `user_lives`, RPCs `get_lives`, `lose_life`, `ad_refill`, `admin_save_lives`). Os números ficam no painel admin, card **❤️ Vidas e anúncios**.

## IDs do AdMob (hoje: TESTE do Google — não paga)
| O quê | Onde fica | Hoje |
|---|---|---|
| **App ID** (`ca-app-pub-…~…`, com til) | dentro do APK (manifesto). Arquivo `admob.properties` → `ADMOB_APP_ID` | `ca-app-pub-3940256099942544~3347511713` (teste) |
| **ID do bloco premiado** (`ca-app-pub-…/…`, com barra) | painel admin → Vidas e anúncios → campo "ID do bloco" (vai pro Supabase `app_settings.admob_rewarded_unit`) | vazio = `ca-app-pub-3940256099942544/5224354917` (teste) |

### Para ganhar dinheiro de verdade
1. Criar a conta em https://admob.google.com (conta Google do dono; pede dados de pagamento/fiscais do próprio dono).
2. Apps → Adicionar app → Android → "não está publicado na loja" → nome "Idiomas na Marra" (a conta já existe com o nome antigo; dá pra renomear o app no AdMob em Apps → Configurações). Copiar o **App ID** (tem `~`).
3. No app → Blocos de anúncios → Adicionar → **Premiado** (Rewarded). Recompensa: 5, item "vidas". Copiar o **ID do bloco** (tem `/`).
4. Colar o ID do bloco no painel admin (card Vidas e anúncios) e salvar — vale na hora, sem novo APK.
5. Trocar `ADMOB_APP_ID` em `admob.properties` pelo App ID real e gerar o APK de novo (`./build-apk.sh`, mesmo keystore; instala por cima). Sem esse passo o anúncio real não carrega.
6. Enquanto testa no próprio celular com IDs reais, **não clique nos anúncios** (o AdMob pode bloquear a conta). Cadastre o celular como "dispositivo de teste" no AdMob.
7. AdMob pode levar algumas horas/dias para começar a servir anúncios reais em app novo fora da Play Store.

## Build sem Gradle
`prepare.sh` baixa o Google Mobile Ads SDK 23.6.0 + dependências do Google Maven (androidx.core subido para 1.13.1), abre os AARs, converte `<id>` pro aapt1, pré-dexa as bibliotecas (classes2/3.dex). `merge_manifest.py` faz a mescla dos manifestos (permissões, AdActivity, providers, WorkManager…) e põe o App ID. `build-apk.sh` monta o APK (multidex nativo, Android 5+).
