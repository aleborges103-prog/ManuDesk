-- Inglês na Marra v2.1 (Fases especiais + Pontos da Liga). Idempotente.
-- Na virada da semana, humanos no pódio do grupo (posição como aparece no ranking, robôs inclusos na contagem)
-- ganham pontos: 1º 25, 2º 15, 3º 5 (configurável). Robô nunca ganha; pódio ocupado por robô = prêmio não dado.
-- Só ganha quem fez XP > 0 na semana. Troca AUTOMÁTICA: a cada 100 pontos (meta configurável) a própria virada
-- desconta 100 e soma 1 mês de assinatura (plano 'pontos'), repetindo enquanto houver saldo. Tudo no extrato.
-- profiles.pontos só muda por funções security definer (o usuário não tem grant de update na coluna).

alter table public.profiles add column if not exists pontos integer not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_pontos_nonneg') then
    alter table public.profiles add constraint profiles_pontos_nonneg check (pontos >= 0);
  end if;
end $$;

alter table public.app_settings add column if not exists pontos_1o integer not null default 25;
alter table public.app_settings add column if not exists pontos_2o integer not null default 15;
alter table public.app_settings add column if not exists pontos_3o integer not null default 5;
alter table public.app_settings add column if not exists pontos_meta integer not null default 100;
alter table public.app_settings alter column pontos_1o set default 25;
-- versão anterior (não publicada) deste rascunho: troca manual com pontos_mes
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'app_settings' and column_name = 'pontos_mes') then
    update public.app_settings set pontos_1o = 25;
    alter table public.app_settings drop column pontos_mes;
  end if;
end $$;
drop function if exists public.trocar_pontos();
drop function if exists public.admin_save_pontos(int, int);

create table if not exists public.pontos_ledger (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null,
  balance integer not null,
  reason text not null,
  week_start date,
  group_id bigint,
  sub_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists pontos_ledger_user on public.pontos_ledger (user_id, created_at desc);
-- trava de idempotência: no máximo um prêmio de pódio por usuário por grupo
drop index if exists public.pontos_ledger_premio_unico;
alter table public.pontos_ledger drop constraint if exists pontos_ledger_reason_check;
alter table public.pontos_ledger drop constraint if exists pontos_ledger_reason_ok;
delete from public.pontos_ledger where reason not in ('liga_premio', 'mes_gratis', 'ajuste');
alter table public.pontos_ledger add constraint pontos_ledger_reason_ok check (reason in ('liga_premio', 'mes_gratis', 'ajuste'));
create unique index if not exists pontos_ledger_premio_unico2 on public.pontos_ledger (user_id, group_id) where reason = 'liga_premio';

alter table public.pontos_ledger enable row level security;
revoke all on public.pontos_ledger from anon, authenticated;
drop policy if exists pontos_ledger_read_own on public.pontos_ledger;
create policy pontos_ledger_read_own on public.pontos_ledger for select to authenticated using (user_id = auth.uid());
grant select on public.pontos_ledger to authenticated;
revoke all on sequence public.pontos_ledger_id_seq from anon, authenticated;

-- ---------- virada de semana: pontos do pódio + mês grátis automático ----------
create or replace function public.inm_finalize_group(gid bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record; r record; n int; nl smallint; kind text; medal text; cfg record; pts int; got int; bal int;
        meta int; meses int; cur timestamptz; st timestamptz; ex timestamptz; sid bigint; free_until timestamptz;
begin
  select * into g from public.league_groups where id = gid for update;
  if not found or g.finalized then return; end if;
  select pontos_1o, pontos_2o, pontos_3o, pontos_meta into cfg from public.app_settings where id = 1;
  meta := greatest(1, coalesce(cfg.pontos_meta, 100));
  select count(*) into n from public.inm_group_rows(gid, public.inm_week_ts(g.week_start + 7));
  for r in select * from public.inm_group_rows(gid, public.inm_week_ts(g.week_start + 7)) where not is_bot loop
    medal := case r.pos when 1 then 'ouro' when 2 then 'prata' when 3 then 'bronze' else null end;
    if r.pos <= 3 then
      nl := least(5, g.league + 1); kind := case when g.league < 5 then 'promo' else 'top' end;
    elsif r.pos > n - 3 and n >= 7 then
      nl := greatest(0, g.league - 1); kind := case when g.league > 0 then 'demote' else 'bottom' end;
    else
      nl := g.league; kind := 'stay';
    end if;
    -- pontos do pódio (posição exibida; robô no pódio = prêmio daquela posição não é dado a ninguém)
    pts := greatest(0, coalesce(case r.pos when 1 then cfg.pontos_1o when 2 then cfg.pontos_2o when 3 then cfg.pontos_3o end, 0));
    got := 0; meses := 0; free_until := null;
    select pontos into bal from public.profiles where id = r.user_id for update;
    if pts > 0 and r.xp > 0 then
      insert into public.pontos_ledger (user_id, delta, balance, reason, week_start, group_id)
        values (r.user_id, pts, bal + pts, 'liga_premio', g.week_start, gid)
        on conflict (user_id, group_id) where reason = 'liga_premio' do nothing;
      if found then got := pts; bal := bal + pts; end if;
    end if;
    -- troca automática: cada "meta" pontos vira 1 mês (soma no vencimento atual)
    while bal >= meta loop
      select max(expires_at) into cur from public.subscriptions where user_id = r.user_id and status = 'active' and expires_at > now();
      st := greatest(now(), coalesce(cur, now())); ex := st + interval '1 month';
      insert into public.subscriptions (user_id, plan, starts_at, expires_at, amount, notes)
        values (r.user_id, 'pontos', st, ex, 0, meta || ' pontos da liga (automático, semana ' || g.week_start || ')') returning id into sid;
      bal := bal - meta; meses := meses + 1; free_until := ex;
      insert into public.pontos_ledger (user_id, delta, balance, reason, week_start, group_id, sub_id)
        values (r.user_id, -meta, bal, 'mes_gratis', g.week_start, gid, sid);
    end loop;
    update public.profiles set
      league = nl,
      pontos = bal,
      trophies = case when medal is null then trophies
                 else trophies || jsonb_build_array(jsonb_build_object('w', g.week_start, 'l', g.league, 'p', r.pos, 'm', medal)) end,
      last_result = jsonb_build_object('w', g.week_start, 'from', g.league, 'to', nl, 'pos', r.pos, 'n', n,
                                       'xp', r.xp, 'kind', kind, 'medal', medal,
                                       'pontos', got, 'saldo', bal, 'meta', meta, 'meses', meses, 'free_until', free_until)
    where id = r.user_id;
  end loop;
  update public.league_groups set finalized = true where id = gid;
end $$;

-- ---------- leitura ----------
create or replace function public.get_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); p record; s record;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  perform public.ensure_rollover();
  select * into p from public.profiles where id = uid;
  if not found then return null; end if;
  select pontos_1o, pontos_2o, pontos_3o, pontos_meta into s from public.app_settings where id = 1;
  return jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'league', p.league, 'xp_total', p.xp_total,
    'streak', p.streak, 'progress', p.progress, 'trophies', p.trophies, 'v1_claimed', p.v1_claimed,
    'last_result', p.last_result, 'created_at', p.created_at, 'is_admin', p.is_admin,
    'sub', public.inm_sub_of(uid), 'now', now(),
    'pontos', p.pontos, 'pontos_cfg', jsonb_build_object('p1', s.pontos_1o, 'p2', s.pontos_2o, 'p3', s.pontos_3o, 'meta', s.pontos_meta));
