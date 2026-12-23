-- Chat de consultas. Se guarda solo quién preguntó y cuándo, para el límite diario; no el contenido.
create table public.chat_usos (
  id bigint generated always as identity primary key, autor uuid not null references public.perfiles(id) on delete cascade, creado timestamptz not null default now());
create index on public.chat_usos(autor, creado);
alter table public.chat_usos enable row level security;
revoke all on public.chat_usos from anon, authenticated;

create function public.registrar_consulta() returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not app.es('admin','ecom','ialab') then raise exception 'Sin permiso' using errcode = '42501'; end if;
  select count(*) into n from public.chat_usos where autor = (select auth.uid()) and creado > now() - interval '1 day';
  if n >= 100 then return -1; end if;
  insert into public.chat_usos(autor) values ((select auth.uid()));
  return n + 1;
end $$;
revoke all on function public.registrar_consulta() from public, anon;
grant execute on function public.registrar_consulta() to authenticated;
