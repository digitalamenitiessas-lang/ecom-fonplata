import { atender } from './atender.ts'
declare const Deno: any
const claves = Deno.env.get('SUPABASE_SECRET_KEYS')
const clave = (claves && JSON.parse(claves).default) || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
Deno.serve((q: Request) => atender(q, Deno.env.get('SUPABASE_URL'), clave, { clave: Deno.env.get('OPENROUTER_API_KEY'), modelo: Deno.env.get('OPENROUTER_MODEL_INFORMES') }))
