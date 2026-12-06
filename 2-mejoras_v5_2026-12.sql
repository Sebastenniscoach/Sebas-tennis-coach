-- SEBT · Mejoras v5 (diciembre 2026): puntos SEBT, misiones, racha diaria,
-- recompensas, ligas por grupo y avatar de la tarjeta de jugador.
-- Requiere haber ejecutado antes mejoras_v4_2026-12.sql. Se puede ejecutar más de una vez.

alter table public.profiles add column if not exists avatar text;

create table if not exists public.missions (
  id bigint generated always as identity primary key,
  title text not null,
  description text,
  points int not null default 20 check (points between 1 and 500),
  week_start date not null default (date_trunc('week', now() at time zone 'America/Mexico_City'))::date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.mission_done (
  id bigint generated always as identity primary key,
  mission_id bigint not null references public.missions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  done_at timestamptz not null default now(),
  unique (mission_id, user_id)
);
create table if not exists public.daily_streak (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null default (now() at time zone 'America/Mexico_City')::date,
  unique (user_id, day)
);
create table if not exists public.rewards (
  id bigint generated always as identity primary key,
  name text not null,
  cost int not null check (cost between 1 and 100000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.reward_claims (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reward_id bigint not null references public.rewards(id) on delete restrict,
  cost int not null,
  status text not null default 'pendiente' check (status in ('pendiente','entregado','cancelado')),
  created_at timestamptz not null default now()
);
alter table public.missions enable row level security;
alter table public.mission_done enable row level security;
alter table public.daily_streak enable row level security;
alter table public.rewards enable row level security;
alter table public.reward_claims enable row level security;

insert into public.rewards (name, cost)
select * from (values ('Tubo de pelotas', 300), ('Grip / cubregrip', 400), ('Playera SEBT', 1500), ('Clase extra con Sebastián', 2000)) v(name, cost)
where not exists (select 1 from public.rewards);

-- Las misiones y la racha solo se pueden marcar en la fecha correcta (no se adelantan ni se inventan días).
create or replace function public.mark_today() returns void
language sql security definer set search_path = public as $$
  insert into public.daily_streak (user_id, day)
  values (auth.uid(), (now() at time zone 'America/Mexico_City')::date)
  on conflict (user_id, day) do nothing;
$$;
grant execute on function public.mark_today() to authenticated;

-- Puntos: asistencia 10 · misión (sus puntos) · día de racha 5 · torneo jugado 30 · partido ganado 10 · récord guardado en retos 3 (máx. 3 por día)
create or replace function public.points_of(p_user uuid, p_from date default '2000-01-01', p_to date default '2999-12-31')
returns int language sql stable security definer set search_path = public as $$
  select (
    coalesce((select count(*) * 10 from public.academy_attendance a join public.academy_players pl on pl.id = a.player_id
              where pl.profile_id = p_user and a.present and a.session_date between p_from and p_to), 0)
  + coalesce((select sum(m.points) from public.mission_done d join public.missions m on m.id = d.mission_id
              where d.user_id = p_user and (d.done_at at time zone 'America/Mexico_City')::date between p_from and p_to), 0)
  + coalesce((select count(*) * 5 from public.daily_streak s where s.user_id = p_user and s.day between p_from and p_to), 0)
  + coalesce((select count(*) * 30 + sum(r.wins) * 10 from public.academy_tournament_results r join public.academy_players pl on pl.id = r.player_id
              join public.academy_tournaments t on t.id = r.tournament_id
              where pl.profile_id = p_user and t.start_date between p_from and p_to), 0)
  + coalesce((select sum(least(n, 3)) * 3 from (select count(*) n from public.game_scores g where g.user_id = p_user
              and (g.created_at at time zone 'America/Mexico_City')::date between p_from and p_to
              group by (g.created_at at time zone 'America/Mexico_City')::date) x), 0)
  )::int;
$$;

create or replace function public.my_points()
returns table (earned int, spent int, balance int, month int, streak int)
language plpgsql stable security definer set search_path = public as $$
declare e int; s int; m int; k int := 0; d date := (now() at time zone 'America/Mexico_City')::date;
begin
  e := public.points_of(auth.uid());
  s := coalesce((select sum(cost) from public.reward_claims where user_id = auth.uid() and status <> 'cancelado'), 0);
  m := public.points_of(auth.uid(), date_trunc('month', d)::date, d);
  if not exists (select 1 from public.daily_streak where user_id = auth.uid() and day = d) then d := d - 1; end if;
  while exists (select 1 from public.daily_streak where user_id = auth.uid() and day = d) loop k := k + 1; d := d - 1; end loop;
  return query select e, s, e - s, m, k;
end $$;
grant execute on function public.my_points() to authenticated;

create or replace function public.claim_reward(p_reward bigint) returns text
language plpgsql security definer set search_path = public as $$
declare c int; b int;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  select cost into c from public.rewards where id = p_reward and active;
  if c is null then raise exception 'Recompensa no disponible'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  b := public.points_of(auth.uid()) - coalesce((select sum(cost) from public.reward_claims where user_id = auth.uid() and status <> 'cancelado'), 0);
  if b < c then raise exception 'Te faltan % puntos', c - b; end if;
  insert into public.reward_claims (user_id, reward_id, cost) values (auth.uid(), p_reward, c);
  return 'ok';
end $$;
grant execute on function public.claim_reward(bigint) to authenticated;

-- Liga por grupos del mes: suma de puntos del mes de los alumnos con cuenta vinculada.
create or replace function public.group_league()
returns table (group_id bigint, name text, members int, points int)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, count(distinct pl.profile_id)::int,
         coalesce(sum(public.points_of(pl.profile_id, date_trunc('month', now() at time zone 'America/Mexico_City')::date, (now() at time zone 'America/Mexico_City')::date)), 0)::int
  from public.academy_groups g
  left join (select distinct group_id, profile_id from public.academy_players where active and profile_id is not null) pl on pl.group_id = g.id
  where g.active
  group by g.id, g.name
  order by 4 desc;
$$;
grant execute on function public.group_league() to anon, authenticated;

-- Tabla de puntos para el coach.
create or replace function public.points_board()
returns table (user_id uuid, full_name text, balance int, month int)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name,
         public.points_of(p.id) - coalesce((select sum(cost) from public.reward_claims c where c.user_id = p.id and c.status <> 'cancelado'), 0),
         public.points_of(p.id, date_trunc('month', now() at time zone 'America/Mexico_City')::date, (now() at time zone 'America/Mexico_City')::date)
  from public.profiles p
  where public.is_coach()
  order by 4 desc
  limit 200;
$$;
grant execute on function public.points_board() to authenticated;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='missions' and policyname='read_all') then
    create policy read_all on public.missions for select to anon, authenticated using (active or public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='missions' and policyname='coach_all') then
    create policy coach_all on public.missions for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='mission_done' and policyname='own_read') then
    create policy own_read on public.mission_done for select to authenticated using (user_id = auth.uid() or public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='mission_done' and policyname='own_insert') then
    create policy own_insert on public.mission_done for insert to authenticated with check (user_id = auth.uid()
      and exists (select 1 from public.missions m where m.id = mission_id and m.active
                  and (now() at time zone 'America/Mexico_City')::date between m.week_start and m.week_start + 6)); end if;
  if not exists (select 1 from pg_policies where tablename='mission_done' and policyname='coach_delete') then
    create policy coach_delete on public.mission_done for delete to authenticated using (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='daily_streak' and policyname='own_read') then
    create policy own_read on public.daily_streak for select to authenticated using (user_id = auth.uid() or public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='rewards' and policyname='read_all') then
    create policy read_all on public.rewards for select to anon, authenticated using (active or public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='rewards' and policyname='coach_all') then
    create policy coach_all on public.rewards for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='reward_claims' and policyname='own_read') then
    create policy own_read on public.reward_claims for select to authenticated using (user_id = auth.uid() or public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='reward_claims' and policyname='coach_update') then
    create policy coach_update on public.reward_claims for update to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
end $$;

select 'Mejoras v5 instaladas ✅' as resultado;
