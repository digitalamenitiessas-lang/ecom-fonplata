-- Notificaciones push. La base decide a quién avisar, con las mismas reglas con que cada rol lee.
-- El aviso se ve en la pantalla bloqueada: nunca lleva el texto del mensaje, montos ni datos personales.
create table public.dispositivos (
  id uuid primary key default gen_random_uuid(), usuario uuid not null references public.perfiles(id) on delete cascade,
  -- Solo servicios de notificaciones conocidos: el servidor no le escribe a ninguna otra dirección.
  endpoint text not null unique check (length(endpoint) <= 1500 and endpoint ~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  nombre text not null default '' check (length(nombre) <= 60), creado timestamptz not null default now(), visto timestamptz not null default now());
create index on public.dispositivos(usuario);
create table public.avisos_ajustes (
  usuario uuid primary key references public.perfiles(id) on delete cascade,
  silenciados text[] not null default '{}' check (silenciados <@ array['mensajes','informes','novedades','respaldos','alertas']));
create table app.avisos (
  id uuid primary key default gen_random_uuid(), lote uuid not null, usuario uuid not null references public.perfiles(id) on delete cascade,
  tipo text not null, titulo text not null, cuerpo text not null, destino text not null, creado timestamptz not null default now(), tomado timestamptz);
create index on app.avisos(lote);
-- Una sola fila: el par de claves que identifica a este servidor (lo genera la función `avisos`) y la dirección de esa función.
create table app.avisos_servidor (unica boolean primary key default true check (unica), publica text, privada text, url text);
insert into app.avisos_servidor default values;

alter table public.dispositivos enable row level security;
alter table public.avisos_ajustes enable row level security;
alter table app.avisos enable row level security;
alter table app.avisos_servidor enable row level security;
revoke all on public.dispositivos, public.avisos_ajustes from anon, authenticated;
revoke all on app.avisos, app.avisos_servidor from public, anon, authenticated;
grant select, delete on public.dispositivos to authenticated;
grant select on public.avisos_ajustes to authenticated;
create policy leer on public.dispositivos for select to authenticated using (usuario = (select auth.uid()) and app.mi_rol() is not null);
create policy borrar on public.dispositivos for delete to authenticated using (usuario = (select auth.uid()));
create policy leer on public.avisos_ajustes for select to authenticated using (usuario = (select auth.uid()) and app.mi_rol() is not null);

-- Un navegador tiene un solo dueño: si entra otra persona, deja de recibir los avisos de la anterior.
create function public.registrar_dispositivo(p_endpoint text, p_p256dh text, p_auth text, p_nombre text default '') returns void language plpgsql security definer set search_path = '' as $$
begin
  if app.mi_rol() is null then raise exception 'Sin permiso' using errcode = '42501'; end if;
  insert into public.dispositivos(usuario, endpoint, p256dh, auth, nombre) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(coalesce(p_nombre, ''), 60))
    on conflict (endpoint) do update set usuario = excluded.usuario, p256dh = excluded.p256dh, auth = excluded.auth, nombre = excluded.nombre, visto = now(),
      creado = case when dispositivos.usuario = excluded.usuario then dispositivos.creado else now() end;
  delete from public.dispositivos where usuario = auth.uid() and id not in (select id from public.dispositivos where usuario = auth.uid() order by visto desc, creado desc limit 10);
