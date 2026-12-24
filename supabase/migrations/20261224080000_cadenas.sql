-- Conversaciones entre personas elegidas y acciones con responsable y plazo dentro de cada conversación.
-- Una conversación entre personas la leen solo sus participantes: ni la administración ve una ajena.
alter table public.hilos drop constraint hilos_canal_check;
alter table public.hilos add constraint hilos_canal_check check (canal in ('ecom','ialab','fonplata','todos','consulta','personas'));
create table public.hilo_participantes (
  hilo_id uuid references public.hilos(id) on delete cascade, usuario uuid references public.perfiles(id) on delete cascade,
  desde timestamptz not null default now(), primary key (hilo_id, usuario));
create index on public.hilo_participantes(usuario);
create table public.hilo_acciones (
  id uuid primary key default gen_random_uuid(), hilo_id uuid not null references public.hilos(id) on delete cascade,
  texto text not null check (btrim(texto) <> '' and length(texto) <= 1000), vence date,
  responsable uuid not null references public.perfiles(id), responsable_nombre text not null,
  autor uuid not null default auth.uid() references public.perfiles(id), autor_nombre text not null default '', creado timestamptz not null default now(),
  hecha timestamptz, hecha_por text not null default '', resultado text not null default '' check (length(resultado) <= 2000));
create index on public.hilo_acciones(hilo_id);
create index on public.hilo_acciones(responsable) where hecha is null;
create table public.hilo_vistos (hilo_id uuid references public.hilos(id) on delete cascade, usuario uuid references public.perfiles(id) on delete cascade, visto timestamptz not null default now(), primary key (hilo_id, usuario));
create trigger sellar before insert on public.hilo_acciones for each row execute function app.sellar();

create function app.participa(p_hilo uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.hilo_participantes where hilo_id = p_hilo and usuario = auth.uid()) $$;
-- Quiénes pueden leer una conversación. Es la misma regla que aplica la política de lectura.
create function app.lectores(p_hilo uuid) returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(p.id), '{}') from public.hilos h join public.perfiles p on p.activo and case
    when h.canal = 'personas' then p.rol <> 'inscripto' and exists (select 1 from public.hilo_participantes x where x.hilo_id = h.id and x.usuario = p.id)
    when p.rol in ('admin','ecom') then true
    when p.rol = 'ialab' then h.canal in ('ialab','todos','consulta')
    when p.rol = 'fonplata' then h.canal in ('fonplata','todos')
    else h.canal = 'consulta' and h.autor = p.id end
  where h.id = p_hilo $$;

drop policy leer on public.hilos;
create policy leer on public.hilos for select to authenticated using (
  case when canal = 'personas' then app.es('admin','ecom','ialab','fonplata') and app.participa(id)
  else app.gestiona() or (app.es('ialab') and canal in ('ialab','todos','consulta')) or (app.es('fonplata') and canal in ('fonplata','todos'))
    or (app.es('inscripto') and canal = 'consulta' and autor = (select auth.uid())) end);
create policy sin_personas on public.hilos as restrictive for insert to authenticated with check (canal <> 'personas');
drop policy cerrar on public.hilos;
create policy cerrar on public.hilos for update to authenticated
  using (case when canal = 'personas' then autor = (select auth.uid()) and app.participa(id) else app.gestiona() end)
  with check (case when canal = 'personas' then autor = (select auth.uid()) and app.participa(id) else app.gestiona() end);

alter table public.hilo_participantes enable row level security;
alter table public.hilo_acciones enable row level security;
alter table public.hilo_vistos enable row level security;
revoke all on public.hilo_participantes, public.hilo_acciones, public.hilo_vistos from anon, authenticated;
grant select on public.hilo_participantes, public.hilo_acciones, public.hilo_vistos to authenticated;
create policy leer on public.hilo_participantes for select to authenticated using (exists (select 1 from public.hilos h where h.id = hilo_id));
create policy leer on public.hilo_acciones for select to authenticated using (app.es('admin','ecom','ialab','fonplata') and exists (select 1 from public.hilos h where h.id = hilo_id));
create policy leer on public.hilo_vistos for select to authenticated using (usuario = (select auth.uid()));

-- ---------- Conversaciones ----------
-- Nombre e institución de quienes trabajan en el proyecto. Los inscriptos no figuran ni lo consultan.
create function public.directorio() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.es('admin','ecom','ialab','fonplata') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'rol', rol) order by nombre), '[]') from public.perfiles where activo and rol <> 'inscripto');
end $$;
create function public.lectores_hilo(p_hilo uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (app.es('admin','ecom','ialab','fonplata') and auth.uid() = any(app.lectores(p_hilo))) then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'rol', rol) order by nombre), '[]') from public.perfiles where id = any(app.lectores(p_hilo)) and rol <> 'inscripto');
end $$;
create function app.elegidos(p_personas jsonb) returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare r uuid[];
begin
  select array_agg(p.id) into r from public.perfiles p where p.activo and p.rol <> 'inscripto' and p.id <> auth.uid() and p.id::text in (select jsonb_array_elements_text(p_personas));
  if r is null then raise exception 'Elija al menos una persona'; end if;
  return r;
