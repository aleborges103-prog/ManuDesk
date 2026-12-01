# -*- coding: utf-8 -*-
"""Logica pura (sem Windows) do Wi-Fi Visitante: limite de velocidade,
lista de sites permitidos, DNS e QR code. Testavel em qualquer sistema."""
import ipaddress
import struct
import threading
import time

# ---------------------------------------------------------------- velocidades
RATE_OPTIONS = {
    "512 kbps": 512_000,
    "1 Mbps": 1_000_000,
    "2 Mbps": 2_000_000,
}
DEFAULT_DOWN = "1 Mbps"
DEFAULT_UP = "512 kbps"


class TokenBucket:
    """Balde de fichas em "tempo virtual": cada pacote ocupa size*8/rate
    segundos do link do visitante. Se o link ja esta ocupado alem de
    max_delay, o pacote e descartado (TCP reduz a velocidade sozinho)."""

    def __init__(self, rate_bps, burst_s=0.25, max_delay=0.6):
        self.rate = float(rate_bps)
        self.burst_s = burst_s
        self.max_delay = max_delay
        self.next_free = None

    def decide(self, size_bytes, now):
        """Retorna (aceito: bool, liberar_em: float)."""
        if self.rate <= 0:
            return True, now
        tx = size_bytes * 8.0 / self.rate
        floor = now - self.burst_s  # credito de rajada acumulado no maximo
        if self.next_free is None or self.next_free < floor:
            self.next_free = floor
        start = max(now, self.next_free)
        if start - now > self.max_delay:
            return False, now
        self.next_free += tx
        return True, start


class RateLimiter:
    """Um balde por IP de visitante e por direcao."""

    def __init__(self, down_bps, up_bps, **kw):
        self.down_bps = down_bps
        self.up_bps = up_bps
        self.kw = kw
        self.buckets = {}
        self.stats = {}  # ip -> [bytes_down, bytes_up, drops]
        self.lock = threading.Lock()

    def set_rates(self, down_bps, up_bps):
        with self.lock:
            self.down_bps, self.up_bps = down_bps, up_bps
            self.buckets.clear()

    def decide(self, ip, direction, size, now=None):
        """direction: 'down' (internet -> visitante) ou 'up'."""
        now = time.monotonic() if now is None else now
        with self.lock:
            key = (ip, direction)
            b = self.buckets.get(key)
            if b is None:
                rate = self.down_bps if direction == "down" else self.up_bps
                b = self.buckets[key] = TokenBucket(rate, **self.kw)
            ok, at = b.decide(size, now)
            st = self.stats.setdefault(ip, [0, 0, 0])
            if ok:
                st[0 if direction == "down" else 1] += size
            else:
                st[2] += 1
            return ok, at


class RecentSet:
    """Evita cobrar duas vezes o mesmo pacote se ele aparecer em duas camadas."""

    def __init__(self, ttl=2.0, maxlen=20000):
        self.ttl, self.maxlen = ttl, maxlen
        self.d = {}
        self.lock = threading.Lock()

    def seen(self, key, now=None):
        now = time.monotonic() if now is None else now
        with self.lock:
            t = self.d.get(key)
            if t is not None and now - t < self.ttl:
                return True
            self.d[key] = now
            if len(self.d) > self.maxlen:
                cut = now - self.ttl
                self.d = {k: v for k, v in self.d.items() if v >= cut}
            return False


# ---------------------------------------------------------------- sub-rede
class Subnet:
    def __init__(self, cidr="192.168.137.0/24", gateway=None):
        self.net = ipaddress.ip_network(cidr, strict=False)
        self.gateway = gateway or str(self.net.network_address + 1)

    def is_client(self, ip):
        try:
            a = ipaddress.ip_address(ip)
        except ValueError:
            return False
        return (a in self.net and str(a) != self.gateway
                and a != self.net.network_address and a != self.net.broadcast_address)

    def contains(self, ip):
        try:
            return ipaddress.ip_address(ip) in self.net
        except ValueError:
            return False

    def range(self):
        return str(self.net.network_address), str(self.net.broadcast_address)


