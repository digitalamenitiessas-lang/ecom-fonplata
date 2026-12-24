-- Asistencia con QR y certificados verificables.
alter table public.asistencias add column origen text not null default 'manual' check (origen in ('manual','qr')), add column creado timestamptz, add column equipo uuid;
alter table public.asistencias alter column creado set default now();
revoke insert, update on public.asistencias from authenticated;
grant insert (inscripcion_id, sesion) on public.asistencias to authenticated;

-- ---------- Asistencia ----------
create table app.registros_qr (
  id uuid primary key default gen_random_uuid(), edicion_id text not null references public.ediciones(id) on delete cascade, sesion int not null, secreto text not null default gen_random_uuid()::text || gen_random_uuid()::text,
  autor uuid references public.perfiles(id), creado timestamptz not null default now(), cierra timestamptz not null);
create table app.qr_fallidos (registro uuid not null references app.registros_qr(id) on delete cascade, creado timestamptz not null default now());
create index on app.qr_fallidos(registro, creado);
alter table app.registros_qr enable row level security; alter table app.qr_fallidos enable row level security;

-- El código cambia cada 30 segundos y sirve durante 3 minutos, para dar tiempo a escribir el DNI.
create function app.codigo_qr(r app.registros_qr, p_ventana bigint) returns text language sql immutable set search_path = '' as
$$ select left(encode(sha256(convert_to(r.secreto || ':' || p_ventana, 'UTF8')), 'hex'), 16) $$;

create function public.abrir_asistencia(p_edicion text, p_sesion int, p_minutos int) returns uuid language plpgsql security definer set search_path = '' as $$
declare f date; r uuid;
begin
  if not app.es('admin','ecom','ialab') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  select sesiones[p_sesion] into f from public.ediciones where id = p_edicion;
  if f is null then raise exception 'Ese encuentro no existe'; end if;
  if exists (select 1 from public.ediciones where id = p_edicion and estado = 'finalizada') then raise exception 'La edición está finalizada'; end if;
  if f > (now() at time zone 'America/Argentina/Buenos_Aires')::date then raise exception 'Ese encuentro todavía no llegó'; end if;
  if p_minutos is null or p_minutos not between 5 and 240 then raise exception 'La duración va de 5 a 240 minutos'; end if;
  update app.registros_qr set cierra = now() where edicion_id = p_edicion and sesion = p_sesion and cierra > now();
  insert into app.registros_qr(edicion_id, sesion, autor, cierra) values (p_edicion, p_sesion, auth.uid(), now() + make_interval(mins => p_minutos)) returning id into r;
  return r;
end $$;

