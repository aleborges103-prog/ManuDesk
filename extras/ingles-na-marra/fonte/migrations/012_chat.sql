-- 2.9.3: sala de chat aberta entre os alunos logados.
-- Mensagens só por RPC (sem policy na tabela); filtro de palavrão + bloqueio de links/telefone/e-mail no servidor;
-- 1 mensagem a cada 3 s por aluno; denúncia (3 alunos diferentes escondem a mensagem); bloqueio por aluno;
-- admin: apagar/restaurar, silenciar aluno, liga/desliga o chat. O app ouve a tabela chat_ping pelo Realtime
-- (só um contador, sem conteúdo) e busca as mensagens de novo pela RPC get_chat; se o Realtime cair, faz polling.

alter table public.app_settings add column if not exists chat_on boolean not null default true;

create table if not exists public.chat_messages (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  status text not null default 'ok' check (status in ('ok', 'hidden', 'deleted')),  -- hidden = 3 denúncias; deleted = admin
  created_at timestamptz not null default now());
create index if not exists chat_messages_user_idx on public.chat_messages (user_id, id desc);
create index if not exists chat_messages_status_idx on public.chat_messages (status, id desc);
alter table public.chat_messages enable row level security;  -- sem policy: só via funções

create table if not exists public.chat_reports (
  reporter uuid not null references auth.users(id) on delete cascade,
  msg_id bigint not null references public.chat_messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reporter, msg_id));
alter table public.chat_reports enable row level security;

create table if not exists public.chat_blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked));
alter table public.chat_blocks enable row level security;

create table if not exists public.chat_mutes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now());
alter table public.chat_mutes enable row level security;

-- sinal pro Realtime: 1 linha, só um contador (nenhum texto de aluno passa por aqui)
create table if not exists public.chat_ping (id int primary key default 1 check (id = 1), n bigint not null default 0, at timestamptz not null default now());
insert into public.chat_ping (id) values (1) on conflict do nothing;
alter table public.chat_ping enable row level security;
drop policy if exists chat_ping_read on public.chat_ping;
create policy chat_ping_read on public.chat_ping for select to authenticated using (true);
revoke all on public.chat_ping from anon;
grant select on public.chat_ping to authenticated;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_ping') then
    alter publication supabase_realtime add table public.chat_ping;
  end if;
end $$;
revoke all on public.chat_messages, public.chat_reports, public.chat_blocks, public.chat_mutes from anon, authenticated;

create or replace function public.inm_chat_bump() returns void
language sql security definer set search_path = public, pg_temp as $$
  update public.chat_ping set n = n + 1, at = now() where id = 1;
$$;

-- ===== filtro =====
-- Normaliza uma palavra: minúsculas, sem acento, "leet" (0→o 1→i 3→e 4→a 5→s 7→t 8→b @→a $→s), só letras.
-- Confere a forma normal e a forma com letras repetidas juntadas ("porrrraaa" → "pora"). Mesma lista do app.js (chatBad).
create or replace function public.inm_chat_bad(w text) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare a text; n1 text; n2 text;
  re constant text := '^(porra|pora|porah|poha|pohra|caralh[a-z]*|karalh[a-z]*|carai|caraio|krl|crl|merd[a-z]*|fod[a-z]*|fud[a-z]*|fdp|vtnc|tnc|pqp|vsf|vtc|kct|cacete|caceta|put(a|as|o|os|inha|inhas|aria|arias|ao|eiro|eiros|ona)|[a-z]*daputa|buc?et[a-z]*|bct|cu|cus|cuz(ao|oes|inho|uda)|arombad[a-z]*|aronbad[a-z]*|bost(a|as|inha)|xoxot[a-z]*|xota|xotas|xereca|piroc[a-z]*|punhet[a-z]*|bronh[a-z]*|siririca|boquet[a-z]*|vagabund[a-z]*|desgracad[a-z]*|escrot[a-z]*|corn(o|os|ao|uda|udo)|chifrud[a-z]*|piranha|piranhas|vadia[a-z]*|babaca[a-z]*|otari[a-z]*|imbecil[a-z]*|viad(o|os|inho|inhos|a|as)|bichona|traveco[a-z]*|sapatao|retard|retards|retarded|retardad(o|a|os|as)|mongoloid[a-z]*|[a-z]*fuck[a-z]*|fuk|fuking|fcking|shit|shits|shity|shitty|bulshit|bullshit|bitch[a-z]*|bastard[a-z]*|ashole[a-z]*|asshole[a-z]*|ass|asses|arse|dick|dicks|dickhead|cock|cocks|cocksucker|cunt[a-z]*|pusy|pussy|pussies|whore[a-z]*|slut[a-z]*|wank[a-z]*|twat[a-z]*|nigger|niggers|nigga|niggas|stfu)$';
