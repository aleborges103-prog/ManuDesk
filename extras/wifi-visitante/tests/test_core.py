import os
import struct
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from wifi_visitante import core  # noqa: E402


class TestTokenBucket(unittest.TestCase):
    def simulate(self, rate, pkt=1500, offered_bps=None, secs=20.0):
        """Oferece trafego continuo e mede a vazao aceita."""
        b = core.TokenBucket(rate)
        offered_bps = offered_bps or rate * 10
        dt = pkt * 8.0 / offered_bps
        t, sent, drops, last = 0.0, 0, 0, 0.0
        while t < secs:
            ok, at = b.decide(pkt, t)
            if ok:
                sent += pkt
                self.assertGreaterEqual(at, t)
                self.assertLessEqual(at - t, b.max_delay + 1e-9)
                last = max(last, at)
            else:
                drops += 1
            t += dt
        return sent * 8.0 / secs, drops

    def test_rate_close_to_limit(self):
        for rate in core.RATE_OPTIONS.values():
            bps, drops = self.simulate(rate)
            self.assertGreater(drops, 0)
            self.assertAlmostEqual(bps / rate, 1.0, delta=0.08, msg=(rate, bps))

    def test_under_limit_no_drops_no_delay(self):
        b = core.TokenBucket(1_000_000)
        t = 0.0
        for _ in range(2000):  # 500 kbps oferecidos
            ok, at = b.decide(1250, t)
            self.assertTrue(ok)
            self.assertAlmostEqual(at, t)
            t += 0.02

    def test_burst_then_delay(self):
        b = core.TokenBucket(1_000_000, burst_s=0.25, max_delay=0.6)
        # 0.25 s de credito = 31250 bytes passam sem atraso
        immediate = 0
        for _ in range(100):
            ok, at = b.decide(1250, 100.0)
            if ok and at == 100.0:
                immediate += 1
        self.assertIn(immediate, (25, 26))  # 0.25 s de credito

    def test_limiter_per_ip_and_direction(self):
        lim = core.RateLimiter(1_000_000, 512_000)
        now = 0.0
        for _ in range(200):
            lim.decide("192.168.137.10", "down", 1500, now)
        # outro visitante e outra direcao nao foram afetados
        ok, at = lim.decide("192.168.137.11", "down", 1500, now)
        self.assertTrue(ok and at == now)
        ok, at = lim.decide("192.168.137.10", "up", 1500, now)
        self.assertTrue(ok and at == now)
        st = lim.stats["192.168.137.10"]
        self.assertGreater(st[2], 0)
        self.assertEqual(lim.buckets[("192.168.137.10", "up")].rate, 512_000)

    def test_recent_set(self):
        r = core.RecentSet(ttl=2)
        self.assertFalse(r.seen("a", 0))
        self.assertTrue(r.seen("a", 1))
        self.assertFalse(r.seen("a", 5))


class TestSubnet(unittest.TestCase):
    def test_client(self):
        s = core.Subnet()
        self.assertTrue(s.is_client("192.168.137.23"))
        self.assertFalse(s.is_client("192.168.137.1"))
        self.assertFalse(s.is_client("192.168.137.255"))
        self.assertFalse(s.is_client("192.168.0.10"))
        self.assertFalse(s.is_client("lixo"))


class TestAllowlist(unittest.TestCase):
    def setUp(self):
        self.al = core.DomainAllowlist(core.parse_allowlist(core.DEFAULT_ALLOWLIST))

    def test_parse(self):
        d = core.parse_allowlist("# c\n https://www.Itau.com.br/x \n*.nubank.com.br\nwhatsapp.net # wa\n\n")
        self.assertEqual(d, ["www.itau.com.br", "nubank.com.br", "whatsapp.net"])
        default = core.parse_allowlist(core.DEFAULT_ALLOWLIST)
        self.assertIn("whatsapp.com", default)
        self.assertNotIn("fbcdn.net", default)
        self.assertNotIn("cloudfront.net", default)

    def test_suffix_match(self):
        for ok in ["whatsapp.com", "web.whatsapp.com", "mmg.whatsapp.net", "WA.ME.", "internetbanking.caixa.gov.br",
                   "www2.bancobrasil.com.br.bb.com.br", "api.nubank.com.br", "prod-s0-webapp-proxy.nubank.com.br",
                   "mtalk.google.com", "www.google.com", "fcm.googleapis.com", "1-courier.push.apple.com",
                   "connectivitycheck.gstatic.com", "www.msftconnecttest.com", "http2.mlstatic.com"]:
            self.assertTrue(self.al.allows(ok), ok)
        for bad in ["youtube.com", "www.youtube.com", "google.com", "mail.google.com", "netflix.com",
                    "evilwhatsapp.com", "whatsapp.com.evil.io", "facebook.com", "instagram.com",
                    "fbcdn.net", "itau.com.br.example.com", "", "tiktok.com", "d1.cloudfront.net"]:
            self.assertFalse(self.al.allows(bad), bad)


