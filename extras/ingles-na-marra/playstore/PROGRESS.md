# PROGRESS — Play Store prep (run 2, 2026-12-03)
- [x] AAB built by previous run: playstore/out/InglesNaMarra-play.aab (vc6, 2.3, target 36, no REQUEST_INSTALL_PACKAGES, jar verified, universal APK checked)
- [x] bundletool validate OK, build-apks split OK (40 MB .apks, device download ~13.8 MB), sideload src still compiles (PLAY=false)
- [x] Play flavor hides Pix/paywall (window.InmPlay); in-app delete account (migration 008 applied in Supabase, verified via RPC 42501)
- [x] site live on GitHub Pages (gh-pages branch of ManuDesk): https://aleborges103-prog.github.io/ManuDesk/ (privacidade.html, excluir-conta.html, app-ads.txt). Domain-root app-ads.txt NOT achievable via API (needs user-site repo aleborges103-prog.github.io; no repo-create endpoint)
- [x] listing checked (name 15, short 74, full 1768 chars; icon 512, feature 1024x500, 8 shots 1080x1920); 2-seguranca-dados-e-classificacao.md written
- [x] 3-guia-passo-a-passo.md + 4-convite-whatsapp.txt
- [x] committed d8fc3a4 to ManuDesk main (extras/ingles-na-marra/playstore + fonte). Links: is.gd/inglesnamarraaab (AAB), is.gd/inglesnamarraguia (guide)
- Open: domain-root app-ads.txt needs user to create repo aleborges103-prog.github.io; root extras/ingles-na-marra/app.js NOT updated (publish.sh not run, sideload unchanged)

# Run 3 (2026-12-03): banner TudoOkê TV + 2.4
- [x] migration 009 (app_settings.promo_*, get_store.promo, admin_save_promo) aplicada
- [x] banner na tela de resultado (✕ esconde no dia), card "🎤 Banner TudoOkê TV" no admin; test/run_test_promo.py OK
- [x] APK sideload 2.4 vc7, publish.sh (version.json SHA ce9350bb… confere com o raw), AAB Play 2.4 vc8 (sem REQUEST_INSTALL_PACKAGES)
- [x] commit 8838179 pushed; web is.gd/inglesnamarrav5, admin is.gd/inglesnamarraadmin7
- Play: banner aponta pra is.gd/tudooke (tv.html, sem APK); v.gd/tudooke (manda baixar APK/fontes desconhecidas) só no sideload/web

# Run 4 (2026-12-03): vídeo TudoOkê como anúncio premiado reserva + 2.5
- [x] vídeo comprimido 3.5 MB 720p H.264/AAC faststart (promo/tudooke.mp4), no gh-pages (video/mp4) + extras/ingles-na-marra/promo/
- [x] migration 010 (app_settings.pvid_*, get_store.pvid, admin_save_pvid) aplicada; recompensa = ad_refill (mesmo limite)
- [x] test/run_test_pvid.py + admin_pvid_ui_test.py OK; run_test_promo OK; run_test_vidas OK (assert web ajustado)
- [x] APK 2.5 vc9 (version.json SHA 78aabdb0… confere com o raw), AAB Play 2.5 vc10; commit 33671af; web is.gd/inglesnamarrav6, admin is.gd/inglesnamarraadmin8

# Run 5 (2026-12-04): lembrete diário (notificação local) + 2.6
- [x] nativo: Reminder.java + ReminderReceiver (AlarmManager setAndAllowWhileIdle, inexato; canal "Lembrete diário"; BOOT_COMPLETED/MY_PACKAGE_REPLACED/TIME_SET/TIMEZONE_CHANGED reagendam; pula se já praticou hoje; msg de sequência se praticou ontem e sequência >= 2; 15 msgs normais + 5 de sequência com o primeiro nome)
- [x] ponte window.AndroidRemind (config/setOn/setTime/practiced/setName/test/requestPermission/openSettings); POST_NOTIFICATIONS: Play (target 36) pede via requestPermissions; sideload (target 29) no Android 13+ o sistema pergunta ao criar o canal — só criado depois da explicação no app
- [x] JS: pedido amigável (modal mRem) depois da 1ª lição/fase concluída; ⚙️ liga/desliga, horário, "Testar lembrete"; web e APK 2.3–2.5 mostram só o aviso (detecção da ponte)
- [x] merge_manifest.py: tools:node="remove" de biblioteca (play-services-ads-lite remove RECEIVE_BOOT_COMPLETED) não apaga mais permissão declarada no manifesto do app
- [x] test/run_test_rem.py OK; promo/pvid/vidas/fases OK (run_test.py e run_test_v2.py já falhavam na 2.5: fluxo antigo de teste grátis/v1)
- [x] APK sideload 2.6 vc11, publish.sh; AAB Play 2.6 vc12 (sem REQUEST_INSTALL_PACKAGES); 2-seguranca... com as permissões novas
- Não testado em celular real: alarme disparando, diálogo de permissão, reagendar após boot/update, ícone pequeno

