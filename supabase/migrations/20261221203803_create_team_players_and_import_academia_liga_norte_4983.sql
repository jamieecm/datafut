create table public.team_players (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete restrict,
 profile_id uuid references public.profiles(id) on delete set null,
 full_name text not null check (length(btrim(full_name))>0),
 nickname text, position text, league_player_ref text not null,
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(team_id,league_player_ref), unique(profile_id)
);
alter table public.team_players enable row level security;
revoke all on public.team_players from public,anon,authenticated;
grant select on public.team_players to authenticated;
grant update(profile_id) on public.team_players to authenticated;
create policy team_players_read on public.team_players for select to authenticated using (
 exists(select 1 from public.profiles me where me.id=(select auth.uid()) and me.team_id=team_players.team_id)
);
create policy team_players_admin_link on public.team_players for update to authenticated
using (profile_id is null and is_active and exists(select 1 from public.profiles me where me.id=(select auth.uid()) and me.team_id=team_players.team_id and me.role='admin' and me.onboarding_completed))
with check (exists(select 1 from public.profiles me where me.id=(select auth.uid()) and me.team_id=team_players.team_id and me.role='admin' and me.onboarding_completed)
 and exists(select 1 from public.profiles target where target.id=team_players.profile_id and target.team_id=team_players.team_id and target.role in ('player','coach','admin') and target.onboarding_completed));
do $import$
declare academy uuid; n int;
begin
select id into strict academy from public.teams where slug='academia';
insert into public.team_players(team_id,full_name,league_player_ref)
select academy,v.name,'https://liganorte.cl/joomsport_player/'||v.slug||'/?sid=4983' from (values
('ANDRÉS URIBE C.','andres-uribe-c'),
('ANDY ACEVEDO P.','andy-acevedo-p'),
('CARLOS FUENTES A.','carlos-fuentes-a'),
('CARLOS MEZA A.','carlos-meza-a'),
('DAVID POZO N.','david-pozo-n'),
('EDISON JIMENEZ A.','edison-jimenez-a'),
('FELIPE ARANGUIZ J.','felipe-aranguiz-j'),
('FELIPE GARCIA-HUIDOBRO','felipe-garcia-huidobro'),
('GUILLERMO MUÑOZ M.','guillermo-munoz-m'),
('IGNACIO ROJAS R.','ignacio-rojas-r'),
('JAIME CARRASCO M.','jaime-carrasco-m'),
('JAIME ESCOBAR S','jaime-escobar-s'),
('JAVIER MALDONADO G.','javier-maldonado-g'),
('JEAN FRANCO GUERRERO S.','jean-franco-guerrero-s'),
('JOAQUIN DE LA FUENTE R.','joaquin-de-la-fuente-r'),
('JONATHAN AHUMADA L.','jonathan-ahumada-l'),
('JORGE RIVAS R','jorge-rivas-r'),
('JORGE SÁNCHEZ F.','jorge-sanchez-f'),
('JOSÉ MARTINEZ A','jose-martinez-a'),
('JUAN SANCHEZ P','juan-sanchez-p'),
('LENISS CESPEDES A.','leniss-cespedes-a'),
('MAURICIO QUEZADA B.','mauricio-quezada-b'),
('RODRIGO MUÑOZ M.','rodrigo-munoz-m'),
('SEBASTIAN ORDOÑEZ N.','sebastian-ordonez-n')
) v(name,slug);
get diagnostics n=row_count;
if n<>24 then raise exception 'Invalid squad count'; end if;
end $import$;
