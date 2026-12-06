-- SEBT · Mejoras v4 (diciembre 2026)
-- Zona de retos, reto del mes, paquetes y saldo, pagos, lista de espera,
-- videos de corrección y encuesta de clase. Se puede ejecutar más de una vez.
-- No borra ni modifica datos existentes.

-- 1) Récords de los retos -------------------------------------------------
create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  player text not null check (char_length(player) between 1 and 20),
  score int not null check (score between 1 and 300),
  created_at timestamptz not null default now()
);
alter table public.game_scores add column if not exists game text not null default 'saque';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'game_scores_game_check') then
    alter table public.game_scores add constraint game_scores_game_check check (game in ('saque','volea','derecha','trivia'));
  end if;
end $$;
create index if not exists game_scores_game_week on public.game_scores (game, created_at desc, score desc);
alter table public.game_scores enable row level security;

-- 2) Ajustes de la app (reto del mes) -------------------------------------
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
insert into public.app_settings (key, value) values ('reto_mes', '"saque"') on conflict (key) do nothing;

-- 3) Paquetes de clases y pagos -------------------------------------------
create table if not exists public.academy_packages (
  id bigint generated always as identity primary key,
  player_id bigint not null references public.academy_players(id) on delete cascade,
  name text not null,
  classes_total int not null check (classes_total between 1 and 500),
  start_date date not null default current_date,
  end_date date,
  price_mxn numeric(10,2),
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.academy_payments (
  id bigint generated always as identity primary key,
  player_id bigint not null references public.academy_players(id) on delete cascade,
  package_id bigint references public.academy_packages(id) on delete set null,
  amount_mxn numeric(10,2) not null check (amount_mxn > 0),
  paid_on date not null default current_date,
  method text not null default 'transferencia' check (method in ('transferencia','efectivo','en_linea','otro')),
  concept text,
  created_at timestamptz not null default now()
);
alter table public.academy_packages enable row level security;
alter table public.academy_payments enable row level security;

-- Saldo: clases usadas = asistencias presentes (tenis) + reservas confirmadas ya pasadas,
-- dentro de las fechas del paquete.
create or replace function public.package_balance(p_player bigint)
returns table (package_id bigint, name text, classes_total int, used int, remaining int,
               start_date date, end_date date, price_mxn numeric, paid numeric, active boolean)
language sql stable security definer set search_path = public as $$
  select k.id, k.name, k.classes_total,
         u.n::int, greatest(k.classes_total - u.n, 0)::int,
         k.start_date, k.end_date, k.price_mxn,
         coalesce((select sum(pay.amount_mxn) from public.academy_payments pay where pay.package_id = k.id), 0),
         k.active
  from public.academy_packages k
  join public.academy_players pl on pl.id = k.player_id
  cross join lateral (
    select (select count(*) from public.academy_attendance a
             where a.player_id = k.player_id and a.present and a.kind = 'tenis'
               and a.session_date >= k.start_date
               and a.session_date <= coalesce(k.end_date, current_date))
         + (select count(*) from public.bookings b
             join public.availability av on av.id = b.availability_id
             where pl.profile_id is not null and b.player_id = pl.profile_id and b.status = 'confirmed'
               and av.starts_at < now()
               and (av.starts_at at time zone 'America/Mexico_City')::date >= k.start_date
               and (av.starts_at at time zone 'America/Mexico_City')::date <= coalesce(k.end_date, current_date)) as n
  ) u
  where k.player_id = p_player
    and (public.is_coach() or pl.profile_id = auth.uid())
  order by k.active desc, k.start_date desc;
$$;
grant execute on function public.package_balance(bigint) to authenticated;

-- 4) Lista de espera ------------------------------------------------------
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  availability_id bigint not null references public.availability(id) on delete cascade,
  player_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (availability_id, player_id)
);
alter table public.waitlist enable row level security;

-- Cupo usado por horario (sin datos personales), para mostrar "Cupo lleno".
create or replace function public.slot_usage()
returns table (availability_id bigint, used int)
language sql stable security definer set search_path = public as $$
  select b.availability_id, count(*)::int
  from public.bookings b
  join public.availability av on av.id = b.availability_id
  where b.status in ('pending','confirmed') and av.starts_at >= now()
  group by b.availability_id;
$$;
grant execute on function public.slot_usage() to anon, authenticated;

-- 5) Videos de corrección -------------------------------------------------
create table if not exists public.academy_videos (
  id bigint generated always as identity primary key,
  player_id bigint not null references public.academy_players(id) on delete cascade,
  title text not null,
  url text not null check (url ~* '^https://'),
  comment text,
  created_at timestamptz not null default now()
);
alter table public.academy_videos enable row level security;

-- 6) Encuesta de clase ----------------------------------------------------
create table if not exists public.class_feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  class_date date not null default current_date,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, class_date)
);
alter table public.class_feedback enable row level security;

-- 7) Permisos (RLS) -------------------------------------------------------
do $$ begin
  -- récords
  if not exists (select 1 from pg_policies where tablename='game_scores' and policyname='public_read') then
    create policy public_read on public.game_scores for select to anon, authenticated using (true); end if;
  if not exists (select 1 from pg_policies where tablename='game_scores' and policyname='own_insert') then
    create policy own_insert on public.game_scores for insert to authenticated with check (user_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename='game_scores' and policyname='coach_delete') then
    create policy coach_delete on public.game_scores for delete to authenticated using (public.is_coach()); end if;
  -- ajustes
  if not exists (select 1 from pg_policies where tablename='app_settings' and policyname='public_read') then
    create policy public_read on public.app_settings for select to anon, authenticated using (true); end if;
  if not exists (select 1 from pg_policies where tablename='app_settings' and policyname='coach_all') then
    create policy coach_all on public.app_settings for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  -- paquetes, pagos y videos: coach todo; alumno solo lo suyo
  if not exists (select 1 from pg_policies where tablename='academy_packages' and policyname='coach_all') then
    create policy coach_all on public.academy_packages for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='academy_packages' and policyname='player_own') then
    create policy player_own on public.academy_packages for select to authenticated
      using (exists (select 1 from public.academy_players p where p.id = player_id and p.profile_id = auth.uid())); end if;
  if not exists (select 1 from pg_policies where tablename='academy_payments' and policyname='coach_all') then
    create policy coach_all on public.academy_payments for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='academy_payments' and policyname='player_own') then
    create policy player_own on public.academy_payments for select to authenticated
      using (exists (select 1 from public.academy_players p where p.id = player_id and p.profile_id = auth.uid())); end if;
  if not exists (select 1 from pg_policies where tablename='academy_videos' and policyname='coach_all') then
    create policy coach_all on public.academy_videos for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='academy_videos' and policyname='player_own') then
    create policy player_own on public.academy_videos for select to authenticated
      using (exists (select 1 from public.academy_players p where p.id = player_id and p.profile_id = auth.uid())); end if;
  -- lista de espera y encuesta: cada quien lo suyo; coach ve todo
  if not exists (select 1 from pg_policies where tablename='waitlist' and policyname='own_all') then
    create policy own_all on public.waitlist for all to authenticated using (player_id = auth.uid()) with check (player_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename='waitlist' and policyname='coach_all') then
    create policy coach_all on public.waitlist for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='class_feedback' and policyname='own_insert') then
    create policy own_insert on public.class_feedback for insert to authenticated with check (user_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename='class_feedback' and policyname='own_read') then
    create policy own_read on public.class_feedback for select to authenticated using (user_id = auth.uid() or public.is_coach()); end if;
end $$;

select 'Mejoras v4 instaladas ✅' as resultado;
