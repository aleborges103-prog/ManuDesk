-- Inglês na Marra 2.2: fim do teste grátis de 7 dias -> app grátis com VIDAS (corações) + anúncio premiado.
-- Regras (dono, 2026-12-03):
--  * cadastro novo NÃO ganha mais teste; o app funciona de graça.
--  * grátis: 5 vidas; cada erro custa 1. Com 0 vidas: esperar (30 min na 1ª vez do dia, +5 min a cada nova vez:
--    30, 35, 40...) OU ver um anúncio premiado (volta 5 vidas na hora) OU assinar.
--  * a escalada zera à meia-noite de Manaus (configurável: lives_reset = 'daily' | 'never').
--  * assinante (qualquer plano ativo: mensal/semestral/anual/pontos/manual/teste antigo) = vidas infinitas, sem anúncio.
--  * quem estava em teste mantém o teste até vencer; assinaturas pagas não mudam.
-- Idempotente.

-- ---------- configurações (editáveis no painel) ----------
alter table public.app_settings add column if not exists lives_max integer not null default 5;
alter table public.app_settings add column if not exists lives_wait_base_min integer not null default 30;
alter table public.app_settings add column if not exists lives_wait_step_min integer not null default 5;
alter table public.app_settings add column if not exists lives_reset text not null default 'daily';
alter table public.app_settings add column if not exists ads_enabled boolean not null default true;
alter table public.app_settings add column if not exists ads_daily_max integer not null default 0;      -- 0 = sem limite
alter table public.app_settings add column if not exists admob_rewarded_unit text not null default '';   -- '' = ID de TESTE do Google
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'app_settings_lives_ok') then
    alter table public.app_settings add constraint app_settings_lives_ok check (
      lives_max between 1 and 50 and lives_wait_base_min between 1 and 1440 and lives_wait_step_min between 0 and 1440
      and lives_reset in ('daily', 'never') and ads_daily_max between 0 and 1000);
  end if;
end $$;

-- ---------- estado das vidas (só via RPC) ----------
create table if not exists public.user_lives (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  lives integer not null,
  refill_at timestamptz,            -- quando chegou a 0: hora em que volta cheio
  outs integer not null default 0,  -- quantas vezes zerou no período (dia de Manaus)
  outs_day date,
  ads_day date,
  ads_count integer not null default 0,
  ads_total integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.user_lives enable row level security;
revoke all on public.user_lives from anon, authenticated;

create or replace function public.inm_manaus_day() returns date
language sql stable as $$ select (now() at time zone 'America/Manaus')::date $$;

-- espera (minutos) da n-ésima vez que zerou no período: base + passo*(n-1)
create or replace function public.inm_wait_min(n int) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  select s.lives_wait_base_min + s.lives_wait_step_min * greatest(0, coalesce(n, 1) - 1) from public.app_settings s where s.id = 1
$$;

-- carrega/normaliza a linha (cria, zera escalada no novo dia, recarrega se o tempo passou). Trava a linha.
create or replace function public.inm_lives_row(uid uuid) returns public.user_lives
language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.user_lives; s record; d date := public.inm_manaus_day();
begin
  select * into s from public.app_settings where id = 1;
  insert into public.user_lives (user_id, lives, outs_day, ads_day) values (uid, s.lives_max, d, d) on conflict (user_id) do nothing;
  select * into r from public.user_lives where user_id = uid for update;
  if s.lives_reset = 'daily' and r.outs_day is distinct from d then r.outs := 0; r.outs_day := d; end if;
  if r.ads_day is distinct from d then r.ads_count := 0; r.ads_day := d; end if;
  if r.lives <= 0 and (r.refill_at is null or r.refill_at <= now()) then r.lives := s.lives_max; r.refill_at := null; end if;
  if r.lives > s.lives_max then r.lives := s.lives_max; end if;
  update public.user_lives set lives = r.lives, refill_at = r.refill_at, outs = r.outs, outs_day = r.outs_day,
    ads_count = r.ads_count, ads_day = r.ads_day, updated_at = now() where user_id = uid;
  return r;
end $$;

create or replace function public.inm_lives_json(uid uuid, r public.user_lives) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s record; unl boolean := coalesce((public.inm_sub_of(uid)->>'active')::boolean, false);
begin
  select * into s from public.app_settings where id = 1;
  return jsonb_build_object(
    'unlimited', unl,
    'lives', case when unl then s.lives_max else r.lives end,
    'max', s.lives_max,
    'refill_at', case when unl then null else r.refill_at end,
    'outs_today', r.outs,
    'wait_min', case when r.lives <= 0 and not unl then public.inm_wait_min(r.outs) else null end,
    'next_wait_min', public.inm_wait_min(r.outs + 1),
    'base_min', s.lives_wait_base_min, 'step_min', s.lives_wait_step_min, 'reset', s.lives_reset,
    'ads', s.ads_enabled and not unl,
    'ad_unit', s.admob_rewarded_unit,
    'ads_left', case when s.ads_daily_max = 0 then null else greatest(0, s.ads_daily_max - r.ads_count) end,
    'now', now());
end $$;

create or replace function public.get_lives() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); r public.user_lives;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'sem_perfil'; end if;
  r := public.inm_lives_row(uid);
  return public.inm_lives_json(uid, r);
