import { atender } from './atender.ts'
declare const Deno: any
Deno.serve((q: Request) => atender(q, Deno.env.get('SUPABASE_URL'), { clave: Deno.env.get('OPENROUTER_API_KEY'), modelo: Deno.env.get('OPENROUTER_MODEL') }))
