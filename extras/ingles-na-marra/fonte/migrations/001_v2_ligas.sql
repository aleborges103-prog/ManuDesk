-- Inglês na Marra v2: perfis, ligas semanais, troféus, XP anti-trapaça.
-- Idempotente: pode rodar de novo. Executado via Management API (q.sh -f migrations/001_v2_ligas.sql).
-- Semana: segunda 00:00 a domingo 23:59, America/Manaus (UTC-4).
-- Ligas: 0 Bronze, 1 Prata, 2 Ouro, 3 Safira, 4 Rubi, 5 Diamante.

-- ---------- tabelas ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  apelido text not null,
  league smallint not null default 0 check (league between 0 and 5),
  xp_total integer not null default 0,
  streak integer not null default 0,
  progress jsonb not null default '{}'::jsonb,
  trophies jsonb not null default '[]'::jsonb,
  xp_day date,
  xp_today integer not null default 0,
  v1_claimed boolean not null default false,
  last_result jsonb,
  created_at timestamptz not null default now(),
  constraint apelido_fmt check (char_length(apelido) between 3 and 20 and apelido ~ '^[A-Za-zÀ-ÿ0-9_.-]+$')
);
create unique index if not exists profiles_apelido_lower on public.profiles (lower(apelido));

create table if not exists public.league_groups (
  id bigserial primary key,
  week_start date not null,
  league smallint not null check (league between 0 and 5),
  finalized boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists league_groups_week on public.league_groups (week_start, league) where not finalized;

create table if not exists public.league_members (
  group_id bigint not null references public.league_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  week_start date not null,
  xp_week integer not null default 0,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  unique (user_id, week_start)
);

-- robôs rivais: XP semanal calculado de target/pace + tempo decorrido (nunca recebem troféu)
create table if not exists public.league_bots (
  group_id bigint not null references public.league_groups(id) on delete cascade,
  slot smallint not null,
  name text not null,
  target integer not null,
  pace real not null,
  primary key (group_id, slot)
);

-- ---------- helpers de semana ----------
create or replace function public.inm_week_start(ts timestamptz default now()) returns date
language sql stable set search_path = public, pg_temp as
$$ select (date_trunc('week', ts at time zone 'America/Manaus'))::date $$;

create or replace function public.inm_week_ts(d date) returns timestamptz
language sql immutable set search_path = public, pg_temp as
$$ select (d::timestamp at time zone 'America/Manaus') $$;

create or replace function public.inm_bot_xp(target int, pace real, wk date, at_ts timestamptz default now()) returns int
language sql stable set search_path = public, pg_temp as $$
  select (floor(target * power(greatest(0, least(1,
           extract(epoch from (at_ts - public.inm_week_ts(wk))) / 604800.0)), pace) / 5) * 5)::int
$$;

-- ---------- perfil novo (cadastro) ----------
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
  insert into public.profiles (id, apelido) values (new.id, a);
  return new;
end $$;
drop trigger if exists inm_on_auth_user_created on auth.users;
create trigger inm_on_auth_user_created after insert on auth.users
  for each row execute function public.inm_handle_new_user();

create or replace function public.apelido_disponivel(nome text) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select not exists (select 1 from public.profiles where lower(apelido) = lower(trim(nome))) $$;

-- ---------- grupos ----------
create or replace function public.inm_new_group(p_week date, p_league smallint) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
declare gid bigint; names text[] := array[
  'Zé Bitola','Tchelo 3000','Robervaldo','Dona Byte','Jubileu','Parafusinho','Cleitinho.exe','Mestre Pixel',
  'Valdisney','Lurdinha Bot','Biscoito','Kevin do Wi-Fi','Ademir','Tia Sirene','Chip Chopp','Ronaldinho Bug',
  'Creuza 2.0','Firmino','Neide Turbo','Gilmar Laser','Rosinha','Marcão Volts','Paçoca','Doutor Bip'];
  base int := 60 * (p_league + 2); i int; pick int[];
begin
  insert into public.league_groups (week_start, league) values (p_week, p_league) returning id into gid;
  select array_agg(x order by random()) into pick from generate_series(1, array_length(names,1)) x;
  for i in 1..9 loop
    insert into public.league_bots (group_id, slot, name, target, pace)
    values (gid, i, '🤖 ' || names[pick[i]],
            (base * (0.25 + random() * 2.6))::int,
            (0.75 + random() * 0.6)::real);
  end loop;
  return gid;
end $$;

-- linhas do ranking de um grupo (humanos + robôs visíveis: completa até 10 participantes)
create or replace function public.inm_group_rows(gid bigint, at_ts timestamptz default now())
returns table (pos int, user_id uuid, name text, xp int, is_bot boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  with g as (select * from public.league_groups where id = gid),
  h as (select m.user_id, p.apelido as name, m.xp_week as xp, false as is_bot, m.joined_at as t
        from public.league_members m join public.profiles p on p.id = m.user_id where m.group_id = gid),
  b as (select null::uuid, lb.name, public.inm_bot_xp(lb.target, lb.pace, g.week_start, at_ts), true, null::timestamptz
        from public.league_bots lb, g
        where lb.group_id = gid and lb.slot <= greatest(0, 10 - (select count(*) from h))),
  u as (select * from h union all select * from b)
  select (row_number() over (order by xp desc, is_bot, t nulls last, name))::int, user_id, name, xp, is_bot from u
$$;

-- ---------- virada de semana ----------
create or replace function public.inm_finalize_group(gid bigint) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record; r record; n int; nl smallint; kind text; medal text;
begin
  select * into g from public.league_groups where id = gid for update;
  if not found or g.finalized then return; end if;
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
    update public.profiles set
      league = nl,
      trophies = case when medal is null then trophies
                 else trophies || jsonb_build_array(jsonb_build_object('w', g.week_start, 'l', g.league, 'p', r.pos, 'm', medal)) end,
      last_result = jsonb_build_object('w', g.week_start, 'from', g.league, 'to', nl, 'pos', r.pos, 'n', n,
                                       'xp', r.xp, 'kind', kind, 'medal', medal)
    where id = r.user_id;
  end loop;
  update public.league_groups set finalized = true where id = gid;
end $$;

-- finaliza todos os grupos de semanas já encerradas (idempotente; chamado pelo cron e pelo app)
create or replace function public.ensure_rollover() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare gid bigint; k int := 0;
begin
  for gid in select id from public.league_groups
             where not finalized and week_start < public.inm_week_start(now())
             order by week_start, id loop
    perform public.inm_finalize_group(gid); k := k + 1;
  end loop;
  return k;
end $$;

-- ---------- XP (único caminho de escrita) ----------
create or replace function public.add_xp(amount int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); p record; a int; today date := (now() at time zone 'America/Manaus')::date;
        wk date := public.inm_week_start(now()); gid bigint; wxp int; daily_cap constant int := 600;
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  perform public.ensure_rollover();
  select * into p from public.profiles where id = uid for update;
  if not found then raise exception 'sem_perfil'; end if;
  if p.xp_day is distinct from today then p.xp_today := 0; end if;
  a := least(greatest(coalesce(amount, 0), 0), 60);
  a := least(a, greatest(0, daily_cap - p.xp_today));
  if a > 0 then
    update public.profiles set xp_total = xp_total + a, xp_today = p.xp_today + a, xp_day = today where id = uid;
    select group_id into gid from public.league_members where user_id = uid and week_start = wk;
    if gid is null then
      select g.id into gid from public.league_groups g
        where g.week_start = wk and g.league = p.league and not g.finalized
          and (select count(*) from public.league_members m where m.group_id = g.id) < 20
        order by g.id limit 1 for update skip locked;
      if gid is null then gid := public.inm_new_group(wk, p.league); end if;
      insert into public.league_members (group_id, user_id, week_start) values (gid, uid, wk)
        on conflict (user_id, week_start) do nothing;
      select group_id into gid from public.league_members where user_id = uid and week_start = wk;
    end if;
    update public.league_members set xp_week = xp_week + a where group_id = gid and user_id = uid returning xp_week into wxp;
  else
    select xp_week into wxp from public.league_members where user_id = uid and week_start = wk;
  end if;
  return jsonb_build_object('added', a, 'xp_total', p.xp_total + a, 'xp_today', p.xp_today + a,
                            'cap_left', greatest(0, daily_cap - p.xp_today - a), 'week_xp', wxp);
end $$;

-- XP da v1 (localStorage), uma única vez, limitado; não conta pra liga
create or replace function public.claim_v1_xp(amount int) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); a int := least(greatest(coalesce(amount,0),0), 3000);
begin
  if uid is null then raise exception 'nao_autenticado'; end if;
  update public.profiles set xp_total = xp_total + a, v1_claimed = true where id = uid and not v1_claimed;
  if not found then return 0; end if;
  return a;
end $$;

-- ---------- leitura pro app ----------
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
    'last_result', p.last_result, 'created_at', p.created_at);