# Run 6 (2026-12-04 ~11:35 -03): retomando 2.7 após crash
- [x] inspecionado: patch27_app.py JÁ aplicado em web/app.js (+2 ajustes manuais: katakana→hiragana no norm, courseChip.onclick); index.html já tem mLang/mExit/mPhoto; data.js já tem COURSES; áudio es/fr/ru/ja/zh existe
- [x] migration 011 JÁ aplicada no Supabase (colunas course/avatar_url, bucket avatars público 200 KB, set_avatar/report_avatar/admin_remove_avatar); Main.java/manifest 2.7 vc13 já editados; admin.html já mostra idioma/foto/denúncias
- [x] test/run_test_27.py OK (rodado de novo no Run 6)
- [x] testes antigos: rem/promo/pvid/vidas OK; fases OK após trocar askYes→exLeave (sair da fase agora usa o diálogo Ficar/Sair)
- [!] BUG achado: course_es.py tinha 'lh'→'i' no português (vermeio, fiio, trabaio, oiando, biiete, muier): 30 trocas corrigidas; precisa rodar build.py de novo (só data.js; áudio es é do alvo, não muda)
- [x] build.py rodado de novo (data.js com espanhol corrigido; sem TTS novo)
- [x] APK sideload 2.7 vc13 gerado de novo (22.0 MB, ~6 MB a mais que a 2.6 por causa do áudio de 5 idiomas — não precisou cortar unidades); sw.js VERSION inm-v27
- [x] AAB Play 2.7 vc14 (19.5 MB, targetSdk 36, sem REQUEST_INSTALL_PACKAGES, validate OK, universal APK conferido). build-aab.sh passa de 120 s: rodar em 2 partes (o jarsigner/validate/build-apks à mão)
- [x] 1-ficha-da-loja.md (6 idiomas, foto, notas 2.7) e 2-seguranca... (CAMERA, Fotos opcional, UGC, IARC interação=Sim)
- [x] app.js: excluir conta também apaga avatars/<uid>.jpg; admin.html: excluir aluno apaga a foto. APK 2.7 vc13 refeito (sha 55b81429…), AAB vc14 refeito (sha c4c1e11f…)
- [x] commit 85a6c2c pushed (main)
- [x] links: web is.gd/inglesnamarrav7 (pinned 85a6c2c), admin is.gd/inglesnamarraadmin10 (pinned ao commit seguinte, convite aponta pra v7; admin9 = 85a6c2c com convite antigo v4). is.gd/inglesnamarraapk e is.gd/inglesnamarraaab seguem main → já servem 2.7 (SHA do APK raw = version.json = 55b81429…; AAB raw = c4c1e11f…)
- Cursos: en 8u/40l, es 8u/40l, fr 8u/40l, ru 9u/45l (3 de alfabeto), ja 9u/45l (3 de kana), zh 8u/40l (2 de pinyin/caracteres). Nenhuma unidade cortada.
- Não testado em celular real: câmera/galeria (FileProvider, permissão), voltar preditivo Android 13+, reconhecimento de voz por idioma, voz do aparelho como reserva, upload de foto no Supabase real

