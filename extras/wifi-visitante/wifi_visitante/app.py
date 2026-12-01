# -*- coding: utf-8 -*-
"""Wi-Fi Visitante - janela principal."""
import json
import logging
import os
import sys
import threading
import time

from . import core

APP = "Wi-Fi Visitante"
VERSION = "1.0.0"
log = logging.getLogger("wifi_visitante")


def app_dir():
    base = os.environ.get("APPDATA") or os.path.expanduser("~")
    d = os.path.join(base, "WiFiVisitante")
    os.makedirs(d, exist_ok=True)
    return d


def load_config():
    cfg = {"ssid": "Visitante", "password": "", "down": core.DEFAULT_DOWN, "up": core.DEFAULT_UP,
           "only_banks": True, "allowlist": core.DEFAULT_ALLOWLIST}
    try:
        with open(os.path.join(app_dir(), "config.json"), encoding="utf-8") as f:
            cfg.update(json.load(f))
    except Exception:
        pass
    if not cfg.get("password"):
        import secrets
        cfg["password"] = "".join(secrets.choice("abcdefghjkmnpqrstuvwxyz23456789") for _ in range(10))
    return cfg


def save_config(cfg):
    try:
        with open(os.path.join(app_dir(), "config.json"), "w", encoding="utf-8") as f:
            json.dump(cfg, f, ensure_ascii=False, indent=1)
    except Exception:
        pass