end $$;

create or replace function public.ack_result() returns void
language sql security definer set search_path = public, pg_temp as
$$ update public.profiles set last_result = null where id = auth.uid() $$;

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
    select jsonb_agg(jsonb_build_object('pos', r.pos, 'name', r.name, 'xp', r.xp, 'bot', r.is_bot, 'me', coalesce(r.user_id = uid, false)) order by r.pos)
      into rows from public.inm_group_rows(gid) r;
  end if;
  return jsonb_build_object('week_start', wk, 'ends_at', public.inm_week_ts(wk + 7), 'now', now(),
                            'league', lg, 'group_id', gid, 'rows', coalesce(rows, '[]'::jsonb));
end $$;

-- ---------- segurança ----------
alter table public.profiles enable row level security;
alter table public.league_groups enable row level security;
alter table public.league_members enable row level security;
alter table public.league_bots enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

revoke all on public.profiles, public.league_groups, public.league_members, public.league_bots from anon, authenticated;
-- leitura pública (pra ranking) só das colunas não privadas; progresso fica privado (lido via get_me)
grant select (id, apelido, league, xp_total, streak, trophies, created_at) on public.profiles to authenticated;
-- o usuário só escreve o próprio progresso/sequência; XP, liga e troféus só via funções
grant update (progress, streak) on public.profiles to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.apelido_disponivel(text) to anon, authenticated;
grant execute on function public.add_xp(int), public.claim_v1_xp(int), public.get_me(), public.ack_result(),
  public.get_league(), public.ensure_rollover() to authenticated;
grant execute on function public.inm_week_start(timestamptz), public.inm_week_ts(date) to anon, authenticated;
