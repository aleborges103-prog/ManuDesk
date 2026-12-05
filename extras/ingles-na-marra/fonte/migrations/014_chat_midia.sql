-- 2.9.5: mídia no chat privado 1:1 (o usuário: áudio estilo WhatsApp, foto, vídeo e figurinhas, inclusive com som).
-- Limites aprovados pelo usuário:
--   * Áudio até 60 s (segurar pra gravar). Foto comprimida no aparelho (~1280 px, ~200 KB). Vídeo até 15 s, ≤480p, ~3 MB.
--   * Toda mídia some em 7 dias (pg_cron de hora em hora + pg_net chamando a API do Storage; a leitura também recusa > 7 dias).
--     A mensagem mostra "mídia expirada" depois. Mídia DENUNCIADA fica (só pro admin) até a denúncia ser resolvida.
--   * Foto, vídeo e figurinha feita pelo aluno chegam BORRADAS (o app borra; toca pra ver) com Denunciar.
--   * Figurinhas: pacote pronto do app (arquivos dentro do app, sem Storage, sem borrar) e "Minhas figurinhas"
--     (aluno cria: foto recortada quadrada/redonda + texto + som opcional de até 5 s; até 30 por aluno, bucket dm-stickers).
--   * Mesmas regras do 2.9.4: bloqueio, silêncio, chat desligado, 1 mensagem/3 s (mídia conta), filtro na legenda,
--     + teto diário de mídia por aluno (app_settings.dm_media_cap, padrão 50/dia, dia de Manaus) e trava global de espaço
--     (recusa mídia nova se os buckets do chat passarem de 800 MB) pra caber no plano grátis do Supabase (1 GB).
--   * Bucket PRIVADO dm-media: só os dois da conversa leem (URL assinada); admin lê só mídia de mensagem denunciada.
--     Upload só com "ficha" (dm_media_begin) que confere bloqueio/teto/tipo/tamanho antes; arquivo sem mensagem é apagado.
-- Fluxo do app: dm_media_begin → upload pro Storage (caminho que o servidor deu) → dm_send_media (confere o arquivo e grava).

-- ===== colunas novas na mensagem =====
alter table public.dm_messages drop constraint if exists dm_messages_body_check;
alter table public.dm_messages add constraint dm_messages_body_check check (char_length(body) between 0 and 300);
alter table public.dm_messages add column if not exists kind text not null default 'text';
alter table public.dm_messages drop constraint if exists dm_messages_kind_check;
alter table public.dm_messages add constraint dm_messages_kind_check check (kind in ('text', 'audio', 'image', 'video', 'sticker', 'csticker'));
alter table public.dm_messages add column if not exists media_path text;     -- dm-media/<remetente>/<ficha>.<ext>
alter table public.dm_messages add column if not exists thumb_path text;     -- capa do vídeo (jpg)
alter table public.dm_messages add column if not exists snd_path text;       -- som da figurinha do aluno
alter table public.dm_messages add column if not exists sticker text;        -- id da figurinha do pacote pronto (r01..)
alter table public.dm_messages add column if not exists meta jsonb not null default '{}'::jsonb;  -- dur, w, h, wave, shape, mime
alter table public.dm_messages add column if not exists media_state text not null default 'ok';
alter table public.dm_messages drop constraint if exists dm_messages_media_state_check;
alter table public.dm_messages add constraint dm_messages_media_state_check check (media_state in ('ok', 'expired', 'deleted'));
create index if not exists dm_messages_media_idx on public.dm_messages (media_path) where media_path is not null;
create index if not exists dm_messages_thumb_idx on public.dm_messages (thumb_path) where thumb_path is not null;
create index if not exists dm_messages_snd_idx on public.dm_messages (snd_path) where snd_path is not null;
create index if not exists dm_messages_media_age_idx on public.dm_messages (created_at) where media_path is not null and media_state = 'ok';

alter table public.app_settings add column if not exists dm_media_cap int not null default 50;

-- fichas de upload (1 por mídia; contam pro teto diário mesmo se o envio falhar)
create table if not exists public.dm_uploads (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  peer uuid not null references auth.users(id) on delete cascade,
  kind text not null, mime text not null, path text not null, thumb_path text, snd_path text, snd_mime text,
  created_at timestamptz not null default now(), used_at timestamptz);
create index if not exists dm_uploads_owner_idx on public.dm_uploads (owner, created_at desc);
alter table public.dm_uploads enable row level security;

-- Minhas figurinhas
create table if not exists public.dm_stickers (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  img_path text not null, img_mime text not null, snd_path text, snd_mime text,
  shape text not null default 'square' check (shape in ('square', 'circle')),
  ready boolean not null default false,
  created_at timestamptz not null default now());
create index if not exists dm_stickers_owner_idx on public.dm_stickers (owner, created_at desc);
alter table public.dm_stickers enable row level security;
revoke all on public.dm_uploads, public.dm_stickers from anon, authenticated;