end $$;
create function public.guardar_avisos(p_silenciados jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if app.mi_rol() is null then raise exception 'Sin permiso' using errcode = '42501'; end if;
  insert into public.avisos_ajustes values (auth.uid(), array(select jsonb_array_elements_text(p_silenciados))) on conflict (usuario) do update set silenciados = excluded.silenciados;
end $$;
-- Al suspender a alguien o restablecerle la contraseña, sus dispositivos dejan de recibir avisos.
create function app.soltar_dispositivos() returns trigger language plpgsql security definer set search_path = '' as
$$ begin delete from public.dispositivos where usuario = new.id; return null; end $$;
create trigger soltar_dispositivos after update on public.perfiles for each row when (new.clave_provisoria or not new.activo) execute function app.soltar_dispositivos();

-- ---------- Envío ----------
-- Un aviso que falla nunca impide guardar lo que lo originó.
create function app.avisar(p_tipo text, p_usuarios uuid[], p_titulo text, p_cuerpo text, p_destino text) returns void language plpgsql security definer set search_path = '' as $$
declare l uuid := gen_random_uuid(); u text;
begin
  insert into app.avisos(lote, usuario, tipo, titulo, cuerpo, destino)
    select l, p.id, p_tipo, p_titulo, p_cuerpo, p_destino from public.perfiles p
    where p.id = any(p_usuarios) and p.activo and not p.clave_provisoria and exists (select 1 from public.dispositivos d where d.usuario = p.id)
      and not exists (select 1 from public.avisos_ajustes a where a.usuario = p.id and p_tipo = any(a.silenciados));
  if not found then return; end if;
  select url into u from app.avisos_servidor;
  if u is null then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 60000)' using u, jsonb_build_object('lote', l), '{"content-type":"application/json"}'::jsonb;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm;
end $$;
create function app.con_rol(variadic r public.rol[]) returns uuid[] language sql stable security definer set search_path = '' as
$$ select coalesce(array_agg(id), '{}') from public.perfiles where rol = any(r) and id is distinct from auth.uid() $$;

create function app.avisar_mensaje() returns trigger language plpgsql security definer set search_path = '' as $$
declare h public.hilos; q uuid[]; consulta boolean;
begin
  select * into h from public.hilos where id = new.hilo_id;
  consulta := h.canal = 'consulta' and new.autor = h.autor;
  q := app.con_rol('admin','ecom') || case when h.canal in ('ialab','todos','consulta') then app.con_rol('ialab') else '{}' end || case when h.canal in ('fonplata','todos') then app.con_rol('fonplata') else '{}' end;
  perform app.avisar('mensajes', q, case when consulta then 'Consulta de un inscripto' else 'Mensaje nuevo' end,
    case when consulta then 'Ábrala para leerla y responder.' else new.autor_nombre || ' escribió en una conversación.' end, 'mensajes/' || h.id);
  if h.canal = 'consulta' and new.autor <> h.autor then
    perform app.avisar('mensajes', array(select id from public.perfiles where id = h.autor and rol = 'inscripto'), 'Respondieron su consulta', 'Ábrala para leer la respuesta.', 'mensajes/' || h.id); end if;
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar after insert on public.mensajes for each row execute function app.avisar_mensaje();

create function app.avisar_informe() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform app.avisar('informes', app.con_rol('admin','ecom') || case when new.para_ialab then app.con_rol('ialab') else '{}' end || case when new.para_fonplata then app.con_rol('fonplata') else '{}' end,
    'Informe presentado', new.titulo, 'informes/' || new.id);
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar after update on public.informes for each row when (new.estado = 'presentado' and old.estado <> 'presentado') execute function app.avisar_informe();
create function app.avisar_acuse() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform app.avisar('informes', array(select autor from public.informes where id = new.informe_id),
    case new.resultado when 'aprobado' then 'Aprobaron su informe' when 'observado' then 'Observaron su informe' else 'Recibieron su informe' end,
    (select titulo from public.informes where id = new.informe_id), 'informes/' || new.informe_id);
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar after insert on public.informe_acuses for each row execute function app.avisar_acuse();

create function app.avisar_novedad() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform app.avisar('novedades', array(
    select p.id from public.perfiles p where p.rol = 'inscripto' and (new.edicion_id is null or exists (select 1 from public.inscripciones i where i.edicion_id = new.edicion_id
      and i.persona_id = coalesce(p.persona_id, (select (array_agg(x.id))[1] from public.personas x where x.emails @> array[lower(p.email)] having count(*) = 1))))),
    'Novedad del curso', new.titulo, 'novedades/novedad:' || new.id);
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar after insert on public.comunicados for each row execute function app.avisar_novedad();