end $$;
create function public.nueva_cadena(p_asunto text, p_personas jsonb, p_texto text) returns uuid language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if not app.es('admin','ecom','ialab','fonplata') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  insert into public.hilos(asunto, canal, autor) values (p_asunto, 'personas', auth.uid()) returning id into h;
  insert into public.hilo_participantes(hilo_id, usuario) select h, unnest(app.elegidos(p_personas) || auth.uid());
  insert into public.mensajes(hilo_id, autor, texto) values (h, auth.uid(), p_texto);
  return h;
end $$;
-- Quien se suma lee toda la cadena, y queda escrito quién lo sumó.
create function public.sumar_personas(p_hilo uuid, p_personas jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare n uuid[];
begin
  if not (app.es('admin','ecom','ialab','fonplata') and app.participa(p_hilo)) then raise exception 'Sin permiso' using errcode = '42501'; end if;
  if (select cerrado from public.hilos where id = p_hilo) then raise exception 'La conversación está cerrada'; end if;
  with x as (insert into public.hilo_participantes(hilo_id, usuario) select p_hilo, unnest(app.elegidos(p_personas)) on conflict do nothing returning usuario) select array_agg(usuario) into n from x;
  if n is null then raise exception 'Esas personas ya participan'; end if;
  insert into public.mensajes(hilo_id, autor, texto) values (p_hilo, auth.uid(), 'Sumó a la conversación a ' || (select string_agg(nombre, ', ' order by nombre) from public.perfiles where id = any(n)) || '.');
end $$;

create function public.ver_hilo(p_hilo uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if app.mi_rol() is null or not auth.uid() = any(app.lectores(p_hilo)) then raise exception 'Sin permiso' using errcode = '42501'; end if;
  insert into public.hilo_vistos(hilo_id, usuario) values (p_hilo, auth.uid()) on conflict (hilo_id, usuario) do update set visto = now();
end $$;
create or replace function app.mover_hilo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.hilos set actividad = now() where id = new.hilo_id;
  insert into public.hilo_vistos(hilo_id, usuario) values (new.hilo_id, new.autor) on conflict (hilo_id, usuario) do update set visto = now();
  return new;
end $$;
create trigger mover_hilo after insert on public.hilo_acciones for each row execute function app.mover_hilo();

-- ---------- Acciones ----------
create function public.pedir_accion(p_hilo uuid, p_texto text, p_responsable uuid, p_vence date default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare a uuid;
begin
  if not (app.es('admin','ecom','ialab','fonplata') and auth.uid() = any(app.lectores(p_hilo))) then raise exception 'Sin permiso' using errcode = '42501'; end if;
  if (select cerrado from public.hilos where id = p_hilo) then raise exception 'La conversación está cerrada'; end if;
  if not exists (select 1 from public.perfiles where id = p_responsable and rol <> 'inscripto' and id = any(app.lectores(p_hilo))) then raise exception 'Esa persona no participa de la conversación'; end if;
  if p_vence < (now() at time zone 'America/Argentina/Buenos_Aires')::date then raise exception 'El plazo no puede ser una fecha pasada'; end if;
  insert into public.hilo_acciones(hilo_id, texto, vence, responsable, responsable_nombre, autor) values (p_hilo, btrim(p_texto), p_vence, p_responsable, (select nombre from public.perfiles where id = p_responsable), auth.uid()) returning id into a;
  return a;
end $$;
-- La cierra quien la tiene a cargo o quien la pidió.
create function public.marcar_accion(p_id uuid, p_hecha boolean, p_resultado text default '') returns void language plpgsql security definer set search_path = '' as $$
declare a public.hilo_acciones;
begin
  select * into a from public.hilo_acciones where id = p_id for update;
  if a.id is null or not app.es('admin','ecom','ialab','fonplata') or not auth.uid() in (a.autor, a.responsable) or not auth.uid() = any(app.lectores(a.hilo_id)) then raise exception 'Sin permiso' using errcode = '42501'; end if;
  if p_hecha = (a.hecha is not null) then return; end if;
  update public.hilo_acciones set hecha = case when p_hecha then now() end, resultado = case when p_hecha then btrim(coalesce(p_resultado, '')) else '' end,
    hecha_por = case when p_hecha then (select nombre from public.perfiles where id = auth.uid()) else '' end where id = p_id;
  update public.hilos set actividad = now() where id = a.hilo_id;
  insert into public.hilo_vistos(hilo_id, usuario) values (a.hilo_id, auth.uid()) on conflict (hilo_id, usuario) do update set visto = now();
end $$;
-- Lo pendiente de quien consulta, con sus propios permisos de lectura.
create function public.mi_bandeja() returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'sin_leer', (select coalesce(jsonb_agg(h.id), '[]') from public.hilos h where h.actividad > coalesce((select v.visto from public.hilo_vistos v where v.hilo_id = h.id and v.usuario = auth.uid()), '-infinity')),
    'acciones', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'hilo_id', a.hilo_id, 'asunto', h.asunto, 'texto', a.texto, 'vence', a.vence, 'autor_nombre', a.autor_nombre) order by a.vence nulls last, a.creado), '[]')
      from public.hilo_acciones a join public.hilos h on h.id = a.hilo_id where a.responsable = auth.uid() and a.hecha is null)) $$;