end $$;

create or replace function public.get_store() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'months', months, 'price', price) order by sort), '[]') from public.plans),
    'pix_key', s.pix_key, 'pix_name', s.pix_name, 'pix_city', s.pix_city, 'whatsapp', s.whatsapp,
    'pontos_cfg', jsonb_build_object('p1', s.pontos_1o, 'p2', s.pontos_2o, 'p3', s.pontos_3o, 'meta', s.pontos_meta))
  from public.app_settings s where s.id = 1
$$;

-- ---------- admin ----------
create or replace function public.admin_save_pontos(p_1o int, p_2o int, p_3o int, p_meta int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_1o is null or p_2o is null or p_3o is null or p_meta is null
     or least(p_1o, p_2o, p_3o) < 0 or greatest(p_1o, p_2o, p_3o) > 100000 or p_meta < 1 or p_meta > 1000000 then
    raise exception 'valor_invalido';
  end if;
  update public.app_settings set pontos_1o = p_1o, pontos_2o = p_2o, pontos_3o = p_3o, pontos_meta = p_meta, updated_at = now() where id = 1;
  return public.get_store();
end $$;

create or replace function public.admin_list_users(q text default '') returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  return coalesce((select jsonb_agg(r order by r->>'created_at' desc) from (
    select jsonb_build_object('id', p.id, 'apelido', p.apelido, 'first_name', p.first_name, 'email', u.email, 'league', p.league,
      'xp_total', p.xp_total, 'created_at', p.created_at, 'is_admin', p.is_admin, 'pontos', p.pontos) || public.inm_sub_of(p.id) as r
    from public.profiles p join auth.users u on u.id = p.id
    where coalesce(q, '') = '' or p.apelido ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.first_name ilike '%' || q || '%'
    limit 500) t), '[]'::jsonb);
end $$;

-- resumo: plano 'pontos' (grátis) não conta como pagante, ativação nem receita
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
      'active_total', (select count(*) from cur where plan not in ('teste', 'pontos')),
      'trial_active', (select count(*) from cur where plan = 'teste'),
      'pontos_active', (select count(*) from cur where plan = 'pontos'),
      'active_by_plan', (select coalesce(jsonb_object_agg(plan, n), '{}') from (select plan, count(*) n from cur where plan not in ('teste', 'pontos') group by plan) t),
      'revenue_month', (select coalesce(sum(amount), 0) from public.subscriptions where created_at >= m0 and plan not in ('teste', 'pontos')),
      'activations_month', (select count(*) from public.subscriptions where created_at >= m0 and plan not in ('manual', 'teste', 'pontos')),
      'pontos_circulando', (select coalesce(sum(pontos), 0) from public.profiles),
      'meses_gratis_mes', (select count(*) from public.pontos_ledger where reason = 'mes_gratis' and created_at >= m0)));
end $$;

revoke execute on function public.inm_finalize_group(bigint), public.admin_save_pontos(int, int, int, int) from public, anon, authenticated;
grant execute on function public.admin_save_pontos(int, int, int, int), public.get_me(), public.get_store(),
  public.admin_list_users(text), public.admin_stats() to authenticated;
