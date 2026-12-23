-- Datos que completa ECOM y revisiones del asistente de IA. Internos: FONPLATA e inscriptos no acceden.
create table public.datos (
  id text primary key, grupo text not null, titulo text not null, ayuda text not null default '',
  tipo text not null check (tipo in ('texto','numero','lista')), columnas text[] not null default '{}',
  valor text not null default '' check (length(valor) <= 5000), filas jsonb not null default '[]' check (jsonb_typeof(filas) = 'array' and length(filas::text) <= 60000),
  fuente text not null default '', estado text not null default 'pendiente' check (estado in ('pendiente','en_preparacion','completada')),
  orden int not null default 100, actualizado timestamptz, actualizado_por text not null default '',
  check ((tipo = 'lista') = (cardinality(columnas) > 0)), check (tipo <> 'numero' or valor ~ '^[0-9]*$'));

create table public.revisiones (
  id uuid primary key default gen_random_uuid(), autor uuid not null references public.perfiles(id), autor_nombre text not null default '',
  pregunta text not null default '', resultado jsonb not null, modelo text not null, creado timestamptz not null default now());
create index on public.revisiones(autor, creado);

create function app.sellar_dato() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.actualizado := now();
  new.actualizado_por := coalesce((select nombre from public.perfiles where id = auth.uid()), '');
  return new;
end $$;
revoke all on function app.sellar_dato() from public, anon;
create trigger sellar_dato before update on public.datos for each row execute function app.sellar_dato();
create trigger auditar after insert or update or delete on public.datos for each row execute function app.auditar();

alter table public.datos enable row level security;
alter table public.revisiones enable row level security;
revoke all on public.datos, public.revisiones from anon, authenticated;
grant select on public.datos, public.revisiones to authenticated;
grant update (valor, filas, fuente, estado) on public.datos to authenticated;
create policy leer on public.datos for select to authenticated using (app.es('admin','ecom','ialab'));
create policy editar on public.datos for update to authenticated using (app.gestiona()) with check (app.gestiona());
-- La revisión puede citar borradores de ECOM: IALAB lee solo las que pidió.
create policy leer on public.revisiones for select to authenticated using (app.gestiona() or (app.es('ialab') and autor = (select auth.uid())));
-- Las escribe únicamente el servidor, para que nadie cargue un resultado falso.
grant select, insert on public.revisiones to service_role;

create function public.usos_asistente() returns int language sql stable set search_path = '' as
$$ select count(*)::int from public.revisiones where autor = (select auth.uid()) and creado > now() - interval '1 day' $$;
revoke all on function public.usos_asistente() from public, anon;
grant execute on function public.usos_asistente() to authenticated;
