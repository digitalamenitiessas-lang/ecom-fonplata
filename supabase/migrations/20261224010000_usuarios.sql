-- Usuarios administrados desde la plataforma, sin depender del correo.
alter table public.perfiles
  add column usuario text unique check (usuario ~ '^[a-z0-9][a-z0-9._-]{2,39}$'),
  add column persona_id uuid unique references public.personas(id) on delete set null,
  add column clave_provisoria boolean not null default false;

-- Con clave provisoria no hay rol: la base no entrega nada hasta que la persona elija la suya.
create or replace function app.mi_rol() returns public.rol language sql stable security definer set search_path = '' as
$$ select rol from public.perfiles where id = (select auth.uid()) and activo and not clave_provisoria $$;

-- El vínculo explícito manda; si no hay, vale el correo confirmado que identifique a una única persona.
create or replace function app.mi_persona() returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select persona_id from public.perfiles where id = (select auth.uid())),
    (select (array_agg(p.id))[1] from public.personas p
      where p.emails @> array[(select lower(u.email) from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null)]
      having count(*) = 1)) $$;

create function app.clave_elegida() returns trigger language plpgsql security definer set search_path = '' as
$$ begin update public.perfiles set clave_provisoria = false where id = new.id and clave_provisoria; return null; end $$;
revoke all on function app.clave_elegida() from public, anon;
create trigger clave_elegida after update of encrypted_password on auth.users for each row
  when (old.encrypted_password is distinct from new.encrypted_password) execute function app.clave_elegida();

-- Las dos funciones siguientes las llama solo la función de servidor «usuarios», con la clave de servicio.
create function public.registrar_usuario(p_quien uuid, p_id uuid, p_email text, p_nombre text, p_rol public.rol, p_usuario text default null, p_persona uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare q text;
begin
  select email into q from public.perfiles where id = p_quien and rol = 'admin' and activo and not clave_provisoria;
  if q is null then raise exception 'Sin permiso' using errcode = '42501'; end if;
  if (p_rol = 'inscripto') <> (p_persona is not null) then raise exception 'El inscripto tiene que estar vinculado a una persona' using errcode = '22023'; end if;
  insert into public.perfiles(id, email, nombre, rol, usuario, persona_id, clave_provisoria)
    values (p_id, lower(p_email), p_nombre, p_rol, p_usuario, p_persona, true)
    on conflict (id) do update set nombre = excluded.nombre, rol = excluded.rol, usuario = excluded.usuario, persona_id = excluded.persona_id, clave_provisoria = true;
  insert into public.auditoria(usuario, tabla, accion, registro) values (q, 'perfiles', 'insert', coalesce(p_usuario, lower(p_email)));
end $$;

create function public.registrar_clave(p_quien uuid, p_id uuid, p_listo boolean) returns void language plpgsql security definer set search_path = '' as $$
declare q text; r text;
begin
  select email into q from public.perfiles where id = p_quien and rol = 'admin' and activo and not clave_provisoria;
  if q is null or p_quien = p_id then raise exception 'Sin permiso' using errcode = '42501'; end if;
  update public.perfiles set clave_provisoria = true where id = p_id returning coalesce(usuario, email) into r;
  if r is null then raise exception 'El usuario no existe' using errcode = '22023'; end if;
  delete from auth.sessions where user_id = p_id;
  if p_listo then insert into public.auditoria(usuario, tabla, accion, registro) values (q, 'perfiles', 'clave', r); end if;
end $$;
revoke all on function public.registrar_usuario(uuid,uuid,text,text,public.rol,text,uuid), public.registrar_clave(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.registrar_usuario(uuid,uuid,text,text,public.rol,text,uuid), public.registrar_clave(uuid,uuid,boolean) to service_role;
grant select on public.perfiles, public.personas to service_role;