-- ---------- Avisos ----------
alter table public.avisos_ajustes drop constraint avisos_ajustes_silenciados_check;
alter table public.avisos_ajustes add constraint avisos_ajustes_silenciados_check check (silenciados <@ array['mensajes','acciones','informes','novedades','respaldos','alertas']);
create or replace function app.avisar_mensaje() returns trigger language plpgsql security definer set search_path = '' as $$
declare h public.hilos; consulta boolean; q uuid[];
begin
  select * into h from public.hilos where id = new.hilo_id;
  consulta := h.canal = 'consulta' and new.autor = h.autor; q := array_remove(app.lectores(h.id), new.autor);
  if h.canal = 'consulta' and not consulta then
    q := array_remove(q, h.autor);
    perform app.avisar('mensajes', array(select id from public.perfiles where id = h.autor and rol = 'inscripto'), 'Respondieron su consulta', 'Ábrala para leer la respuesta.', 'mensajes/' || h.id); end if;
  perform app.avisar('mensajes', q, case when consulta then 'Consulta de un inscripto' else 'Mensaje nuevo' end,
    case when consulta then 'Ábrala para leerla y responder.' else new.autor_nombre || ' escribió en una conversación.' end, 'mensajes/' || h.id);
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create function app.avisar_accion() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.responsable <> new.autor then perform app.avisar('acciones', array[new.responsable], 'Le pidieron una acción', new.autor_nombre || coalesce(' la necesita para el ' || to_char(new.vence, 'FMDD/FMMM') || '.', ' se la asignó.'), 'mensajes/' || new.hilo_id); end if;
  elsif new.hecha is not null then
    perform app.avisar('acciones', array_remove(array[new.autor, new.responsable], auth.uid()), 'Acción cumplida', new.hecha_por || ' la marcó como hecha.', 'mensajes/' || new.hilo_id);
  else perform app.avisar('acciones', array_remove(array[new.autor, new.responsable], auth.uid()), 'Reabrieron una acción', 'Ábrala para ver qué falta.', 'mensajes/' || new.hilo_id); end if;
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar_pedida after insert on public.hilo_acciones for each row execute function app.avisar_accion();
create trigger avisar_marcada after update on public.hilo_acciones for each row when ((new.hecha is null) <> (old.hecha is null)) execute function app.avisar_accion();

-- Recordatorio diario: avisa el día anterior, el día del plazo y una vez al vencer.
create function app.recordar_acciones() returns void language plpgsql security definer set search_path = '' as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; r record;
begin
  for r in select responsable, count(*) c, min(vence) v, min(hilo_id::text) h from public.hilo_acciones a where hecha is null and vence between hoy - 1 and hoy + 1 and responsable = any(app.lectores(hilo_id)) group by 1 loop
    perform app.avisar('acciones', array[r.responsable], case when r.c > 1 then 'Tiene ' || r.c || ' acciones con plazo cercano' when r.v < hoy then 'Tiene una acción vencida' when r.v = hoy then 'Una acción vence hoy' else 'Una acción vence mañana' end,
      'Ábrala para ver qué falta.', case when r.c > 1 then 'mensajes' else 'mensajes/' || r.h end);
  end loop;
exception when others then raise warning 'Recordatorio sin enviar: %', sqlerrm;
end $$;
create or replace function app.tarea_diaria(p_url text) returns void language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  perform app.recordar_acciones();
  perform app.revisar_alertas();
  delete from app.tareas where creado < now() - interval '90 days';
  insert into app.tareas default values returning id into t;
  perform net.http_post(url := p_url, body := jsonb_build_object('tarea', t), headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 145000);
end $$;

revoke all on function app.participa(uuid), app.lectores(uuid), app.elegidos(jsonb), app.avisar_accion(), app.recordar_acciones() from public, anon, authenticated;
grant execute on function app.participa(uuid) to authenticated;
revoke all on function public.directorio(), public.lectores_hilo(uuid), public.nueva_cadena(text,jsonb,text), public.sumar_personas(uuid,jsonb), public.ver_hilo(uuid), public.pedir_accion(uuid,text,uuid,date), public.marcar_accion(uuid,boolean,text), public.mi_bandeja() from public, anon, authenticated;
grant execute on function public.directorio(), public.lectores_hilo(uuid), public.nueva_cadena(text,jsonb,text), public.sumar_personas(uuid,jsonb), public.ver_hilo(uuid), public.pedir_accion(uuid,text,uuid,date), public.marcar_accion(uuid,boolean,text), public.mi_bandeja() to authenticated;