create function app.avisar_respaldo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform app.avisar('respaldos', app.con_rol('admin','ecom'), 'Respaldo para revisar', new.titulo, 'evidencias/evidencia:' || new.id);
  else perform app.avisar('respaldos', array[new.autor], case new.estado when 'aprobado' then 'Aprobaron su respaldo' else 'Observaron su respaldo' end, new.titulo, 'evidencias/evidencia:' || new.id); end if;
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar_nuevo after insert on public.evidencias for each row when (new.estado = 'en_revision') execute function app.avisar_respaldo();
create trigger avisar_revisado after update on public.evidencias for each row when (new.estado in ('aprobado','observado') and old.estado is distinct from new.estado) execute function app.avisar_respaldo();

-- Una revisión puede abrir varias alertas: se envía un solo aviso, y solo si hay importantes.
create function app.avisar_alertas() returns trigger language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  select count(*) into c from nuevas where nivel = 'alta';
  if c > 0 then perform app.avisar('alertas', app.con_rol('admin','ecom'), case when c = 1 then 'Hay una alerta importante' else 'Hay ' || c || ' alertas importantes' end, 'Ábrala para ver qué falta resolver.', 'alertas'); end if;
  return null;
exception when others then raise warning 'Aviso sin enviar: %', sqlerrm; return null;
end $$;
create trigger avisar after insert on public.alertas referencing new table as nuevas for each statement execute function app.avisar_alertas();

create function public.probar_avisos() returns void language plpgsql security definer set search_path = '' as $$
begin
  if app.mi_rol() is null then raise exception 'Sin permiso' using errcode = '42501'; end if;
  if (select count(*) from app.avisos where usuario = auth.uid() and tipo = 'prueba' and creado > now() - interval '1 hour') >= 10 then raise exception 'Ya probó varias veces. Espere una hora.'; end if;
  perform app.avisar('prueba', array[auth.uid()], 'Los avisos funcionan', 'Así va a ver los avisos de la plataforma.', 'cuenta');
end $$;

-- ---------- Solo para la función `avisos` ----------
create function public.claves_avisos(p_publica text default null, p_privada text default null) returns text language plpgsql security definer set search_path = '' as $$
begin
  if p_publica is not null and p_privada is not null then update app.avisos_servidor set publica = p_publica, privada = p_privada where publica is null; end if;
  return (select publica from app.avisos_servidor);
end $$;
-- El número de lote es de un solo uso. De paso recupera avisos recientes que hayan quedado sin tomar.
create function public.tomar_avisos(p_lote uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if not exists (select 1 from app.avisos where lote = p_lote and tomado is null and creado > now() - interval '1 hour') then return null; end if;
  delete from app.avisos where creado < now() - interval '30 days';
  with t as (update app.avisos set tomado = now() where tomado is null and creado > now() - interval '1 hour' and (lote = p_lote or creado < now() - interval '2 minutes') returning *)
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'aviso', jsonb_build_object('titulo', t.titulo, 'cuerpo', t.cuerpo, 'destino', t.destino))), '[]')
    into r from t join public.perfiles p on p.id = t.usuario and p.activo and not p.clave_provisoria join public.dispositivos d on d.usuario = t.usuario;
  return jsonb_build_object('envios', r, 'publica', (select publica from app.avisos_servidor), 'privada', (select privada from app.avisos_servidor));
end $$;
create function public.soltar_vencidos(p_ids jsonb) returns void language sql security definer set search_path = '' as
$$ delete from public.dispositivos where id in (select x::uuid from jsonb_array_elements_text(p_ids) x) $$;

revoke all on function app.avisar(text,uuid[],text,text,text), app.con_rol(public.rol[]), app.avisar_mensaje(), app.avisar_informe(), app.avisar_acuse(), app.avisar_novedad(), app.avisar_respaldo(), app.avisar_alertas(), app.soltar_dispositivos() from public, anon, authenticated;
revoke all on function public.registrar_dispositivo(text,text,text,text), public.guardar_avisos(jsonb), public.probar_avisos(), public.claves_avisos(text,text), public.tomar_avisos(uuid), public.soltar_vencidos(jsonb) from public, anon, authenticated;
grant execute on function public.registrar_dispositivo(text,text,text,text), public.guardar_avisos(jsonb), public.probar_avisos() to authenticated;
grant execute on function public.claves_avisos(text,text), public.tomar_avisos(uuid), public.soltar_vencidos(jsonb) to service_role;
