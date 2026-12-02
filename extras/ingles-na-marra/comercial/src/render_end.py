# Quadros do final de preços (drawEnd de pub/comercial.js) no Chromium headless -> trecho H.264.
# python3 render_end.py <frame_ini> <frame_fim> <saida.mp4>   (quadros absolutos do comercial, 30 fps)
import sys, json, base64, subprocess, threading, http.server, socketserver, functools, os, math
from playwright.sync_api import sync_playwright
CF = os.path.dirname(os.path.abspath(__file__)); FPS = 30
TL = json.load(open(CF + '/timeline.json')); BASE = TL['base']
NB = int(math.ceil(BASE * FPS - 1e-6)); NT = int(math.ceil(TL['total'] * FPS - 1e-6))
a, b, out = max(int(sys.argv[1]), NB), min(int(sys.argv[2]), NT), sys.argv[3]
plans = os.environ.get('INM_PLANS') or json.dumps(TL['final']['plans'])
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=CF)
H.log_message = lambda *x: None
srv = socketserver.TCPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast',
                       '-crf', '20', '-pix_fmt', 'yuv420p', '-r', str(FPS), out], stdin=subprocess.PIPE)
with sync_playwright() as p:
    br = p.chromium.launch(args=['--force-color-profile=srgb'])
    pg = br.new_page(viewport={'width': 1080, 'height': 1920})
    import urllib.parse
    pg.goto(f'http://127.0.0.1:{port}/end.html?plans=' + urllib.parse.quote(plans))
    S = pg.evaluate('window.ready')
    for i in range(a, b):
        T = i / FPS; u = T - BASE
        d = pg.evaluate('([u,T]) => drawAt(u,T)', [u, T])
        ff.stdin.write(base64.b64decode(d.split(',', 1)[1]))
    br.close()
ff.stdin.close(); ff.wait(); srv.shutdown()
print('done', out, b - a, 'S.dur', S['dur'])
