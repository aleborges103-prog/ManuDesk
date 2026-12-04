-- 2.9.4: o chat vira PRIVADO, 1:1 (o usuário: "ele é no privado, de chamar o amigo no privado").
-- Sem código de amigo e sem pedido de amizade (decisão do usuário): a aba mostra "Conversas" e "Alunos"
-- (todos os alunos, com foto, primeiro nome, liga e busca por nome); toca no aluno e manda mensagem direto.
-- A sala aberta (chat_messages / get_chat / send_chat do 012) sai do app: as funções antigas respondem "chat desligado"
-- (apps 2.9.3 ainda não atualizados mostram isso); as tabelas do 012 ficam guardadas sem uso.
--   * dm_messages: só por RPC, texto 1..300, filtro de palavrão (inm_chat_clean do 012), links/telefone/e-mail/@ recusados,
--     1 mensagem a cada 3 s por aluno, no máximo 20 pessoas NOVAS por dia (anti-spam), últimas 100 por conversa
--     (as denunciadas ficam pro admin), não lidas por conversa.
--   * "Receber mensagens de qualquer aluno" (dm_prefs.open, padrão ligado). Desligado: só quem tu já respondeu/escreveu
--     antes consegue te mandar mensagem.
--   * Denunciar mensagem: no privado só quem recebe vê a mensagem, então 1 denúncia já tira ela do ar e manda pro admin.
--     Denunciar contato (botão no topo da conversa): vai pro admin com as últimas 5 mensagens da conversa como contexto.
--     3 alunos diferentes com denúncia aberta contra a mesma pessoa = silenciada no chat automaticamente.
--   * Bloquear (chat_blocks do 012): bloqueado não te manda mensagem, e tu some da lista de alunos e das conversas dele
--     (e ele das tuas). Desbloqueio no ⚙️ (unblock_chat_user / my_chat_blocks do 012).
--   * Realtime por aluno: dm_ping (1 linha por aluno, só contador, RLS = só a própria linha) + polling de reserva no app.
--   * Admin: vê SÓ mensagens denunciadas (com até 3 linhas antes e 1 depois da mesma conversa), Apagar/Restaurar;
--     Silenciar e liga/desliga reusam chat_mutes / app_settings.chat_on (admin_chat_mute / admin_chat_toggle do 012).

-- versão anterior (não publicada) deste 013 tinha amizade/código: remove
drop function if exists public.dm_request(text, uuid), public.dm_respond(uuid, boolean), public.dm_unfriend(uuid), public.dm_status(uuid),
  public.inm_dm_code_of(uuid), public.inm_dm_friends(uuid, uuid);
drop table if exists public.dm_friends, public.dm_codes, public.dm_requests_log;

-- ===== sala aberta desligada =====
create or replace function public.get_chat() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  return jsonb_build_object('on', false, 'muted', false, 'msgs', '[]'::jsonb, 'now', now(), 'moved', 'privado');
end $$;
create or replace function public.send_chat(p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin raise exception 'chat_desligado'; end $$;
create or replace function public.report_chat(p_id bigint) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
begin raise exception 'chat_desligado'; end $$;

-- ===== tabelas =====
create table if not exists public.dm_messages (
  id bigserial primary key,
  sender uuid not null references auth.users(id) on delete cascade,
  recipient uuid not null references auth.users(id) on delete cascade,
  lo uuid not null, hi uuid not null,
  body text not null check (char_length(body) between 1 and 300),
  status text not null default 'ok' check (status in ('ok', 'hidden', 'deleted')),  -- hidden = denunciada; deleted = admin
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (lo < hi));
create index if not exists dm_messages_pair_idx on public.dm_messages (lo, hi, id desc);
create index if not exists dm_messages_unread_idx on public.dm_messages (recipient, sender) where read_at is null;
create index if not exists dm_messages_sender_idx on public.dm_messages (sender, id desc);
create index if not exists dm_messages_recipient_idx on public.dm_messages (recipient, id desc);
alter table public.dm_messages enable row level security;

create table if not exists public.dm_reports (
  reporter uuid not null references auth.users(id) on delete cascade,
  msg_id bigint not null references public.dm_messages(id) on delete cascade,
  cleared boolean not null default false,   -- admin restaurou: não conta pro silêncio automático
  created_at timestamptz not null default now(),
  primary key (reporter, msg_id));
alter table public.dm_reports enable row level security;

-- denúncia do CONTATO (botão "Denunciar" no topo da conversa), além da denúncia de cada mensagem
create table if not exists public.dm_user_reports (
  reporter uuid not null references auth.users(id) on delete cascade,
  target uuid not null references auth.users(id) on delete cascade,
  cleared boolean not null default false,   -- admin marcou como resolvida
  created_at timestamptz not null default now(),
  primary key (reporter, target), check (reporter <> target));
create index if not exists dm_user_reports_target_idx on public.dm_user_reports (target);
alter table public.dm_user_reports enable row level security;

create table if not exists public.dm_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  open boolean not null default true,     -- receber mensagens de qualquer aluno
  updated_at timestamptz not null default now());
