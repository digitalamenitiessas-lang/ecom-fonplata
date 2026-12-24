// Entorno local de prueba: Postgres real con las migraciones del proyecto y el subconjunto
// de la API de Supabase que usa la interfaz. Los permisos (RLS) son los verdaderos.
// Uso: npm run demo. Solo escucha en 127.0.0.1.
import http from 'node:http'
import fs from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { atender } from '../supabase/functions/usuarios/atender.ts'
import { atender as charlar } from '../supabase/functions/chat/atender.ts'
import { atender as alertar } from '../supabase/functions/alertas/atender.ts'
import { atender as redactar } from '../supabase/functions/redactor/atender.ts'
import { atender as avisar } from '../supabase/functions/avisos/atender.ts'
import { atender as asistir } from '../supabase/functions/asistente/atender.ts'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const bin = process.env.PG_BIN || '/opt/homebrew/opt/postgresql@18/bin'
const PG = Number(process.env.DEMO_PG || 54329), API = Number(process.env.DEMO_API || 54320), datos = path.join(raiz, process.env.DEMO_DIR || '.demo')
process.env.LC_ALL = 'C'; process.env.PGCLIENTENCODING = 'UTF8'
const conexion = ['-h', '127.0.0.1', '-p', String(PG), '-U', 'postgres', '-d', 'postgres']
export const psql = sql => execFileSync(`${bin}/psql`, [...conexion, '-qAtX', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'], { input: sql, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 5e7 }).toString().trim()

export function iniciar() {
  if (fs.existsSync(datos)) { try { execFileSync(`${bin}/pg_ctl`, ['-D', datos, 'stop', '-m', 'immediate'], { stdio: 'ignore' }) } catch {} fs.rmSync(datos, { recursive: true }) }
  execFileSync(`${bin}/initdb`, ['-D', datos, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C'], { stdio: 'ignore' })
  const pg = spawn(`${bin}/postgres`, ['-D', datos, '-p', String(PG), '-c', 'listen_addresses=127.0.0.1', '-c', 'unix_socket_directories='], { stdio: 'ignore' })
  for (let i = 0; ; i++) { try { psql('select 1'); break } catch (e) { if (i > 50) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100) } }
  psql(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users(id uuid primary key default gen_random_uuid(), email text unique, email_confirmed_at timestamptz, encrypted_password text not null default 'demo-local', last_sign_in_at timestamptz);
    create table auth.sessions(id uuid primary key default gen_random_uuid(), user_id uuid);
    grant usage on schema auth, public to service_role;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create schema storage; grant usage on schema storage to anon, authenticated, service_role;
    create table storage.buckets(id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner_id text, created_at timestamptz default now(), unique (bucket_id, name));
    alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated, service_role;
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;`)
  for (const carpeta of ['migrations', 'privado']) {
    const d = path.join(raiz, 'supabase', carpeta)
    const orden = ['proyecto.sql', 'internos.sql', 'datos.sql', 'personas.sql', 'evidencias.sql']
    const lista = carpeta === 'migrations' ? fs.readdirSync(d).sort() : orden.filter(f => fs.existsSync(path.join(d, f)))
    for (const f of lista) if (/^[\w.]+$/.test(f) && f.endsWith('.sql')) psql(fs.readFileSync(path.join(d, f), 'utf8'))
  }
  psql(`insert into public.invitaciones(email,nombre,rol) values ('admin@demo.local','Administración (demo)','admin'),('ecom@demo.local','Equipo ECOM (demo)','ecom'),('ialab@demo.local','UBA IALAB (demo)','ialab'),('fonplata@demo.local','FONPLATA (demo)','fonplata');
    insert into auth.users(email,email_confirmed_at) select email, now() from public.invitaciones;
    insert into auth.users(email,email_confirmed_at) values ('ajeno@demo.local', now());
    insert into auth.users(email,email_confirmed_at) select p.emails[1], now() from public.personas p join public.inscripciones i on i.persona_id=p.id and i.edicion_id='2026-resistencia'
      where cardinality(p.emails)=1 and (select count(*) from public.personas o where o.emails && p.emails)=1 order by p.id limit 1;`)
  return () => pg.kill('SIGINT')
}

export const usuario = correo => JSON.parse(psql(correo === 'inscripto@demo.local'
  ? `select row_to_json(u) from auth.users u join public.perfiles p using(id) where p.rol='inscripto' limit 1`
  : `select row_to_json(u) from auth.users u where email=${lit(correo)}`) || 'null')
/** Las pruebas reemplazan la salida a los servicios de notificaciones. */
export const avisos = { salir: undefined }
export const SERVICIO = 'sb_secret_demo_local'
const lit = v => v === null ? 'null' : `'${String(v).replaceAll("'", "''")}'`
const id = n => { if (!/^[a-z_][a-z0-9_]*$/.test(n)) throw new Error('nombre inválido'); return `"${n}"` }

/** Ejecuta una consulta con la identidad indicada, igual que lo haría la API de Supabase. */
export function como(uid, sql) {
  try {
    return { ok: true, datos: JSON.parse(psql(`begin; set local role ${uid === SERVICIO ? 'service_role' : uid ? 'authenticated' : 'anon'}; select set_config('request.jwt.claim.sub', ${lit(uid === SERVICIO ? '' : uid || '')}, true) \\g /dev/null\n${sql}; commit;`) || 'null') }
  } catch (e) {
    const m = /ERROR:\s+(\w{5}): (.*)/.exec(e.stderr?.toString() || '') || [, 'XX000', String(e.stderr || e)]
    return { ok: false, code: m[1], message: m[2] }
  }
}

/** Subconjunto de la API de administración de usuarios. */
export function admin(metodo, uid, cuerpo) {
  try {
    if (metodo === 'POST') return { s: 200, d: JSON.parse(psql(`insert into auth.users(email,encrypted_password,email_confirmed_at) values (${lit(cuerpo.email)},${lit(cuerpo.password)},now()) returning json_build_object('id',id,'email',email)`)) }
    if (metodo === 'DELETE') { psql(`delete from auth.users where id=${lit(uid)}`); return { s: 200, d: {} } }
    psql(`update auth.users set encrypted_password=${lit(cuerpo.password)} where id=${lit(uid)}`); return { s: 200, d: { id: uid } }
  } catch { return { s: 422, d: { error_code: 'email_exists', msg: 'already registered' } } }
}

export function rest(uid, metodo, url, cuerpo, representacion) {
  const [, , , recurso, fn] = url.pathname.split('/')
  if (recurso === 'rpc') return como(uid, `select to_json(public.${id(fn)}(${Object.entries(cuerpo || {}).map(([k, v]) => `${id(k)} => ${lit(v && typeof v === 'object' ? JSON.stringify(v) : v)}`).join(',')}))`)
  const t = `public.${id(recurso)}`
  const filtros = [...url.searchParams].filter(([k]) => !['select', 'order', 'limit', 'columns'].includes(k)).map(([k, v]) => { if (v === 'is.null') return `${id(k)} is null`; if (!v.startsWith('eq.')) throw new Error('filtro no soportado en la demo'); return `${id(k)}::text = ${lit(v.slice(3))}` })
  const donde = filtros.length ? ` where ${filtros.join(' and ')}` : ''
  const orden = url.searchParams.get('order')?.split(',').map(o => { const [c, d] = o.split('.'); return `${id(c)} ${d === 'desc' ? 'desc' : 'asc'}` }).join(',')
  if (metodo === 'GET') return como(uid, `select coalesce(json_agg(x),'[]') from (select * from ${t}${donde}${orden ? ` order by ${orden}` : ''}${url.searchParams.get('limit') ? ` limit ${Number(url.searchParams.get('limit'))}` : ''}) x`)
  const cola = sql => representacion ? `with x as (${sql} returning *) select coalesce(json_agg(x),'[]') from x` : sql
  if (metodo === 'DELETE') return como(uid, cola(`delete from ${t}${donde}`))
  const filas = Array.isArray(cuerpo) ? cuerpo : [cuerpo], cols = Object.keys(filas[0]).map(id).join(',')
  const j = `json_populate_recordset(null::${t}, ${lit(JSON.stringify(filas))})`
  if (metodo === 'POST') return como(uid, cola(`insert into ${t}(${cols}) select ${cols} from ${j}`))
  return como(uid, cola(`update ${t} set (${cols}) = row(${Object.keys(filas[0]).map(c => `(select ${id(c)} from ${j})`).join(',')})${donde}`))
}

/** Subconjunto de Supabase Storage. Los permisos los decide la base; el contenido queda en memoria. */
const archivos = new Map(), firmas = new Map()
export async function almacen(uid, metodo, url, cuerpo, tipo) {
  const [, , , , a, b, ...r] = decodeURIComponent(url.pathname).split('/'), mal = (s, m) => ({ s: 400, d: { statusCode: String(s), error: m, message: m } })
  const negado = x => x.ok ? null : mal(403, x.message)
  if (a === 'sign' && metodo === 'GET') { const f = firmas.get(url.searchParams.get('token')); return f && f.vence > Date.now() && archivos.has(f.ruta) ? { s: 200, ...archivos.get(f.ruta) } : mal(400, 'InvalidJWT') }
  if (a === 'sign') {
    const ruta = r.join('/'), x = como(uid, `select count(*) from storage.objects where bucket_id=${lit(b)} and name=${lit(ruta)}`)
    if (!x.ok || !x.datos) return mal(404, 'Object not found')
    const t = Math.random().toString(36).slice(2); firmas.set(t, { ruta, vence: Date.now() + JSON.parse(cuerpo).expiresIn * 1000 }); return { s: 200, d: { signedURL: `/object/sign/${b}/${ruta}?token=${t}` } }
  }
  if (metodo === 'DELETE') { const x = como(uid, `with x as (delete from storage.objects where bucket_id=${lit(a)} and name in (${JSON.parse(cuerpo).prefixes.map(lit).join(',')}) returning name) select coalesce(json_agg(x),'[]') from x`); return negado(x) ?? { s: 200, d: x.datos } }
  let bytes = cuerpo
  if (/multipart/.test(tipo)) { const f = [...(await new Response(cuerpo, { headers: { 'content-type': tipo } }).formData()).values()].find(v => typeof v !== 'string'); bytes = Buffer.from(await f.arrayBuffer()); tipo = f.type }
  const ruta = [b, ...r].join('/'), d = JSON.parse(psql(`select row_to_json(b) from storage.buckets b where id=${lit(a)}`) || 'null')
  if (!d) return mal(404, 'Bucket not found')
  if (bytes.length > d.file_size_limit) return mal(413, 'The object exceeded the maximum allowed size')
  if (!d.allowed_mime_types.includes(tipo)) return mal(415, `mime type ${tipo} is not supported`)
  const x = como(uid, `with x as (insert into storage.objects(bucket_id,name,owner_id) values (${lit(a)},${lit(ruta)},${lit(uid)}) returning 1) select count(*) from x`)
  if (x.ok) archivos.set(ruta, { tipo, bytes }); return negado(x) ?? { s: 200, d: { Key: `${a}/${ruta}`, Id: '1' } }
}

export function servir() {
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
  const ficha = u => ({ id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' })
  const sub = q => { if (q.headers.apikey === SERVICIO && !q.headers.authorization) return SERVICIO; try { return JSON.parse(Buffer.from((q.headers.authorization || '').split('.')[1], 'base64url')).sub } catch { return null } }
  return http.createServer((q, r) => {
    const partes = []; q.on('data', d => partes.push(d)); q.on('end', () => {
      const crudo = Buffer.concat(partes)
      const fin = (s, o) => { r.writeHead(s, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization', 'access-control-allow-methods': '*' }); r.end(s === 204 ? '' : JSON.stringify(o)) }
      try {
        if (q.method === 'OPTIONS') return fin(200, {})
        const url = new URL(q.url, 'http://x')
        if (url.pathname.startsWith('/storage/v1/')) return almacen(sub(q), q.method, url, crudo, q.headers['content-type'] || '').then(x => { if (!x.bytes) return fin(x.s, x.d); r.writeHead(200, { 'content-type': x.tipo }); r.end(x.bytes) }, e => fin(500, { message: String(e) }))
        const c = crudo.toString(), cuerpo = c ? JSON.parse(c) : null
        if (url.pathname === '/auth/v1/token') {
          const u = cuerpo.refresh_token ? JSON.parse(psql(`select row_to_json(u) from auth.users u where id=${lit(cuerpo.refresh_token)}`)) : usuario(cuerpo.email)
          if (!u || (cuerpo.password !== undefined && u.encrypted_password !== cuerpo.password)) return fin(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
          const exp = Math.floor(Date.now() / 1000) + 36000
          return fin(200, { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, exp, role: 'authenticated' })}.${b64('demo')}`, token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: u.id, user: ficha(u) })
        }
        if (url.pathname === '/functions/v1/usuarios') return atender(new Request(url, { method: q.method, headers: { authorization: q.headers.authorization || '' }, body: c }), `http://127.0.0.1:${API}`, SERVICIO).then(async x => fin(x.status, await x.json()))
        if (url.pathname === '/functions/v1/asistente') return asistir(new Request(url, { method: q.method, headers: { authorization: q.headers.authorization || '' }, body: c }), `http://127.0.0.1:${API}`, SERVICIO, { clave: process.env.OPENROUTER_API_KEY, modelo: process.env.OPENROUTER_MODEL, url: process.env.OPENROUTER_URL }).then(async x => fin(x.status, await x.json()))
        if (url.pathname === '/functions/v1/redactor') return redactar(new Request(url, { method: q.method, headers: { authorization: q.headers.authorization || '' }, body: c }), `http://127.0.0.1:${API}`, SERVICIO, { clave: process.env.OPENROUTER_API_KEY, modelo: process.env.OPENROUTER_MODEL_INFORMES, url: process.env.OPENROUTER_URL }).then(async x => fin(x.status, await x.json()))
        if (url.pathname === '/functions/v1/avisos') return avisar(new Request(url, { method: q.method, body: c }), `http://127.0.0.1:${API}`, SERVICIO, avisos.salir).then(async x => fin(x.status, await x.json()))
        if (url.pathname === '/functions/v1/alertas') return alertar(new Request(url, { method: q.method, body: c }), `http://127.0.0.1:${API}`, SERVICIO, { clave: process.env.OPENROUTER_API_KEY, modelo: process.env.OPENROUTER_MODEL, url: process.env.OPENROUTER_URL }).then(async x => fin(x.status, await x.json()))
        if (url.pathname === '/functions/v1/chat') return charlar(new Request(url, { method: q.method, headers: { authorization: q.headers.authorization || '' }, body: c }), `http://127.0.0.1:${API}`, { clave: process.env.OPENROUTER_API_KEY, modelo: process.env.OPENROUTER_MODEL, url: process.env.OPENROUTER_URL }).then(async x => fin(x.status, await x.json()))
        if (url.pathname.startsWith('/auth/v1/admin/users')) { if (sub(q) !== SERVICIO) return fin(401, {}); const x = admin(q.method, url.pathname.split('/')[5], cuerpo); return fin(x.s, x.d) }
        if (url.pathname === '/auth/v1/user' && q.method === 'PUT') {
          if (psql(`select encrypted_password from auth.users where id=${lit(sub(q))}`) === cuerpo.password) return fin(422, { error_code: 'same_password', msg: 'New password should be different from the old password.' })
          admin('PUT', sub(q), cuerpo)
        }
        if (url.pathname === '/auth/v1/user') return fin(200, ficha(JSON.parse(psql(`select row_to_json(u) from auth.users u where id=${lit(sub(q))}`))))
        if (url.pathname.startsWith('/auth/')) return fin(200, {})
        const res = rest(sub(q), q.method, url, cuerpo, (q.headers.prefer || '').includes('return=representation') || q.method === 'GET')
        if (!res.ok) return fin(res.code === '42501' ? 403 : 400, res)
        const uno = (q.headers.accept || '').includes('pgrst.object')
        if (uno && res.datos?.length !== 1) return fin(406, { code: 'PGRST116', message: 'Sin resultado único' })
        fin(200, uno ? res.datos[0] : res.datos)
      } catch (e) { fin(500, { message: String(e.message) }) }
    })
  }).listen(API, '127.0.0.1')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const parar = iniciar()
  servir().on('listening', () => setInterval(() => { for (const l of JSON.parse(psql(`select coalesce(json_agg(distinct lote),'[]') from app.avisos where tomado is null`))) fetch(`http://127.0.0.1:${API}/functions/v1/avisos`, { method: 'POST', body: JSON.stringify({ lote: l }) }).then(async r => console.log('avisos', await r.text())) }, 1500) && console.log(`Demo lista en http://127.0.0.1:${API}. Usuarios admin|ecom|ialab|fonplata|inscripto@demo.local`))
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { parar(); process.exit() })
}