# ---------------------------------------------------------------- lista
DEFAULT_ALLOWLIST = """\
# Um dominio por linha. Vale o dominio e todos os subdominios
# (ex.: itau.com.br libera tambem www.itau.com.br). Linhas com # sao ignoradas.

# --- WhatsApp
whatsapp.com
whatsapp.net
wa.me
# fbcdn.net   (tire o # se fotos/audios do WhatsApp nao carregarem; abre o Facebook/Instagram)

# --- Bancos e carteiras
caixa.gov.br
bb.com.br
bancodobrasil.com.br
itau.com.br
itau.com
bradesco.com.br
bradesco
santander.com.br
nubank.com.br
nu.com.br
bancointer.com.br
inter.co
c6bank.com.br
c6bank.com
picpay.com
mercadopago.com
mercadopago.com.br
mercadolibre.com
mercadolivre.com.br
mlstatic.com
sicoob.com.br
sicredi.com.br
bancopan.com.br
original.com.br
next.me
neon.com.br
pagbank.com.br
pagseguro.com.br
pagseguro.uol.com.br
banrisul.com.br
bcb.gov.br

# --- Essenciais do celular (teste de conexao, push, Play Services)
connectivitycheck.gstatic.com
connectivitycheck.android.com
clients3.google.com
captive.apple.com
msftconnecttest.com
msftncsi.com
googleapis.com
gstatic.com
mtalk.google.com
firebaseio.com
app-measurement.com
push.apple.com
appattest.apple.com
# reCAPTCHA (usa www.google.com/recaptcha)
recaptcha.net
www.google.com

# --- Antifraude usado por varios bancos
online-metrix.net
incognia.com
unico.io
acesso.io

# CDNs grandes NAO estao na lista: quando um banco usa Akamai/CloudFront,
# o endereco vem pelo proprio dominio do banco e ja e liberado.
# akamaihd.net
# cloudfront.net
"""


def parse_allowlist(text):
    out = []
    for line in (text or "").splitlines():
        line = line.split("#", 1)[0].strip().lower().rstrip(".")
        if not line:
            continue
        for pre in ("https://", "http://"):
            if line.startswith(pre):
                line = line[len(pre):]
        line = line.split("/", 1)[0].lstrip("*.").strip()
        if line and line not in out:
            out.append(line)
    return out


class DomainAllowlist:
    def __init__(self, domains):
        self.domains = set(d.lower().rstrip(".") for d in domains)

    def allows(self, name):
        name = (name or "").lower().rstrip(".")
        if not name:
            return False
        parts = name.split(".")
        for i in range(len(parts)):
            if ".".join(parts[i:]) in self.domains:
                return True
        return False


# IPs de DNS-over-HTTPS publicos: bloqueados na porta 443 sempre.
DOH_IPS = {
    "8.8.8.8", "8.8.4.4", "1.1.1.1", "1.0.0.1", "1.1.1.2", "1.0.0.2",
    "1.1.1.3", "1.0.0.3", "9.9.9.9", "149.112.112.112", "9.9.9.10",
    "208.67.222.222", "208.67.220.220", "94.140.14.14", "94.140.15.15",
    "76.76.2.0", "76.76.10.0", "185.228.168.9", "185.228.169.9",
    "45.90.28.0", "45.90.30.0", "194.242.2.2",
}
DOH_NAMES = {"dns.google", "cloudflare-dns.com", "one.one.one.one", "dns.quad9.net",
             "doh.opendns.com", "dns.adguard.com", "dns.nextdns.io", "mozilla.cloudflare-dns.com",
             "chrome.cloudflare-dns.com", "dns.adguard-dns.com", "doh.mullvad.net"}


