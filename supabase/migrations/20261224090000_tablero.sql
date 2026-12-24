-- Tablero por etapa: inicio de la ejecución, plazo de cada meta y cobertura territorial.
alter table public.proyecto add column inicio date;
grant update (inicio) on public.proyecto to authenticated;

-- Meses del plan de trabajo en que se espera avanzar cada meta. Con el inicio, permiten saber si va en ritmo.
alter table public.metas add column mes_desde int not null default 1 check (mes_desde between 1 and 9), add column mes_hasta int not null default 9 check (mes_hasta between 1 and 9), add check (mes_hasta >= mes_desde);
create function app.plazo_meta() returns trigger language plpgsql set search_path = '' as $$
begin
  select v.d, v.h into new.mes_desde, new.mes_hasta from (values (1,2,5),(2,4,5),(3,2,5),(4,1,4),(5,1,4),(6,8,8),(7,8,8),(8,8,9),(9,4,9)) v(id, d, h) where v.id = new.id;
  new.mes_desde := coalesce(new.mes_desde, 1); new.mes_hasta := coalesce(new.mes_hasta, 9);
  return new;
end $$;
create trigger plazo before insert on public.metas for each row execute function app.plazo_meta();
update public.metas m set mes_desde = v.d, mes_hasta = v.h from (values (1,2,5),(2,4,5),(3,2,5),(4,1,4),(5,1,4),(6,8,8),(7,8,8),(8,8,9),(9,4,9)) v(id, d, h) where v.id = m.id;

-- Municipios de la provincia y cuántas personas de cada uno participaron. Solo cantidades, sin datos personales.
-- «certificados» sigue la misma regla que la meta: no cuenta los cursos anteriores a la cooperación.
create function public.cobertura() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.es('admin','ecom','ialab','fonplata') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  return (with base as (
    select p.id, app.municipio(p.municipio) m, bool_or(e.programa <> 'antecedente' and i.certificado is not null) c
    from public.inscripciones i join public.ediciones e on e.id = i.edicion_id join public.personas p on p.id = i.persona_id group by p.id, p.municipio)
    select jsonb_build_object('sin_municipio', (select count(*) from base where m is null), 'personas', (select count(*) from base),
      'municipios', (select jsonb_agg(jsonb_build_object('n', u.nombre, 'personas', (select count(*) from base b where b.m = u.nombre), 'certificados', (select count(*) from base b where b.m = u.nombre and b.c)) order by u.nombre) from public.municipios u)));
end $$;
revoke all on function app.plazo_meta() from public, anon, authenticated;
revoke all on function public.cobertura() from public, anon, authenticated;
grant execute on function public.cobertura() to authenticated;
