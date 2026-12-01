# -*- coding: utf-8 -*-
"""Motor WinDivert: limita velocidade e aplica a lista de sites so no
trafego dos visitantes (rede do hotspot). O trafego do proprio PC nao
e capturado por nenhum filtro.

Onde o Windows (ICS) mostra os pacotes dos visitantes:
  * visitante -> internet: camada NETWORK_FORWARD, com o IP do visitante
  * internet -> visitante: camada NETWORK (entrada), com o IP do visitante
    como destino (ja traduzido pelo NAT). Abrimos tambem a FORWARD para
    esse sentido por seguranca; o RecentSet evita cobrar duas vezes.
  * visitante -> DNS do PC (192.168.137.1:53): camada NETWORK, entrada
  * resposta DNS do PC -> visitante: camada NETWORK, saida
"""
import heapq
import logging
import threading
import time

from . import core

log = logging.getLogger("wifi_visitante")


class Scheduler(threading.Thread):
    """Envia pacotes atrasados na hora certa."""

    def __init__(self):
        super().__init__(daemon=True)
        self.heap = []
        self.cv = threading.Condition()
        self.running = True
        self.seq = 0

    def put(self, when, handle, packet):
        with self.cv:
            self.seq += 1
            heapq.heappush(self.heap, (when, self.seq, handle, packet))
            self.cv.notify()

    def stop(self):
        with self.cv:
            self.running = False
            self.heap.clear()
            self.cv.notify()

    def run(self):
        while True:
            with self.cv:
                while self.running and (not self.heap or self.heap[0][0] > time.monotonic()):
                    wait = None if not self.heap else max(0.0, self.heap[0][0] - time.monotonic())
                    self.cv.wait(wait)
                if not self.running:
                    return
                _, _, handle, packet = heapq.heappop(self.heap)
            try:
                handle.send(packet)
            except Exception:  # handle fechado
                pass