# Run 7 (2026-12-04 ~12:25 -03): renomear para "Idiomas na Marra" 2.8 + comercial novo
- [ ] PARTE 1 renomear (ids internos ficam "inglesnamarra": applicationId br.inglesnamarra.app, keystore, Supabase, is.gd antigos)
- [x] textos renomeados: web index/app/admin/manifest (sw inm-v28), strings.xml app+admin, canal do lembrete, Main.java admin (pasta Filmes/Idiomas na Marra), comercial.js (final do gerador), site gh-pages (local), ficha (nome 16, curta 75, completa 2735, notas 2.8 216), guia, segurança, convite, release-notes.json
- Obs: admin APK estava em 1.6 vc7 (não 1.4 vc5) → admin vai pra 1.7 vc8
- Obs: fala do robô "Hora de aprender inglês na marra" é só do curso de inglês (L=en) → mantida
- [x] ícones novos (globo no peito, sem EN; admin com selo ADM) gen/icons28.py; versões app 2.8 vc15, admin 1.7 vc8, Play 2.8 vc16; testes 27/rem/promo/pvid/vidas/fases OK + novo test/run_test_28.py OK
- [x] APK 2.8 vc15 (22.1 MB, label Idiomas na Marra), admin 1.7 vc8, AAB 2.8 vc16 (sha 812a64bf…, validate OK, sem REQUEST_INSTALL_PACKAGES). AAB em partes: playstore/build-aab-parte1.sh (às vezes trava no link) → parte1b-link → parte1c-codigo → parte2
- [x] publish.sh: APK 2.8 vc15 sha d535426f… (= raw main, conferido), admin 1.7 vc8; commit c835990 pushed; gh-pages c07b43c (site renomeado)
- [x] is.gd novos: idiomasnamarraapk (APK raw main), idiomasnamarraaab (AAB raw main), idiomasnamarraadm (admin APK raw main), idiomasnamarra (web pinned c835990). Antigos inglesnamarra* intactos.
- [~] admin.html convite → idiomasnamarraapk / idiomasnamarra; comercial.js DEF_LINKS idem (falta: rebuild admin APK, publish, commit 2, is.gd/idiomasnamarraadmin pinned)
- [ ] screenshot 2-alfabetos: toast "Curso de japonês" cobre o balão → recapturar
- [ ] PARTE 2 comercial (comercial/c7/)
- [x] c7/capture.py: telas reais 2.8 (auth com nome novo, seletor, Sair do app? zh, lição hiragana あ + insult_ja03, sem vidas→anúncio SIMULADO→+5, foto perfil es, lembrete 19:30 fr, 6 robôs); 0 erros, 0 requisições externas
- [x] narração c7 (tts7.py, Antonio) + words.json; timeline.py (42 s). CUIDADO: não importar 'tts' de comercial/build (roda o tts antigo e sobrescreve)
- [x] build_audio.py (batida 130 BPM funk Em nova, falas normalizadas, -14 LUFS) → mix.wav 42 s; render.py conferido em quadros soltos
- [x] COMERCIAL PRONTO: comercial/comercial-idiomas-na-marra.mp4 (42.0 s, ~10.1 MB, 1080x1920 H.264 + AAC, faststart). Reconstruir: comercial/c7/build.sh (all = recaptura+tts+áudio). Quadros conferidos (frames/, check/).
- [x] gerador do admin: base "como funciona" refeita com o nome novo (n1 "Como funciona o Idiomas na Marra?", título e ícone novos; cf/old/pre28 = backup), manifest v2 (base_dur 39.7311, arquivos ?v=28); final "IDIOMAS NA MARRA"/"o app de idiomas que te xinga"; links do convite/comercial → idiomasnamarraapk / idiomasnamarra
- [x] screenshot 2-alfabetos refeito (lição あ do c7, sem toast); admin APK 1.7 vc8 refeito (convite novo embutido) + publish.sh

# Run 2.9.2 (2026-12-04 ~14:40 -03): só o aviso do microfone
- [x] web/app.js: "Não ouvi nada. Fala mais alto, seu mudo." → "Não ouvi nada. Fala mais alto!" (4 lugares); sw inm-v292
- [x] testes 27 e 28 OK; APK 2.9.2 vc21 (22030960 B, sha 8bf1ddd5…, = raw main); AAB 2.9.2 vc22 (19478756 B, sha 97ba171a…, validate OK, target 36, sem REQUEST_INSTALL_PACKAGES)
- [x] commit 5e3c2e4 pushed (main). playstore/web-src/app.js no repo é snapshot da 2.5 (não mexido)

# Run 2.9.3 (2026-12-04 ~18:00 -03): chat entre alunos
- [x] migration 012_chat.sql aplicada (chat_messages/reports/blocks/mutes + chat_ping no Realtime; RPCs get_chat, send_chat, report_chat, block/unblock, my_chat_blocks, admin_chat_*; filtro de palavrão + links/telefone/e-mail no servidor; 1 msg/3 s)
- [x] app: aba 💬 Chat (regras na 1ª vez, Denunciar/Bloquear em cada msg, ⚙️ Bloqueados no chat); admin: card 💬 Moderação do chat
- [x] testes: backend_chat_test.py, chat_live_ui_test.py (Supabase real), 27 e 28 OK; APK 2.9.3 vc23, AAB 2.9.3 vc24 (validate OK, target 36)
- [x] ficha (CHAT DA GALERA + notas 2.9.3), Segurança dos dados (+ Mensagens → Outras mensagens no app), site/privacidade.html (fonte; publicar no gh-pages quando o dono liberar)

# Run 2.9.4 (2026-12-04 ~19:00 -03): chat vira PRIVADO (1:1)
- [x] migration 013_chat_privado.sql aplicada (dm_messages/dm_reports/dm_user_reports/dm_prefs + dm_ping por aluno no Realtime; RPCs dm_home, dm_unread, dm_students, dm_get, dm_send, dm_report, dm_report_user, dm_set_open, block_chat_user, admin_dm_list/set/resolve_user; sala aberta do 012 desligada)
- [x] decisão do usuário: sem código de amigo e sem pedido de amizade; aba 💬 Chat abre direto na lista de alunos (conversas no topo, não lidas), conversa com Denunciar + Bloquear contato no topo
- [x] testes: backend_dm_test.py, dm_live_ui_test.py (Supabase real, em fases), dm_mock_ui_test.py; APK 2.9.4 vc25, AAB 2.9.4 vc26 (validate OK, target 36)
- [x] ficha (CHAT NO PRIVADO + notas 2.9.4), Segurança dos dados (2.9.4), site/privacidade.html (fonte; gh-pages NÃO publicado, aguardando o dono)