end $$;

-- perde vida(s) por erro. p_n > 1 só para descarregar erros feitos offline (máx. 5 por chamada).
create or replace function public.lose_life(p_n int default 1) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); r public.user_lives; n int := least(greatest(coalesce(p_n, 1), 1), 5);
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'sem_perfil'; end if;
  r := public.inm_lives_row(uid);
  if coalesce((public.inm_sub_of(uid)->>'active')::boolean, false) or r.lives <= 0 then
    return public.inm_lives_json(uid, r);
  end if;
  r.lives := greatest(0, r.lives - n);
  if r.lives = 0 then
    r.outs := r.outs + 1;
    r.refill_at := now() + make_interval(mins => public.inm_wait_min(r.outs));
  end if;
  update public.user_lives set lives = r.lives, outs = r.outs, refill_at = r.refill_at, updated_at = now() where user_id = uid;
  return public.inm_lives_json(uid, r);
end $$;

-- anúncio premiado assistido (APK): volta o máximo de vidas na hora. Só com 0 vidas.
create or replace function public.ad_refill() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); r public.user_lives; s record;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  if not exists (select 1 from public.profiles where id = uid) then raise exception 'sem_perfil'; end if;
  select * into s from public.app_settings where id = 1;
  r := public.inm_lives_row(uid);
  if coalesce((public.inm_sub_of(uid)->>'active')::boolean, false) then return public.inm_lives_json(uid, r); end if;
  if not s.ads_enabled then raise exception 'anuncios_desligados'; end if;
  if r.lives > 0 then raise exception 'ainda_tem_vidas'; end if;
  if s.ads_daily_max > 0 and r.ads_count >= s.ads_daily_max then raise exception 'limite_anuncios'; end if;
  r.lives := s.lives_max; r.refill_at := null; r.ads_count := r.ads_count + 1; r.ads_total := r.ads_total + 1;
  update public.user_lives set lives = r.lives, refill_at = null, ads_count = r.ads_count, ads_total = r.ads_total, updated_at = now()
    where user_id = uid;
  return public.inm_lives_json(uid, r);
end $$;

-- ---------- cadastro: sem teste grátis ----------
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
  -- 2.2: sem teste grátis. O app é grátis com vidas; assinatura = vidas infinitas e sem anúncios.
  return new;
end $$;

-- ---------- leitura ----------
create or replace function public.get_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); p record; s record; lv jsonb;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  perform public.ensure_rollover();
  select * into p from public.profiles where id = uid;
  if not found then return null; end if;
  select pontos_1o, pontos_2o, pontos_3o, pontos_meta into s from public.app_settings where id = 1;
  lv := public.inm_lives_json(uid, public.inm_lives_row(uid));
  return jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'league', p.league, 'xp_total', p.xp_total,
    'streak', p.streak, 'progress', p.progress, 'trophies', p.trophies, 'v1_claimed', p.v1_claimed,
    'last_result', p.last_result, 'created_at', p.created_at, 'is_admin', p.is_admin,
    'sub', public.inm_sub_of(uid), 'now', now(),
    'pontos', p.pontos, 'pontos_cfg', jsonb_build_object('p1', s.pontos_1o, 'p2', s.pontos_2o, 'p3', s.pontos_3o, 'meta', s.pontos_meta),
    'lives', lv);
end $$;

