-- Ecosistema IA Chaco: esquema y permisos por rol.
-- Los permisos se aplican acá (RLS), no en la interfaz.
create schema if not exists app;

create type public.rol as enum ('admin','ecom','ialab','fonplata','inscripto');

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null, nombre text not null default '', rol public.rol not null,
  activo boolean not null default true, creado timestamptz not null default now());

create table public.invitaciones (
  email text primary key check (email = lower(btrim(email)) and email like '%@%'),
  nombre text not null default '', rol public.rol not null check (rol <> 'inscripto'),
  creado timestamptz not null default now());

create table public.ediciones (
  id text primary key, nombre text not null, sede text not null, sesiones date[] not null default '{}',
  estado text not null default 'convocatoria' check (estado in ('convocatoria','en_curso','finalizada')),
  umbral numeric not null default 0.8 check (umbral > 0 and umbral <= 1), nota text);

create table public.personas (
  id uuid primary key default gen_random_uuid(), dni text unique, nombre text not null,
  emails text[] not null default '{}', telefono text, municipio text, categoria text, entidad text,
  condicion text, area text, observaciones text, verificar boolean not null default false);

create table public.inscripciones (
  id uuid primary key default gen_random_uuid(),
  edicion_id text not null references public.ediciones(id), persona_id uuid not null references public.personas(id) on delete cascade,
  en_listado text, fuente text, unique (edicion_id, persona_id));
create index on public.inscripciones(persona_id);

create table public.asistencias (
  inscripcion_id uuid references public.inscripciones(id) on delete cascade, sesion int check (sesion > 0),
  primary key (inscripcion_id, sesion));

create table public.proyecto (
  id int primary key default 1 check (id = 1), nombre text not null, descripcion text not null default '',
  etapa text not null default 'formulacion' check (etapa in ('formulacion','aprobado','ejecucion','cerrado')), nota_etapa text not null default '');
create table public.componentes (id int primary key, nombre text not null, objetivo text not null);
create table public.actividades (
  id text primary key, componente_id int not null references public.componentes(id), titulo text not null,
  responsable text not null, mes_inicio int not null check (mes_inicio between 1 and 9), mes_fin int not null check (mes_fin between 1 and 9),
  estado text not null default 'pendiente' check (estado in ('pendiente','en_curso','completada','demorada')),
  check (mes_fin >= mes_inicio));
create table public.productos (
  id int primary key, componente_id int not null references public.componentes(id), titulo text not null, responsable text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_elaboracion','en_revision','aprobado')), enlace text check (enlace is null or enlace ~ '^https://'));
create table public.metas (
  id int primary key, componente_id int not null references public.componentes(id), indicador text not null,
  meta text not null, objetivo numeric not null, actual numeric not null default 0 check (actual >= 0));
create table public.rubros (
  id int primary key, componente_id int not null references public.componentes(id), detalle text not null,
  monto numeric not null, ejecutado numeric not null default 0 check (ejecutado >= 0));
create table public.desembolsos (
  id int primary key, version text not null check (version in ('perfil','propuesta')), tramo int not null,
  pct int not null, mes text not null, condicion text not null, monto numeric not null,
  estado text not null default 'previsto' check (estado in ('previsto','solicitado','recibido')),
  visible_fonplata boolean not null default false);
create table public.riesgos (id int primary key, riesgo text not null, mitigacion text not null,
  nivel text not null default 'sin_evaluar' check (nivel in ('sin_evaluar','bajo','medio','alto')));

create table public.asuntos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('observacion','consulta','definicion','dato')),
  titulo text not null, detalle text not null default '', responsable text not null default 'ECOM', vence date,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_preparacion','respondido','cerrado')),
  respuesta text not null default '', visible_fonplata boolean not null default false,
  orden int not null default 100, creado timestamptz not null default now());