-- ===== buckets privados =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dm-media', 'dm-media', false, 3500000,
        array['image/jpeg', 'image/webp', 'image/png', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dm-stickers', 'dm-stickers', false, 300000,
        array['image/jpeg', 'image/webp', 'image/png', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- limites por tipo (bytes)
create or replace function public.inm_dm_max(p_kind text) returns int
language sql immutable set search_path = public, pg_temp as $$
  select case p_kind when 'audio' then 1100000 when 'image' then 420000 when 'video' then 3300000 when 'csticker' then 250000
                     when 'thumb' then 80000 when 'snd' then 160000 else 0 end;
$$;
create or replace function public.inm_dm_ext(p_mime text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case split_part(lower(coalesce(p_mime, '')), ';', 1)
    when 'image/jpeg' then 'jpg' when 'image/webp' then 'webp' when 'image/png' then 'png'
    when 'audio/webm' then 'webm' when 'audio/mp4' then 'm4a' when 'audio/ogg' then 'ogg' when 'audio/mpeg' then 'mp3' when 'audio/aac' then 'aac'
    when 'video/mp4' then 'mp4' when 'video/webm' then 'webm' when 'video/quicktime' then 'mov' else null end;
$$;
create or replace function public.inm_dm_bucket_bytes() returns bigint
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id in ('dm-media', 'dm-stickers');
$$;
create or replace function public.inm_dm_obj_size(p_bucket text, p_name text) returns bigint
language sql stable security definer set search_path = public, pg_temp as $$
  select (metadata->>'size')::bigint from storage.objects where bucket_id = p_bucket and name = p_name;
$$;
create or replace function public.inm_dm_day_start() returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select (date_trunc('day', now() at time zone 'America/Manaus')) at time zone 'America/Manaus';
$$;

-- ===== Storage: quem sobe e quem lê =====
-- upload em dm-media: só no caminho de uma ficha tua, aberta há menos de 15 min e ainda não usada
create or replace function public.inm_dm_upload_ok(p_name text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and exists (select 1 from public.dm_uploads u
    where u.owner = auth.uid() and u.used_at is null and u.created_at > now() - interval '15 minutes'
      and p_name in (u.path, u.thumb_path, u.snd_path));
$$;
-- leitura em dm-media: quem mandou (pasta dele) ou quem recebeu (mensagem ok, mídia ok, < 7 dias, sem bloqueio);
-- admin só quando a mensagem tem denúncia
create or replace function public.inm_dm_read_ok(p_name text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  if split_part(p_name, '/', 1) = uid::text then return true; end if;
  if exists (select 1 from public.dm_messages m
             where p_name in (m.media_path, m.thumb_path, m.snd_path) and m.recipient = uid and m.status = 'ok' and m.media_state = 'ok'
               and m.created_at > now() - interval '7 days' and not public.inm_dm_blocked(m.sender, m.recipient)) then return true; end if;
  if public.inm_is_admin() and exists (select 1 from public.dm_messages m join public.dm_reports r on r.msg_id = m.id
             where p_name in (m.media_path, m.thumb_path, m.snd_path) and m.media_state <> 'deleted') then return true; end if;
  return false;
end $$;
-- figurinhas do aluno: só na própria pasta, só com uma figurinha pendente dele
create or replace function public.inm_dm_stk_upload_ok(p_name text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null and exists (select 1 from public.dm_stickers s
    where s.owner = auth.uid() and not s.ready and s.created_at > now() - interval '15 minutes' and p_name in (s.img_path, s.snd_path));
$$;
revoke execute on function public.inm_dm_upload_ok(text), public.inm_dm_read_ok(text), public.inm_dm_stk_upload_ok(text),
  public.inm_dm_bucket_bytes(), public.inm_dm_obj_size(text, text) from public, anon;
grant execute on function public.inm_dm_upload_ok(text), public.inm_dm_read_ok(text), public.inm_dm_stk_upload_ok(text) to authenticated;

drop policy if exists dm_media_insert on storage.objects;
create policy dm_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'dm-media' and public.inm_dm_upload_ok(name));
drop policy if exists dm_media_read on storage.objects;
create policy dm_media_read on storage.objects for select to authenticated
  using (bucket_id = 'dm-media' and public.inm_dm_read_ok(name));
drop policy if exists dm_media_delete_own on storage.objects;
create policy dm_media_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'dm-media' and split_part(name, '/', 1) = auth.uid()::text);
drop policy if exists dm_stk_insert on storage.objects;
create policy dm_stk_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'dm-stickers' and public.inm_dm_stk_upload_ok(name));
drop policy if exists dm_stk_read on storage.objects;
create policy dm_stk_read on storage.objects for select to authenticated
  using (bucket_id = 'dm-stickers' and split_part(name, '/', 1) = auth.uid()::text);
drop policy if exists dm_stk_delete on storage.objects;
create policy dm_stk_delete on storage.objects for delete to authenticated
  using (bucket_id = 'dm-stickers' and split_part(name, '/', 1) = auth.uid()::text);

-- ===== mensagem → json (aluno) =====
create or replace function public.inm_dm_label(p_kind text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case p_kind when 'audio' then '🎤 Áudio' when 'image' then '📷 Foto' when 'video' then '🎬 Vídeo'
                     when 'sticker' then '🤖 Figurinha' when 'csticker' then '⭐ Figurinha' else '' end;
$$;
create or replace function public.inm_dm_msg(m public.dm_messages, uid uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', m.id, 'me', m.sender = uid, 'at', m.created_at, 'seen', m.sender = uid and m.read_at is not null,
    'kind', m.kind, 'cap', m.body,
    -- apps 2.9.4 só leem "body": mídia aparece como "🎤 Áudio (atualize o app)"
    'body', case when m.kind = 'text' then m.body when m.body <> '' then public.inm_dm_label(m.kind) || ': ' || m.body
                 else public.inm_dm_label(m.kind) || ' (atualize o app pra ver)' end)
  || case when m.kind = 'text' then '{}'::jsonb else jsonb_build_object(
       'st', case when m.media_state <> 'ok' or (m.kind <> 'sticker' and m.created_at <= now() - interval '7 days') then 'expired' else 'ok' end,
       'p', m.media_path, 't', m.thumb_path, 's', m.snd_path, 'stk', m.sticker, 'meta', m.meta) end;
$$;

-- ===== aluno: conversa (troca a do 013 pra mandar os campos de mídia) =====
create or replace function public.dm_get(p_peer uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); on_ boolean; rows jsonb; blk boolean; why text; cap int; used int;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_peer is null or p_peer = uid or not exists (select 1 from public.profiles where id = p_peer) then raise exception 'alvo_invalido'; end if;
  select coalesce(chat_on, true), coalesce(dm_media_cap, 50) into on_, cap from public.app_settings where id = 1;
  blk := exists (select 1 from public.chat_blocks where blocker = uid and blocked = p_peer);
  why := public.inm_dm_why_not(uid, p_peer);
  if (coalesce(on_, true) or public.inm_is_admin()) and not public.inm_dm_blocked(uid, p_peer) then
    select coalesce(jsonb_agg(public.inm_dm_msg(x, uid) order by x.id), '[]'::jsonb) into rows
      from (select k.id from public.dm_messages k where k.lo = least(uid, p_peer) and k.hi = greatest(uid, p_peer) and k.status = 'ok'
            order by k.id desc limit 100) z join public.dm_messages x on x.id = z.id;
    update public.dm_messages set read_at = now() where recipient = uid and sender = p_peer and read_at is null;
    if found then perform public.inm_dm_bump(p_peer); end if;
  end if;
  select count(*) into used from public.dm_uploads where owner = uid and created_at >= public.inm_dm_day_start();
  return jsonb_build_object('on', coalesce(on_, true), 'muted', exists (select 1 from public.chat_mutes where user_id = uid),
    'blocked', blk, 'can', why is null, 'why', why, 'peer', public.inm_dm_user(p_peer), 'msgs', coalesce(rows, '[]'::jsonb), 'now', now(),
    'media', jsonb_build_object('cap', coalesce(cap, 50), 'used', used, 'adm', public.inm_is_admin()));
end $$;

-- lista de conversas: a última mensagem de mídia aparece como "🎤 Áudio" etc.
create or replace function public.dm_home() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); on_ boolean; conv jsonb; tot int;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  select coalesce(chat_on, true) into on_ from public.app_settings where id = 1;
  select coalesce(jsonb_agg(public.inm_dm_user(k.peer) || jsonb_build_object(
      'last', (select jsonb_build_object('body', case when m.kind = 'text' then m.body when m.body <> '' then public.inm_dm_label(m.kind) || ' · ' || m.body else public.inm_dm_label(m.kind) end,
                 'kind', m.kind, 'at', m.created_at, 'me', m.sender = uid) from public.dm_messages m where m.id = k.last_id),
      'unread', (select count(*) from public.dm_messages m where m.recipient = uid and m.sender = k.peer and m.read_at is null and m.status = 'ok'))
      order by k.last_id desc), '[]'::jsonb) into conv
  from (select case when m.lo = uid then m.hi else m.lo end as peer, max(m.id) as last_id
        from public.dm_messages m where (m.lo = uid or m.hi = uid) and m.status = 'ok' group by 1) k
  where not public.inm_dm_blocked(uid, k.peer) and exists (select 1 from public.profiles p where p.id = k.peer);
  select count(*) into tot from public.dm_messages m where m.recipient = uid and m.read_at is null and m.status = 'ok' and not public.inm_dm_blocked(uid, m.sender);
  return jsonb_build_object('on', coalesce(on_, true), 'muted', exists (select 1 from public.chat_mutes where user_id = uid),
    'open', coalesce((select open from public.dm_prefs where user_id = uid), true), 'convs', conv, 'unread', tot, 'now', now());
end $$;

-- regras comuns de envio (texto e mídia): chat ligado, silêncio, bloqueio/preferência, 3 s, 20 conversas novas/dia
create or replace function public.inm_dm_can_send(uid uuid, p_peer uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare why text; last_at timestamptz; nnew int;
begin
  if not coalesce((select chat_on from public.app_settings where id = 1), true) and not public.inm_is_admin() then raise exception 'chat_desligado'; end if;
  if exists (select 1 from public.chat_mutes where user_id = uid) then raise exception 'chat_silenciado'; end if;
  why := public.inm_dm_why_not(uid, p_peer);
  if why is not null then raise exception '%', why; end if;
  perform pg_advisory_xact_lock(hashtext('dm:' || uid::text));
  select max(created_at) into last_at from public.dm_messages where sender = uid;
  if last_at is not null and now() - last_at < interval '3 seconds' then raise exception 'muito_rapido'; end if;
  if not exists (select 1 from public.dm_messages where lo = least(uid, p_peer) and hi = greatest(uid, p_peer)) and not public.inm_is_admin() then
    select count(*) into nnew from (select lo, hi from public.dm_messages where sender = uid group by lo, hi
                                    having min(created_at) > now() - interval '1 day') z;
    if nnew >= 20 then raise exception 'muitas_conversas'; end if;
  end if;
end $$;

-- grava e mantém só as últimas 100 da conversa (denunciadas ficam pro admin; arquivo de mídia que sobrar o sweep apaga)
create or replace function public.inm_dm_insert(uid uuid, p_peer uuid, p_kind text, p_body text, p_media text, p_thumb text, p_snd text, p_stk text, p_meta jsonb)
returns bigint language plpgsql security definer set search_path = public, pg_temp as $$
declare nid bigint; l uuid := least(uid, p_peer); h uuid := greatest(uid, p_peer);
begin
  insert into public.dm_messages (sender, recipient, lo, hi, body, kind, media_path, thumb_path, snd_path, sticker, meta)
  values (uid, p_peer, l, h, coalesce(p_body, ''), p_kind, p_media, p_thumb, p_snd, p_stk, coalesce(p_meta, '{}'::jsonb)) returning id into nid;
  delete from public.dm_messages d where d.lo = l and d.hi = h
    and d.id < (select min(id) from (select id from public.dm_messages where lo = l and hi = h order by id desc limit 100) k)
    and not exists (select 1 from public.dm_reports r where r.msg_id = d.id);
  perform public.inm_dm_bump(p_peer); perform public.inm_dm_bump(uid);
  return nid;
end $$;

-- texto (mesma assinatura e regras do 013)
create or replace function public.dm_send(p_peer uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); b text; why text; nid bigint;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  b := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  if char_length(b) < 1 or char_length(b) > 300 then raise exception 'msg_invalida'; end if;
  why := public.inm_chat_block_reason(b);
  if why is not null then raise exception '%', why; end if;
  perform public.inm_dm_can_send(uid, p_peer);
  b := public.inm_chat_clean(b);
  nid := public.inm_dm_insert(uid, p_peer, 'text', b, null, null, null, null, null);
  return jsonb_build_object('id', nid, 'body', b);
end $$;

-- figurinha do pacote pronto (arquivo está dentro do app: não usa Storage nem conta no teto de mídia)
create or replace function public.dm_send_sticker(p_peer uuid, p_sticker text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); nid bigint;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if coalesce(p_sticker, '') !~ '^r[0-9]{2}$' then raise exception 'msg_invalida'; end if;
  perform public.inm_dm_can_send(uid, p_peer);
  nid := public.inm_dm_insert(uid, p_peer, 'sticker', '', null, null, null, p_sticker, '{}'::jsonb);
  return jsonb_build_object('id', nid);
end $$;

-- 1) ficha de upload: confere tudo ANTES de subir o arquivo e conta no teto diário
create or replace function public.dm_media_begin(p_peer uuid, p_kind text, p_mime text, p_size int,
  p_thumb boolean default false, p_snd_mime text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); why text; cap int; used int; ext text; sext text; tid uuid := gen_random_uuid(); base text; r public.dm_uploads; m text;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_kind not in ('audio', 'image', 'video', 'csticker') then raise exception 'midia_invalida'; end if;
  m := split_part(lower(coalesce(p_mime, '')), ';', 1);
  ext := public.inm_dm_ext(m);
  if ext is null or (p_kind = 'audio' and m not like 'audio/%') or (p_kind = 'video' and m not like 'video/%')
     or (p_kind in ('image', 'csticker') and m not like 'image/%') then raise exception 'midia_invalida'; end if;
  if coalesce(p_size, 0) < 1 or p_size > public.inm_dm_max(p_kind) then raise exception 'midia_grande'; end if;
  if p_snd_mime is not null then
    if p_kind <> 'csticker' or split_part(lower(p_snd_mime), ';', 1) not like 'audio/%' then raise exception 'midia_invalida'; end if;
    sext := public.inm_dm_ext(p_snd_mime); if sext is null then raise exception 'midia_invalida'; end if;
  end if;
  if not coalesce((select chat_on from public.app_settings where id = 1), true) and not public.inm_is_admin() then raise exception 'chat_desligado'; end if;
  if exists (select 1 from public.chat_mutes where user_id = uid) then raise exception 'chat_silenciado'; end if;
  why := public.inm_dm_why_not(uid, p_peer);
  if why is not null then raise exception '%', why; end if;
  perform pg_advisory_xact_lock(hashtext('dmup:' || uid::text));
  if not public.inm_is_admin() then
    select coalesce(dm_media_cap, 50) into cap from public.app_settings where id = 1;
    select count(*) into used from public.dm_uploads where owner = uid and created_at >= public.inm_dm_day_start();
    if used >= coalesce(cap, 50) then raise exception 'teto_midia'; end if;
    if exists (select 1 from public.dm_uploads where owner = uid and created_at > now() - interval '2 seconds') then raise exception 'muito_rapido'; end if;
  end if;
  if public.inm_dm_bucket_bytes() > 800000000 then raise exception 'espaco_cheio'; end if;
  base := uid::text || '/' || tid::text;
  insert into public.dm_uploads (id, owner, peer, kind, mime, path, thumb_path, snd_path, snd_mime)
  values (tid, uid, p_peer, p_kind, m, base || '.' || ext, case when p_kind = 'video' and p_thumb then base || '.t.jpg' end,
          case when sext is not null then base || '.s.' || sext end, split_part(lower(p_snd_mime), ';', 1))
  returning * into r;
  return jsonb_build_object('ticket', r.id, 'path', r.path, 'thumb', r.thumb_path, 'snd', r.snd_path, 'mime', r.mime, 'snd_mime', r.snd_mime,
    'used', coalesce(used, 0) + 1, 'cap', cap);
end $$;

-- 2) depois do upload: confere o arquivo no Storage e grava a mensagem
create or replace function public.dm_send_media(p_ticket uuid, p_caption text default '', p_meta jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); u public.dm_uploads; b text := ''; why text; sz bigint; nid bigint; mt jsonb := '{}'::jsonb; d numeric; wv jsonb;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  select * into u from public.dm_uploads where id = p_ticket and owner = uid for update;
  if not found or u.used_at is not null or u.created_at < now() - interval '20 minutes' then raise exception 'ficha_invalida'; end if;
  -- legenda (só foto/vídeo): mesmo filtro do texto
  if u.kind in ('image', 'video') then
    b := btrim(regexp_replace(coalesce(p_caption, ''), '\s+', ' ', 'g'));
    if char_length(b) > 300 then raise exception 'msg_invalida'; end if;
    if b <> '' then why := public.inm_chat_block_reason(b); if why is not null then raise exception '%', why; end if; b := public.inm_chat_clean(b); end if;
  end if;
  -- arquivo subiu mesmo, e no tamanho certo?
  sz := public.inm_dm_obj_size('dm-media', u.path);
  if sz is null then raise exception 'upload_falhou'; end if;
  if sz > public.inm_dm_max(u.kind) then raise exception 'midia_grande'; end if;
  if u.thumb_path is not null and coalesce(public.inm_dm_obj_size('dm-media', u.thumb_path), 0) > public.inm_dm_max('thumb') then raise exception 'midia_grande'; end if;
  if u.snd_path is not null then
    if public.inm_dm_obj_size('dm-media', u.snd_path) is null then raise exception 'upload_falhou'; end if;
    if public.inm_dm_obj_size('dm-media', u.snd_path) > public.inm_dm_max('snd') then raise exception 'midia_grande'; end if;
  end if;
  -- meta: só chaves conhecidas, valores limitados
  p_meta := case when jsonb_typeof(p_meta) = 'object' then p_meta else '{}'::jsonb end;
  if jsonb_typeof(p_meta->'dur') = 'number' then
    d := (p_meta->>'dur')::numeric;
    if u.kind = 'audio' and d > 62 then raise exception 'midia_longa'; end if;
    if u.kind = 'video' and d > 16.5 then raise exception 'midia_longa'; end if;
    if u.kind = 'csticker' and d > 6 then raise exception 'midia_longa'; end if;
    mt := mt || jsonb_build_object('dur', round(greatest(d, 0), 1));
  end if;
  if jsonb_typeof(p_meta->'w') = 'number' then mt := mt || jsonb_build_object('w', least(greatest((p_meta->>'w')::int, 1), 4096)); end if;
  if jsonb_typeof(p_meta->'h') = 'number' then mt := mt || jsonb_build_object('h', least(greatest((p_meta->>'h')::int, 1), 4096)); end if;
  if p_meta->>'shape' in ('square', 'circle') then mt := mt || jsonb_build_object('shape', p_meta->>'shape'); end if;
  if jsonb_typeof(p_meta->'wave') = 'array' and jsonb_array_length(p_meta->'wave') <= 64 then
    select coalesce(jsonb_agg(least(greatest(coalesce((x #>> '{}')::numeric, 0)::int, 0), 9)), '[]'::jsonb) into wv
      from jsonb_array_elements(p_meta->'wave') x where jsonb_typeof(x) = 'number';
    mt := mt || jsonb_build_object('wave', wv);
  end if;
  mt := mt || jsonb_build_object('mime', u.mime) || case when u.snd_mime is not null then jsonb_build_object('smime', u.snd_mime) else '{}'::jsonb end;
  perform public.inm_dm_can_send(uid, u.peer);
  nid := public.inm_dm_insert(uid, u.peer, u.kind, b, u.path, u.thumb_path, u.snd_path, null, mt);
  update public.dm_uploads set used_at = now() where id = u.id;
  return jsonb_build_object('id', nid, 'body', b);
end $$;

-- ===== Minhas figurinhas =====
create or replace function public.my_stickers() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'img', s.img_path, 'imime', s.img_mime, 'snd', s.snd_path, 'smime', s.snd_mime, 'shape', s.shape, 'at', s.created_at)
    order by s.created_at desc) from public.dm_stickers s where s.owner = auth.uid() and s.ready), '[]'::jsonb);
end $$;
create or replace function public.sticker_begin(p_mime text, p_size int, p_shape text, p_snd_mime text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); id_ uuid := gen_random_uuid(); m text := split_part(lower(coalesce(p_mime, '')), ';', 1); ext text; sext text; base text;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  ext := public.inm_dm_ext(m);
  if ext is null or m not like 'image/%' then raise exception 'midia_invalida'; end if;
  if coalesce(p_size, 0) < 1 or p_size > public.inm_dm_max('csticker') then raise exception 'midia_grande'; end if;
  if p_snd_mime is not null then sext := public.inm_dm_ext(p_snd_mime); if sext is null or split_part(lower(p_snd_mime), ';', 1) not like 'audio/%' then raise exception 'midia_invalida'; end if; end if;
  if exists (select 1 from public.chat_mutes where user_id = uid) then raise exception 'chat_silenciado'; end if;
  perform pg_advisory_xact_lock(hashtext('dmstk:' || uid::text));
  delete from public.dm_stickers where owner = uid and not ready and created_at < now() - interval '15 minutes';
  if (select count(*) from public.dm_stickers where owner = uid) >= 30 then raise exception 'figurinhas_cheio'; end if;
  if (select count(*) from public.dm_stickers where owner = uid and created_at >= public.inm_dm_day_start()) >= 20 and not public.inm_is_admin() then raise exception 'teto_figurinhas'; end if;
  if public.inm_dm_bucket_bytes() > 800000000 then raise exception 'espaco_cheio'; end if;
  base := uid::text || '/' || id_::text;
  insert into public.dm_stickers (id, owner, img_path, img_mime, snd_path, snd_mime, shape)
  values (id_, uid, base || '.' || ext, m, case when sext is not null then base || '.s.' || sext end, split_part(lower(p_snd_mime), ';', 1),
          case when p_shape = 'circle' then 'circle' else 'square' end);
  return jsonb_build_object('id', id_, 'img', base || '.' || ext, 'snd', case when sext is not null then base || '.s.' || sext end);
end $$;
create or replace function public.sticker_commit(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.dm_stickers;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  select * into s from public.dm_stickers where id = p_id and owner = auth.uid() for update;
  if not found then raise exception 'alvo_invalido'; end if;
  if coalesce(public.inm_dm_obj_size('dm-stickers', s.img_path), 0) < 1 then raise exception 'upload_falhou'; end if;
  if public.inm_dm_obj_size('dm-stickers', s.img_path) > public.inm_dm_max('csticker') then raise exception 'midia_grande'; end if;
  if s.snd_path is not null and (public.inm_dm_obj_size('dm-stickers', s.snd_path) is null or public.inm_dm_obj_size('dm-stickers', s.snd_path) > public.inm_dm_max('snd')) then
    raise exception 'upload_falhou'; end if;
  update public.dm_stickers set ready = true where id = p_id;
  return jsonb_build_object('id', s.id, 'img', s.img_path, 'imime', s.img_mime, 'snd', s.snd_path, 'smime', s.snd_mime, 'shape', s.shape);
end $$;
create or replace function public.sticker_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  delete from public.dm_stickers where id = p_id and owner = auth.uid();   -- o arquivo o sweep apaga (ou o app, pela API)
end $$;

-- ===== admin =====
create or replace function public.admin_dm_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return jsonb_build_object(
    'on', coalesce((select chat_on from public.app_settings where id = 1), true),
    'cap', coalesce((select dm_media_cap from public.app_settings where id = 1), 50),
    'bytes', public.inm_dm_bucket_bytes(),
    'msgs', coalesce((select jsonb_agg(t.j order by t.id desc) from (
      select m.id, jsonb_build_object('id', m.id, 'body', m.body, 'at', m.created_at, 'status', m.status,
        'kind', m.kind, 'p', m.media_path, 't', m.thumb_path, 's', m.snd_path, 'stk', m.sticker, 'meta', m.meta, 'mst', m.media_state,
        'from', public.inm_dm_user(m.sender) || jsonb_build_object('email', (select email from auth.users where id = m.sender),
                  'muted', exists (select 1 from public.chat_mutes x where x.user_id = m.sender)),
        'to', public.inm_dm_user(m.recipient),
        'reports', (select count(*) from public.dm_reports r where r.msg_id = m.id),
        'cleared', not exists (select 1 from public.dm_reports r where r.msg_id = m.id and not r.cleared),
        'ctx', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'mine', c.sender = m.sender,
                    'body', case when c.status = 'deleted' then '(apagada)' when c.kind <> 'text' then public.inm_dm_label(c.kind) || case when c.body <> '' then ' · ' || c.body else '' end else c.body end,
                    'at', c.created_at, 'cur', c.id = m.id) order by c.id), '[]'::jsonb)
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
                    'body', case when c.status = 'deleted' then '(apagada)' when c.kind <> 'text' then public.inm_dm_label(c.kind) || case when c.body <> '' then ' · ' || c.body else '' end else c.body end,
                    'at', c.created_at) order by c.id), '[]'::jsonb)
                from (select * from public.dm_messages c1 where c1.lo = least(r.reporter, r.target) and c1.hi = greatest(r.reporter, r.target)
                      order by c1.id desc limit 5) c)) as j
      from public.dm_user_reports r order by r.cleared, r.created_at desc limit 100) t), '[]'::jsonb),
    'muted', coalesce((select jsonb_agg(jsonb_build_object('uid', x.user_id, 'name', public.inm_chat_name(p), 'apelido', p.apelido, 'email', u.email, 'at', x.created_at) order by x.created_at desc)
      from public.chat_mutes x left join public.profiles p on p.id = x.user_id left join auth.users u on u.id = x.user_id), '[]'::jsonb));
