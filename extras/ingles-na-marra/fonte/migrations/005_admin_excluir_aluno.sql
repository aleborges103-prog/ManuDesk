-- Inglês na Marra v2.2: admin pode excluir um aluno de vez. Idempotente.
-- Apaga a conta em auth.users; profiles (FK on delete cascade) leva junto subscriptions e league_members.
-- Grupos de liga que ficarem sem nenhum humano são removidos (league_bots vão em cascata).
-- Recusa: quem não é admin (somente_admin), excluir a si mesmo (nao_pode_excluir_a_si_mesmo),
-- excluir outro admin (nao_pode_excluir_admin), usuário inexistente (usuario_inexistente).

create or replace function public.admin_delete_user(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare gids bigint[]; em text; ap text;
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if p_user is null then raise exception 'usuario_inexistente'; end if;
  if p_user = auth.uid() then raise exception 'nao_pode_excluir_a_si_mesmo'; end if;
  select u.email into em from auth.users u where u.id = p_user;
  if not found then raise exception 'usuario_inexistente'; end if;
  if exists (select 1 from public.profiles where id = p_user and is_admin) then
    raise exception 'nao_pode_excluir_admin';
  end if;
  select apelido into ap from public.profiles where id = p_user;
  select coalesce(array_agg(distinct group_id), '{}') into gids from public.league_members where user_id = p_user;

  -- explícito (não depende só das cascatas)
  delete from public.subscriptions where user_id = p_user;
  delete from public.league_members where user_id = p_user;
  delete from public.profiles where id = p_user;
  delete from auth.users where id = p_user;   -- identities/sessions/refresh tokens vão em cascata no schema auth

  -- grupos que ficaram sem humanos não servem pra nada
  delete from public.league_groups g
    where g.id = any(gids) and not exists (select 1 from public.league_members m where m.group_id = g.id);

  return jsonb_build_object('deleted', p_user, 'email', em, 'apelido', ap);
end $$;

revoke execute on function public.admin_delete_user(uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
