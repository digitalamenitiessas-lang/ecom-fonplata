import { useEffect, useState } from 'react'
import { PIEZAS } from '../supabase/functions/chat/guia'

/** Una dirección es `seccion/foco,foco`. Cada foco coincide con el atributo data-foco de un elemento, o con una pieza de la guía (`guia:id`). */
const leer = () => (location.hash.split('/')[1] ?? '').split(',').filter(x => /^[\w.:-]+$/.test(x))

/** Focos pedidos. La lista se renueva en cada navegación, aunque la dirección sea la misma. */
export function useFoco() {
  const [f, setF] = useState(leer)
  useEffect(() => { const g = () => setF(leer()); addEventListener('hashchange', g); return () => removeEventListener('hashchange', g) }, [])
  return f
}
export function irA(destino: string) {
  if (location.hash.slice(1) === destino) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = destino
}
/** Resalta los elementos y muestra el primero. Espera a que la pantalla termine de cargar sus datos. */
export function enfocar(focos: string[]) {
  if (!focos.length) return () => {}
  const marcados = new Set<Element>(); let visto = false
  const buscar = () => {
    const hay = focos.flatMap(f => { const g = f.startsWith('guia:') && PIEZAS.find(p => 'guia:' + p.id === f)?.en; if (!g) return [...document.querySelectorAll(`#contenido [data-foco="${f}"]`)]; const e = document.querySelector('#contenido')?.querySelector(g); return e ? [e] : [] })
    for (const e of hay) if (!marcados.has(e)) { marcados.add(e); e.setAttribute('data-enfocado', '') }
    if (!visto && hay[0]) { visto = true; requestAnimationFrame(() => hay[0].scrollIntoView({ block: 'start', inline: 'nearest' })) }
    if (marcados.size >= focos.length) o.disconnect()
  }
  const o = new MutationObserver(buscar); o.observe(document.getElementById('contenido') ?? document.body, { childList: true, subtree: true }); buscar()
  const t = setTimeout(() => o.disconnect(), 8000)
  return () => { clearTimeout(t); o.disconnect(); marcados.forEach(e => e.removeAttribute('data-enfocado')) }
}

/** Textos que la persona empezó a escribir en la pantalla: el chat no la cambia si se perderían. */
const tocados = new Set<HTMLInputElement | HTMLTextAreaElement>()
document.addEventListener('input', e => {
  const c = e.target as HTMLInputElement
  if (c.closest?.('#contenido') && (c.tagName === 'TEXTAREA' || (c.tagName === 'INPUT' && c.form && !['checkbox', 'search'].includes(c.type)))) tocados.add(c)
})
export function sinGuardar() {
  for (const c of tocados) if (!c.isConnected) tocados.delete(c)
  return !!document.querySelector('dialog[open]:not(.capa)') || [...tocados].some(c => c.value.trim())
}
