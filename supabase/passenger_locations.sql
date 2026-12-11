-- Faol — yo'lovchining jonli joylashuvi (schema.sql va admin.sql dan keyin; qayta ishga tushirsa ham xavfsiz).
-- Qator faqat yo'lovchi o'zi "Joylashuvimni ko'rsatish"ni yoqqanda paydo bo'ladi, o'chirganda o'chadi.
-- Ism va telefon saqlanmaydi. 2 daqiqadan beri yangilanmagan joylashuvni haydovchilar ko'rmaydi.

create table if not exists public.passenger_locations (
  id          uuid primary key references auth.users (id) on delete cascade,
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  updated_at  timestamptz not null default now()
);

-- Vaqt doim serverniki.
create or replace function public.passenger_locations_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists passenger_locations_touch on public.passenger_locations;
create trigger passenger_locations_touch
  before insert or update on public.passenger_locations
  for each row execute function public.passenger_locations_touch();

alter table public.passenger_locations enable row level security;

-- O'zini doim, boshqalarni esa faqat bloklanmagan haydovchi va faqat yangi joylashuvni ko'radi.
drop policy if exists "passenger_locations: ko'rish" on public.passenger_locations;
create policy "passenger_locations: ko'rish" on public.passenger_locations
  for select to authenticated
  using (
    id = auth.uid()
    or (
      updated_at > now() - interval '2 minutes'
      and exists (select 1 from public.drivers d where d.id = auth.uid() and not d.blocked)
    )
  );

drop policy if exists "passenger_locations: yaratish" on public.passenger_locations;
create policy "passenger_locations: yaratish" on public.passenger_locations
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "passenger_locations: yangilash" on public.passenger_locations;
create policy "passenger_locations: yangilash" on public.passenger_locations
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "passenger_locations: o'chirish" on public.passenger_locations;
create policy "passenger_locations: o'chirish" on public.passenger_locations
  for delete to authenticated using (id = auth.uid());

-- ============================================================ ruxsatlar
grant select, insert, update, delete on public.passenger_locations to authenticated;
revoke all on public.passenger_locations from anon;

-- ============================================================ realtime
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'passenger_locations') then
    alter publication supabase_realtime add table public.passenger_locations;
  end if;
end $$;