end $$;

-- Apagar: some pros alunos e a mídia vai embora (o sweep apaga o arquivo). Restaurar: volta e a denúncia deixa de contar.
create or replace function public.admin_dm_set(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare m public.dm_messages;
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_status not in ('ok', 'deleted') then raise exception 'valor_invalido'; end if;
  select * into m from public.dm_messages where id = p_id;
  if not found or not exists (select 1 from public.dm_reports r where r.msg_id = p_id) then raise exception 'msg_inexistente'; end if;
  update public.dm_messages set status = p_status,
    media_state = case when p_status = 'deleted' and media_path is not null then 'deleted' else media_state end where id = p_id;
  if p_status = 'ok' then update public.dm_reports set cleared = true where msg_id = p_id; end if;
  perform public.inm_dm_bump(m.sender); perform public.inm_dm_bump(m.recipient);
end $$;
-- Resolver (mensagem): a denúncia deixa de contar e a mídia volta pra regra dos 7 dias; a mensagem continua fora do ar
create or replace function public.admin_dm_resolve_msg(p_id bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  update public.dm_reports set cleared = true where msg_id = p_id;
  if not found then raise exception 'msg_inexistente'; end if;
end $$;
create or replace function public.admin_dm_media_cap(p_cap int) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_cap is null or p_cap < 0 or p_cap > 500 then raise exception 'valor_invalido'; end if;
  update public.app_settings set dm_media_cap = p_cap, updated_at = now() where id = 1;
  return p_cap;
end $$;

-- ===== limpeza: 7 dias, órfãos, fichas velhas =====
-- Roda no pg_cron de hora em hora; também é chamada (no máximo 1x a cada 10 min) quando alguém abre o chat.
-- Arquivo some do Storage pela API (pg_net + service_role guardada no Vault do projeto), nunca apagando a linha direto.
create table if not exists public.dm_sweep_log (id int primary key default 1, at timestamptz, expired int, files int, check (id = 1));
alter table public.dm_sweep_log enable row level security;
revoke all on public.dm_sweep_log from anon, authenticated;

create or replace function public.inm_dm_sweep() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare n_exp int; n_files int := 0; key text; base text := 'https://eieuwzacnpjddmcgstzz.supabase.co'; paths text[]; spaths text[];
begin
  -- 1) passou de 7 dias e não tem denúncia aberta → expirada
  update public.dm_messages m set media_state = 'expired'
   where m.media_path is not null and m.media_state = 'ok' and m.created_at < now() - interval '7 days'
     and not exists (select 1 from public.dm_reports r where r.msg_id = m.id and not r.cleared);
  get diagnostics n_exp = row_count;
  -- 2) fichas velhas (> 2 dias; o teto diário só olha o dia de hoje)
  delete from public.dm_uploads where created_at < now() - interval '2 days';
  delete from public.dm_stickers where not ready and created_at < now() - interval '1 hour';
  -- 3) arquivos sem mensagem viva (expirada, apagada, cortada das 100, conta excluída, ficha não usada)
  select array_agg(o.name) into paths from (
    select o.name from storage.objects o
     where o.bucket_id = 'dm-media' and o.created_at < now() - interval '30 minutes'
       and not exists (select 1 from public.dm_messages m where o.name in (m.media_path, m.thumb_path, m.snd_path) and m.media_state = 'ok')
       and not exists (select 1 from public.dm_uploads u where o.name in (u.path, u.thumb_path, u.snd_path) and u.used_at is null and u.created_at > now() - interval '30 minutes')
     limit 300) o;
  select array_agg(o.name) into spaths from (
    select o.name from storage.objects o
     where o.bucket_id = 'dm-stickers' and o.created_at < now() - interval '30 minutes'
       and not exists (select 1 from public.dm_stickers s where o.name in (s.img_path, s.snd_path))
     limit 300) o;
  select decrypted_secret into key from vault.decrypted_secrets where name = 'inm_service_key';
  if key is not null and coalesce(array_length(paths, 1), 0) > 0 then
    perform net.http_delete(url := base || '/storage/v1/object/dm-media', body := jsonb_build_object('prefixes', to_jsonb(paths)),
      headers := jsonb_build_object('Authorization', 'Bearer ' || key, 'apikey', key, 'Content-Type', 'application/json'), timeout_milliseconds := 20000);
    n_files := n_files + array_length(paths, 1);
  end if;
  if key is not null and coalesce(array_length(spaths, 1), 0) > 0 then
    perform net.http_delete(url := base || '/storage/v1/object/dm-stickers', body := jsonb_build_object('prefixes', to_jsonb(spaths)),
      headers := jsonb_build_object('Authorization', 'Bearer ' || key, 'apikey', key, 'Content-Type', 'application/json'), timeout_milliseconds := 20000);
    n_files := n_files + array_length(spaths, 1);
  end if;
  insert into public.dm_sweep_log (id, at, expired, files) values (1, now(), n_exp, n_files)
    on conflict (id) do update set at = now(), expired = excluded.expired, files = excluded.files;
  return jsonb_build_object('expired', n_exp, 'files', n_files, 'key', key is not null);
