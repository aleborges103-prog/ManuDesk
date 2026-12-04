# Comercial do gerador do painel admin ("🎬 Gerar comercial")
manifest.json descreve os arquivos. base.mp4 (H.264 Main 720x1280 + AAC) / base.webm (VP9 + Opus): base 3.2 (app 2.9.4), 8 cenas, ~38,4 s (assets ?v=32; a 3.1 com a sala aberta ficou no commit 2f0a797, a 3.0 no df61a1d), já com narração, robô, efeitos e batida:
idiomas na marra (gancho) → seletor dos 6 idiomas → lições em espanhol/japonês/russo → começa grátis com 5 vidas, cada erro custa 1 →
5 erros seguidos com os xingamentos novos do robô (áudio do app: insult73–77) até 0 vidas → sem vidas: ver anúncio devolve as 5 ou esperar o tempo →
foto no perfil + lembrete diário → chat no privado (telas reais do 2.9.4: lista de alunos → toca no nome → conversa 1:1, palavrão vira ***, Denunciar e Bloquear contato).
O final ("Quer vidas infinitas e sem anúncios? Assina:" + preços do banco falados e na tela + Pix + links) é desenhado em <canvas> por comercial.js (drawEnd),
com a fala montada dos clipes de voz.mp3/voz.json (pt-BR-AntonioNeural); os preços NÃO estão na base: vêm do get_store na hora de gerar.
bed.mp3 é a batida que continua por baixo. Grava com MediaRecorder (mp4 quando o navegador deixa, senão webm).
src/ tem os scripts que geraram tudo: capture.py (telas reais, Supabase simulado, perfil fictício "Nina", rede bloqueada, AndroidAds stub que nunca carrega anúncio),
tts.py, capture_chat.py (telas do chat privado), sprite.py, build_audio.py, render.py (base em Python/PIL), rebuild_base.sh, render_end.py + end.html (final no Chromium) e comercial_gen_test.py (teste ponta a ponta do botão no admin).

comercial-idiomas-na-marra.mp4 = comercial v6 (50,0 s, cena do chat no privado do 2.9.4; fontes em ../fonte/comercial-c11; a v5 com a sala aberta usava ../fonte/comercial-c10). O mesmo arquivo está no GitHub Pages (is.gd/idiomasnamarracomercial); a v5 ficou lá como comercial-idiomas-na-marra-v5.mp4.
