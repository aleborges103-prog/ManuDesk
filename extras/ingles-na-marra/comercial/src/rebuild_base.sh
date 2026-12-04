#!/bin/bash
# Base 3.2 do comercial do gerador (8 cenas = 3.0 + chat PRIVADO do app 2.9.4; 3.1 = sala aberta 2.9.3, backup em old/pre32). Ordem completa do zero:
#   python3 capture.py   (telas reais do web/ com Supabase simulado; precisa de fontes CJK p/ japonês/chinês; APAGA shots/)
#   python3 capture_chat.py  (tela do chat 2.9.3 -> shots/k-chat.png; rodar DEPOIS do capture.py)
#   python3 tts.py       (narração pt-BR-AntonioNeural + clipes de preço)   ;  python3 sprite.py (voz.mp3/voz.json do painel)
#   python3 build_audio.py  (timeline.json + base_audio.wav + bed.wav)      ;  ./rebuild_base.sh (vídeo)
set -e; cd /workspace/work/ingles-na-marra/comercial/cf; mkdir -p seg2; rm -f seg2/b*.mp4
python3 render.py 0 300 seg2/b0.mp4 & python3 render.py 300 600 seg2/b1.mp4 & python3 render.py 600 900 seg2/b2.mp4 & python3 render.py 900 100000 seg2/b3.mp4 & wait
printf "file 'b0.mp4'\nfile 'b1.mp4'\nfile 'b2.mp4'\nfile 'b3.mp4'\n" > seg2/list.txt
ffmpeg -y -v error -f concat -safe 0 -i seg2/list.txt -c copy seg2/base_full.mp4
ffmpeg -y -v error -i seg2/base_full.mp4 -i base_audio.wav -map 0:v -map 1:a -vf scale=720:1280:flags=lanczos -c:v libx264 -profile:v main -preset medium -b:v 640k -maxrate 900k -bufsize 1800k -pix_fmt yuv420p -c:a aac -b:a 128k -ar 44100 -ac 1 -shortest -movflags +faststart pub/base.mp4
ffmpeg -y -v error -i bed.wav -c:a libmp3lame -b:a 128k -ac 1 -ar 44100 pub/bed.mp3
ls -la pub/base.mp4
ffmpeg -y -v error -i seg2/base_full.mp4 -i base_audio.wav -map 0:v -map 1:a -vf scale=720:1280 -c:v libvpx-vp9 -b:v 750k -deadline good -cpu-used 5 -row-mt 1 -threads 8 -c:a libopus -b:a 96k -ac 1 -shortest pub/base.webm
# depois: atualizar base_dur/gain em pub/manifest.json com timeline.json e subir ?v= dos arquivos (3.2 = ?v=32; backup da 3.1 em old/pre32; base renderizada em 4 partes de 300 quadros p/ caber em 2 min)
