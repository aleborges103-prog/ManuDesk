# Idiomas na Marra Admin (APK) — ex-"Inglês na Marra Admin"; pacote br.inglesnamarra.admin não muda

WebView que abre o painel admin (../admin.html + supabase.js + config.js + qrcode.js, copiados para assets/ no build).
Pacote br.inglesnamarra.admin, instala junto com o app (br.inglesnamarra.app). Mesma keystore do app.
Build: build-admin-apk.sh (gera extras/InglesNaMarraAdmin.apk).
Ponte JS INMAndroid (copy/open/share): copiar pro ClipboardManager, abrir wa.me fora, compartilhar. 1.2 (versionCode 3): card Convidar alunos.
1.4 (versionCode 5): card "🎬 Gerar comercial" (comercial/comercial.js nos assets; vídeo base, voz e fontes baixados de extras/ingles-na-marra/comercial/ no GitHub raw main).
Ponte de arquivo: fileBegin/fileChunk(base64)/fileEnd salva em Filmes/Idiomas na Marra via MediaStore (Android 10+) ou na pasta Movies do app (abaixo); fileShare abre o compartilhar com VideoProvider (FileProvider mínimo, sem androidx). setMediaPlaybackRequiresUserGesture(false).
