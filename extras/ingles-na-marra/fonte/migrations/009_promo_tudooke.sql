-- Inglês na Marra: banner da casa (TudoOkê TV) na tela de lição concluída, editável no painel admin.
-- Sideload/web usam promo_url (página com teste grátis e download do APK); a versão do Google Play usa promo_url_play
-- (página do navegador da TV smart, sem APK) e pode ser desligada à parte (promo_play_on). Idempotente.
alter table public.app_settings add column if not exists promo_on boolean not null default true;
alter table public.app_settings add column if not exists promo_text text not null default '🎤 Canta na TV? Conheça o TudoOkê TV — karaokê com nota na TV Box. Teste 3 dias grátis!';
alter table public.app_settings add column if not exists promo_btn text not null default 'Ver';
alter table public.app_settings add column if not exists promo_url text not null default 'https://v.gd/tudooke';
alter table public.app_settings add column if not exists promo_play_on boolean not null default true;
alter table public.app_settings add column if not exists promo_text_play text not null default '🎤 Canta na TV? Conheça o TudoOkê TV — karaokê com nota direto no navegador da sua TV smart.';
alter table public.app_settings add column if not exists promo_url_play text not null default 'https://is.gd/tudooke';

create or replace function public.get_store() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'months', months, 'price', price) order by sort), '[]') from public.plans),
    'pix_key', s.pix_key, 'pix_name', s.pix_name, 'pix_city', s.pix_city, 'whatsapp', s.whatsapp,
    'pontos_cfg', jsonb_build_object('p1', s.pontos_1o, 'p2', s.pontos_2o, 'p3', s.pontos_3o, 'meta', s.pontos_meta),
    'lives_cfg', jsonb_build_object('max', s.lives_max, 'base_min', s.lives_wait_base_min, 'step_min', s.lives_wait_step_min,
      'reset', s.lives_reset, 'ads_enabled', s.ads_enabled, 'ads_daily_max', s.ads_daily_max, 'ad_unit', s.admob_rewarded_unit),
    'promo', jsonb_build_object('on', s.promo_on, 'text', s.promo_text, 'btn', s.promo_btn, 'url', s.promo_url,
      'play_on', s.promo_play_on, 'text_play', s.promo_text_play, 'url_play', s.promo_url_play))
  from public.app_settings s where s.id = 1
$$;

create or replace function public.admin_save_promo(p_on boolean, p_text text, p_btn text, p_url text,
  p_play_on boolean, p_text_play text, p_url_play text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if length(trim(coalesce(p_text, ''))) not between 1 and 200 or length(trim(coalesce(p_btn, ''))) not between 1 and 20
     or length(trim(coalesce(p_text_play, ''))) not between 1 and 200 then raise exception 'valor_invalido'; end if;
  if trim(coalesce(p_url, '')) !~ '^https://[^\s<>"]{3,300}$' or trim(coalesce(p_url_play, '')) !~ '^https://[^\s<>"]{3,300}$' then
    raise exception 'link_invalido';
  end if;
  update public.app_settings set promo_on = coalesce(p_on, true), promo_text = trim(p_text), promo_btn = trim(p_btn), promo_url = trim(p_url),
    promo_play_on = coalesce(p_play_on, true), promo_text_play = trim(p_text_play), promo_url_play = trim(p_url_play), updated_at = now() where id = 1;
  return public.get_store();
end $$;
revoke execute on function public.admin_save_promo(boolean, text, text, text, boolean, text, text) from public, anon;
grant execute on function public.admin_save_promo(boolean, text, text, text, boolean, text, text) to authenticated;
