// Quién tiene la sesión, para las páginas públicas. Lo da AppONE.
import { createContext } from 'react'
import type { UsuarioONE } from '../types'

export const SesionPublica = createContext<UsuarioONE | null>(null)

export const WHATSAPP = '51905933391'
export const enlaceWhatsapp = (texto = 'Hola, necesito ayuda con TunayWasi') => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`
export const CORREO = 'tunaywasi@gmail.com'
export const enlaceCorreo = (asunto = '') => `mailto:${CORREO}${asunto ? `?subject=${encodeURIComponent(asunto)}` : ''}`

const K_SALUDO = 'tw_saludo'
/** Mensaje corto que se muestra una vez al volver a una página pública. */
export function dejarSaludo(texto: string) { try { sessionStorage.setItem(K_SALUDO, texto) } catch { /* sin almacenamiento */ } }
export function tomarSaludo(): string | null {
  try { const t = sessionStorage.getItem(K_SALUDO); sessionStorage.removeItem(K_SALUDO); return t } catch { return null }
}
