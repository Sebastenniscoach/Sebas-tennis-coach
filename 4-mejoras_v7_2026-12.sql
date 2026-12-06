-- SEBT · Mejoras v7: avatar con desbloqueos y duelos entre compañeros de grupo.
-- Requiere haber ejecutado antes v4, v5 y v6. Se puede ejecutar más de una vez.

create table if not exists public.duels (
  id bigint generated always as identity primary key,
  game text not null check (game in ('saque','volea','derecha','trivia')),
  challenger uuid not null references auth.users(id) on delete cascade,
  rival uuid not null references auth.users(id) on delete cascade,
  challenger_name text not null,
  rival_name text not null,
  challenger_score int not null check (challenger_score between 0 and 300),
  rival_score int check (rival_score between 0 and 300),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists duels_rival on public.duels (rival, answered_at);
create index if not exists duels_challenger on public.duels (challenger, created_at desc);
alter table public.duels enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='duels' and policyname='own_read') then
    create policy own_read on public.duels for select to authenticated using (challenger = auth.uid() or rival = auth.uid() or public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='duels' and policyname='coach_delete') then
    create policy coach_delete on public.duels for delete to authenticated using (public.is_coach()); end if;
end $$;

create or replace function public.short_name(n text) returns text language sql immutable as $$
  select left(trim(split_part(coalesce(nullif(trim(n), ''), 'Jugador'), ' ', 1) ||
         case when split_part(trim(n), ' ', 2) <> '' then ' ' || left(split_part(trim(n), ' ', 2), 1) || '.' else '' end), 20);
$$;

-- Compañeros de mis grupos (solo nombre corto; sin teléfonos ni datos personales).
create or replace function public.group_mates()
returns table (user_id uuid, nombre text, grupo text)
language sql stable security definer set search_path = public as $$
  select distinct on (o.profile_id) o.profile_id, public.short_name(coalesce(pr.full_name, o.full_name)), g.name
  from public.academy_players me
  join public.academy_players o on o.group_id = me.group_id and o.active and o.profile_id is not null and o.profile_id <> auth.uid()
  left join public.academy_groups g on g.id = me.group_id
  left join public.profiles pr on pr.id = o.profile_id
  where me.profile_id = auth.uid() and me.group_id is not null and me.active
  order by o.profile_id;
$$;
grant execute on function public.group_mates() to authenticated;

create or replace function public.create_duel(p_rival uuid, p_game text, p_score int) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  if not exists (select 1 from public.group_mates() m where m.user_id = p_rival) then raise exception 'Solo puedes retar a compañeros de tu grupo'; end if;
  if (select count(*) from public.duels where challenger = auth.uid() and created_at > now() - interval '1 day') >= 10 then raise exception 'Máximo 10 retos al día'; end if;
  insert into public.duels (game, challenger, rival, challenger_name, rival_name, challenger_score)
  values (p_game, auth.uid(), p_rival,
          public.short_name((select full_name from public.profiles where id = auth.uid())),
          (select m.nombre from public.group_mates() m where m.user_id = p_rival limit 1),
          least(greatest(p_score, 0), 300))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.create_duel(uuid, text, int) to authenticated;

create or replace function public.answer_duel(p_id bigint, p_score int) returns text
language plpgsql security definer set search_path = public as $$
declare d public.duels;
begin
  select * into d from public.duels where id = p_id and rival = auth.uid() and rival_score is null for update;
  if d.id is null then raise exception 'Este duelo ya se jugó o no es tuyo'; end if;
  update public.duels set rival_score = least(greatest(p_score, 0), 300), answered_at = now() where id = p_id;
  return case when p_score > d.challenger_score then 'ganaste' when p_score = d.challenger_score then 'empate' else 'perdiste' end;
end $$;
grant execute on function public.answer_duel(bigint, int) to authenticated;

-- Progreso para el avatar: mejor racha, clases asistidas y duelos ganados.
create or replace function public.my_progress()
returns table (best_streak int, clases int, duelos int)
language sql stable security definer set search_path = public as $$
  select
    coalesce((select max(n) from (select count(*) n from (select day - (row_number() over (order by day))::int g from public.daily_streak where user_id = auth.uid()) x group by g) y), 0)::int,
    (select count(*) from public.academy_attendance a join public.academy_players pl on pl.id = a.player_id where pl.profile_id = auth.uid() and a.present)::int,
    (select count(*) from public.duels where rival_score is not null and ((challenger = auth.uid() and challenger_score > rival_score) or (rival = auth.uid() and rival_score > challenger_score)))::int;
$$;
grant execute on function public.my_progress() to authenticated;

-- Puntos: se agregan 15 por duelo ganado (el resto igual que en v5).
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
  + coalesce((select count(*) * 15 from public.duels d where d.rival_score is not null
              and (d.answered_at at time zone 'America/Mexico_City')::date between p_from and p_to
              and ((d.challenger = p_user and d.challenger_score > d.rival_score) or (d.rival = p_user and d.rival_score > d.challenger_score))), 0)
  )::int;
$$;

select 'Mejoras v7 instaladas ✅' as resultado;
