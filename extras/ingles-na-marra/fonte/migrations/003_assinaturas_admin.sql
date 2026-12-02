-- Inglês na Marra v2: venda por assinatura (Pix manual) + painel admin. Idempotente.
-- Admin = profiles.is_admin; a conta aleborges103@gmail.com é marcada automaticamente no cadastro.

alter table public.profiles add column if not exists is_admin boolean not null default false;

create table if not exists public.plans (
  id text primary key,                -- mensal | semestral | anual
  name text not null,
  months int not null,
  price numeric(10,2) not null default 0,
  sort int not null default 0
);
insert into public.plans (id, name, months, price, sort) values
  ('mensal', 'Mensal', 1, 0, 1), ('semestral', 'Semestral', 6, 0, 2), ('anual', 'Anual', 12, 0, 3)
on conflict (id) do nothing;

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  pix_key text not null default '',
  pix_name text not null default '',
  pix_city text not null default 'MANAUS',
  whatsapp text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.subscriptions (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  amount numeric(10,2) not null default 0,   -- valor cobrado na ativação (receita)
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid
);
create index if not exists subscriptions_user on public.subscriptions (user_id, expires_at desc);

alter table public.plans enable row level security;
alter table public.app_settings enable row level security;
alter table public.subscriptions enable row level security;
revoke all on public.plans, public.app_settings, public.subscriptions from anon, authenticated;
-- subscriptions: o usuário só lê as próprias (admin lê tudo via RPC)
drop policy if exists subs_read_own on public.subscriptions;
create policy subs_read_own on public.subscriptions for select to authenticated using (user_id = auth.uid());
grant select on public.subscriptions to authenticated;

-- cadastro: marca o admin pelo e-mail
create or replace function public.inm_handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare a text := trim(coalesce(new.raw_user_meta_data->>'apelido', ''));
begin
  if char_length(a) < 3 or char_length(a) > 20 or a !~ '^[A-Za-zÀ-ÿ0-9_.-]+$' then
    raise exception 'apelido_invalido';
  end if;
  if exists (select 1 from public.profiles where lower(apelido) = lower(a)) then
    raise exception 'apelido_em_uso';
  end if;
  insert into public.profiles (id, apelido, is_admin)
  values (new.id, a, lower(coalesce(new.email, '')) = 'aleborges103@gmail.com');
  return new;
end $$;
-- se a conta admin já existir
update public.profiles p set is_admin = true from auth.users u
  where u.id = p.id and lower(u.email) = 'aleborges103@gmail.com' and not p.is_admin;

-- ---------- helpers ----------
create or replace function public.inm_is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select coalesce((select is_admin from public.profiles where id = auth.uid()), false) $$;

create or replace function public.inm_sub_of(uid uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'active', exists (select 1 from public.subscriptions s where s.user_id = uid and s.status = 'active' and s.expires_at > now()),
    'had', exists (select 1 from public.subscriptions s where s.user_id = uid),
    'plan', (select s.plan from public.subscriptions s where s.user_id = uid and s.status = 'active' order by s.expires_at desc limit 1),
    'expires_at', (select max(s.expires_at) from public.subscriptions s where s.user_id = uid and s.status = 'active'))
$$;

-- loja (preços + Pix), lida pelo app
create or replace function public.get_store() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'months', months, 'price', price) order by sort), '[]') from public.plans),
    'pix_key', s.pix_key, 'pix_name', s.pix_name, 'pix_city', s.pix_city, 'whatsapp', s.whatsapp)
  from public.app_settings s where s.id = 1
$$;

-- get_me agora inclui assinatura e is_admin
create or replace function public.get_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); p record;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  perform public.ensure_rollover();
  select * into p from public.profiles where id = uid;
  if not found then return null; end if;
  return jsonb_build_object('id', p.id, 'apelido', p.apelido, 'league', p.league, 'xp_total', p.xp_total,
    'streak', p.streak, 'progress', p.progress, 'trophies', p.trophies, 'v1_claimed', p.v1_claimed,
    'last_result', p.last_result, 'created_at', p.created_at, 'is_admin', p.is_admin,
    'sub', public.inm_sub_of(uid), 'now', now());
end $$;

