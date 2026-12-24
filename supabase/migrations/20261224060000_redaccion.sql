-- Redacción de informes con IA: período, textos propuestos con sus fuentes e historial de versiones.
alter table public.informes add column desde date, add column hasta date, add check (hasta >= desde);

-- Quién trabaja en un informe: su autor, o ECOM si no lo escribe IALAB. Quien lo recibe no ve este material.
create function app.trabaja_informe(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.es('admin','ecom','ialab') and exists (select 1 from public.informes i join public.perfiles p on p.id = i.autor
    where i.id = p_id and (i.autor = auth.uid() or (app.gestiona() and p.rol <> 'ialab'))) $$;

create table public.informe_redacciones (
  id uuid primary key default gen_random_uuid(), informe_id uuid not null references public.informes(id) on delete cascade,
  autor uuid not null references public.perfiles(id), autor_nombre text not null default '',
  alcance text not null check (alcance in ('completo','seccion')), revisada boolean not null default false,
  cuerpo text not null, traza jsonb not null default '[]', faltan jsonb not null default '[]', cambios jsonb not null default '[]',
  notas text not null default '', modelo text not null, creado timestamptz not null default now());
create index on public.informe_redacciones(informe_id, creado);
create index on public.informe_redacciones(autor, creado);
create table public.informe_versiones (
  id uuid primary key default gen_random_uuid(), informe_id uuid not null references public.informes(id) on delete cascade,
  cuerpo text not null, autor_nombre text not null default '', creado timestamptz not null default now());
create index on public.informe_versiones(informe_id, creado);

create function app.versionar_informe() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.informe_versiones(informe_id, cuerpo, autor_nombre)
    values (old.id, old.cuerpo, coalesce((select nombre from public.perfiles where id = auth.uid()), ''));
  return null;
end $$;
create trigger versionar after update of cuerpo on public.informes for each row
  when (old.cuerpo is distinct from new.cuerpo and btrim(old.cuerpo) <> '') execute function app.versionar_informe();

create function public.usos_redactor() returns int language sql stable security definer set search_path = '' as
$$ select count(*)::int from public.informe_redacciones where autor = (select auth.uid()) and creado > now() - interval '1 day' $$;

do $$ declare t text; begin
  foreach t in array array['informe_redacciones','informe_versiones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using (app.trabaja_informe(informe_id))', t);
  end loop; end $$;
grant select, insert, update on public.informe_redacciones to service_role;
revoke all on function app.trabaja_informe(uuid), app.versionar_informe(), public.usos_redactor() from public, anon;
grant execute on function app.trabaja_informe(uuid), public.usos_redactor() to authenticated;
