#!/bin/bash
# c11 = v6: cena do chat PRIVADO 2.9.4 (capture_chat.py -> k-lista/k-conversa; tts10.py -> n7). Atalho usado: seg/head.mp4 (0-37.5 s, igual ao v5) + render.py 1125..1500 em 3 partes + mix.wav.
# Reconstrói o comercial 10 (v5: c9 + cena do chat 2.9.3) "Idiomas na Marra" do zero (cada passo < 2 min; rode por partes se precisar).
#  1) python3 capture.py      telas reais do 2.8 (web/ local + mock Supabase, rede externa bloqueada, sem anúncio) -> shots/, capture_meta.json
#  1b) python3 capture_plan.py telas novas (vidas/sem vidas/planos) -> shots/h-*.png, capture_plan_meta.json (anúncio stubado, nunca carregado)
#      (capture.py ainda aponta pro c8: as telas antigas em shots/ vieram de lá)
#                             (atenção: exercícios são sorteados; recapturar muda as telas e as caixas em capture_meta.json)
#  2) python3 tts9.py         narração nova (n3a/n3b/n3c/n6; n1, n5 e falas r1..r5 reaproveitadas do c8) (voz/filtro do app) -> audio/, narration.json
#  3) python3 build_audio.py  trilha chiptune nova + vozes + efeitos -> mix.wav
#  4) render em 6 partes (2 em paralelo) + junta com o áudio
set -e; cd /workspace/work/ingles-na-marra/comercial/c11; mkdir -p seg
[ "$1" = "all" ] && { python3 capture.py; python3 capture_plan.py; python3 capture_chat.py; python3 tts9.py; python3 tts10.py; }
[ "$1" = "all" -o "$1" = "audio" ] && python3 build_audio.py
NF=$(python3 -c "import timeline as T; print(int(T.DUR*T.FPS))")
P=$(( (NF + 5) / 6 ))
for i in 0 2 4; do
  j=$((i+1))
  python3 render.py $((i*P)) $(( (i+1)*P < NF ? (i+1)*P : NF )) seg/s$i.mp4 & python3 render.py $((j*P)) $(( (j+1)*P < NF ? (j+1)*P : NF )) seg/s$j.mp4 & wait
done
printf "file 's%d.mp4'\n" 0 1 2 3 4 5 > seg/list.txt
ffmpeg -y -v error -f concat -safe 0 -i seg/list.txt -c copy seg/video.mp4
OUT=/workspace/work/ingles-na-marra/comercial/comercial-idiomas-na-marra-v6.mp4
ffmpeg -y -v error -i seg/video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -ar 44100 -ac 2 -shortest -movflags +faststart $OUT
ffprobe -v error -show_entries format=duration,size -of default=nw=1 $OUT