create function public.codigo_asistencia(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r app.registros_qr;
begin
  if not app.es('admin','ecom','ialab') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  select * into r from app.registros_qr where id = p_id; if not found then raise exception 'El registro no existe'; end if;
  return jsonb_build_object('codigo', case when r.cierra > now() then replace(r.id::text, '-', '') || app.codigo_qr(r, floor(extract(epoch from now()) / 30)::bigint) end, 'cierra', r.cierra,
    'presentes', (select count(*) from public.asistencias a join public.inscripciones i on i.id = a.inscripcion_id where i.edicion_id = r.edicion_id and a.sesion = r.sesion),
    'compartidos', (select count(*) from (select 1 from public.asistencias a join public.inscripciones i on i.id = a.inscripcion_id where i.edicion_id = r.edicion_id and a.sesion = r.sesion and a.equipo is not null group by a.equipo having count(*) > 1) x));
end $$;

create function public.cerrar_asistencia(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.es('admin','ecom','ialab') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  update app.registros_qr set cierra = now() where id = p_id and cierra > now();
end $$;

-- Pública: la usa quien escanea, con o sin usuario. No devuelve nombres ni ningún otro dato de la persona.
create function public.asistir(p_codigo text, p_dni text default null, p_equipo uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r app.registros_qr; v bigint := floor(extract(epoch from now()) / 30)::bigint; pid uuid; iid uuid; e public.ediciones; d text := regexp_replace(coalesce(p_dni, ''), '\D', '', 'g'); hechas int;
begin
  if p_codigo ~ '^[0-9a-f]{48}$' then select * into r from app.registros_qr where id = left(p_codigo, 32)::uuid; end if;
  if r.id is null or r.cierra <= now() then return jsonb_build_object('ok', false, 'motivo', 'cerrado'); end if;
  if not exists (select 1 from generate_series(v - 5, v) k where app.codigo_qr(r, k) = right(p_codigo, 16)) then return jsonb_build_object('ok', false, 'motivo', 'vencido'); end if;
  if (select count(*) from app.qr_fallidos where registro = r.id and creado > now() - interval '10 minutes') >= 100 then return jsonb_build_object('ok', false, 'motivo', 'limite'); end if;
  select * into e from public.ediciones where id = r.edicion_id;
  if d = '' and app.es('inscripto') then pid := app.mi_persona(); else select id into pid from public.personas where dni = d; end if;
  select id into iid from public.inscripciones where edicion_id = r.edicion_id and persona_id = pid;
  if iid is null then insert into app.qr_fallidos(registro) values (r.id); return jsonb_build_object('ok', false, 'motivo', 'no_inscripto'); end if;
  insert into public.asistencias(inscripcion_id, sesion, origen, equipo) values (iid, r.sesion, 'qr', p_equipo) on conflict do nothing;
  get diagnostics hechas = row_count;
  return jsonb_build_object('ok', true, 'ya', hechas = 0, 'curso', e.nombre, 'sede', e.sede, 'fecha', e.sesiones[r.sesion]);
end $$;

-- ---------- Certificados ----------
alter table public.ediciones add column horas int check (horas between 1 and 2000), add column firmas text not null default '' check (length(firmas) <= 600);
alter table public.inscripciones add column certificado_codigo text unique;
-- El número es correlativo; el código es al azar, para que nadie obtenga nombres probando números.
create function app.codigo_certificado() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.certificado is distinct from old.certificado then new.certificado_codigo := case when new.certificado is not null then upper(left(replace(gen_random_uuid()::text, '-', ''), 12)) end; end if;
  return new;
end $$;
create trigger codigo_certificado before update on public.inscripciones for each row execute function app.codigo_certificado();
update public.inscripciones set certificado_codigo = upper(left(replace(gen_random_uuid()::text, '-', ''), 12)) where certificado is not null;

-- Datos para armar el PDF: ECOM, de una edición o una persona; el inscripto, solo los suyos.
create function public.datos_certificados(p_edicion text default null, p_id uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (app.gestiona() or app.es('inscripto')) then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'nombre', p.nombre, 'dni', p.dni, 'numero', i.certificado, 'codigo', i.certificado_codigo, 'fecha', i.certificado_fecha, 'curso', e.nombre, 'sede', e.sede, 'programa', e.programa,
      'encuentros', cardinality(e.sesiones), 'horas', e.horas, 'firmas', e.firmas, 'aprobo', e.nota_minima is not null) order by p.nombre), '[]')
    from public.inscripciones i join public.personas p on p.id = i.persona_id join public.ediciones e on e.id = i.edicion_id
    where i.certificado is not null and (p_edicion is null or i.edicion_id = p_edicion) and (p_id is null or i.id = p_id)
      and case when app.gestiona() then p_edicion is not null or p_id is not null else i.persona_id = app.mi_persona() end);
end $$;

-- Pública: quien tiene el certificado puede comprobarlo.
create function public.verificar_certificado(p_codigo text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('valido', true, 'nombre', p.nombre, 'dni', right(p.dni, 3), 'numero', i.certificado, 'fecha', i.certificado_fecha, 'curso', e.nombre, 'sede', e.sede, 'horas', e.horas)
    from public.inscripciones i join public.personas p on p.id = i.persona_id join public.ediciones e on e.id = i.edicion_id
    where i.certificado is not null and i.certificado_codigo = upper(regexp_replace(p_codigo, '[^0-9A-Fa-f]', '', 'g'))), '{"valido":false}'::jsonb)
$$;

revoke all on function app.codigo_qr(app.registros_qr, bigint), app.codigo_certificado() from public;
revoke all on function public.abrir_asistencia(text, int, int), public.codigo_asistencia(uuid), public.cerrar_asistencia(uuid), public.asistir(text, text, uuid), public.datos_certificados(text, uuid), public.verificar_certificado(text) from public, anon;
grant execute on function public.abrir_asistencia(text, int, int), public.codigo_asistencia(uuid), public.cerrar_asistencia(uuid), public.datos_certificados(text, uuid) to authenticated;
grant execute on function public.asistir(text, text, uuid), public.verificar_certificado(text) to anon, authenticated;

create or replace function public.mi_participacion() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.es('inscripto') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('inscripcion', i.id, 'edicion', e.nombre, 'sede', e.sede, 'fechas', e.sesiones, 'umbral', e.umbral, 'estado', e.estado, 'evaluacion', i.evaluacion, 'certificado', i.certificado, 'certificado_fecha', i.certificado_fecha, 'nombre', p.nombre, 'municipio', p.municipio,
      'sesiones', (select coalesce(jsonb_agg(a.sesion order by a.sesion), '[]') from public.asistencias a where a.inscripcion_id = i.id)) order by e.id), '[]')
    from public.personas p join public.inscripciones i on i.persona_id = p.id join public.ediciones e on e.id = i.edicion_id where p.id = app.mi_persona());
end $$;