class Engine:
    def __init__(self, down_bps, up_bps, allowlist_mode, domains, cidr="192.168.137.0/24"):
        self.subnet = core.Subnet(cidr)
        self.limiter = core.RateLimiter(down_bps, up_bps)
        self.allowlist_mode = allowlist_mode
        self.allowlist = core.DomainAllowlist(domains)
        self.allowed_ips = core.AllowedIPs()
        self.recent = core.RecentSet()
        self.handles = []
        self.threads = []
        self.sched = None
        self.running = False
        self.errors = []
        self.counters = {"blocked_dns": 0, "blocked_pkts": 0, "dns_ok": 0, "seen_up": 0, "seen_down": 0}

    # ------------------------------------------------------------ filtros
    def _filters(self):
        lo, hi = self.subnet.range()
        gw = self.subnet.gateway
        cl = "(ip.%s > {lo} and ip.%s < {hi} and ip.%s != {gw})".format(lo=lo, hi=hi, gw=gw)
        out = "(ip.%s < {lo} or ip.%s > {hi})".format(lo=lo, hi=hi)
        src_cl = cl % ("SrcAddr", "SrcAddr", "SrcAddr")
        dst_cl = cl % ("DstAddr", "DstAddr", "DstAddr")
        src_out = out % ("SrcAddr", "SrcAddr")
        dst_out = out % ("DstAddr", "DstAddr")
        f_forward = "ip and ((%s and %s) or (%s and %s))" % (src_cl, dst_out, dst_cl, src_out)
        f_down = "ip and inbound and %s and %s" % (dst_cl, src_out)
        f_dns = ("ip and ((inbound and ip.DstAddr == {gw} and {src_cl} and (udp.DstPort == 53 or tcp.DstPort == 53))"
                 " or (outbound and ip.SrcAddr == {gw} and {dst_cl} and udp.SrcPort == 53))").format(
            gw=gw, src_cl=src_cl, dst_cl=dst_cl)
        return f_forward, f_down, f_dns

    # ------------------------------------------------------------ ciclo de vida
    def start(self):
        import pydivert
        from pydivert import Layer
        f_forward, f_down, f_dns = self._filters()
        self.running = True
        self.sched = Scheduler()
        self.sched.start()
        specs = [("forward", f_forward, Layer.NETWORK_FORWARD, 101, self._loop_forward),
                 ("down", f_down, Layer.NETWORK, 102, self._loop_down),
                 ("dns", f_dns, Layer.NETWORK, 100, self._loop_dns)]
        for name, flt, layer, prio, fn in specs:
            h = pydivert.WinDivert(flt, layer=layer, priority=prio)
            h.open()
            self.handles.append(h)
            t = threading.Thread(target=self._guard, args=(name, fn, h), daemon=True)
            t.start()
            self.threads.append(t)
        log.info("WinDivert ligado")

    def stop(self):
        self.running = False
        if self.sched:
            self.sched.stop()
        for h in self.handles:
            try:
                h.close()
            except Exception:
                pass
        self.handles = []
        log.info("WinDivert desligado")

    def update(self, down_bps, up_bps, allowlist_mode, domains):
        self.limiter.set_rates(down_bps, up_bps)
        self.allowlist_mode = allowlist_mode
        self.allowlist = core.DomainAllowlist(domains)
        self.allowed_ips.clear()

    def _guard(self, name, fn, h):
        try:
            fn(h)
        except Exception as e:  # handle fechado ao desligar
            if self.running:
                log.exception("erro no laco %s", name)
                self.errors.append("%s: %s" % (name, e))

    # ------------------------------------------------------------ utilidades
    @staticmethod
    def _proto(p):
        return "tcp" if p.tcp else ("udp" if p.udp else "other")

    def _shape(self, h, p, ip, direction):
        size = len(p.raw)
        key = (bytes(p.raw[4:6]), p.src_addr, p.dst_addr, size, direction)
        if self.recent.seen(key):
            h.send(p)  # ja cobrado na outra camada
            return
        ok, at = self.limiter.decide(ip, direction, size)
        if not ok:
            return  # descarta
        if at <= time.monotonic() + 0.001:
            h.send(p)
        else:
            self.sched.put(at, h, p)

    # ------------------------------------------------------------ lacos
    def _loop_forward(self, h):
        while self.running:
            p = h.recv()
            if self.subnet.is_client(p.src_addr):  # subindo
                self.counters["seen_up"] += 1
                proto = self._proto(p)
                dport = p.dst_port if proto in ("tcp", "udp") else None
                if proto == "udp" and dport == 53 and self.allowlist_mode:
                    self._dns_forwarded(h, p)
                    continue
                if not core.forward_verdict(p.dst_addr, dport, proto, self.allowed_ips,
                                            self.allowlist_mode, self.subnet):
                    self.counters["blocked_pkts"] += 1
                    continue
                self._shape(h, p, p.src_addr, "up")
            else:  # descendo (se o Windows mostrar aqui)
                self.counters["seen_down"] += 1
                self._learn_from_dns_packet(p)
                self._shape(h, p, p.dst_addr, "down")

    def _loop_down(self, h):
        while self.running:
            p = h.recv()
            self.counters["seen_down"] += 1
            self._learn_from_dns_packet(p)
            self._shape(h, p, p.dst_addr, "down")

    def _loop_dns(self, h):
        while self.running:
            p = h.recv()
            if not self.allowlist_mode:
                h.send(p)
                continue
            if p.is_inbound:  # pergunta do visitante ao PC
                if p.tcp:
                    # DNS por TCP: so libera nomes permitidos? Nao da para ler
                    # sem remontar o fluxo; bloqueia (celular usa UDP).
                    continue
                self._dns_query(h, p)
            else:  # resposta do PC ao visitante
                self._learn_from_dns_packet(p)
                h.send(p)

    # ------------------------------------------------------------ DNS
    def _allowed_name(self, name):
        return self.allowlist.allows(name) and name not in core.DOH_NAMES

    def _dns_query(self, h, p):
        payload = bytes(p.payload or b"")
        try:
            _, name, _ = core.parse_query(payload)
        except core.DNSError:
            return
        if self._allowed_name(name):
            self.counters["dns_ok"] += 1
            h.send(p)  # o DNS do proprio Windows (ICS) responde
            return
        self.counters["blocked_dns"] += 1
        self._reply_block(h, p, payload)

    def _dns_forwarded(self, h, p):
        """Visitante perguntando a um DNS de fora (ex. 8.8.8.8:53)."""
        payload = bytes(p.payload or b"")
        try:
            _, name, _ = core.parse_query(payload)
        except core.DNSError:
            return
        if self._allowed_name(name):
            self.counters["dns_ok"] += 1
            self._shape(h, p, p.src_addr, "up")
        else:
            self.counters["blocked_dns"] += 1  # descarta; o celular volta ao DNS do PC

    def _reply_block(self, h, p, payload):
        import pydivert
        try:
            resp = core.build_block_response(payload, "nxdomain")
        except core.DNSError:
            return
        raw = core.build_udp_ipv4(p.dst_addr, p.src_addr, p.dst_port, p.src_port, resp)
        out = pydivert.Packet(raw, p.interface, pydivert.Direction.OUTBOUND)
        try:
            h.send(out)
        except Exception:
            log.debug("falha ao injetar resposta DNS", exc_info=True)

    def _learn_from_dns_packet(self, p):
        if not p.udp or p.src_port != 53:
            return
        try:
            qname, ips = core.parse_response(bytes(p.payload or b""))
        except core.DNSError:
            return
        if self._allowed_name(qname):
            for ip, ttl in ips:
                self.allowed_ips.add(ip, ttl)

    # ------------------------------------------------------------ painel
    def client_stats(self):
        with self.limiter.lock:
            return {ip: list(v) for ip, v in self.limiter.stats.items()}