class AllowedIPs:
    """IPs que vieram de respostas DNS de dominios permitidos.
    Validade = max(TTL, min_ttl) + margem; renovada enquanto houver trafego."""

    def __init__(self, margin=600, min_ttl=60, idle_keep=900):
        self.margin, self.min_ttl, self.idle_keep = margin, min_ttl, idle_keep
        self.exp = {}
        self.lock = threading.Lock()

    def add(self, ip, ttl, now=None):
        if ip in DOH_IPS:
            return
        now = time.monotonic() if now is None else now
        until = now + max(int(ttl), self.min_ttl) + self.margin
        with self.lock:
            if self.exp.get(ip, 0) < until:
                self.exp[ip] = until

    def allows(self, ip, now=None, touch=True):
        now = time.monotonic() if now is None else now
        with self.lock:
            t = self.exp.get(ip)
            if t is None:
                return False
            if t < now:
                del self.exp[ip]
                return False
            if touch and t < now + self.idle_keep:
                self.exp[ip] = now + self.idle_keep
            return True

    def clear(self):
        with self.lock:
            self.exp.clear()

    def __len__(self):
        return len(self.exp)


def forward_verdict(dst_ip, dst_port, proto, allowed_ips, allowlist_mode, subnet=None):
    """Decide se pacote visitante -> internet passa. proto: 'tcp'/'udp'/outro."""
    if not allowlist_mode:
        return True
    if subnet is not None and subnet.contains(dst_ip):
        return True  # trafego local na rede do hotspot
    if dst_port == 853:
        return False  # DNS-over-TLS / QUIC
    if dst_ip in DOH_IPS:
        return False
    if proto in ("tcp", "udp") and dst_port == 53:
        return False  # DNS so pelo PC (tratado a parte)
    return allowed_ips.allows(dst_ip)


# ---------------------------------------------------------------- DNS
class DNSError(Exception):
    pass


def _read_name(msg, off, depth=0):
    labels = []
    jumped = False
    end = None
    while True:
        if off >= len(msg) or depth > 20:
            raise DNSError("nome invalido")
        ln = msg[off]
        if ln & 0xC0 == 0xC0:
            if off + 1 >= len(msg):
                raise DNSError("ponteiro invalido")
            ptr = ((ln & 0x3F) << 8) | msg[off + 1]
            if not jumped:
                end = off + 2
            jumped = True
            off = ptr
            depth += 1
            continue
        if ln == 0:
            off += 1
            break
        off += 1
        labels.append(msg[off:off + ln].decode("ascii", "replace"))
        off += ln
    return ".".join(labels).lower(), (end if jumped else off)


def parse_query(msg):
    """Retorna (id, nome, qtype). Levanta DNSError."""
    if len(msg) < 12:
        raise DNSError("curto")
    tid, flags, qd = struct.unpack("!HHH", msg[:6])
    if flags & 0x8000 or qd < 1:
        raise DNSError("nao e consulta")
    name, off = _read_name(msg, 12)
    if off + 4 > len(msg):
        raise DNSError("curto")
    qtype, _ = struct.unpack("!HH", msg[off:off + 4])
    return tid, name, qtype


def parse_response(msg):
    """Retorna (nome_perguntado, [(ip, ttl), ...] dos registros A)."""
    if len(msg) < 12:
        raise DNSError("curto")
    tid, flags, qd, an, ns, ar = struct.unpack("!HHHHHH", msg[:12])
    if not flags & 0x8000:
        raise DNSError("nao e resposta")
    off = 12
    qname = ""
    for i in range(qd):
        n, off = _read_name(msg, off)
        if i == 0:
            qname = n
        off += 4
    ips = []
    for _ in range(an):
        _, off = _read_name(msg, off)
        if off + 10 > len(msg):
            raise DNSError("curto")
        rtype, rclass, ttl, rdlen = struct.unpack("!HHIH", msg[off:off + 10])
        off += 10
        rdata = msg[off:off + rdlen]
        off += rdlen
        if rtype == 1 and rclass == 1 and rdlen == 4:
            ips.append((".".join(str(b) for b in rdata), ttl))
    return qname, ips


