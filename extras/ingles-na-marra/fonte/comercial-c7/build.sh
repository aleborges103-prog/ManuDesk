#!/bin/bash
# Reconstrói o comercial 7 "Idiomas na Marra" do zero (cada passo < 2 min; rode por partes se precisar).
#  1) python3 capture.py        telas reais (web/ local + mock Supabase, rede bloqueada) -> shots/, capture_meta.json
#  2) python3 tts7.py           narração (edge-tts pt-BR-AntonioNeural) -> audio/n*.wav, narration.json  (wb.py: tempos das palavras)
#  3) python3 build_audio.py    batida + falas + efeitos -> mix.wav
#  4) render em 4 partes (paralelo 2 a 2) + junta com o áudio
set -e; cd /workspace/work/ingles-na-marra/comercial/c7; mkdir -p seg
[ "$1" = "all" ] && { python3 capture.py; python3 tts7.py; python3 build_audio.py; }
python3 render.py 0 315 seg/s0.mp4 & python3 render.py 315 630 seg/s1.mp4 & wait
python3 render.py 630 945 seg/s2.mp4 & python3 render.py 945 1260 seg/s3.mp4 & wait
printf "file 's0.mp4'\nfile 's1.mp4'\nfile 's2.mp4'\nfile 's3.mp4'\n" > seg/list.txt
ffmpeg -y -v error -f concat -safe 0 -i seg/list.txt -c copy seg/video.mp4
OUT=/workspace/work/ingles-na-marra/comercial/comercial-idiomas-na-marra.mp4
ffmpeg -y -v error -i seg/video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -ar 44100 -ac 2 -shortest -movflags +faststart $OUT
ffprobe -v error -show_entries format=duration,size -of default=nw=1 $OUT