alter table public.dm_prefs enable row level security;

-- sinal pro Realtime, por aluno (sem texto nenhum): cada um só enxerga a própria linha
create table if not exists public.dm_ping (
  user_id uuid primary key references auth.users(id) on delete cascade,
  n bigint not null default 0, at timestamptz not null default now());
alter table public.dm_ping enable row level security;
drop policy if exists dm_ping_own on public.dm_ping;
create policy dm_ping_own on public.dm_ping for select to authenticated using (user_id = auth.uid());
revoke all on public.dm_ping from anon;
grant select on public.dm_ping to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_ping') then
    alter publication supabase_realtime add table public.dm_ping;
  end if;
end $$;
revoke all on public.dm_messages, public.dm_reports, public.dm_user_reports, public.dm_prefs from anon, authenticated;

-- ===== auxiliares =====
create or replace function public.inm_dm_bump(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.dm_ping (user_id, n, at) values (p_user, 1, now())
  on conflict (user_id) do update set n = public.dm_ping.n + 1, at = now();
$$;

create or replace function public.inm_dm_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.chat_blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

create or replace function public.inm_dm_user(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('uid', p.id, 'name', public.inm_chat_name(p), 'apelido', p.apelido, 'avatar', p.avatar_url,
    'league', p.league, 'course', p.course, 'adm', coalesce(p.is_admin, false))
  from public.profiles p where p.id = p_id;
$$;

-- pode mandar pra p_to? null = pode; senão o código do erro
create or replace function public.inm_dm_why_not(p_from uuid, p_to uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when p_to is null or p_to = p_from or not exists (select 1 from public.profiles where id = p_to) then 'alvo_invalido'
    when public.inm_dm_blocked(p_from, p_to) then 'nao_disponivel'
    when not coalesce((select open from public.dm_prefs where user_id = p_to), true)
         and not exists (select 1 from public.dm_messages where sender = p_to and recipient = p_from) then 'nao_recebe'
    else null end;
$$;

-- 3 alunos diferentes com denúncia aberta (de mensagem ou do contato) contra p_user = silenciado (nunca admin)
create or replace function public.inm_dm_auto_mute(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare n int; auto boolean := false;
begin
  select count(*) into n from (
    select r.reporter from public.dm_reports r join public.dm_messages x on x.id = r.msg_id where x.sender = p_user and not r.cleared
    union select u.reporter from public.dm_user_reports u where u.target = p_user and not u.cleared) z;
  if n >= 3 and not exists (select 1 from public.profiles where id = p_user and is_admin) then
    insert into public.chat_mutes (user_id) values (p_user) on conflict do nothing;
    auto := found;
  end if;
  return jsonb_build_object('reporters', n, 'auto_muted', auto);
end $$;

-- ===== aluno =====
-- "Conversas": cada pessoa com quem tu trocou mensagem (menos bloqueios nos dois sentidos), última mensagem e não lidas
create or replace function public.dm_home() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); on_ boolean; conv jsonb; tot int;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  select coalesce(chat_on, true) into on_ from public.app_settings where id = 1;
  select coalesce(jsonb_agg(public.inm_dm_user(k.peer) || jsonb_build_object(
      'last', (select jsonb_build_object('body', m.body, 'at', m.created_at, 'me', m.sender = uid) from public.dm_messages m where m.id = k.last_id),
      'unread', (select count(*) from public.dm_messages m where m.recipient = uid and m.sender = k.peer and m.read_at is null and m.status = 'ok'))
      order by k.last_id desc), '[]'::jsonb) into conv
  from (select case when m.lo = uid then m.hi else m.lo end as peer, max(m.id) as last_id
        from public.dm_messages m where (m.lo = uid or m.hi = uid) and m.status = 'ok' group by 1) k
  where not public.inm_dm_blocked(uid, k.peer) and exists (select 1 from public.profiles p where p.id = k.peer);
  select count(*) into tot from public.dm_messages m where m.recipient = uid and m.read_at is null and m.status = 'ok' and not public.inm_dm_blocked(uid, m.sender);
  return jsonb_build_object('on', coalesce(on_, true), 'muted', exists (select 1 from public.chat_mutes where user_id = uid),
    'open', coalesce((select open from public.dm_prefs where user_id = uid), true), 'convs', conv, 'unread', tot, 'now', now());
end $$;

-- bolinha da aba (leve)
create or replace function public.dm_unread() returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  return (select count(*) from public.dm_messages m where m.recipient = auth.uid() and m.read_at is null and m.status = 'ok' and not public.inm_dm_blocked(auth.uid(), m.sender));
end $$;

-- "Alunos": todos os alunos (menos tu e bloqueios nos dois sentidos), busca por nome/apelido, 40 por página
create or replace function public.dm_students(p_q text default '', p_offset int default 0) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); q text := btrim(coalesce(p_q, ''));
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  q := replace(replace(replace(q, '\', ''), '%', ''), '_', '\_');
  return coalesce((select jsonb_agg(public.inm_dm_user(t.id) order by t.ord, t.xp desc, t.id) from (
      select p.id, p.xp_total as xp,
        case when q <> '' and (p.first_name ilike q || '%' or p.apelido ilike q || '%') then 0 else 1 end as ord
      from public.profiles p
      where p.id <> uid and not public.inm_dm_blocked(uid, p.id)
        and (q = '' or p.first_name ilike '%' || q || '%' or p.apelido ilike '%' || q || '%')
      order by ord, p.xp_total desc, p.id
      offset greatest(coalesce(p_offset, 0), 0) limit 40) t), '[]'::jsonb);
end $$;

create or replace function public.dm_get(p_peer uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); on_ boolean; rows jsonb; blk boolean; why text;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_peer is null or p_peer = uid or not exists (select 1 from public.profiles where id = p_peer) then raise exception 'alvo_invalido'; end if;
  select coalesce(chat_on, true) into on_ from public.app_settings where id = 1;
  blk := exists (select 1 from public.chat_blocks where blocker = uid and blocked = p_peer);
  why := public.inm_dm_why_not(uid, p_peer);
  if (coalesce(on_, true) or public.inm_is_admin()) and not public.inm_dm_blocked(uid, p_peer) then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'me', m.sender = uid, 'body', m.body, 'at', m.created_at,
        'seen', m.sender = uid and m.read_at is not null) order by m.id), '[]'::jsonb) into rows
      from (select * from public.dm_messages x where x.lo = least(uid, p_peer) and x.hi = greatest(uid, p_peer) and x.status = 'ok'
            order by x.id desc limit 100) m;
    update public.dm_messages set read_at = now() where recipient = uid and sender = p_peer and read_at is null;
    if found then perform public.inm_dm_bump(p_peer); end if;  -- "visto" pro outro
  end if;
  return jsonb_build_object('on', coalesce(on_, true), 'muted', exists (select 1 from public.chat_mutes where user_id = uid),
    'blocked', blk, 'can', why is null, 'why', why, 'peer', public.inm_dm_user(p_peer), 'msgs', coalesce(rows, '[]'::jsonb), 'now', now());
end $$;

create or replace function public.dm_send(p_peer uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); b text; why text; last_at timestamptz; nid bigint; l uuid; h uuid; nnew int;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if not coalesce((select chat_on from public.app_settings where id = 1), true) and not public.inm_is_admin() then raise exception 'chat_desligado'; end if;
  if exists (select 1 from public.chat_mutes where user_id = uid) then raise exception 'chat_silenciado'; end if;
  why := public.inm_dm_why_not(uid, p_peer);
  if why is not null then raise exception '%', why; end if;
  b := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(b) < 1 or char_length(b) > 300 then raise exception 'msg_invalida'; end if;
  why := public.inm_chat_block_reason(b);
  if why is not null then raise exception '%', why; end if;
  perform pg_advisory_xact_lock(hashtext('dm:' || uid::text));
  select max(created_at) into last_at from public.dm_messages where sender = uid;
  if last_at is not null and now() - last_at < interval '3 seconds' then raise exception 'muito_rapido'; end if;
  l := least(uid, p_peer); h := greatest(uid, p_peer);
  if not exists (select 1 from public.dm_messages where lo = l and hi = h) and not public.inm_is_admin() then  -- conversa nova
    select count(*) into nnew from (select lo, hi from public.dm_messages where sender = uid group by lo, hi
                                    having min(created_at) > now() - interval '1 day') z;
    if nnew >= 20 then raise exception 'muitas_conversas'; end if;
  end if;
  b := public.inm_chat_clean(b);
  insert into public.dm_messages (sender, recipient, lo, hi, body) values (uid, p_peer, l, h, b) returning id into nid;
  -- guarda só as últimas 100 da conversa (as denunciadas ficam pro admin)
  delete from public.dm_messages d where d.lo = l and d.hi = h
    and d.id < (select min(id) from (select id from public.dm_messages where lo = l and hi = h order by id desc limit 100) k)
    and not exists (select 1 from public.dm_reports r where r.msg_id = d.id);
  perform public.inm_dm_bump(p_peer); perform public.inm_dm_bump(uid);
  return jsonb_build_object('id', nid, 'body', b);
end $$;

create or replace function public.dm_set_open(p_open boolean) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  insert into public.dm_prefs (user_id, open, updated_at) values (auth.uid(), coalesce(p_open, true), now())
  on conflict (user_id) do update set open = excluded.open, updated_at = now();
  return coalesce(p_open, true);
end $$;

-- denúncia: só quem recebeu a mensagem pode; sai do ar na hora e vai pro admin.
-- 3 alunos diferentes denunciando a mesma pessoa (denúncias não restauradas pelo admin) = silenciada no chat.
create or replace function public.dm_report(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); m public.dm_messages; r jsonb;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  select * into m from public.dm_messages where id = p_id;
  if not found then raise exception 'msg_inexistente'; end if;
  if m.recipient <> uid then raise exception 'alvo_invalido'; end if;
  insert into public.dm_reports (reporter, msg_id) values (uid, p_id) on conflict do nothing;
  update public.dm_messages set status = 'hidden' where id = p_id and status = 'ok';
  r := public.inm_dm_auto_mute(m.sender);
  perform public.inm_dm_bump(m.sender); perform public.inm_dm_bump(uid);
  return r;
end $$;

-- denunciar o CONTATO (perfil/conversa toda): vai pro admin com as últimas mensagens da conversa como contexto
create or replace function public.dm_report_user(p_target uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_target is null or p_target = uid or not exists (select 1 from public.profiles where id = p_target) then raise exception 'alvo_invalido'; end if;
  insert into public.dm_user_reports (reporter, target) values (uid, p_target)
    on conflict (reporter, target) do update set cleared = false, created_at = now();
  return public.inm_dm_auto_mute(p_target);
end $$;

-- bloquear (mesma assinatura do 012; agora avisa os dois apps pra sumir das listas)
create or replace function public.block_chat_user(p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_target is null or p_target = uid or not exists (select 1 from auth.users where id = p_target) then raise exception 'alvo_invalido'; end if;
  insert into public.chat_blocks (blocker, blocked) values (uid, p_target) on conflict do nothing;
  perform public.inm_dm_bump(p_target); perform public.inm_dm_bump(uid);
end $$;

-- ===== admin: só mensagens DENUNCIADAS (+ até 3 linhas antes e 1 depois da mesma conversa, como contexto)
--       e contatos denunciados (+ as últimas 5 mensagens daquela conversa, como contexto) =====
create or replace function public.admin_dm_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return jsonb_build_object(
    'on', coalesce((select chat_on from public.app_settings where id = 1), true),
    'msgs', coalesce((select jsonb_agg(t.j order by t.id desc) from (
      select m.id, jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'status', m.status,
        'from', public.inm_dm_user(m.sender) || jsonb_build_object('email', (select email from auth.users where id = m.sender),
                  'muted', exists (select 1 from public.chat_mutes x where x.user_id = m.sender)),
        'to', public.inm_dm_user(m.recipient),
        'reports', (select count(*) from public.dm_reports r where r.msg_id = m.id),
        'cleared', not exists (select 1 from public.dm_reports r where r.msg_id = m.id and not r.cleared),
        'ctx', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'mine', c.sender = m.sender,
                    'body', case when c.status = 'deleted' then '(apagada)' else c.body end, 'at', c.created_at, 'cur', c.id = m.id) order by c.id), '[]'::jsonb)
                from ((select * from public.dm_messages c1 where c1.lo = m.lo and c1.hi = m.hi and c1.id < m.id order by c1.id desc limit 3)
                      union all (select * from public.dm_messages c0 where c0.id = m.id)
                      union all (select * from public.dm_messages c2 where c2.lo = m.lo and c2.hi = m.hi and c2.id > m.id order by c2.id limit 1)) c)) as j
      from public.dm_messages m where exists (select 1 from public.dm_reports r where r.msg_id = m.id)
      order by m.id desc limit 100) t), '[]'::jsonb),
    'users', coalesce((select jsonb_agg(t.j order by t.at desc) from (
      select r.created_at as at, jsonb_build_object('at', r.created_at, 'cleared', r.cleared,
        'target', public.inm_dm_user(r.target) || jsonb_build_object('email', (select email from auth.users where id = r.target),
                  'muted', exists (select 1 from public.chat_mutes x where x.user_id = r.target)),
        'reporter', public.inm_dm_user(r.reporter),
        'ctx', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'mine', c.sender = r.target,
                    'body', case when c.status = 'deleted' then '(apagada)' else c.body end, 'at', c.created_at) order by c.id), '[]'::jsonb)
                from (select * from public.dm_messages c1 where c1.lo = least(r.reporter, r.target) and c1.hi = greatest(r.reporter, r.target)
                      order by c1.id desc limit 5) c)) as j
      from public.dm_user_reports r order by r.cleared, r.created_at desc limit 100) t), '[]'::jsonb),
    'muted', coalesce((select jsonb_agg(jsonb_build_object('uid', x.user_id, 'name', public.inm_chat_name(p), 'apelido', p.apelido, 'email', u.email, 'at', x.created_at) order by x.created_at desc)
      from public.chat_mutes x left join public.profiles p on p.id = x.user_id left join auth.users u on u.id = x.user_id), '[]'::jsonb));