-- Notas de trabajo: tabla aparte porque RLS filtra filas, no columnas.
create table public.asunto_notas (
  id uuid primary key default gen_random_uuid(), asunto_id uuid not null references public.asuntos(id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfiles(id), autor_nombre text not null default '',
  texto text not null check (btrim(texto) <> ''), creado timestamptz not null default now());
create index on public.asunto_notas(asunto_id);

create table public.informes (
  id uuid primary key default gen_random_uuid(), titulo text not null check (btrim(titulo) <> ''),
  tipo text not null check (tipo in ('avance','formacion','financiero','respuesta','cierre')), periodo text not null default '',
  cuerpo text not null default '', datos jsonb not null default '{}',
  estado text not null default 'borrador' check (estado in ('borrador','presentado')),
  para_ialab boolean not null default false, para_fonplata boolean not null default false,
  autor uuid not null default auth.uid() references public.perfiles(id), autor_nombre text not null default '',
  creado timestamptz not null default now(), presentado timestamptz);
create table public.informe_acuses (
  id uuid primary key default gen_random_uuid(), informe_id uuid not null references public.informes(id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfiles(id), autor_nombre text not null default '',
  resultado text not null check (resultado in ('recibido','aprobado','observado')), comentario text not null default '',
  creado timestamptz not null default now(), check (resultado <> 'observado' or btrim(comentario) <> ''));
create index on public.informe_acuses(informe_id);

create table public.hilos (
  id uuid primary key default gen_random_uuid(), asunto text not null check (btrim(asunto) <> ''),
  canal text not null check (canal in ('ecom','ialab','fonplata','todos','consulta')),
  autor uuid not null default auth.uid() references public.perfiles(id), autor_nombre text not null default '',
  cerrado boolean not null default false, creado timestamptz not null default now(), actividad timestamptz not null default now());
create table public.mensajes (
  id uuid primary key default gen_random_uuid(), hilo_id uuid not null references public.hilos(id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfiles(id), autor_nombre text not null default '',
  texto text not null check (btrim(texto) <> '' and length(texto) <= 5000), creado timestamptz not null default now());
create index on public.mensajes(hilo_id, creado);

create table public.comunicados (
  id uuid primary key default gen_random_uuid(), titulo text not null check (btrim(titulo) <> ''), cuerpo text not null,
  edicion_id text references public.ediciones(id), autor_nombre text not null default '', creado timestamptz not null default now());

create table public.auditoria (
  id bigint generated always as identity primary key, momento timestamptz not null default now(),
  usuario text not null, tabla text not null, accion text not null, registro text);

-- ---------- Identidad ----------
create function app.mi_rol() returns public.rol language sql stable security definer set search_path = '' as
$$ select rol from public.perfiles where id = (select auth.uid()) and activo $$;
create function app.gestiona() returns boolean language sql stable set search_path = '' as
$$ select coalesce(app.mi_rol() in ('admin','ecom'), false) $$;
create function app.es(variadic r public.rol[]) returns boolean language sql stable set search_path = '' as
$$ select coalesce(app.mi_rol() = any(r), false) $$;

-- Persona vinculada: solo si el correo identifica a una única persona.
create function app.mi_persona() returns uuid language sql stable security definer set search_path = '' as $$
  select (array_agg(p.id))[1] from public.personas p
  where p.emails @> array[(select lower(u.email) from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null)]
  having count(*) = 1 $$;

create function app.mis_ediciones() returns table (edicion_id text) language sql stable security definer set search_path = '' as
$$ select i.edicion_id from public.inscripciones i where i.persona_id = app.mi_persona() $$;

-- Alta automática: solo con correo confirmado y previamente invitado o inscripto.
create function app.alta_usuario() returns trigger language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones; n text; c int;
begin
  if new.email_confirmed_at is null then return new; end if;
  select * into i from public.invitaciones where email = lower(new.email);
  if found then
    insert into public.perfiles(id,email,nombre,rol) values (new.id, lower(new.email), coalesce(nullif(i.nombre,''), lower(new.email)), i.rol) on conflict (id) do nothing;
    return new;
  end if;
  select count(*), min(nombre) into c, n from public.personas where emails @> array[lower(new.email)];
  if c > 0 then
    insert into public.perfiles(id,email,nombre,rol) values (new.id, lower(new.email), case when c = 1 then n else lower(new.email) end, 'inscripto') on conflict (id) do nothing;
  end if;
  return new;
end $$;
create trigger alta_usuario after insert or update of email_confirmed_at on auth.users for each row execute function app.alta_usuario();

create function app.cuidar_admin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.rol = 'admin' and old.activo and (new.rol <> 'admin' or not new.activo)
     and not exists (select 1 from public.perfiles where rol = 'admin' and activo and id <> old.id) then
    raise exception 'Tiene que quedar al menos un administrador activo'; end if;
  return new;
end $$;
create trigger cuidar_admin before update on public.perfiles for each row execute function app.cuidar_admin();

-- Autoría y fechas las fija la base, no el navegador.
create function app.sellar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.autor_nombre := coalesce((select nombre from public.perfiles where id = auth.uid()), '');
    new.creado := now();
  end if;
  return new;
end $$;
create trigger sellar before insert on public.asunto_notas for each row execute function app.sellar();
create trigger sellar before insert on public.informes for each row execute function app.sellar();
create trigger sellar before insert on public.informe_acuses for each row execute function app.sellar();
create trigger sellar before insert on public.hilos for each row execute function app.sellar();
create trigger sellar before insert on public.mensajes for each row execute function app.sellar();
create trigger sellar before insert on public.comunicados for each row execute function app.sellar();

create function app.informe_fecha() returns trigger language plpgsql set search_path = '' as $$
begin
  new.presentado := case when new.estado = 'presentado' then now() end;
  if tg_op = 'UPDATE' then new.autor := old.autor; new.autor_nombre := old.autor_nombre; new.creado := old.creado; end if;
  return new;
end $$;
create trigger informe_fecha before insert or update on public.informes for each row execute function app.informe_fecha();

create function app.mover_hilo() returns trigger language plpgsql security definer set search_path = '' as
$$ begin update public.hilos set actividad = now() where id = new.hilo_id; return new; end $$;
create trigger mover_hilo after insert on public.mensajes for each row execute function app.mover_hilo();

create function app.auditar() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if auth.uid() is not null then
    insert into public.auditoria(usuario,tabla,accion,registro) values
      (coalesce((select email from public.perfiles where id = auth.uid()), auth.uid()::text), tg_table_name, lower(tg_op), coalesce(r->>'id', r->>'email', r->>'inscripcion_id'));
  end if;
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['proyecto','perfiles','invitaciones','ediciones','personas','inscripciones','asistencias','actividades','productos','metas','rubros','desembolsos','riesgos','asuntos','informes','informe_acuses','comunicados'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function app.auditar()', t); end loop; end $$;

-- ---------- Permisos ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename = any(array['proyecto','perfiles','invitaciones','ediciones','personas','inscripciones','asistencias','componentes','actividades','productos','metas','rubros','desembolsos','riesgos','asuntos','asunto_notas','informes','informe_acuses','hilos','mensajes','comunicados','auditoria']) loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t); end loop;
  -- Plan del proyecto: lo leen las tres instituciones, lo edita ECOM.
  foreach t in array array['proyecto','componentes','actividades','productos','metas','rubros','riesgos'] loop
    execute format('create policy leer on public.%I for select to authenticated using (app.es(''admin'',''ecom'',''ialab'',''fonplata''))', t);
    if t <> 'componentes' then
      execute format('create policy editar on public.%I for update to authenticated using (app.gestiona()) with check (app.gestiona())', t); end if; end loop;
  -- Datos personales: solo ECOM.
  foreach t in array array['personas','inscripciones','asistencias'] loop
    execute format('create policy gestion on public.%I for all to authenticated using (app.gestiona()) with check (app.gestiona())', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t); end loop;
end $$;
grant usage on schema app to authenticated;
revoke all on all functions in schema app from public, anon;
grant execute on function app.mi_rol(), app.gestiona(), app.es(public.rol[]), app.mi_persona(), app.mis_ediciones() to authenticated;

grant update (estado, responsable, mes_inicio, mes_fin) on public.actividades to authenticated;
grant update (estado, responsable, enlace) on public.productos to authenticated;
grant update (etapa, nota_etapa) on public.proyecto to authenticated;
grant update (actual) on public.metas to authenticated;
grant update (ejecutado) on public.rubros to authenticated;
grant update (nivel, mitigacion) on public.riesgos to authenticated;

create policy leer on public.perfiles for select to authenticated using (id = (select auth.uid()) or app.gestiona());
create policy administrar on public.perfiles for update to authenticated using (app.es('admin')) with check (app.es('admin'));
grant update (rol, activo, nombre) on public.perfiles to authenticated;
create policy administrar on public.invitaciones for all to authenticated using (app.es('admin')) with check (app.es('admin'));
grant insert, update, delete on public.invitaciones to authenticated;

create policy leer on public.ediciones for select to authenticated using (app.es('admin','ecom','ialab'));
create policy editar on public.ediciones for update to authenticated using (app.gestiona()) with check (app.gestiona());
create policy crear on public.ediciones for insert to authenticated with check (app.gestiona());
grant insert, update on public.ediciones to authenticated;

create policy leer on public.desembolsos for select to authenticated using (app.es('admin','ecom','ialab') or (visible_fonplata and app.es('fonplata')));
create policy editar on public.desembolsos for update to authenticated using (app.gestiona()) with check (app.gestiona());
grant update (estado, visible_fonplata) on public.desembolsos to authenticated;

create policy leer on public.asuntos for select to authenticated using (app.es('admin','ecom','ialab') or (visible_fonplata and app.es('fonplata')));
create policy crear on public.asuntos for insert to authenticated with check (app.gestiona());
create policy editar on public.asuntos for update to authenticated using (app.gestiona()) with check (app.gestiona());
grant insert, update on public.asuntos to authenticated;
create policy leer on public.asunto_notas for select to authenticated using (app.es('admin','ecom','ialab'));
create policy crear on public.asunto_notas for insert to authenticated with check (app.es('admin','ecom','ialab') and autor = (select auth.uid()));
grant insert (asunto_id, texto) on public.asunto_notas to authenticated;

-- Informes: un informe presentado no se modifica más. IALAB no presenta directo a FONPLATA.
create policy leer on public.informes for select to authenticated using (
  (app.gestiona() and (estado = 'presentado' or autor = (select auth.uid()) or not exists (select 1 from public.perfiles p where p.id = informes.autor and p.rol = 'ialab')))
  or (app.es('ialab') and (autor = (select auth.uid()) or (estado = 'presentado' and para_ialab)))
  or (app.es('fonplata') and estado = 'presentado' and para_fonplata));
create policy crear on public.informes for insert to authenticated with check (
  autor = (select auth.uid()) and estado = 'borrador' and (app.gestiona() or (app.es('ialab') and not para_fonplata)));
create policy editar on public.informes for update to authenticated
  using (estado = 'borrador' and (app.gestiona() or (app.es('ialab') and autor = (select auth.uid()))))
  with check (app.gestiona() or (app.es('ialab') and autor = (select auth.uid()) and not para_fonplata));
create policy borrar on public.informes for delete to authenticated using (estado = 'borrador' and autor = (select auth.uid()));
grant insert, update, delete on public.informes to authenticated;
create policy leer on public.informe_acuses for select to authenticated using (exists (select 1 from public.informes i where i.id = informe_id));
create policy crear on public.informe_acuses for insert to authenticated with check (
  autor = (select auth.uid()) and exists (select 1 from public.informes i where i.id = informe_id and i.estado = 'presentado' and i.autor <> (select auth.uid())));
grant insert (informe_id, resultado, comentario) on public.informe_acuses to authenticated;

create policy leer on public.hilos for select to authenticated using (
  app.gestiona() or (app.es('ialab') and canal in ('ialab','todos','consulta')) or (app.es('fonplata') and canal in ('fonplata','todos'))
  or (app.es('inscripto') and canal = 'consulta' and autor = (select auth.uid())));
create policy crear on public.hilos for insert to authenticated with check (autor = (select auth.uid()) and (
  (app.gestiona() and canal <> 'consulta') or (app.es('ialab') and canal in ('ialab','todos')) or (app.es('fonplata') and canal in ('fonplata','todos'))
  or (app.es('inscripto') and canal = 'consulta')));
create policy cerrar on public.hilos for update to authenticated using (app.gestiona()) with check (app.gestiona());
grant insert (asunto, canal), update (cerrado) on public.hilos to authenticated;
create policy leer on public.mensajes for select to authenticated using (exists (select 1 from public.hilos h where h.id = hilo_id));
create policy crear on public.mensajes for insert to authenticated with check (
  autor = (select auth.uid()) and exists (select 1 from public.hilos h where h.id = hilo_id and not h.cerrado));
grant insert (hilo_id, texto) on public.mensajes to authenticated;

create policy leer on public.comunicados for select to authenticated using (
  app.es('admin','ecom','ialab') or (app.es('inscripto') and (edicion_id is null or edicion_id in (select e.edicion_id from app.mis_ediciones() e))));
create policy crear on public.comunicados for insert to authenticated with check (app.gestiona());
create policy borrar on public.comunicados for delete to authenticated using (app.gestiona());
grant insert (titulo, cuerpo, edicion_id), delete on public.comunicados to authenticated;

create policy leer on public.auditoria for select to authenticated using (app.es('admin'));

-- ---------- Consultas controladas ----------
-- Resumen sin datos personales: es lo único de formación que ve FONPLATA.
create function public.resumen_ediciones() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.es('admin','ecom','ialab','fonplata') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(x order by x->>'id'), '[]') from (
    with base as (
      select i.edicion_id, i.id, coalesce(p.municipio,'Sin dato') municipio, coalesce(p.entidad,'Sin dato') entidad, p.verificar, i.en_listado,
        (select count(*) from public.asistencias a where a.inscripcion_id = i.id)::int asistio
      from public.inscripciones i join public.personas p on p.id = i.persona_id)
    select jsonb_build_object('id', e.id, 'nombre', e.nombre, 'sede', e.sede, 'estado', e.estado, 'sesiones', e.sesiones, 'umbral', e.umbral, 'nota', case when app.es('admin','ecom','ialab') then e.nota end,
      'personas', (select count(*) from base b where b.edicion_id = e.id),
      'verificar', (select count(*) from base b where b.edicion_id = e.id and b.verificar),
      'cumplen', (select count(*) from base b where b.edicion_id = e.id and cardinality(e.sesiones) > 0 and b.asistio >= ceil(e.umbral * cardinality(e.sesiones))),
      'por_cantidad', (select coalesce(jsonb_object_agg(k, c), '{}') from (select asistio k, count(*) c from base b where b.edicion_id = e.id group by 1) q),
      'por_sesion', (select coalesce(jsonb_object_agg(k, c), '{}') from (select a.sesion k, count(*) c from public.asistencias a join base b on b.id = a.inscripcion_id where b.edicion_id = e.id group by 1) q),
      'municipios', (select coalesce(jsonb_agg(jsonb_build_object('n', municipio, 'c', c) order by c desc, municipio), '[]') from (select municipio, count(*) c from base b where b.edicion_id = e.id group by 1) q),
      'entidades', (select coalesce(jsonb_agg(jsonb_build_object('n', entidad, 'c', c) order by c desc, entidad), '[]') from (select entidad, count(*) c from base b where b.edicion_id = e.id group by 1) q)
    ) x from public.ediciones e) t);
end $$;

-- Nómina: ECOM la ve completa; IALAB sin DNI, teléfono, correo ni observaciones.
create function public.nomina(p_edicion text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c boolean := app.gestiona();
begin
  if not app.es('admin','ecom','ialab') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'nombre', p.nombre, 'municipio', p.municipio, 'entidad', p.entidad, 'en_listado', i.en_listado, 'verificar', p.verificar,
      'dni', case when c then p.dni end, 'emails', case when c then to_jsonb(p.emails) end, 'telefono', case when c then p.telefono end, 'observaciones', case when c then p.observaciones end,
      'sesiones', (select coalesce(jsonb_agg(a.sesion order by a.sesion), '[]') from public.asistencias a where a.inscripcion_id = i.id)) order by p.nombre), '[]')
    from public.inscripciones i join public.personas p on p.id = i.persona_id where i.edicion_id = p_edicion);
end $$;

-- Portal del inscripto: únicamente lo propio.
create function public.mi_participacion() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.es('inscripto') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('edicion', e.nombre, 'sede', e.sede, 'fechas', e.sesiones, 'umbral', e.umbral, 'estado', e.estado, 'nombre', p.nombre, 'municipio', p.municipio,
      'sesiones', (select coalesce(jsonb_agg(a.sesion order by a.sesion), '[]') from public.asistencias a where a.inscripcion_id = i.id)) order by e.id), '[]')
    from public.personas p join public.inscripciones i on i.persona_id = p.id join public.ediciones e on e.id = i.edicion_id where p.id = app.mi_persona());
end $$;
revoke all on function public.resumen_ediciones(), public.nomina(text), public.mi_participacion() from public, anon;
grant execute on function public.resumen_ediciones(), public.nomina(text), public.mi_participacion() to authenticated;
