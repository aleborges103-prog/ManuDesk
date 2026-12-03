# Auto-atualização (desde app 2.3 / admin 1.6)
- `version.json` (nesta pasta extras/ingles-na-marra/ do repo, raw main) diz a versão mais nova de cada APK e do conteúdo web.
- APK novo: o app mostra "Nova versão disponível" → Atualizar → baixa (confere tamanho e SHA-256) → o Android abre o instalador e a pessoa toca **Instalar**. Fora da Play Store o Android NÃO deixa instalar sem esse toque; na 1ª vez ele pede "Permitir desta fonte".
- Conteúdo web (HTML/JS/lições/áudio): se `web.app.v` > versão embutida no APK, o app baixa só os arquivos que mudaram (SHA-256 conferido) e usa na próxima abertura. Sem internet usa o que já tem. `"disabled": true` em `web.app` desliga e apaga o que foi baixado.
- Publicar: `./build-apk.sh` (só se mudou Java/manifesto, subindo versionCode) e depois `tools/publish.sh` → gera version.json/web-*.json sozinho. Commit + push no main.
- Testes da lógica pura: `javac -d /tmp/ut br/inglesnamarra/upd/UpdLogic.java test/UpdLogicTest.java && java -cp /tmp/ut UpdLogicTest`.