begin
  a := translate(lower(coalesce(w, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny');
  if a !~ '[a-z]' then return false; end if;  -- só número (ex.: "455") não é palavrão
  n1 := regexp_replace(translate(a, '0134578@$', 'oieastbas'), '[^a-z]', '', 'g');
  if n1 = '' then return false; end if;
  n2 := regexp_replace(n1, '(.)\1+', '\1', 'g');
  return n1 ~ re or n2 ~ re;
end $$;

-- troca cada palavrão por *** (mantém pontuação em volta)
create or replace function public.inm_chat_clean(t text) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare out text := ''; m text[]; core text; pre text; post text;
begin
  for m in select regexp_matches(t, '([^\s,;:!?/()"]+)|([\s,;:!?/()"]+)', 'g') loop
    if m[1] is null then out := out || m[2]; continue; end if;
    pre := substring(m[1] from '^[^[:alnum:]@$]*');
    core := substring(m[1] from char_length(pre) + 1);
    post := coalesce(substring(core from '[^[:alnum:]@$]*$'), '');
    core := left(core, char_length(core) - char_length(post));
    if core <> '' and public.inm_chat_bad(core) then out := out || pre || '***' || post; else out := out || m[1]; end if;
  end loop;
  return out;
end $$;

-- links, e-mail, @perfil e telefone: recusa a mensagem (spam / dado pessoal)
create or replace function public.inm_chat_block_reason(t text) returns text
language plpgsql immutable set search_path = public, pg_temp as $$
declare a text := translate(lower(coalesce(t, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny');
begin
  if a ~ '[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}' or a ~ '(^|\s)@[a-z0-9_.]{3,}' then return 'sem_dados_pessoais'; end if;
  if a ~ '(https?://|www\.|wa\.me|t\.me|bit\.ly|is\.gd|chat\.whatsapp)' or a ~ '[a-z0-9-]\.(com|net|org|br|io|me|ly|gd|app|xyz|info|co|tk|site|online|link|gg|tv|to|biz|ru|cn|shop|store|club|top|live|vip)([^a-z]|$)' then return 'sem_links'; end if;
  if a ~ '([0-9][\s.()-]*){8,}' then return 'sem_dados_pessoais'; end if;
  return null;
end $$;

-- ===== aluno =====
create or replace function public.inm_chat_name(p public.profiles) returns text
language sql stable set search_path = public, pg_temp as $$
  select coalesce(nullif(initcap(split_part(trim(coalesce(p.first_name, '')), ' ', 1)), ''), p.apelido, 'Aluno');
$$;

create or replace function public.get_chat() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); on_ boolean; adm boolean; rows jsonb;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  select coalesce(chat_on, true) into on_ from public.app_settings where id = 1;
  adm := public.inm_is_admin();
  if coalesce(on_, true) or adm then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'uid', m.user_id, 'name', public.inm_chat_name(p), 'avatar', p.avatar_url,
        'body', m.body, 'at', m.created_at, 'me', m.user_id = uid, 'adm', coalesce(p.is_admin, false),
        'rep', exists (select 1 from public.chat_reports r where r.reporter = uid and r.msg_id = m.id)) order by m.id), '[]'::jsonb)
      into rows
      from (select * from public.chat_messages x where x.status = 'ok'
              and not exists (select 1 from public.chat_blocks b where b.blocker = uid and b.blocked = x.user_id)
            order by x.id desc limit 100) m
      left join public.profiles p on p.id = m.user_id;
  end if;
  return jsonb_build_object('on', coalesce(on_, true), 'muted', exists (select 1 from public.chat_mutes where user_id = uid),
                            'msgs', coalesce(rows, '[]'::jsonb), 'now', now());
end $$;

create or replace function public.send_chat(p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); b text; why text; last_at timestamptz; nid bigint;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if not coalesce((select chat_on from public.app_settings where id = 1), true) and not public.inm_is_admin() then raise exception 'chat_desligado'; end if;
  if exists (select 1 from public.chat_mutes where user_id = uid) then raise exception 'chat_silenciado'; end if;
  b := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(b) < 1 or char_length(b) > 300 then raise exception 'msg_invalida'; end if;
  why := public.inm_chat_block_reason(b);
  if why is not null then raise exception '%', why; end if;
  perform pg_advisory_xact_lock(hashtext('chat:' || uid::text));
  select max(created_at) into last_at from public.chat_messages where user_id = uid;
  if last_at is not null and now() - last_at < interval '3 seconds' then raise exception 'muito_rapido'; end if;
  b := public.inm_chat_clean(b);
  insert into public.chat_messages (user_id, body) values (uid, b) returning id into nid;
  perform public.inm_chat_bump();
  return jsonb_build_object('id', nid, 'body', b);
end $$;

create or replace function public.report_chat(p_id bigint) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); owner uuid; n int;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  select user_id into owner from public.chat_messages where id = p_id;
  if owner is null then raise exception 'msg_inexistente'; end if;
  if owner = uid then raise exception 'alvo_invalido'; end if;
  insert into public.chat_reports (reporter, msg_id) values (uid, p_id) on conflict do nothing;
  select count(*) into n from public.chat_reports where msg_id = p_id;
  if n >= 3 then
    update public.chat_messages set status = 'hidden' where id = p_id and status = 'ok';
    if found then perform public.inm_chat_bump(); end if;
  end if;
  return n;
end $$;

create or replace function public.block_chat_user(p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_target is null or p_target = uid or not exists (select 1 from auth.users where id = p_target) then raise exception 'alvo_invalido'; end if;
  insert into public.chat_blocks (blocker, blocked) values (uid, p_target) on conflict do nothing;
end $$;

create or replace function public.unblock_chat_user(p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  delete from public.chat_blocks where blocker = auth.uid() and blocked = p_target;
end $$;

create or replace function public.my_chat_blocks() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('uid', b.blocked, 'name', public.inm_chat_name(p), 'apelido', p.apelido, 'avatar', p.avatar_url) order by b.created_at desc)
    from public.chat_blocks b left join public.profiles p on p.id = b.blocked where b.blocker = auth.uid()), '[]'::jsonb);
