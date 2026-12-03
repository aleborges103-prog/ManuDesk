# PROGRESS — Play Store prep (run 2, 2026-12-03)
- [x] AAB built by previous run: playstore/out/InglesNaMarra-play.aab (vc6, 2.3, target 36, no REQUEST_INSTALL_PACKAGES, jar verified, universal APK checked)
- [x] bundletool validate OK, build-apks split OK (40 MB .apks, device download ~13.8 MB), sideload src still compiles (PLAY=false)
- [x] Play flavor hides Pix/paywall (window.InmPlay); in-app delete account (migration 008 applied in Supabase, verified via RPC 42501)
- [x] site live on GitHub Pages (gh-pages branch of ManuDesk): https://aleborges103-prog.github.io/ManuDesk/ (privacidade.html, excluir-conta.html, app-ads.txt). Domain-root app-ads.txt NOT achievable via API (needs user-site repo aleborges103-prog.github.io; no repo-create endpoint)
- [ ] listing review, data safety/content rating checklist
- [ ] user guide + WhatsApp text
- [ ] commit