end $$;

-- gatilho "no uso": o app chama ao abrir o chat; só varre se a última varredura tem mais de 10 min
create or replace function public.dm_sweep_now() returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  if exists (select 1 from public.dm_sweep_log where at > now() - interval '10 minutes') then return false; end if;
  perform public.inm_dm_sweep();
  return true;
end $$;

do $$ begin
  if exists (select 1 from cron.job where jobname = 'inm_dm_sweep') then perform cron.unschedule('inm_dm_sweep'); end if;
  perform cron.schedule('inm_dm_sweep', '17 * * * *', 'select public.inm_dm_sweep()');
end $$;

-- ===== permissões =====
revoke execute on function public.inm_dm_max(text), public.inm_dm_ext(text), public.inm_dm_day_start(), public.inm_dm_label(text),
  public.inm_dm_msg(public.dm_messages, uuid), public.inm_dm_can_send(uuid, uuid),
  public.inm_dm_insert(uuid, uuid, text, text, text, text, text, text, jsonb), public.inm_dm_sweep(),
  public.dm_get(uuid), public.dm_home(), public.dm_send(uuid, text), public.dm_send_sticker(uuid, text),
  public.dm_media_begin(uuid, text, text, int, boolean, text), public.dm_send_media(uuid, text, jsonb),
  public.my_stickers(), public.sticker_begin(text, int, text, text), public.sticker_commit(uuid), public.sticker_delete(uuid),
  public.admin_dm_list(), public.admin_dm_set(bigint, text), public.admin_dm_resolve_msg(bigint), public.admin_dm_media_cap(int), public.dm_sweep_now()
  from public, anon, authenticated;
grant execute on function public.dm_get(uuid), public.dm_home(), public.dm_send(uuid, text), public.dm_send_sticker(uuid, text),
  public.dm_media_begin(uuid, text, text, int, boolean, text), public.dm_send_media(uuid, text, jsonb),
  public.my_stickers(), public.sticker_begin(text, int, text, text), public.sticker_commit(uuid), public.sticker_delete(uuid),
  public.admin_dm_list(), public.admin_dm_set(bigint, text), public.admin_dm_resolve_msg(bigint), public.admin_dm_media_cap(int), public.dm_sweep_now()
  to authenticated;
