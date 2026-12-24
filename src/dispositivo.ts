// Aplicación instalable y avisos push en este dispositivo.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { hacer, rpc, sb } from './base'
import { irA } from './foco'

const ua = navigator.userAgent
export const esIOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
export const instalada = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
export const admite = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const marca = (id: string) => 'avisos:' + id

// El navegador ofrece instalar una sola vez, apenas carga: se guarda el ofrecimiento.
let oferta: any = null; const oyentes = new Set<() => void>(), avisar = () => oyentes.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e; avisar() })
addEventListener('appinstalled', () => { oferta = null; avisar() })
export const useOferta = () => useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => oferta)
export async function instalar() { const o = oferta; oferta = null; await o?.prompt(); await o?.userChoice; avisar() }

export function iniciarApp() {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('/sw.js').catch(() => {})
  navigator.serviceWorker.addEventListener('message', e => { if (typeof e.data?.ir === 'string' && e.data.ir) irA(e.data.ir) })
  const limpiar = () => { if (!document.hidden) (navigator as any).clearAppBadge?.().catch(() => {}) }
  limpiar(); document.addEventListener('visibilitychange', limpiar)
}

const actual = async () => admite ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null : null
const b64 = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b ?? new ArrayBuffer(0)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const nombre = () => `${esIOS ? (/iPad|Macintosh/.test(ua) ? 'iPad' : 'iPhone') : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Computadora'}, ${/Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome|CriOS/.test(ua) ? 'Chrome' : 'Safari'}`

async function suscribir() {
  const { data, error } = await sb.functions.invoke('avisos', { body: { accion: 'clave' } })
  if (error || !data?.publica) throw new Error('No se pudieron activar los avisos. Vuelva a intentar en unos minutos.')
  const reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription()
  if (s && b64(s.options.applicationServerKey) !== data.publica) { await s.unsubscribe(); s = null }
  s ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: data.publica }).catch(() => { throw new Error('El navegador no pudo activar los avisos. Revise que no esté en modo incógnito.') })
  await rpc('registrar_dispositivo', { p_endpoint: s.endpoint, p_p256dh: b64(s.getKey('p256dh')), p_auth: b64(s.getKey('auth')), p_nombre: nombre() })
}
export async function activar(id: string) {
  // El permiso se pide antes que nada: iPhone lo exige dentro del toque.
  const p = await Notification.requestPermission()
  if (p !== 'granted') throw new Error(p === 'denied' ? 'El navegador tiene bloqueados los avisos de este sitio.' : 'Para recibir avisos, elija «Permitir» cuando el navegador lo pregunte.')
  await suscribir(); localStorage.setItem(marca(id), '1')
}
async function soltar() {
  const s = await actual(); if (!s) return
  try { await hacer(sb.from('dispositivos').delete().eq('endpoint', s.endpoint)) } finally { await s.unsubscribe() }
}
export async function desactivar(id: string) { localStorage.removeItem(marca(id)); await soltar() }
/** Quien use después este navegador no recibe los avisos de quien salió. Al volver a entrar, se reactivan solos. */
export async function salir() {
  await Promise.race([soltar().catch(() => {}), new Promise(f => setTimeout(f, 4000))])
  await sb.auth.signOut()
}
/** Sin sesión, este dispositivo no debe recibir nada. */
export const sinSesion = () => { actual().then(s => s?.unsubscribe()).catch(() => {}) }

export function useAvisos(id: string) {
  const [activo, setActivo] = useState<boolean>()
  const mirar = useCallback(async () => setActivo(admite && Notification.permission === 'granted' && localStorage.getItem(marca(id)) === '1' && !!await actual().catch(() => null)), [id])
  useEffect(() => { mirar(); oyentes.add(mirar); return () => { oyentes.delete(mirar) } }, [mirar])
  return { activo, mirar: avisar }
}
/** Al abrir la aplicación renueva el registro, que el navegador puede cambiar sin avisar. */
export async function renovar(id: string) {
  if (!admite || localStorage.getItem(marca(id)) !== '1' || Notification.permission !== 'granted') return sinSesion()
  await navigator.serviceWorker.ready; await suscribir().catch(() => {}); avisar()
}

/** Avisa si se publicó una versión nueva mientras la aplicación estaba abierta. */
export function useVersion() {
  const [hay, setHay] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD) return
    const mia = document.querySelector('script[src^="/assets/"]')?.getAttribute('src'); let ultima = Date.now()
    const ver = async () => {
      if (document.hidden || Date.now() - ultima < 5 * 60e3) return
      ultima = Date.now(); const t = await fetch('/', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => '')
      if (mia && t.includes('/assets/') && !t.includes(mia)) setHay(true)
    }
    document.addEventListener('visibilitychange', ver); const t = setInterval(ver, 10 * 60e3)
    return () => { document.removeEventListener('visibilitychange', ver); clearInterval(t) }
  }, [])
  return hay
}