create or replace function public.get_store() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'months', months, 'price', price) order by sort), '[]') from public.plans),
    'pix_key', s.pix_key, 'pix_name', s.pix_name, 'pix_city', s.pix_city, 'whatsapp', s.whatsapp,
    'pontos_cfg', jsonb_build_object('p1', s.pontos_1o, 'p2', s.pontos_2o, 'p3', s.pontos_3o, 'meta', s.pontos_meta),
    'lives_cfg', jsonb_build_object('max', s.lives_max, 'base_min', s.lives_wait_base_min, 'step_min', s.lives_wait_step_min,
      'reset', s.lives_reset, 'ads_enabled', s.ads_enabled, 'ads_daily_max', s.ads_daily_max, 'ad_unit', s.admob_rewarded_unit))
  from public.app_settings s where s.id = 1
$$;

-- ---------- admin ----------
create or replace function public.admin_save_lives(p_max int, p_base int, p_step int, p_reset text, p_ads boolean, p_ads_max int, p_ad_unit text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u text := trim(coalesce(p_ad_unit, ''));
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_max is null or p_base is null or p_step is null or p_max < 1 or p_max > 50 or p_base < 1 or p_base > 1440
     or p_step < 0 or p_step > 1440 or coalesce(p_reset, '') not in ('daily', 'never') or coalesce(p_ads_max, 0) < 0 or p_ads_max > 1000 then
    raise exception 'valor_invalido';
  end if;
  if u <> '' and u !~ '^ca-app-pub-[0-9]{10,20}/[0-9]{6,14}$' then raise exception 'ad_unit_invalido'; end if;
  update public.app_settings set lives_max = p_max, lives_wait_base_min = p_base, lives_wait_step_min = p_step, lives_reset = p_reset,
    ads_enabled = coalesce(p_ads, true), ads_daily_max = coalesce(p_ads_max, 0), admob_rewarded_unit = u, updated_at = now() where id = 1;
  return public.get_store();
end $$;

create or replace function public.admin_list_users(q text default '') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
    select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'email', u.email, 'league', p.league,
      'xp_total', p.xp_total, 'created_at', p.created_at, 'is_admin', p.is_admin, 'pontos', p.pontos,
      'lives', l.lives, 'refill_at', l.refill_at, 'ads_total', coalesce(l.ads_total, 0)) || public.inm_sub_of(p.id) as r
    from public.profiles p join auth.users u on u.id = p.id left join public.user_lives l on l.user_id = p.id
    where coalesce(q, '') = '' or p.apelido ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.first_name ilike '%' || q || '%'
    limit 500) t), '[]'::jsonb);
end $$;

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
      'free_users', (select count(*) from public.profiles p where not exists (select 1 from cur where cur.user_id = p.id)),
      'unlimited_users', (select count(*) from cur),
      'active_total', (select count(*) from cur where plan not in ('teste', 'pontos')),
      'trial_active', (select count(*) from cur where plan = 'teste'),
      'pontos_active', (select count(*) from cur where plan = 'pontos'),
      'active_by_plan', (select coalesce(jsonb_object_agg(plan, n), '{}') from (select plan, count(*) n from cur where plan not in ('teste', 'pontos') group by plan) t),
      'revenue_month', (select coalesce(sum(amount), 0) from public.subscriptions where created_at >= m0 and plan not in ('teste', 'pontos')),
      'activations_month', (select count(*) from public.subscriptions where created_at >= m0 and plan not in ('manual', 'teste', 'pontos')),
      'pontos_circulando', (select coalesce(sum(pontos), 0) from public.profiles),
      'meses_gratis_mes', (select count(*) from public.pontos_ledger where reason = 'mes_gratis' and created_at >= m0),
      'ads_today', (select coalesce(sum(ads_count), 0) from public.user_lives where ads_day = public.inm_manaus_day()),
      'ads_total', (select coalesce(sum(ads_total), 0) from public.user_lives)));
end $$;

revoke execute on function public.inm_lives_row(uuid), public.inm_lives_json(uuid, public.user_lives), public.inm_wait_min(int),
  public.admin_save_lives(int, int, int, text, boolean, int, text), public.inm_manaus_day() from public, anon, authenticated;
grant execute on function public.get_lives(), public.lose_life(int), public.ad_refill(), public.get_me(), public.get_store(),
  public.admin_save_lives(int, int, int, text, boolean, int, text), public.admin_list_users(text), public.admin_stats() to authenticated;
