-- Inglês na Marra (Google Play): o próprio aluno exclui a conta (exigência do Play: exclusão de conta dentro do app e por link).
-- Apaga auth.users do chamador; profiles, subscriptions, league_members, pontos_ledger e user_lives vão em cascata
-- (FKs on delete cascade). Grupos de liga sem humanos são removidos. Admin não pode se auto-excluir (evita ficar sem dono).
-- Precisa da palavra de confirmação 'EXCLUIR'. Idempotente.
create or replace function public.delete_my_account(p_confirm text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); gids bigint[];
begin
  if me is null then raise exception 'nao_logado'; end if;
  if coalesce(upper(trim(p_confirm)), '') <> 'EXCLUIR' then raise exception 'confirmacao_invalida'; end if;
  if exists (select 1 from public.profiles where id = me and is_admin) then raise exception 'admin_nao_pode_se_excluir'; end if;
  select coalesce(array_agg(distinct group_id), '{}') into gids from public.league_members where user_id = me;
  delete from public.user_lives where user_id = me;
  delete from public.pontos_ledger where user_id = me;
  delete from public.subscriptions where user_id = me;
  delete from public.league_members where user_id = me;
  delete from public.profiles where id = me;
  delete from auth.users where id = me;
  delete from public.league_groups g
    where g.id = any(gids) and not exists (select 1 from public.league_members m where m.group_id = g.id);
  return jsonb_build_object('deleted', true);
end $$;
revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
