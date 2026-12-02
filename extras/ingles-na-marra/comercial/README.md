# Comercial "como funciona" (gerador do painel admin)
manifest.json descreve os arquivos. base.mp4 (H.264 Main 720x1280 + AAC) / base.webm (VP9 + Opus): as 11 cenas (40,32 s), já com narração, robô, efeitos e batida.
O final (preços do banco falados + tela de links) é desenhado em <canvas> por comercial.js (drawEnd) e a fala é montada com os clipes de voz.mp3/voz.json (pt-BR-AntonioNeural);
bed.mp3 é a batida que continua por baixo. Grava com MediaRecorder (mp4 quando o navegador deixa, senão webm). src/ tem os scripts que geraram tudo (render.py = base em Python/PIL; render_end.py + end.html = final no Chromium com o mesmo drawEnd).
