-- 2.7: curso (idioma) escolhido pelo aluno. O app grava sozinho (grant de update só nessa coluna);
-- o progresso de cada idioma fica em profiles.progress.by[idioma] (inglês continua em progress.done).
alter table public.profiles add column if not exists course text not null default 'en';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_course_chk') then
    alter table public.profiles add constraint profiles_course_chk check (course in ('en', 'es', 'fr', 'ru', 'ja', 'zh'));
  end if;
end $$;
grant update (course) on public.profiles to authenticated;

create or replace function public.admin_list_users(q text default '') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
    select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'email', u.email, 'league', p.league,
      'xp_total', p.xp_total, 'created_at', p.created_at, 'is_admin', p.is_admin, 'pontos', p.pontos, 'course', p.course,
      'lives', l.lives, 'refill_at', l.refill_at, 'ads_total', coalesce(l.ads_total, 0)) || public.inm_sub_of(p.id) as r
    from public.profiles p join auth.users u on u.id = p.id left join public.user_lives l on l.user_id = p.id
    where coalesce(q, '') = '' or p.apelido ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.first_name ilike '%' || q || '%'
    limit 500) t), '[]'::jsonb);
end $$;
revoke execute on function public.admin_list_users(text) from public, anon;
grant execute on function public.admin_list_users(text) to authenticated;

-- ===== 2.7: foto de perfil (Storage público 'avatars', arquivo <uid>.jpg) + denúncia =====
alter table public.profiles add column if not exists avatar_url text;
grant select (avatar_url, course) on public.profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 204800, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 204800, allowed_mime_types = array['image/jpeg', 'image/webp'];

drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects for select to authenticated using (bucket_id = 'avatars');
drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg');
drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg')
  with check (bucket_id = 'avatars' and name = auth.uid()::text || '.jpg');
drop policy if exists avatars_delete_own_or_admin on storage.objects;
create policy avatars_delete_own_or_admin on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (name = auth.uid()::text || '.jpg' or public.inm_is_admin()));

create table if not exists public.avatar_reports (
  reporter uuid not null references auth.users(id) on delete cascade,
  target uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (reporter, target));
alter table public.avatar_reports enable row level security;  -- sem policy: só via funções

-- grava/remove a própria foto (URL tem que ser a do próprio arquivo no bucket)
create or replace function public.set_avatar(p_url text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_url is not null and p_url !~ ('^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/avatars/' || uid::text || '\.jpg(\?v=[0-9]+)?$') then
    raise exception 'url_invalida';
  end if;
  update public.profiles set avatar_url = p_url where id = uid;
  if p_url is not null then delete from public.avatar_reports where target = uid; end if;
  return p_url;
end $$;

-- aluno denuncia a foto de outro aluno (1 por par). Com 3 denúncias diferentes a foto sai do ar até o admin olhar.
create or replace function public.report_avatar(p_target uuid) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if p_target is null or p_target = uid then raise exception 'alvo_invalido'; end if;
  insert into public.avatar_reports (reporter, target) values (uid, p_target) on conflict do nothing;
  select count(*) into n from public.avatar_reports where target = p_target;
  if n >= 3 then update public.profiles set avatar_url = null where id = p_target; end if;
  return n;
end $$;

create or replace function public.admin_remove_avatar(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  update public.profiles set avatar_url = null where id = p_user;
  delete from public.avatar_reports where target = p_user;
end $$;

create or replace function public.admin_list_users(q text default '') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
    select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'email', u.email, 'league', p.league,
      'xp_total', p.xp_total, 'created_at', p.created_at, 'is_admin', p.is_admin, 'pontos', p.pontos, 'course', p.course,
      'avatar_url', p.avatar_url, 'reports', (select count(*) from public.avatar_reports ar where ar.target = p.id),
      'lives', l.lives, 'refill_at', l.refill_at, 'ads_total', coalesce(l.ads_total, 0)) || public.inm_sub_of(p.id) as r
    from public.profiles p join auth.users u on u.id = p.id left join public.user_lives l on l.user_id = p.id
    where coalesce(q, '') = '' or p.apelido ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.first_name ilike '%' || q || '%'
    limit 500) t), '[]'::jsonb);
end $$;

-- liga: devolve a foto e o id (pra denunciar) de cada aluno real
create or replace function public.get_league() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); wk date := public.inm_week_start(now()); gid bigint; lg smallint; rows jsonb;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  perform public.ensure_rollover();
  select league into lg from public.profiles where id = uid;
  select m.group_id, g.league into gid, lg from public.league_members m join public.league_groups g on g.id = m.group_id
    where m.user_id = uid and m.week_start = wk;
  if gid is not null then
    select jsonb_agg(jsonb_build_object('pos', r.pos, 'name', r.name, 'xp', r.xp, 'bot', r.is_bot, 'me', coalesce(r.user_id = uid, false),
        'uid', case when r.is_bot then null else r.user_id end, 'avatar', p.avatar_url) order by r.pos)
      into rows from public.inm_group_rows(gid) r left join public.profiles p on p.id = r.user_id;
  end if;
  return jsonb_build_object('week_start', wk, 'ends_at', public.inm_week_ts(wk + 7), 'now', now(),
                            'league', lg, 'group_id', gid, 'rows', coalesce(rows, '[]'::jsonb));
end $$;

revoke execute on function public.set_avatar(text), public.report_avatar(uuid), public.admin_remove_avatar(uuid), public.admin_list_users(text), public.get_league() from public, anon;
grant execute on function public.set_avatar(text), public.report_avatar(uuid), public.admin_remove_avatar(uuid), public.admin_list_users(text), public.get_league() to authenticated;
