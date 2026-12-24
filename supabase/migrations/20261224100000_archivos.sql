-- Respaldos y actas como archivo, además de como enlace. El depósito es privado y cada archivo
-- se lee con los mismos permisos que el respaldo o la decisión a la que pertenece.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('respaldos', 'respaldos', false, 20971520, array[
  'application/pdf','image/jpeg','image/png','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);

alter table public.evidencias alter column enlace drop not null, add column archivo text unique, add constraint evidencias_documento check (num_nonnulls(enlace, archivo) = 1);
alter table public.decisiones add column acta_archivo text unique, add constraint decisiones_acta_unica check (num_nonnulls(acta, acta_archivo) <= 1);
grant insert (archivo) on public.evidencias to authenticated;
grant insert (acta_archivo), update (acta_archivo) on public.decisiones to authenticated;

create function app.archivo_en_uso(p_ruta text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.evidencias where archivo = p_ruta) or exists (select 1 from public.decisiones where acta_archivo = p_ruta) $$;
revoke all on function app.archivo_en_uso(text) from public;
grant execute on function app.archivo_en_uso(text) to authenticated;

-- Solo se adjunta un archivo propio y todavía sin usar: si no, citar una ruta ajena daría acceso a ese documento.
create function app.cuidar_archivo() returns trigger language plpgsql security definer set search_path = '' as $$
declare ruta text := to_jsonb(new) ->> tg_argv[0];
begin
  if ruta is null or (tg_op = 'UPDATE' and ruta = to_jsonb(old) ->> tg_argv[0]) then return new; end if;
  if app.archivo_en_uso(ruta) or not exists (select 1 from storage.objects where bucket_id = 'respaldos' and name = ruta and owner_id = auth.uid()::text) then
    raise exception 'El archivo no está disponible. Vuelva a subirlo'; end if;
  return new;
end $$;
revoke all on function app.cuidar_archivo() from public;
create trigger cuidar_archivo before insert on public.evidencias for each row execute function app.cuidar_archivo('archivo');
create trigger cuidar_archivo before insert or update on public.decisiones for each row execute function app.cuidar_archivo('acta_archivo');

create or replace function app.cuidar_decision() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.estado <> 'propuesta' and (new.estado, new.titulo, new.detalle, new.fecha, new.tipo, new.participantes, new.acta, new.acta_archivo, new.responsable, new.vence) is distinct from (old.estado, old.titulo, old.detalle, old.fecha, old.tipo, old.participantes, old.acta, old.acta_archivo, old.responsable, old.vence) then
    raise exception 'Una decisión tomada no se modifica. Registre una nueva'; end if;
  if new.estado <> 'propuesta' and new.acta is null and new.acta_archivo is null then raise exception 'Cargue el acta antes de cerrar la decisión'; end if;
  return new;
end $$;

-- Sin política de modificación: un archivo subido no se reemplaza, y uno en uso no se borra.
create policy "respaldos: subir" on storage.objects for insert to authenticated with check (bucket_id = 'respaldos' and (storage.foldername(name))[1] = (select auth.uid())::text and app.es('admin','ecom','ialab'));
create policy "respaldos: leer" on storage.objects for select to authenticated using (bucket_id = 'respaldos' and (
  (owner_id = (select auth.uid())::text and app.es('admin','ecom','ialab'))
  or exists (select 1 from public.evidencias e where e.archivo = name) or exists (select 1 from public.decisiones d where d.acta_archivo = name)));
create policy "respaldos: borrar" on storage.objects for delete to authenticated using (bucket_id = 'respaldos' and owner_id = (select auth.uid())::text and app.es('admin','ecom','ialab') and not app.archivo_en_uso(name));
