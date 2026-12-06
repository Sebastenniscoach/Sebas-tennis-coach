-- SEBT · Mejoras v6: el coach edita servicios (tipo de clase, precio, duración, cupo) y categorías desde el panel.
-- Se puede ejecutar más de una vez. No borra datos.
alter table public.services add column if not exists description text;
alter table public.services enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='services' and cmd in ('SELECT','ALL') and 'anon' = any(roles)) then
    create policy sebt_public_read on public.services for select to anon, authenticated using (true); end if;
  if not exists (select 1 from pg_policies where tablename='services' and policyname='sebt_coach_all') then
    create policy sebt_coach_all on public.services for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
  if not exists (select 1 from pg_policies where tablename='academy_categories' and policyname='coach_all') then
    create policy coach_all on public.academy_categories for all to authenticated using (public.is_coach()) with check (public.is_coach()); end if;
end $$;
select 'Mejoras v6 instaladas ✅' as resultado;
