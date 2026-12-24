-- Alertas automáticas. Internas de ECOM: IALAB, FONPLATA e inscriptos no acceden.
-- Cada día la base revisa vencimientos y faltantes, y la función `alertas` busca contradicciones con IA.
create table public.alertas (
  id uuid primary key default gen_random_uuid(), clave text not null unique,
  origen text not null check (origen in ('control','ia')), nivel text not null default 'media' check (nivel in ('alta','media')),
  titulo text not null, detalle text not null default '', pedir_a text not null default '', pedido text not null default '', destino text not null default '',
  creado timestamptz not null default now(), resuelta timestamptz, descartada timestamptz, descartada_por text not null default '');
create table app.tareas (
  id uuid primary key default gen_random_uuid(), creado timestamptz not null default now(), tomada timestamptz,
  estado text not null default 'pendiente' check (estado in ('pendiente','en_curso','lista','sin_cambios','error')), huella text, detalle text not null default '');

alter table public.alertas enable row level security;
alter table app.tareas enable row level security;
revoke all on public.alertas from anon, authenticated;
revoke all on app.tareas from public, anon, authenticated;
grant select on public.alertas to authenticated;
create policy leer on public.alertas for select to authenticated using (app.gestiona());

create function public.descartar_alerta(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.gestiona() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  update public.alertas set descartada = now(), descartada_por = coalesce((select nombre from public.perfiles where id = auth.uid()), '') where id = p_id and descartada is null;
end $$;

-- Controles sin IA. Una alerta se cierra sola cuando su causa desaparece y vuelve a abrirse si reaparece.
create function app.revisar_alertas() returns void language plpgsql security definer set search_path = '' as $$
declare hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  create temp table vigentes on commit drop as
    select 'vence:' || id || ':' || vence || case when vence < hoy then ':vencido' else '' end clave, case when vence <= hoy then 'alta' else 'media' end nivel,
      case when vence < hoy then 'Venció: ' when vence = hoy then 'Vence hoy: ' else 'Vence el ' || to_char(vence, 'FMDD/FMMM') || ': ' end || titulo titulo,
      detalle, responsable pedir_a, 'asuntos/observacion:' || id destino
    from public.asuntos where estado in ('pendiente','en_preparacion') and vence <= hoy + 7
    union all select 'sin-fecha', 'media', case when count(*) = 1 then 'Hay 1 pendiente sin fecha de vencimiento' else 'Hay ' || count(*) || ' pendientes sin fecha de vencimiento' end,
      'Sin fecha, la plataforma no puede avisar cuándo vencen. Cárguela al abrir cada uno en Observaciones.', 'ECOM', 'asuntos' from public.asuntos where estado in ('pendiente','en_preparacion') and vence is null having count(*) > 0
    union all select 'datos', 'media', case when count(*) = 1 then 'Falta completar 1 dato de ECOM' else 'Falta completar ' || count(*) || ' datos de ECOM' end,
      string_agg(titulo, '; ' order by orden) || '.', 'ECOM', 'datos' from public.datos where estado <> 'completada' having count(*) > 0
    union all select 'demorada:' || id, 'alta', 'Actividad demorada: ' || titulo, 'Meses ' || mes_inicio || ' a ' || mes_fin || ' del plan.', responsable, 'plan/actividad:' || id from public.actividades where estado = 'demorada'
    union all select 'excedido:' || id, 'alta', 'Presupuesto excedido: ' || detalle, 'Previsto US$ ' || monto || ', ejecutado US$ ' || ejecutado || '.', 'ECOM', 'presupuesto/rubro:' || id from public.rubros where ejecutado > monto;
  update public.alertas a set resuelta = now() where origen = 'control' and resuelta is null and not exists (select 1 from vigentes v where v.clave = a.clave);
  insert into public.alertas as a (clave, origen, nivel, titulo, detalle, pedir_a, destino) select clave, 'control', nivel, titulo, detalle, pedir_a, destino from vigentes
    on conflict (clave) do update set nivel = excluded.nivel, titulo = excluded.titulo, detalle = excluded.detalle, pedir_a = excluded.pedir_a, destino = excluded.destino,
      creado = case when a.resuelta is null then a.creado else now() end, descartada = case when a.resuelta is null then a.descartada end, resuelta = null;
  drop table vigentes;
end $$;
create function public.actualizar_alertas() returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.gestiona() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  perform app.revisar_alertas();
end $$;
create function public.estado_alertas() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.gestiona() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (select jsonb_build_object('fecha', creado, 'estado', case when estado in ('pendiente','en_curso') and creado < now() - interval '10 minutes' then 'error' else estado end, 'detalle', detalle) from app.tareas order by creado desc limit 1);
end $$;

-- Tarea diaria. El número de tarea es de un solo uso: sin él, la función no lee nada ni consulta la IA.
create function app.tarea_diaria(p_url text) returns void language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  perform app.revisar_alertas();
  delete from app.tareas where creado < now() - interval '90 days';
  insert into app.tareas default values returning id into t;
  perform net.http_post(url := p_url, body := jsonb_build_object('tarea', t), headers := '{"content-type":"application/json"}'::jsonb, timeout_milliseconds := 145000);
end $$;

-- Datos para la IA, sin nómina, mensajes ni usuarios. Si nada cambió desde la última revisión, no se la consulta.
create function public.tomar_tarea(p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare d jsonb; h text;
begin
  update app.tareas set tomada = now(), estado = 'en_curso' where id = p_id and tomada is null and creado > now() - interval '15 minutes';
  if not found then return null; end if;
  d := jsonb_build_object(
    'proyecto', (select jsonb_agg(to_jsonb(x)) from public.proyecto x), 'componentes', (select jsonb_agg(to_jsonb(x) order by id) from public.componentes x),
    'actividades', (select jsonb_agg(to_jsonb(x) order by id) from public.actividades x), 'productos', (select jsonb_agg(to_jsonb(x) order by id) from public.productos x),
    'metas', (select jsonb_agg(to_jsonb(x) order by id) from public.metas x), 'rubros', (select jsonb_agg(to_jsonb(x) order by id) from public.rubros x),
    'desembolsos', (select jsonb_agg(to_jsonb(x) order by id) from public.desembolsos x), 'riesgos', (select jsonb_agg(to_jsonb(x) order by id) from public.riesgos x),
    'asuntos', (select jsonb_agg(to_jsonb(x) - 'creado' order by id) from public.asuntos x),
    'datos', (select jsonb_agg(to_jsonb(x) - 'actualizado' - 'actualizado_por' order by id) from public.datos x),
    'ediciones', (select jsonb_agg(to_jsonb(x) order by id) from public.ediciones x));
  h := md5(d::text);
  if h = (select huella from app.tareas where estado in ('lista','sin_cambios') order by creado desc limit 1) then
    update app.tareas set estado = 'sin_cambios', huella = h where id = p_id; return '{"sin_cambios":true}'; end if;
  update app.tareas set huella = h where id = p_id;
  return jsonb_build_object('datos', d, 'alertas', (select coalesce(jsonb_agg(jsonb_build_object('clave', substr(clave, 4), 'titulo', titulo, 'detalle', detalle, 'descartada', descartada is not null)), '[]') from public.alertas where origen = 'ia' and resuelta is null));
end $$;
create function public.cerrar_tarea(p_id uuid, p_hallazgos jsonb, p_error text default '') returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from app.tareas where id = p_id and estado = 'en_curso') then raise exception 'La tarea no está en curso'; end if;
  if p_error <> '' then update app.tareas set estado = 'error', detalle = p_error where id = p_id; return; end if;
  -- Lo descartado sigue descartado aunque la IA no lo repita.
  update public.alertas set resuelta = now() where origen = 'ia' and resuelta is null and descartada is null and clave not in (select 'ia:' || (h->>'clave') from jsonb_array_elements(p_hallazgos) h);
  insert into public.alertas as a (clave, origen, nivel, titulo, detalle, pedir_a, pedido, destino)
    select distinct on (h->>'clave') 'ia:' || (h->>'clave'), 'ia', h->>'nivel', h->>'titulo', h->>'detalle', h->>'pedir_a', h->>'pedido', h->>'destino' from jsonb_array_elements(p_hallazgos) h
    on conflict (clave) do update set nivel = excluded.nivel, titulo = excluded.titulo, detalle = excluded.detalle, pedir_a = excluded.pedir_a, pedido = excluded.pedido, destino = excluded.destino,
      creado = case when a.resuelta is null then a.creado else now() end, resuelta = null;
  update app.tareas set estado = 'lista' where id = p_id;
end $$;

revoke all on function app.revisar_alertas(), app.tarea_diaria(text) from public, anon, authenticated;
revoke all on function public.descartar_alerta(uuid), public.actualizar_alertas(), public.estado_alertas(), public.tomar_tarea(uuid), public.cerrar_tarea(uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.descartar_alerta(uuid), public.actualizar_alertas(), public.estado_alertas() to authenticated;
grant execute on function public.tomar_tarea(uuid), public.cerrar_tarea(uuid,jsonb,text) to service_role;