-- ---------- admin ----------
create or replace function public.admin_list_users(q text default '') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
    select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'email', u.email, 'league', p.league,
      'xp_total', p.xp_total, 'created_at', p.created_at, 'is_admin', p.is_admin) || public.inm_sub_of(p.id) as r
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(q, '') = '' or p.apelido ilike '%' || q || '%' or u.email ilike '%' || q || '%'
    limit 500) t), '[]'::jsonb);
end $$;

-- ativa um plano: começa hoje, ou estende a partir do vencimento atual se ainda estiver ativo
create or replace function public.admin_activate(p_user uuid, p_plan text, p_notes text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare pl record; st timestamptz; cur timestamptz;
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  select * into pl from public.plans where id = p_plan;
  if not found then raise exception 'plano_invalido'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'usuario_inexistente'; end if;
  select max(expires_at) into cur from public.subscriptions where user_id = p_user and status = 'active' and expires_at > now();
  st := greatest(now(), coalesce(cur, now()));
  insert into public.subscriptions (user_id, plan, starts_at, expires_at, amount, notes, created_by)
  values (p_user, p_plan, st, st + make_interval(months => pl.months), pl.price, p_notes, auth.uid());
  return public.inm_sub_of(p_user);
end $$;

-- estende (ou encurta, com dias negativos) a assinatura ativa mais longa; cria uma "manual" se não houver
create or replace function public.admin_extend(p_user uuid, p_days int, p_notes text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare sid bigint;
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  select id into sid from public.subscriptions where user_id = p_user and status = 'active' order by expires_at desc limit 1;
  if sid is null then
    insert into public.subscriptions (user_id, plan, starts_at, expires_at, amount, notes, created_by)
    values (p_user, 'manual', now(), now() + make_interval(days => p_days), 0, p_notes, auth.uid());
  else
    update public.subscriptions set expires_at = greatest(now(), expires_at) + make_interval(days => p_days),
      notes = concat_ws(' | ', notes, p_notes) where id = sid;
  end if;
  return public.inm_sub_of(p_user);
end $$;

create or replace function public.admin_cancel(p_user uuid, p_notes text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  update public.subscriptions set status = 'cancelled', notes = concat_ws(' | ', notes, coalesce(p_notes, 'cancelado'))
    where user_id = p_user and status = 'active';
  return public.inm_sub_of(p_user);
end $$;

create or replace function public.admin_set_prices(p_prices jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare k text;
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  for k in select jsonb_object_keys(p_prices) loop
    update public.plans set price = greatest(0, (p_prices->>k)::numeric) where id = k;
  end loop;
  return public.get_store();
end $$;

create or replace function public.admin_save_settings(p_pix_key text, p_pix_name text, p_pix_city text, p_whatsapp text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  update public.app_settings set pix_key = trim(coalesce(p_pix_key, '')), pix_name = trim(coalesce(p_pix_name, '')),
    pix_city = coalesce(nullif(trim(p_pix_city), ''), 'MANAUS'), whatsapp = regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'),
    updated_at = now() where id = 1;
  return public.get_store();
end $$;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare m0 timestamptz := (date_trunc('month', now() at time zone 'America/Manaus')) at time zone 'America/Manaus';
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'active_total', (select count(distinct user_id) from public.subscriptions where status = 'active' and expires_at > now()),
    'active_by_plan', (select coalesce(jsonb_object_agg(plan, n), '{}') from (
        select plan, count(distinct user_id) n from public.subscriptions s
        where status = 'active' and expires_at > now()
          and expires_at = (select max(expires_at) from public.subscriptions s2 where s2.user_id = s.user_id and s2.status = 'active')
        group by plan) t),
    'revenue_month', (select coalesce(sum(amount), 0) from public.subscriptions where created_at >= m0),
    'activations_month', (select count(*) from public.subscriptions where created_at >= m0 and plan <> 'manual'));
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.apelido_disponivel(text), public.inm_week_start(timestamptz), public.inm_week_ts(date) to anon, authenticated;
grant execute on function public.add_xp(int), public.claim_v1_xp(int), public.get_me(), public.ack_result(),
  public.get_league(), public.ensure_rollover(), public.get_store(),
  public.admin_list_users(text), public.admin_activate(uuid, text, text), public.admin_extend(uuid, int, text),
  public.admin_cancel(uuid, text), public.admin_set_prices(jsonb), public.admin_save_settings(text, text, text, text),
  public.admin_stats() to authenticated;