def is_admin():
    try:
        import ctypes
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def fmt_bytes(n):
    if n < 1024 * 1024:
        return "%d KB" % (n // 1024)
    return "%.1f MB" % (n / 1048576.0)


# ====================================================================== selftest
def selftest(out_path=None):
    lines, ok = [], True

    def rep(name, good, info=""):
        nonlocal ok
        ok = ok and good
        lines.append("%s %s %s" % ("OK  " if good else "FALHA", name, info))

    try:
        import qrcode
        q = qrcode.QRCode(border=2)
        q.add_data(core.wifi_qr_string("Visitante", "senha123"))
        q.make(fit=True)
        rep("qrcode", len(q.get_matrix()) > 20, "matriz %d" % len(q.get_matrix()))
    except Exception as e:
        rep("qrcode", False, repr(e))
    try:
        import tkinter  # noqa
        rep("tkinter", True)
    except Exception as e:
        rep("tkinter", False, repr(e))
    try:
        import pydivert
        from pydivert import Layer
        from pydivert.windivert_dll import DLL_PATH
        rep("pydivert", True, pydivert.__version__)
        rep("WinDivert64.dll", os.path.exists(DLL_PATH), DLL_PATH)
        rep("WinDivert64.sys", os.path.exists(DLL_PATH[:-3] + "sys"))
        from .engine import Engine
        e = Engine(1_000_000, 512_000, True, ["whatsapp.com"])
        for name, flt, layer in zip(("forward", "down", "dns"), e._filters(),
                                    (Layer.NETWORK_FORWARD, Layer.NETWORK, Layer.NETWORK)):
            res, pos, msg = pydivert.WinDivert.check_filter(flt, layer)
            rep("filtro " + name, bool(res), msg if not res else "")
    except Exception as e:
        rep("pydivert", False, repr(e))
    if sys.platform == "win32":
        try:
            from . import hotspot
            r = hotspot.selftest()
            rep("WinRT NetworkOperatorTetheringManager", bool(r.get("ok")), json.dumps(r, ensure_ascii=False))
        except Exception as e:
            rep("WinRT", False, repr(e))
    text = "%s %s selftest: %s\n%s\n" % (APP, VERSION, "PASSOU" if ok else "FALHOU", "\n".join(lines))
    if out_path:
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(text)
    if sys.stdout:
        try:
            sys.stdout.write(text)
        except Exception:
            pass
    return 0 if ok else 1


def drivertest(out_path=None):
    """Carrega o driver WinDivert de verdade e abre/fecha os filtros."""
    f = open(out_path, "w", encoding="utf-8") if out_path else None

    def note(msg):
        if f:
            f.write("%.2f %s\n" % (time.monotonic(), msg))
            f.flush()

    rc = 1
    try:
        import pydivert
        from .engine import Engine
        e = Engine(1_000_000, 512_000, True, ["whatsapp.com"])
        note("abrindo filtro sozinho")
        h = pydivert.WinDivert(e._filters()[0], layer=pydivert.Layer.NETWORK_FORWARD)
        h.open()
        note("aberto; fechando")
        h.close()
        note("fechado; ligando motor completo")
        e.start()
        note("motor ligado (%d filtros); esperando 3 s" % len(e.handles))
        time.sleep(3)
        note("desligando motor")
        e.stop()
        note("drivertest: PASSOU")
        rc = 0
    except Exception as ex:
        note("drivertest: FALHOU %r" % (ex,))
    if f:
        f.close()
    hard_exit(rc)  # threads presas no recv do WinDivert nao seguram o processo


def hard_exit(rc):
    try:
        import ctypes
        k = ctypes.windll.kernel32
        k.TerminateProcess(k.GetCurrentProcess(), int(rc))
    except Exception:
        pass
    os._exit(rc)


# ====================================================================== motor em processo filho
def _parent_alive(pid):
    try:
        import ctypes
        k = ctypes.windll.kernel32
        h = k.OpenProcess(0x00100000, False, int(pid))  # SYNCHRONIZE
        if not h:
            return False
        r = k.WaitForSingleObject(h, 0)
        k.CloseHandle(h)
        return r != 0  # 0 = processo terminou
    except Exception:
        return True


def engine_main(cfg_path):
    """Roda o WinDivert num processo separado: fechar = matar o processo,
    o que libera os filtros na hora (o recv do WinDivert 1.3 nao destrava)."""
    from .engine import Engine
    with open(cfg_path, encoding="utf-8") as f:
        c = json.load(f)
    status_path = c["status_path"]

    def write(d):
        tmp = status_path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(d, f)
        os.replace(tmp, status_path)

    try:
        e = Engine(c["down"], c["up"], c["only_banks"], c["domains"])
        e.start()
    except Exception as ex:
        write({"ready": False, "error": repr(ex)})
        hard_exit(2)
    while True:
        write({"ready": True, "stats": e.client_stats(), "counters": e.counters,
               "allowed_ips": len(e.allowed_ips), "errors": e.errors[-3:]})
        if not _parent_alive(c["parent"]):
            # janela fechou sem desligar: desliga o hotspot para nao ficar sem controle
            try:
                from . import hotspot
                hotspot.stop()
            finally:
                hard_exit(0)
        time.sleep(2)


class EngineProcess:
    def __init__(self, cur):
        import subprocess
        import tempfile
        d = app_dir()
        self.status_path = os.path.join(d, "motor-%d.json" % int(time.time() * 1000))
        cfg = {"down": core.RATE_OPTIONS[cur["down"]], "up": core.RATE_OPTIONS[cur["up"]],
               "only_banks": cur["only_banks"], "domains": core.parse_allowlist(cur["allowlist"]),
               "parent": os.getpid(), "status_path": self.status_path}
        fd, self.cfg_path = tempfile.mkstemp(prefix="motor-", suffix=".json", dir=d)
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(cfg, f)
        if getattr(sys, "frozen", False):
            cmd = [sys.executable, "--engine", self.cfg_path]
        else:
            main_py = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "main.py")
            cmd = [sys.executable, main_py, "--engine", self.cfg_path]
        self.proc = subprocess.Popen(cmd, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def wait_ready(self, timeout=20):
        end = time.time() + timeout
        while time.time() < end:
            st = self.status()
            if st:
                if st.get("ready"):
                    return None
                return st.get("error") or "erro desconhecido"
            if self.proc.poll() is not None:
                return "o motor fechou (codigo %s)" % self.proc.returncode
            time.sleep(0.3)
        return "o motor nao respondeu"

    def status(self):
        try:
            with open(self.status_path, encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return None

    def client_stats(self):
        return (self.status() or {}).get("stats") or {}

    def stop(self):
        try:
            self.proc.kill()
            self.proc.wait(10)
        except Exception:
            pass
        for p in (self.cfg_path, self.status_path):
            try:
                os.remove(p)
            except Exception:
                pass


# ====================================================================== janela
class App:
    def __init__(self):
        import tkinter as tk
        from tkinter import ttk
        self.tk, self.ttk = tk, ttk
        self.cfg = load_config()
        self.engine = None
        self.want_on = False
        self.busy = False
        self.off_count = 0
        self.clients = []

        self.root = root = tk.Tk()
        root.title("%s %s" % (APP, VERSION))
        root.geometry("1060x700")
        root.minsize(900, 600)
        root.protocol("WM_DELETE_WINDOW", self.on_close)
        style = ttk.Style()
        try:
            style.theme_use("vista")
        except Exception:
            pass
        big = ("Segoe UI", 12)
        style.configure("Big.TButton", font=("Segoe UI", 14, "bold"), padding=8)

        left = ttk.Frame(root, padding=12)
        left.pack(side="left", fill="both", expand=False)
        right = ttk.Frame(root, padding=12)
        right.pack(side="left", fill="both", expand=True)

        ttk.Label(left, text="Nome da rede", font=big).grid(row=0, column=0, sticky="w")
        self.v_ssid = tk.StringVar(value=self.cfg["ssid"])
        ttk.Entry(left, textvariable=self.v_ssid, font=big, width=26).grid(row=1, column=0, columnspan=2, sticky="we")
        ttk.Label(left, text="Senha (minimo 8 caracteres)", font=big).grid(row=2, column=0, sticky="w", pady=(8, 0))
        self.v_pass = tk.StringVar(value=self.cfg["password"])
        ttk.Entry(left, textvariable=self.v_pass, font=big, width=26).grid(row=3, column=0, columnspan=2, sticky="we")

        sp = ttk.LabelFrame(left, text="Velocidade por visitante", padding=8)
        sp.grid(row=4, column=0, columnspan=2, sticky="we", pady=(10, 0))
        opts = list(core.RATE_OPTIONS)
        ttk.Label(sp, text="Baixar:").grid(row=0, column=0, sticky="w")
        self.v_down = tk.StringVar(value=self.cfg["down"] if self.cfg["down"] in opts else core.DEFAULT_DOWN)
        ttk.Combobox(sp, textvariable=self.v_down, values=opts, state="readonly", width=10).grid(row=0, column=1, padx=4)
        ttk.Label(sp, text="Enviar:").grid(row=0, column=2, sticky="w", padx=(10, 0))
        self.v_up = tk.StringVar(value=self.cfg["up"] if self.cfg["up"] in opts else core.DEFAULT_UP)
        ttk.Combobox(sp, textvariable=self.v_up, values=opts, state="readonly", width=10).grid(row=0, column=3, padx=4)

        md = ttk.LabelFrame(left, text="O que o visitante pode usar", padding=8)
        md.grid(row=5, column=0, columnspan=2, sticky="we", pady=(10, 0))
        self.v_only = tk.BooleanVar(value=bool(self.cfg.get("only_banks", True)))
        ttk.Radiobutton(md, text="Só bancos e WhatsApp", variable=self.v_only, value=True,
                        command=self.on_mode).grid(row=0, column=0, sticky="w")
        ttk.Radiobutton(md, text="Internet liberada (só limite de velocidade)", variable=self.v_only,
                        value=False, command=self.on_mode).grid(row=1, column=0, sticky="w")
        ttk.Label(md, text="Sites permitidos (um por linha):").grid(row=2, column=0, sticky="w", pady=(6, 0))
        tf = ttk.Frame(md)
        tf.grid(row=3, column=0, sticky="we")
        self.txt = tk.Text(tf, width=40, height=9, font=("Consolas", 10))
        sb = ttk.Scrollbar(tf, command=self.txt.yview)
        self.txt.configure(yscrollcommand=sb.set)
        self.txt.pack(side="left", fill="both", expand=True)
        sb.pack(side="left", fill="y")
        self.txt.insert("1.0", self.cfg.get("allowlist") or core.DEFAULT_ALLOWLIST)
        ttk.Button(md, text="Restaurar lista padrão", command=self.reset_list).grid(row=4, column=0, sticky="w", pady=(4, 0))

        bf = ttk.Frame(left)
        bf.grid(row=6, column=0, columnspan=2, sticky="we", pady=(12, 0))
        self.b_on = ttk.Button(bf, text="Ligar", style="Big.TButton", command=self.on_start)
        self.b_on.pack(side="left", expand=True, fill="x", padx=(0, 4))
        self.b_off = ttk.Button(bf, text="Desligar", style="Big.TButton", command=self.on_stop)
        self.b_off.pack(side="left", expand=True, fill="x", padx=(4, 0))
        self.v_status = tk.StringVar(value="Desligado.")
        ttk.Label(left, textvariable=self.v_status, font=("Segoe UI", 11, "bold"), wraplength=380,
                  foreground="#0a5").grid(row=7, column=0, columnspan=2, sticky="w", pady=(8, 0))

        ttk.Label(right, text="Aponte a câmera do celular para entrar na rede:", font=big).pack(anchor="w")
        self.canvas = tk.Canvas(right, width=420, height=420, bg="white", highlightthickness=0)
        self.canvas.pack(pady=6)
        self.v_qrtxt = tk.StringVar()
        ttk.Label(right, textvariable=self.v_qrtxt, font=("Segoe UI", 16, "bold")).pack()
        ttk.Label(right, text="Aparelhos conectados", font=big).pack(anchor="w", pady=(10, 0))
        cols = ("nome", "ip", "mac", "baixou", "enviou")
        self.tree = ttk.Treeview(right, columns=cols, show="headings", height=5)
        for c, t, w in zip(cols, ("Aparelho", "IP", "MAC", "Baixou", "Enviou"), (170, 110, 140, 80, 80)):
            self.tree.heading(c, text=t)
            self.tree.column(c, width=w, anchor="w")
        self.tree.pack(fill="both", expand=True)

        self.v_ssid.trace_add("write", lambda *a: self.draw_qr())
        self.v_pass.trace_add("write", lambda *a: self.draw_qr())
        self.draw_qr()
        self.on_mode()
        self.set_buttons()
        if not is_admin():
            self.v_status.set("Abra como administrador (clique direito > Executar como administrador).")
        threading.Thread(target=self.poll_loop, daemon=True).start()

    # -------------------------------------------------------------- helpers
    def ui(self, fn, *a):
        self.root.after(0, lambda: fn(*a))

    def current(self):
        return dict(ssid=self.v_ssid.get().strip(), password=self.v_pass.get(), down=self.v_down.get(),
                    up=self.v_up.get(), only_banks=bool(self.v_only.get()),
                    allowlist=self.txt.get("1.0", "end").rstrip() + "\n")

    def set_buttons(self):
        self.b_on.configure(state="disabled" if self.busy else "normal",
                            text="Aplicar" if self.want_on else "Ligar")
        self.b_off.configure(state="normal" if (self.want_on and not self.busy) else "disabled")

    def reset_list(self):
        self.txt.delete("1.0", "end")
        self.txt.insert("1.0", core.DEFAULT_ALLOWLIST)

    def on_mode(self):
        self.txt.configure(state="normal" if self.v_only.get() else "disabled",
                           background="white" if self.v_only.get() else "#eee")

    def draw_qr(self):
        import qrcode
        c = self.canvas
        c.delete("all")
        ssid, pw = self.v_ssid.get().strip(), self.v_pass.get()
        self.v_qrtxt.set("Rede: %s    Senha: %s" % (ssid, pw))
        if core.validate(ssid, pw):
            c.create_text(210, 210, text="Preencha nome e senha", font=("Segoe UI", 14))
            return
        q = qrcode.QRCode(border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
        q.add_data(core.wifi_qr_string(ssid, pw))
        q.make(fit=True)
        m = q.get_matrix()
        n = len(m)
        cell = max(1, 420 // n)
        off = (420 - cell * n) // 2
        for y, row in enumerate(m):
            for x, v in enumerate(row):
                if v:
                    c.create_rectangle(off + x * cell, off + y * cell, off + (x + 1) * cell,
                                       off + (y + 1) * cell, fill="black", outline="black")

    # -------------------------------------------------------------- ligar/desligar
    def on_start(self):
        from tkinter import messagebox
        cur = self.current()
        err = core.validate(cur["ssid"], cur["password"])
        if err:
            messagebox.showwarning(APP, err)
            return
        if not is_admin():
            messagebox.showerror(APP, "Feche e abra de novo com clique direito > Executar como administrador.")
            return
        self.cfg.update(cur)
        save_config(self.cfg)
        self.busy = True
        self.set_buttons()
        self.v_status.set("Ligando... (pode levar uns 10 segundos)")
        threading.Thread(target=self._start_worker, args=(cur,), daemon=True).start()

    def _start_worker(self, cur):
        from . import hotspot
        # 1) liga o filtro ANTES do hotspot, para ninguem passar sem limite.
        #    Ao "Aplicar", o novo motor liga antes de o antigo ser fechado.
        new = EngineProcess(cur)
        err = new.wait_ready()
        if err:
            new.stop()
            log.error("WinDivert: %s", err)
            self.ui(self._start_done, False, "Não consegui ligar o controle de velocidade (WinDivert): %s\n"
                    "Se o antivírus (McAfee) bloqueou, permita o WiFiVisitante e tente de novo." % err)
            return
        old, self.engine = self.engine, new
        if old:
            old.stop()
        r = hotspot.start(cur["ssid"], cur["password"])
        if not r.get("ok"):
            self.ui(self._start_done, False, r.get("error") or str(r))
            return
        self.want_on = True
        self.off_count = 0
        self.ui(self._start_done, True, "LIGADO - compartilhando \"%s\". Visitantes: %s baixar / %s enviar, %s." % (
            r.get("shared") or "internet", cur["down"], cur["up"],
            "só bancos e WhatsApp" if cur["only_banks"] else "internet liberada"))

    def _start_done(self, ok, msg):
        from tkinter import messagebox
        self.busy = False
        if not ok:
            if not self.want_on and self.engine:
                self.engine.stop()
                self.engine = None
            messagebox.showerror(APP, msg)
            self.v_status.set("Desligado." if not self.want_on else self.v_status.get())
        else:
            self.v_status.set(msg)
        self.set_buttons()

    def on_stop(self):
        self.busy = True
        self.set_buttons()
        self.v_status.set("Desligando...")
        threading.Thread(target=self._stop_worker, daemon=True).start()

    def _stop_worker(self, then=None):
        from . import hotspot
        self.want_on = False
        hotspot.stop()
        if self.engine:
            self.engine.stop()
            self.engine = None
        self.ui(self._stop_done, then)

    def _stop_done(self, then=None):
        self.busy = False
        self.v_status.set("Desligado.")
        self.set_buttons()
        self.tree.delete(*self.tree.get_children())
        if then:
            then()

    def on_close(self):
        from tkinter import messagebox
        if self.want_on:
            if not messagebox.askyesno(APP, "Desligar o Wi-Fi dos visitantes e fechar?"):
                return
            self.busy = True
            self.set_buttons()
            self.v_status.set("Desligando...")
            threading.Thread(target=self._stop_worker, args=(self.root.destroy,), daemon=True).start()
        else:
            self.cfg.update(self.current())
            save_config(self.cfg)
            self.root.destroy()

    # -------------------------------------------------------------- monitor
    def poll_loop(self):
        from . import hotspot
        while True:
            time.sleep(6)
            if not self.want_on or self.busy:
                continue
            r = hotspot.status()
            if not r.get("ok"):
                continue
            if r.get("state") == "Off":
                self.off_count += 1
                if self.off_count >= 2 and self.want_on and not self.busy:
                    # o Windows desligou sozinho: religa
                    cur = self.cfg
                    hotspot.start(cur["ssid"], cur["password"])
                    self.off_count = 0
                continue
            self.off_count = 0
            arp = hotspot.arp_table()
            stats = self.engine.client_stats() if self.engine else {}
            rows = []
            for c in r.get("clients") or []:
                mac = hotspot.norm_mac(c.get("mac"))
                ips = c.get("ips") or []
                ip = ips[0] if ips else arp.get(mac, "")
                names = c.get("names") or []
                st = stats.get(ip, [0, 0, 0])
                rows.append(((names[0] if names else "(sem nome)"), ip, mac, fmt_bytes(st[0]), fmt_bytes(st[1])))
            self.ui(self.show_clients, rows)

    def show_clients(self, rows):
        self.tree.delete(*self.tree.get_children())
        for row in rows:
            self.tree.insert("", "end", values=row)

    def run(self):
        self.root.mainloop()


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if "--enginetest" in argv:
        out = argv[argv.index("--out") + 1] if "--out" in argv else None
        f = open(out, "w", encoding="utf-8") if out else None

        def note(m):
            if f:
                f.write(m + "\n")
                f.flush()
        cur = {"down": core.DEFAULT_DOWN, "up": core.DEFAULT_UP, "only_banks": True,
               "allowlist": core.DEFAULT_ALLOWLIST}
        t0 = time.time()
        note("iniciando motor")
        ep = EngineProcess(cur)
        err = ep.wait_ready(60)
        note("motor pronto em %.1f s: %s" % (time.time() - t0, err or "ok"))
        note("status: %s" % json.dumps(ep.status()))
        time.sleep(2)
        t1 = time.time()
        ep.stop()
        gone = ep.proc.poll() is not None
        note("motor fechado em %.1f s: %s" % (time.time() - t1, "ok" if gone else "AINDA RODANDO"))
        ok = not err and gone
        note("enginetest: " + ("PASSOU" if ok else "FALHOU"))
        if f:
            f.close()
        hard_exit(0 if ok else 1)
    if "--engine" in argv:
        return engine_main(argv[argv.index("--engine") + 1])
    if "--drivertest" in argv:
        return drivertest(argv[argv.index("--out") + 1] if "--out" in argv else None)
    if "--selftest" in argv:
        out = None
        if "--out" in argv:
            out = argv[argv.index("--out") + 1]
        return selftest(out)
    try:
        logging.basicConfig(filename=os.path.join(app_dir(), "log.txt"), level=logging.INFO,
                            format="%(asctime)s %(levelname)s %(message)s")
    except Exception:
        pass
    App().run()
    return 0
