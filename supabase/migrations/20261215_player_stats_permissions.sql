-- Initial values are created through a SECURITY DEFINER function. This avoids
-- granting browser clients direct INSERT access to player_stats.
create or replace function public.initialize_player_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_stats jsonb;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para crear tus estadísticas.';
  end if;

  if not exists (
    select 1 from public.profiles as profiles
    where profiles.id = v_user_id
  ) then
    raise exception 'Completa primero tu perfil de jugador.';
  end if;

  insert into public.player_stats (
    player_id,
    pace,
    shooting,
    passing,
    dribbling,
    defending,
    physical,
    overall,
    rarity
  ) values (
    v_user_id,
    50,
    50,
    50,
    50,
    50,
    50,
    50,
    'BRONZE'
  )
  on conflict (player_id) do nothing;

  select jsonb_build_object(
    'pace', stats.pace,
    'shooting', stats.shooting,
    'passing', stats.passing,
    'dribbling', stats.dribbling,
    'defending', stats.defending,
    'physical', stats.physical
  )
  into v_stats
  from public.player_stats as stats
  where stats.player_id = v_user_id;

  if v_stats is null then
    raise exception 'No fue posible recuperar las estadísticas del jugador.';
  end if;

  return v_stats;
end;
$$;

revoke all on function public.initialize_player_stats() from public, anon;
grant execute on function public.initialize_player_stats() to authenticated;