end $$;

-- denúncia de contato: marcar como resolvida (deixa de contar pro silêncio automático)
create or replace function public.admin_dm_resolve_user(p_reporter uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  update public.dm_user_reports set cleared = true where reporter = p_reporter and target = p_target;
  if not found then raise exception 'denuncia_inexistente'; end if;
end $$;

-- Apagar / Restaurar só vale pra mensagem denunciada
create or replace function public.admin_dm_set(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.dm_messages;
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_status not in ('ok', 'deleted') then raise exception 'valor_invalido'; end if;
  select * into m from public.dm_messages where id = p_id;
  if not found or not exists (select 1 from public.dm_reports r where r.msg_id = p_id) then raise exception 'msg_inexistente'; end if;
  update public.dm_messages set status = p_status where id = p_id;
  if p_status = 'ok' then update public.dm_reports set cleared = true where msg_id = p_id; end if;  -- restaurar: não conta mais
  perform public.inm_dm_bump(m.sender); perform public.inm_dm_bump(m.recipient);
end $$;

revoke execute on function public.inm_dm_bump(uuid), public.inm_dm_blocked(uuid, uuid), public.inm_dm_user(uuid), public.inm_dm_why_not(uuid, uuid),
  public.dm_home(), public.dm_unread(), public.dm_students(text, int), public.dm_get(uuid), public.dm_send(uuid, text), public.dm_set_open(boolean),
  public.dm_report(bigint), public.admin_dm_list(), public.admin_dm_set(bigint, text), public.block_chat_user(uuid),
  public.get_chat(), public.send_chat(text), public.report_chat(bigint), public.inm_dm_auto_mute(uuid), public.dm_report_user(uuid),
  public.admin_dm_resolve_user(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.dm_home(), public.dm_unread(), public.dm_students(text, int), public.dm_get(uuid), public.dm_send(uuid, text),
  public.dm_set_open(boolean), public.dm_report(bigint), public.admin_dm_list(), public.admin_dm_set(bigint, text), public.block_chat_user(uuid),
  public.get_chat(), public.send_chat(text), public.report_chat(bigint), public.dm_report_user(uuid), public.admin_dm_resolve_user(uuid, uuid)
  to authenticated;