class TestAllowedIPs(unittest.TestCase):
    def test_ttl_margin_touch(self):
        a = core.AllowedIPs(margin=600, min_ttl=60, idle_keep=900)
        a.add("157.240.1.1", 30, now=0)  # vale ate 60+600
        self.assertTrue(a.allows("157.240.1.1", now=500, touch=False))
        self.assertFalse(a.allows("157.240.1.1", now=700, touch=False))
        a.add("1.2.3.4", 3600, now=0)
        self.assertTrue(a.allows("1.2.3.4", now=4000, touch=False))
        self.assertFalse(a.allows("1.2.3.4", now=4300, touch=False))
        # uso renova (conexoes longas do WhatsApp)
        a.add("5.5.5.5", 10, now=0)
        self.assertTrue(a.allows("5.5.5.5", now=600))  # renova ate 1500
        self.assertTrue(a.allows("5.5.5.5", now=1400))
        self.assertFalse(a.allows("9.9.9.8", now=0))

    def test_doh_never_added(self):
        a = core.AllowedIPs()
        a.add("8.8.8.8", 300, now=0)
        self.assertFalse(a.allows("8.8.8.8", now=1))

    def test_forward_verdict(self):
        a = core.AllowedIPs()
        s = core.Subnet()
        a.add("200.1.2.3", 300, now=None)
        self.assertTrue(core.forward_verdict("200.1.2.3", 443, "tcp", a, True, s))
        self.assertTrue(core.forward_verdict("200.1.2.3", 443, "udp", a, True, s))
        self.assertFalse(core.forward_verdict("200.1.2.3", 853, "tcp", a, True, s))
        self.assertFalse(core.forward_verdict("200.9.9.9", 443, "tcp", a, True, s))
        self.assertFalse(core.forward_verdict("1.1.1.1", 443, "tcp", a, True, s))
        self.assertFalse(core.forward_verdict("8.8.8.8", 53, "udp", a, True, s))
        self.assertTrue(core.forward_verdict("200.9.9.9", 443, "tcp", a, False, s))  # modo liberado
        self.assertTrue(core.forward_verdict("1.1.1.1", 443, "tcp", a, False, s))


class TestDNS(unittest.TestCase):
    def test_query_roundtrip(self):
        q = core.build_query("Web.WhatsApp.com", 1, 0xBEEF)
        tid, name, qtype = core.parse_query(q)
        self.assertEqual((tid, name, qtype), (0xBEEF, "web.whatsapp.com", 1))

    def test_block_response(self):
        q = core.build_query("youtube.com", 1, 7)
        r = core.build_block_response(q)
        tid, flags, qd, an = struct.unpack("!HHHH", r[:8])
        self.assertEqual((tid, flags & 0xF, qd, an), (7, 3, 1, 0))
        self.assertTrue(flags & 0x8000)
        name, ips = core.parse_response(r)
        self.assertEqual((name, ips), ("youtube.com", []))
        z = core.build_block_response(q, "zero")
        self.assertEqual(core.parse_response(z)[1], [("0.0.0.0", 60)])

    def test_response_with_cname(self):
        q = core.build_query("www.itau.com.br", 1, 9)
        r = core.build_a_response(q, [("23.1.2.3", 20), ("23.1.2.4", 20)], cname="e123.a.akamaiedge.net")
        name, ips = core.parse_response(r)
        self.assertEqual(name, "www.itau.com.br")
        self.assertEqual(ips, [("23.1.2.3", 20), ("23.1.2.4", 20)])

    def test_garbage(self):
        for g in [b"", b"\x00" * 5, b"\xff" * 40]:
            with self.assertRaises(core.DNSError):
                core.parse_query(g)
        with self.assertRaises(core.DNSError):
            core.parse_response(core.build_query("a.com"))

    def test_learn_flow_end_to_end(self):
        """Pergunta permitida -> IPs entram; bloqueada -> NXDOMAIN e nada entra."""
        al = core.DomainAllowlist(core.parse_allowlist(core.DEFAULT_ALLOWLIST))
        ips = core.AllowedIPs()
        for name, answer in [("g.whatsapp.net", "157.240.12.60"), ("youtube.com", "142.250.1.1")]:
            q = core.build_query(name)
            if al.allows(core.parse_query(q)[1]):
                resp = core.build_a_response(q, [(answer, 60)])
                qname, recs = core.parse_response(resp)
                if al.allows(qname):
                    for ip, ttl in recs:
                        ips.add(ip, ttl)
            else:
                resp = core.build_block_response(q)
                self.assertEqual(struct.unpack("!H", resp[2:4])[0] & 0xF, 3)
        self.assertTrue(ips.allows("157.240.12.60"))
        self.assertFalse(ips.allows("142.250.1.1"))


class TestPacketAndQR(unittest.TestCase):
    def test_udp_packet_checksums(self):
        pkt = core.build_udp_ipv4("192.168.137.1", "192.168.137.20", 53, 50000, b"hello", 1)
        self.assertEqual(len(pkt), 20 + 8 + 5)
        self.assertEqual(core._csum(pkt[:20]), 0)
        pseudo = pkt[12:20] + struct.pack("!BBH", 0, 17, 13)
        self.assertEqual(core._csum(pseudo + pkt[20:]), 0)

    def test_qr_string(self):
        self.assertEqual(core.wifi_qr_string("Casa;1", 'a:b\\c"d,'),
                         'WIFI:T:WPA;S:Casa\\;1;P:a\\:b\\\\c\\"d\\,;;')

    def test_validate(self):
        self.assertIsNone(core.validate("Visitante", "12345678"))
        self.assertIsNotNone(core.validate("", "12345678"))
        self.assertIsNotNone(core.validate("x", "1234567"))
        self.assertIsNotNone(core.validate("x" * 33, "12345678"))
        self.assertIsNotNone(core.validate("x", "senhaçãoo"))


class TestEngineFilters(unittest.TestCase):
    def test_filters_text(self):
        from wifi_visitante.engine import Engine
        f_fwd, f_down, f_dns = Engine(1, 1, True, [])._filters()
        self.assertIn("ip.SrcAddr != 192.168.137.1", f_fwd)
        self.assertIn("inbound", f_down)
        self.assertIn("udp.DstPort == 53", f_dns)
        for f in (f_fwd, f_down, f_dns):
            self.assertEqual(f.count("("), f.count(")"))


if __name__ == "__main__":
    unittest.main()
