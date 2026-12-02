-- Inglês na Marra v2.1: teste grátis de 7 dias no cadastro (substitui "unidade 1 grátis") + primeiro nome do usuário.
alter table public.profiles add column if not exists first_name text not null default '';
grant update (first_name) on public.profiles to authenticated;

create or replace function public.inm_handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare a text := trim(coalesce(new.raw_user_meta_data->>'apelido', ''));
        fnm text := left(trim(coalesce(new.raw_user_meta_data->>'first_name', '')), 30);
begin
  if char_length(a) < 3 or char_length(a) > 20 or a !~ '^[A-Za-zÀ-ÿ0-9_.-]+$' then
    raise exception 'apelido_invalido';
  end if;
  if exists (select 1 from public.profiles where lower(apelido) = lower(a)) then
    raise exception 'apelido_em_uso';
  end if;
  insert into public.profiles (id, apelido, first_name, is_admin)
  values (new.id, a, fnm, lower(coalesce(new.email, '')) = 'aleborges103@gmail.com');
  -- teste grátis: 7 dias de acesso total
  insert into public.subscriptions (user_id, plan, starts_at, expires_at, amount, notes)
  values (new.id, 'teste', now(), now() + interval '7 days', 0, 'teste grátis automático');
  return new;
end $$;

create or replace function public.inm_sub_of(uid uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'active', exists (select 1 from public.subscriptions s where s.user_id = uid and s.status = 'active' and s.expires_at > now()),
    'had', exists (select 1 from public.subscriptions s where s.user_id = uid),
    'plan', (select s.plan from public.subscriptions s where s.user_id = uid and s.status = 'active' order by s.expires_at desc limit 1),
    'last_plan', (select s.plan from public.subscriptions s where s.user_id = uid order by s.expires_at desc, (s.plan = 'teste') limit 1),
    'paid', exists (select 1 from public.subscriptions s where s.user_id = uid and s.plan <> 'teste'),
    'expires_at', (select max(s.expires_at) from public.subscriptions s where s.user_id = uid and s.status = 'active'))
$$;

create or replace function public.get_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); p record;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  perform public.ensure_rollover();
  select * into p from public.profiles where id = uid;
  if not found then return null; end if;
  return jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'league', p.league, 'xp_total', p.xp_total,
    'streak', p.streak, 'progress', p.progress, 'trophies', p.trophies, 'v1_claimed', p.v1_claimed,
    'last_result', p.last_result, 'created_at', p.created_at, 'is_admin', p.is_admin,
    'sub', public.inm_sub_of(uid), 'now', now());
end $$;

create or replace function public.admin_list_users(q text default '') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
    select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'email', u.email, 'league', p.league,
      'xp_total', p.xp_total, 'created_at', p.created_at, 'is_admin', p.is_admin) || public.inm_sub_of(p.id) as r
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(q, '') = '' or p.apelido ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.first_name ilike '%' || q || '%'
    limit 500) t), '[]'::jsonb);
end $$;

-- resumo: pagantes e usuários em teste separados; teste não conta como ativação/receita
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare m0 timestamptz := (date_trunc('month', now() at time zone 'America/Manaus')) at time zone 'America/Manaus';
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return (with cur as (
      select distinct on (user_id) user_id, plan from public.subscriptions
      where status = 'active' and expires_at > now() order by user_id, expires_at desc)
    select jsonb_build_object(
      'users', (select count(*) from public.profiles),
      'active_total', (select count(*) from cur where plan <> 'teste'),
      'trial_active', (select count(*) from cur where plan = 'teste'),
      'active_by_plan', (select coalesce(jsonb_object_agg(plan, n), '{}') from (select plan, count(*) n from cur where plan <> 'teste' group by plan) t),
      'revenue_month', (select coalesce(sum(amount), 0) from public.subscriptions where created_at >= m0 and plan <> 'teste'),
      'activations_month', (select count(*) from public.subscriptions where created_at >= m0 and plan not in ('manual', 'teste'))));
end $$;

revoke execute on function public.inm_sub_of(uuid) from public, anon, authenticated;
grant execute on function public.get_me(), public.admin_list_users(text), public.admin_stats() to authenticated;