end $$;

-- ===== admin =====
create or replace function public.admin_chat_list(p_mode text default 'reported') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return jsonb_build_object(
    'on', coalesce((select chat_on from public.app_settings where id = 1), true),
    'msgs', coalesce((select jsonb_agg(r order by (r->>'id')::bigint desc) from (
      select jsonb_build_object('id', m.id, 'uid', m.user_id, 'name', public.inm_chat_name(p), 'apelido', p.apelido, 'email', u.email,
        'avatar', p.avatar_url, 'body', m.body, 'at', m.created_at, 'status', m.status, 'adm', coalesce(p.is_admin, false),
        'reports', (select count(*) from public.chat_reports r where r.msg_id = m.id),
        'muted', exists (select 1 from public.chat_mutes x where x.user_id = m.user_id)) as r
      from public.chat_messages m left join public.profiles p on p.id = m.user_id left join auth.users u on u.id = m.user_id
      where coalesce(p_mode, 'reported') = 'all' or m.status <> 'ok' or exists (select 1 from public.chat_reports r where r.msg_id = m.id)
      order by m.id desc limit 200) t), '[]'::jsonb),
    'muted', coalesce((select jsonb_agg(jsonb_build_object('uid', x.user_id, 'name', public.inm_chat_name(p), 'apelido', p.apelido, 'email', u.email, 'at', x.created_at) order by x.created_at desc)
      from public.chat_mutes x left join public.profiles p on p.id = x.user_id left join auth.users u on u.id = x.user_id), '[]'::jsonb));
end $$;

create or replace function public.admin_chat_set(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_status not in ('ok', 'deleted') then raise exception 'valor_invalido'; end if;
  update public.chat_messages set status = p_status where id = p_id;
  if not found then raise exception 'msg_inexistente'; end if;
  if p_status = 'ok' then delete from public.chat_reports where msg_id = p_id; end if;  -- restaurar zera as denúncias
  perform public.inm_chat_bump();
end $$;

create or replace function public.admin_chat_mute(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_on then
    if exists (select 1 from public.profiles where id = p_user and is_admin) then raise exception 'nao_pode_silenciar_admin'; end if;
    insert into public.chat_mutes (user_id) values (p_user) on conflict do nothing;
  else
    delete from public.chat_mutes where user_id = p_user;
  end if;
  perform public.inm_chat_bump();
end $$;

create or replace function public.admin_chat_toggle(p_on boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  update public.app_settings set chat_on = coalesce(p_on, true), updated_at = now() where id = 1;
  perform public.inm_chat_bump();
end $$;

revoke execute on function public.inm_chat_bump(), public.get_chat(), public.send_chat(text), public.report_chat(bigint), public.block_chat_user(uuid),
  public.unblock_chat_user(uuid), public.my_chat_blocks(), public.admin_chat_list(text), public.admin_chat_set(bigint, text),
  public.admin_chat_mute(uuid, boolean), public.admin_chat_toggle(boolean), public.inm_chat_clean(text), public.inm_chat_bad(text),
  public.inm_chat_block_reason(text), public.inm_chat_name(public.profiles) from public, anon, authenticated;
grant execute on function public.get_chat(), public.send_chat(text), public.report_chat(bigint), public.block_chat_user(uuid),
  public.unblock_chat_user(uuid), public.my_chat_blocks(), public.admin_chat_list(text), public.admin_chat_set(bigint, text),
  public.admin_chat_mute(uuid, boolean), public.admin_chat_toggle(boolean) to authenticated;
