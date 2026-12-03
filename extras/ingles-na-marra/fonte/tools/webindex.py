#!/usr/bin/env python3
"""Índice do conteúdo web (atualização sem APK). Uso: webindex.py <saida.json> <v|now|keep:anterior.json> <raiz> <caminho>...
Gera {"v": N, "files": {"caminho/relativo": "sha256"}}. caminho pode ser arquivo ou pasta (recursivo).
v=now -> minutos desde 1970 (UTC). keep:<a,b> -> reaproveita o v de um arquivo se a lista de arquivos/hashes for igual, senão now."""
import sys, os, json, hashlib, time
out, vspec, root = sys.argv[1:4]; paths = sys.argv[4:]
files = {}
for p in paths:
    full = os.path.join(root, p)
    if os.path.isdir(full):
        for d, _, fs in os.walk(full):
            for f in fs:
                fp = os.path.join(d, f); rel = os.path.relpath(fp, root).replace(os.sep, '/')
                files[rel] = hashlib.sha256(open(fp, 'rb').read()).hexdigest()
    elif os.path.isfile(full):
        files[p] = hashlib.sha256(open(full, 'rb').read()).hexdigest()
    else:
        sys.exit('faltando: ' + full)
now = int(time.time() // 60)
if vspec == 'now': v = now
elif vspec.startswith('keep:'):   # keep:a.json,b.json -> reusa o v de quem tiver exatamente os mesmos arquivos
    v, top = None, 0
    for c in vspec[5:].split(','):
        try: prev = json.load(open(c))
        except Exception: continue
        top = max(top, prev.get('v', 0))
        if prev.get('files') == files and v is None: v = prev['v']
    if v is None: v = max(now, top + 1)
else: v = int(vspec)
json.dump({"v": v, "files": dict(sorted(files.items()))}, open(out, 'w'), separators=(',', ':'))
print(out, 'v=%d' % v, '%d arquivos' % len(files))
