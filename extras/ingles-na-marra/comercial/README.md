# Comercial do gerador do painel admin ("🎬 Gerar comercial")
manifest.json descreve os arquivos. base.mp4 (H.264 Main 720x1280 + AAC) / base.webm (VP9 + Opus): base 3.1 (app 2.9.3), 8 cenas, ~37,4 s (assets ?v=31; a 3.0 de ~33,6 s ficou no commit df61a1d), já com narração, robô, efeitos e batida:
idiomas na marra (gancho) → seletor dos 6 idiomas → lições em espanhol/japonês/russo → começa grátis com 5 vidas, cada erro custa 1 →
5 erros seguidos com os xingamentos novos do robô (áudio do app: insult73–77) até 0 vidas → sem vidas: ver anúncio devolve as 5 ou esperar o tempo →
foto no perfil + lembrete diário → chat da galera (tela real do chat 2.9.3: palavrão vira ***, Denunciar e Bloquear).
O final ("Quer vidas infinitas e sem anúncios? Assina:" + preços do banco falados e na tela + Pix + links) é desenhado em <canvas> por comercial.js (drawEnd),
com a fala montada dos clipes de voz.mp3/voz.json (pt-BR-AntonioNeural); os preços NÃO estão na base: vêm do get_store na hora de gerar.
bed.mp3 é a batida que continua por baixo. Grava com MediaRecorder (mp4 quando o navegador deixa, senão webm).
src/ tem os scripts que geraram tudo: capture.py (telas reais, Supabase simulado, perfil fictício "Nina", rede bloqueada, AndroidAds stub que nunca carrega anúncio),
tts.py, capture_chat.py (tela do chat), sprite.py, build_audio.py, render.py (base em Python/PIL), rebuild_base.sh, render_end.py + end.html (final no Chromium) e comercial_gen_test.py (teste ponta a ponta do botão no admin).

comercial-idiomas-na-marra.mp4 = comercial v5 (48,8 s, com a cena do chat; fontes em ../fonte/comercial-c10). O mesmo arquivo está no GitHub Pages (is.gd/idiomasnamarracomercial); a v4 ficou lá como comercial-idiomas-na-marra-v4.mp4.
