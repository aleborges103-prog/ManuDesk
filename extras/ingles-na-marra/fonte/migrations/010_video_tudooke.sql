-- Inglês na Marra 2.5: vídeo da casa (TudoOkê TV) como "anúncio premiado" reserva quando o AdMob não tem anúncio / falha / web.
-- Recompensa vai pelo mesmo ad_refill() (mesmo limite diário e mesmos contadores do AdMob). Idempotente.
alter table public.app_settings add column if not exists pvid_on boolean not null default true;
alter table public.app_settings add column if not exists pvid_url text not null default 'https://aleborges103-prog.github.io/ManuDesk/promo/tudooke.mp4';
alter table public.app_settings add column if not exists pvid_link text not null default 'https://v.gd/tudooke';
alter table public.app_settings add column if not exists pvid_min_sec int not null default 20;
alter table public.app_settings add column if not exists pvid_play_on boolean not null default true;
alter table public.app_settings add column if not exists pvid_link_play text not null default 'https://is.gd/tudooke';

create or replace function public.get_store() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'months', months, 'price', price) order by sort), '[]') from public.plans),
    'pix_key', s.pix_key, 'pix_name', s.pix_name, 'pix_city', s.pix_city, 'whatsapp', s.whatsapp,
    'pontos_cfg', jsonb_build_object('p1', s.pontos_1o, 'p2', s.pontos_2o, 'p3', s.pontos_3o, 'meta', s.pontos_meta),
    'lives_cfg', jsonb_build_object('max', s.lives_max, 'base_min', s.lives_wait_base_min, 'step_min', s.lives_wait_step_min,
      'reset', s.lives_reset, 'ads_enabled', s.ads_enabled, 'ads_daily_max', s.ads_daily_max, 'ad_unit', s.admob_rewarded_unit),
    'promo', jsonb_build_object('on', s.promo_on, 'text', s.promo_text, 'btn', s.promo_btn, 'url', s.promo_url,
      'play_on', s.promo_play_on, 'text_play', s.promo_text_play, 'url_play', s.promo_url_play),
    'pvid', jsonb_build_object('on', s.pvid_on, 'url', s.pvid_url, 'link', s.pvid_link, 'min_sec', s.pvid_min_sec,
      'play_on', s.pvid_play_on, 'link_play', s.pvid_link_play))
  from public.app_settings s where s.id = 1
$$;

create or replace function public.admin_save_pvid(p_on boolean, p_url text, p_link text, p_min_sec int, p_play_on boolean, p_link_play text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.inm_is_admin() then raise exception 'somente_admin'; end if;
  if coalesce(p_min_sec, -1) not between 5 and 120 then raise exception 'valor_invalido'; end if;
  if trim(coalesce(p_url, '')) !~ '^https://[^\s<>"]{3,300}$' or trim(coalesce(p_link, '')) !~ '^https://[^\s<>"]{3,300}$'
     or trim(coalesce(p_link_play, '')) !~ '^https://[^\s<>"]{3,300}$' then raise exception 'link_invalido'; end if;
  update public.app_settings set pvid_on = coalesce(p_on, true), pvid_url = trim(p_url), pvid_link = trim(p_link), pvid_min_sec = p_min_sec,
    pvid_play_on = coalesce(p_play_on, true), pvid_link_play = trim(p_link_play), updated_at = now() where id = 1;
  return public.get_store();
end $$;
revoke execute on function public.admin_save_pvid(boolean, text, text, int, boolean, text) from public, anon;
grant execute on function public.admin_save_pvid(boolean, text, text, int, boolean, text) to authenticated;
