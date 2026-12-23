-- Independent of profile avatars and published wall photos.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('team-photo-bank','team-photo-bank',false,4000000,array['image/jpeg'])
on conflict (id) do nothing;

create or replace function private.photo_bank_admin(member_id text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles a
    join public.team_players m on m.team_id=a.team_id
    where a.id=(select auth.uid()) and a.role='admin' and a.onboarding_completed
      and m.is_active and m.id::text=member_id
  )
$$;
revoke all on function private.photo_bank_admin(text) from public, anon;
grant execute on function private.photo_bank_admin(text) to authenticated;

-- One object per roster member and pose. No signed or public URLs are stored.
drop policy if exists team_photo_bank_admin on storage.objects;
create policy team_photo_bank_admin on storage.objects for all to authenticated
using (
  bucket_id='team-photo-bank' and private.photo_bank_admin(split_part(name,'_',1))
)
with check (
  bucket_id='team-photo-bank' and name ~ '^[0-9a-f-]{36}_(portrait|arms|celebration|action)[.]jpg$'
  and private.photo_bank_admin(split_part(name,'_',1))
);

create table if not exists public.player_photo_choices (
  player_id uuid primary key references public.team_players(id) on delete cascade,
  birthday_slot text not null check (birthday_slot in ('portrait','arms','celebration','action'))
);
alter table public.player_photo_choices enable row level security;
revoke all on public.player_photo_choices from public, anon, authenticated;
grant select,insert,update,delete on public.player_photo_choices to authenticated;
drop policy if exists photo_choice_admin on public.player_photo_choices;
create policy photo_choice_admin on public.player_photo_choices for all to authenticated
using (private.photo_bank_admin(player_id::text))
with check (private.photo_bank_admin(player_id::text));
