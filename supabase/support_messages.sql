-- Faol — foydalanuvchi ↔ admin yozishmasi (schema.sql va admin.sql dan keyin; qayta ishga tushirsa ham xavfsiz).
-- Har bir foydalanuvchining admin bilan bitta suhbati bor: user_id — suhbat egasi,
-- sender — kim yozgani ('user' yoki 'admin').

create table if not exists public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  sender      text not null check (sender in ('user', 'admin')),
  body        text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at  timestamptz not null default now(),
  read_at     timestamptz
);

create index if not exists support_messages_user_created_idx
  on public.support_messages (user_id, created_at);

alter table public.support_messages enable row level security;

-- Foydalanuvchi faqat o'z suhbatini, admin — hammasini ko'radi.
drop policy if exists "support: ko'rish" on public.support_messages;
create policy "support: ko'rish" on public.support_messages
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Foydalanuvchi faqat o'z nomidan, admin faqat "admin" sifatida yozadi.
drop policy if exists "support: yozish" on public.support_messages;
create policy "support: yozish" on public.support_messages
  for insert to authenticated
  with check (
    (sender = 'user' and user_id = auth.uid())
    or (sender = 'admin' and public.is_admin())
  );

-- "O'qildi" belgisi: foydalanuvchi admin xabarlarini, admin foydalanuvchi xabarlarini belgilaydi.
drop policy if exists "support: o'qildi" on public.support_messages;
create policy "support: o'qildi" on public.support_messages
  for update to authenticated
  using ((sender = 'admin' and user_id = auth.uid()) or (sender = 'user' and public.is_admin()))
  with check ((sender = 'admin' and user_id = auth.uid()) or (sender = 'user' and public.is_admin()));

drop policy if exists "support: admin o'chiradi" on public.support_messages;
create policy "support: admin o'chiradi" on public.support_messages
  for delete to authenticated using (public.is_admin());

-- Vaqt serverda qo'yiladi; o'zgartirishda faqat read_at o'zgaradi.
create or replace function public.support_messages_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.read_at := null;
    new.body := btrim(new.body);
  else
    new.user_id := old.user_id;
    new.sender := old.sender;
    new.body := old.body;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists support_messages_guard on public.support_messages;
create trigger support_messages_guard
  before insert or update on public.support_messages
  for each row execute function public.support_messages_guard();

-- ============================================================ ruxsatlar
grant select, insert, delete on public.support_messages to authenticated;
grant update (read_at) on public.support_messages to authenticated;
revoke all on public.support_messages from anon;

-- ============================================================ realtime
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'support_messages') then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end $$;