def build_block_response(query, mode="nxdomain"):
    """Resposta para nome bloqueado. mode 'nxdomain' ou 'zero' (A 0.0.0.0)."""
    tid, name, qtype = parse_query(query)
    _, off = _read_name(query, 12)
    question = query[12:off + 4]
    flags = 0x8180  # resposta, RD, RA
    an = 0
    answer = b""
    if mode == "zero" and qtype == 1:
        an = 1
        answer = b"\xc0\x0c" + struct.pack("!HHIH", 1, 1, 60, 4) + b"\x00\x00\x00\x00"
    else:
        flags |= 3  # NXDOMAIN
    return struct.pack("!HHHHHH", tid, flags, 1, an, 0, 0) + question + answer


def build_query(name, qtype=1, tid=0x1234):
    q = b"".join(bytes([len(p)]) + p.encode() for p in name.split(".")) + b"\x00"
    return struct.pack("!HHHHHH", tid, 0x0100, 1, 0, 0, 0) + q + struct.pack("!HH", qtype, 1)


def build_a_response(query, ips_ttl, cname=None):
    """Usado nos testes: monta resposta com (CNAME opcional +) registros A."""
    tid, name, qtype = parse_query(query)
    _, off = _read_name(query, 12)
    question = query[12:off + 4]
    rrs = b""
    an = 0
    owner = b"\xc0\x0c"
    if cname:
        target = b"".join(bytes([len(p)]) + p.encode() for p in cname.split(".")) + b"\x00"
        rrs += owner + struct.pack("!HHIH", 5, 1, 300, len(target)) + target
        an += 1
        owner = struct.pack("!H", 0xC000 | (12 + len(question) + 12))
    for ip, ttl in ips_ttl:
        rrs += owner + struct.pack("!HHIH", 1, 1, ttl, 4) + bytes(int(x) for x in ip.split("."))
        an += 1
    return struct.pack("!HHHHHH", tid, 0x8180, 1, an, 0, 0) + question + rrs


# ---------------------------------------------------------------- IPv4/UDP
def _csum(data):
    if len(data) % 2:
        data += b"\x00"
    s = sum(struct.unpack("!%dH" % (len(data) // 2), data))
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return (~s) & 0xFFFF


def build_udp_ipv4(src, dst, sport, dport, payload, ident=0):
    s = bytes(int(x) for x in src.split("."))
    d = bytes(int(x) for x in dst.split("."))
    ulen = 8 + len(payload)
    pseudo = s + d + struct.pack("!BBH", 0, 17, ulen)
    udp_nock = struct.pack("!HHHH", sport, dport, ulen, 0) + payload
    uc = _csum(pseudo + udp_nock) or 0xFFFF
    udp = struct.pack("!HHHH", sport, dport, ulen, uc) + payload
    total = 20 + ulen
    hdr = struct.pack("!BBHHHBBH4s4s", 0x45, 0, total, ident & 0xFFFF, 0x4000, 64, 17, 0, s, d)
    hdr = hdr[:10] + struct.pack("!H", _csum(hdr)) + hdr[12:]
    return hdr + udp


# ---------------------------------------------------------------- QR / validacao
def _qr_escape(s):
    out = []
    for ch in s:
        if ch in '\\;,:"':
            out.append("\\")
        out.append(ch)
    return "".join(out)


def wifi_qr_string(ssid, password):
    return "WIFI:T:WPA;S:%s;P:%s;;" % (_qr_escape(ssid), _qr_escape(password))


def validate(ssid, password):
    """Retorna mensagem de erro em portugues, ou None se ok."""
    if not ssid.strip():
        return "Digite o nome da rede."
    if len(ssid.encode("utf-8")) > 32:
        return "O nome da rede pode ter no maximo 32 letras."
    if len(password) < 8:
        return "A senha precisa ter pelo menos 8 caracteres."
    if len(password) > 63:
        return "A senha pode ter no maximo 63 caracteres."
    if any(ord(c) < 32 or ord(c) > 126 for c in password):
        return "Use na senha so letras sem acento, numeros e simbolos comuns."
    return None
