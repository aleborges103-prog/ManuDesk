/* Supabase falso pros testes headless (substitui web/supabase.js). Nada vai pra rede. */
(function () {
  var now = Date.now();
  var M = window.__mock = window.__mock || {
    calls: [], updates: [],
    me: { id: 'u-test', apelido: 'testador', first_name: 'Zé', league: 0, xp_total: 120, streak: 2, progress: {}, trophies: [],
      v1_claimed: true, last_result: null, created_at: new Date(now - 864e5).toISOString(), is_admin: false,
      sub: { active: false, had: false, plan: null, last_plan: null, paid: false, expires_at: null },
      now: new Date(now).toISOString(), pontos: 40, pontos_cfg: { p1: 25, p2: 15, p3: 5, meta: 100 } },
    xpToday: 0,
    lv: { lives: 5, refill_at: null, outs: 0, ads: 0 }, lcfg: { max: 5, base_min: 30, step_min: 5, reset: 'daily', ads_enabled: true, ads_daily_max: 0, ad_unit: '' }
  };
  // vidas (espelha a migration 007)
  function subOn() { var s = M.me.sub; return !!(s && s.active && (!s.expires_at || new Date(s.expires_at).getTime() > Date.now())); }
  function lvNorm() { var L = M.lv; if (L.lives <= 0 && L.refill_at && new Date(L.refill_at).getTime() <= Date.now()) { L.lives = M.lcfg.max; L.refill_at = null; } if (L.lives > M.lcfg.max) L.lives = M.lcfg.max; }
  function wait(n) { return M.lcfg.base_min + M.lcfg.step_min * Math.max(0, n - 1); }
  function lvJson() { var L = M.lv, u = subOn(); return { unlimited: u, lives: u ? M.lcfg.max : L.lives, max: M.lcfg.max, refill_at: u ? null : L.refill_at, outs_today: L.outs,
    wait_min: L.lives <= 0 && !u ? wait(L.outs) : null, next_wait_min: wait(L.outs + 1), base_min: M.lcfg.base_min, step_min: M.lcfg.step_min, reset: M.lcfg.reset,
    ads: M.lcfg.ads_enabled && !u, ad_unit: M.lcfg.ad_unit, ads_left: M.lcfg.ads_daily_max ? Math.max(0, M.lcfg.ads_daily_max - L.ads) : null, now: new Date().toISOString() }; }
  M.lvJson = lvJson;
  if (window.__mockInit) window.__mockInit(M);
  function ok(d) { return Promise.resolve({ data: d, error: null }); }
  var session = { access_token: 'x', user: { id: 'u-test', email: 'teste@inmteste.dev' } };
  var RPC = {
    get_me: function () { lvNorm(); var m = JSON.parse(JSON.stringify(M.me)); m.lives = lvJson(); return m; },
    get_lives: function () { lvNorm(); return lvJson(); },
    lose_life: function (a) { lvNorm(); var L = M.lv, n = Math.min(Math.max(a.p_n || 1, 1), 5); if (subOn() || L.lives <= 0) return lvJson();
      L.lives = Math.max(0, L.lives - n); if (L.lives === 0) { L.outs++; L.refill_at = new Date(Date.now() + wait(L.outs) * 60000).toISOString(); } return lvJson(); },
    ad_refill: function () { lvNorm(); var L = M.lv; if (subOn()) return lvJson(); if (L.lives > 0) throw { message: 'ainda_tem_vidas' }; L.lives = M.lcfg.max; L.refill_at = null; L.ads++; M.adRefills = (M.adRefills || 0) + 1; return lvJson(); },
    admin_save_lives: function (a) { M.lcfg = { max: a.p_max, base_min: a.p_base, step_min: a.p_step, reset: a.p_reset, ads_enabled: a.p_ads, ads_daily_max: a.p_ads_max, ad_unit: a.p_ad_unit }; M.savedLives = a; return RPC.get_store(); },
    add_xp: function (a) {
      var n = Math.min(Math.max(a.amount | 0, 0), 60); n = Math.min(n, 600 - M.xpToday); M.xpToday += n; M.me.xp_total += n;
      return { added: n, xp_total: M.me.xp_total, xp_today: M.xpToday, cap_left: 600 - M.xpToday, week_xp: M.xpToday };
    },
    claim_v1_xp: function () { return 0; },
    delete_my_account: function (a) { if (a.p_confirm !== 'EXCLUIR') throw { message: 'confirmacao_invalida' }; M.deleted = true; return { deleted: true }; },
    ack_result: function () { M.me.last_result = null; return null; },
    get_store: function () { return { plans: [{ id: 'mensal', name: 'Mensal', months: 1, price: 19.9 }], pix_key: 'x@y.z', pix_name: 'Robô', pix_city: 'Manaus', whatsapp: '', pontos_cfg: M.me.pontos_cfg, lives_cfg: M.lcfg }; },
    get_league: function () {
      return { week_start: '2026-11-30', ends_at: new Date(now + 4 * 864e5).toISOString(), now: new Date().toISOString(), league: 0, group_id: 1,
        rows: [{ pos: 1, name: 'testador', xp: 300, bot: false, me: true, uid: 'u-test', avatar: M.me.avatar_url || null }, { pos: 2, name: '🤖 Zé Bitola', xp: 250, bot: true, me: false }, { pos: 3, name: 'goku_fake', xp: 100, bot: false, me: false, uid: 'u1', avatar: M.goku_avatar || null }] };
    },
    ensure_rollover: function () { return 0; },
    admin_stats: function () { return { users: 3, active_total: 1, trial_active: 1, pontos_active: 1, active_by_plan: { mensal: 1 }, revenue_month: 19.9, activations_month: 1, pontos_circulando: 85, meses_gratis_mes: 1, free_users: 7, unlimited_users: 3, ads_today: 4, ads_total: 12 }; },
    admin_list_users: function () {
      return [{ id: 'u1', apelido: 'goku_fake', first_name: 'Gabriel', email: 'g@inmteste.dev', league: 1, xp_total: 900, created_at: '2026-11-20', is_admin: false, pontos: 45, lives: 5, ads_total: 0, active: true, had: true, plan: 'pontos', last_plan: 'pontos', expires_at: '2027-01-09' },
              { id: 'u2', apelido: 'vegeta_fake', first_name: 'Vitor', email: 'v@inmteste.dev', league: 0, xp_total: 300, created_at: '2026-11-25', is_admin: false, pontos: 15, lives: 5, ads_total: 0, active: true, had: true, plan: 'mensal', last_plan: 'mensal', expires_at: '2026-12-25' },
              { id: 'u-test', apelido: 'testador', first_name: 'Zé', email: 'teste@inmteste.dev', league: 0, xp_total: 120, created_at: '2026-12-01', is_admin: true, pontos: 25, active: true, had: true, plan: 'teste', last_plan: 'teste', expires_at: '2026-12-08' },
              { id: 'u4', apelido: 'foto_fake', first_name: 'Fofo', email: 'f@inmteste.dev', league: 0, xp_total: 10, created_at: '2026-12-04', is_admin: false, pontos: 0, lives: 5, ads_total: 0, active: false, had: false, course: 'ja', avatar_url: 'https://eieuwzacnpjddmcgstzz.supabase.co/storage/v1/object/public/avatars/u4.jpg', reports: 2 },
              { id: 'u3', apelido: 'kuririn_fake', first_name: 'Kiko', email: 'k@inmteste.dev', league: 0, xp_total: 50, created_at: '2026-12-03', is_admin: false, pontos: 0, lives: 0, refill_at: new Date(now + 9e5).toISOString(), ads_total: 3, active: false, had: false, plan: null, last_plan: null, expires_at: null }];
    },
    set_avatar: function (a) { M.me.avatar_url = a.p_url; M.avatarSet = (M.avatarSet || []).concat([a.p_url]); return a.p_url; },
    report_avatar: function (a) { M.reports = (M.reports || []).concat([a.p_target]); return 1; },
    admin_remove_avatar: function (a) { M.removed = (M.removed || []).concat([a.p_user]); return null; },
    get_chat: function () { return { on: M.chatOn !== false, muted: !!M.chatMuted, msgs: M.chat || [], now: new Date().toISOString() }; },  /* 2.9.3 */
    send_chat: function (a) { var m = { id: (M.chat || []).length + 1, uid: 'u-test', name: M.me.first_name, avatar: M.me.avatar_url || null, body: a.p_body, at: new Date().toISOString(), me: true, adm: false, rep: false }; M.chat = (M.chat || []).concat([m]); return { id: m.id, body: m.body }; },
    report_chat: function (a) { M.chatReports = (M.chatReports || []).concat([a.p_id]); return 1; },
    block_chat_user: function (a) { M.chatBlocks = (M.chatBlocks || []).concat([a.p_target]); return null; },
    unblock_chat_user: function () { return null; }, my_chat_blocks: function () { return []; },
    admin_chat_list: function () { return { on: M.chatOn !== false, msgs: [], muted: [] }; },
    /* 2.9.4: chat privado — M.dm = { convs: [...], studs: [...], th: { uid: [msgs] }, peers: { uid: user } } */
    dm_home: function () { var D = M.dm || {}; var cv = (D.convs || []).map(function (c) { var t = (D.th || {})[c.uid] || [], l = t[t.length - 1]; return Object.assign({}, c, { last: l ? { body: l.body, at: l.at, me: l.me } : c.last, unread: c.unread || 0 }); });
      return { on: M.chatOn !== false, muted: !!M.chatMuted, open: D.open !== false, convs: cv, unread: cv.reduce(function (a, c) { return a + (c.unread || 0); }, 0), now: new Date().toISOString() }; },
    dm_unread: function () { return ((M.dm || {}).convs || []).reduce(function (a, c) { return a + (c.unread || 0); }, 0); },
    dm_students: function (a) { var q = String(a.p_q || '').toLowerCase(); return ((M.dm || {}).studs || []).filter(function (u) { return !q || u.name.toLowerCase().indexOf(q) >= 0 || (u.apelido || '').toLowerCase().indexOf(q) >= 0; }).slice(a.p_offset || 0, (a.p_offset || 0) + 40); },
    dm_get: function (a) { var D = M.dm = M.dm || {}; D.th = D.th || {}; (D.convs || []).forEach(function (c) { if (c.uid === a.p_peer) c.unread = 0; });
      var P = (D.peers || {})[a.p_peer] || ((D.studs || []).concat(D.convs || [])).filter(function (u) { return u.uid === a.p_peer; })[0] || { uid: a.p_peer, name: '?' };
      return { on: M.chatOn !== false, muted: !!M.chatMuted, blocked: false, can: true, why: null, peer: P, msgs: D.th[a.p_peer] || [], now: new Date().toISOString() }; },
    dm_send: function (a) { var D = M.dm = M.dm || {}; D.th = D.th || {}; var t = D.th[a.p_peer] = D.th[a.p_peer] || []; var m = { id: 1000 + t.length, me: true, body: a.p_body, at: new Date().toISOString(), seen: false }; t.push(m); M.dmSent = (M.dmSent || []).concat([a]); return { id: m.id, body: m.body }; },
    dm_report: function (a) { M.dmReports = (M.dmReports || []).concat([a.p_id]); return { reporters: 1, auto_muted: false }; },
    dm_report_user: function (a) { M.dmUserReports = (M.dmUserReports || []).concat([a.p_target]); return { reporters: 1, auto_muted: false }; },
    dm_set_open: function (a) { (M.dm = M.dm || {}).open = a.p_open; return a.p_open; },
    admin_dm_list: function () { return { on: M.chatOn !== false, msgs: [], users: [], muted: [] }; },
    admin_save_pontos: function (a) { M.me.pontos_cfg = { p1: a.p_1o, p2: a.p_2o, p3: a.p_3o, meta: a.p_meta }; M.saved = a; return RPC.get_store(); }
  };
  window.supabase = {
    createClient: function () {
      return {
        auth: {
          getSession: function () { return ok({ session: session }); },
          onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
          signOut: function () { return ok(null); },
          signInWithPassword: function () { return ok({ session: session }); },
          signUp: function () { return ok({ session: session }); }
        },
        rpc: function (fn, args) {
          M.calls.push([fn, args || {}]);
          if (!RPC[fn]) return Promise.resolve({ data: null, error: { message: 'mock: rpc desconhecida ' + fn } });
          try { return ok(RPC[fn](args || {})); } catch (e) { return Promise.resolve({ data: null, error: e }); }
        },
        storage: { from: function (bk) { return {
          upload: function (path, blob, o) { M.uploads = (M.uploads || []).concat([{ bk: bk, path: path, size: blob.size, type: blob.type, o: o }]); return ok({ path: path }); },
          remove: function (paths) { M.storageRemoved = (M.storageRemoved || []).concat(paths); return ok(null); },
          getPublicUrl: function (path) { return { data: { publicUrl: 'https://eieuwzacnpjddmcgstzz.supabase.co/storage/v1/object/public/' + bk + '/' + path } }; } }; } },
        channel: function () { var ch = { on: function () { return ch; }, subscribe: function (cb) { if (cb) setTimeout(function () { cb('CHANNEL_ERROR'); }, 0); return ch; } }; return ch; },
        removeChannel: function () { return Promise.resolve('ok'); },
        from: function (t) {
          return { select: function () { return { eq: function () { return { single: function () { return ok({ avatar_url: M.me.avatar_url || null, course: M.me.course || 'en' }); } }; } }; },
            update: function (v) { return { eq: function () { M.updates.push([t, JSON.parse(JSON.stringify(v))]); if (t === 'profiles' && v.progress) M.me.progress = v.progress; return ok(null); } }; } };
        }
      };
    }
  };
})();
