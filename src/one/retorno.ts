// TunayWasi ONE — ruta de retorno tras login / registro (web 3.1 · AUTH-04 · GAP-F01-09/10/11)
//
// · irALogin() guarda la página desde la que se pide iniciar sesión (`returnTo`) y navega a /login.
// · destinoTrasAcceso() es la ÚNICA regla de destino, usada por AppONE y AuthScreen:
//     1. hay carrito          → /checkout
//     2. hay returnTo válido  → returnTo (si el rol puede verla)
//     3. si no                → cuenta nueva: /   ·   login: portal según el rol
// · returnTo se borra cuando el usuario, ya con sesión, llega a una ruta fuera del onboarding.
import { navigate, reemplazar } from '@/router'
import { esRutaOnboarding } from './onboarding'
import type { RolONE } from './types'
import { dejarSaludo } from './publicas/sesion'

const K_RETURN = 'tw_return_to'
const K_CHECKOUT_MAYORISTA = 'tw_checkout_mayorista'
const CARRITO_KEY = 'one_carrito_items'

function ss(): Storage | null {
  try { return window.sessionStorage } catch { return null }
}

export function guardarCheckoutMayorista(): void { ss()?.setItem(K_CHECKOUT_MAYORISTA, '1') }
export function leerCheckoutMayorista(): boolean { return ss()?.getItem(K_CHECKOUT_MAYORISTA) === '1' }
export function limpiarCheckoutMayorista(): void { ss()?.removeItem(K_CHECKOUT_MAYORISTA) }

/** Solo rutas internas ("/x"), nunca "//host" ni URLs absolutas (evita open redirect). */
export function esRutaInternaSegura(ruta: string | null | undefined): ruta is string {
  return !!ruta && ruta.startsWith('/') && !ruta.startsWith('//') && !ruta.includes('\\') && ruta.length <= 300
}

export function guardarRetorno(ruta: string): void {
  const pathname = ruta.split('?')[0]
  if (!esRutaInternaSegura(ruta) || esRutaOnboarding(pathname)) return
  ss()?.setItem(K_RETURN, ruta)
}

export function leerRetorno(): string | null {
  const r = ss()?.getItem(K_RETURN) ?? null
  return esRutaInternaSegura(r) ? r : null
}

export function limpiarRetorno(): void {
  ss()?.removeItem(K_RETURN)
}

/**
 * Navega al login guardando la página actual como retorno.
 * Si ya estamos dentro del onboarding (/login, /registro…) conserva el retorno original.
 */
export function irALogin(opciones: { registro?: boolean; rol?: string } = {}): void {
  // Las páginas de registro ya cumplieron su papel: quien entra desde ahí va a su portal
  if (/^\/(para-|cafe-verde-peru)/.test(window.location.pathname)) limpiarRetorno()
  else guardarRetorno(window.location.pathname + window.location.search)
  const params = new URLSearchParams()
  if (opciones.registro) params.set('registro', '1')
  if (opciones.rol) params.set('rol', opciones.rol)
  const qs = params.toString()
  navigate(qs ? `/login?${qs}` : '/login')
}

export function hayCarrito(): boolean {
  try {
    const raw = localStorage.getItem(CARRITO_KEY)
    if (!raw) return false
    const items = JSON.parse(raw) as unknown
    return Array.isArray(items) && items.length > 0
  } catch { return false }
}

export function portalDeRol(rol: RolONE | null | undefined): string {
  if (rol === 'seller') return '/inicio'
  if (rol === 'admin') return '/admin'
  if (rol === 'buyer_b2c') return '/consumo/inicio'
  if (rol === 'buyer_b2b') return '/negocio/inicio'
  return '/consumo/inicio'
}

/** ¿Puede este rol ver la ruta de retorno? Si no, se usa su portal. */
function rutaPermitida(ruta: string, rol: RolONE | null | undefined): boolean {
  const p = ruta.split('?')[0]
  if (p === '/admin' || p.startsWith('/admin/')) return rol === 'admin'
  if (p === '/inicio' || p === '/portal-caficultores' || p === '/caficultor-portal' || p.startsWith('/mis-lotes') || p.startsWith('/mis-ventas') || p.startsWith('/mis-muestras') || p === '/mi-finca') return rol === 'seller'
  if (p === '/negocio/inicio' || p.startsWith('/negocio/')) return rol === 'buyer_b2b'
  if (p === '/consumo/inicio' || p.startsWith('/consumo/')) return rol === 'buyer_b2c'
  if (p === '/portal' || p === '/checkout') return rol !== 'seller' && rol !== 'buyer_b2b'
  return true
}

export function destinoTrasAcceso(rol: RolONE | null | undefined, esCuentaNueva: boolean): string {
  const conMayorista = leerCheckoutMayorista()
  if (hayCarrito()) {
    if (rol === 'seller') { /* sellers no compran */ }
    else if (rol === 'buyer_b2b') return '/carrito'           // B2B siempre al carrito (con o sin mayorista)
    else if (conMayorista && rol === 'buyer_b2c') return '/carrito'  // B2C con mayorista: /carrito muestra el aviso
    else if (rol === 'buyer_b2c' || rol === 'admin') return '/checkout'
  }
  const r = leerRetorno()
  if (r && rutaPermitida(r, rol)) return r
  return (esCuentaNueva && rol !== 'seller' && rol !== 'buyer_b2b') ? '/' : portalDeRol(rol)
}

/** Sale del ingreso. Quien ya tenía cuenta y vuelve a una página pública recibe un saludo corto. */
export function irTrasAcceso(rol: RolONE | null | undefined, esCuentaNueva = false, nombre?: string): void {
  if (!esRutaOnboarding(window.location.pathname)) return   // AppONE ya lo llevó
  const primer = nombre?.trim().split(' ')[0]
  if (!esCuentaNueva && primer && leerRetorno()) dejarSaludo(`Hola, ${primer}. Ya ingresaste.`)
  reemplazar(destinoTrasAcceso(rol, esCuentaNueva))
}

// ── Confirmación "¡Bienvenido/a!" (3.5 · D-15-06 · GAP-F01-18) ─────────────────
// Mientras está pendiente, AppONE no redirige fuera de /login: el destino lo decide el botón.
const K_CONFIRMANDO = 'tw_onboarding_confirmando'

export function marcarConfirmacionPendiente(): void { ss()?.setItem(K_CONFIRMANDO, '1') }
export function confirmacionPendiente(): boolean { return ss()?.getItem(K_CONFIRMANDO) === '1' }
export function limpiarConfirmacion(): void { ss()?.removeItem(K_CONFIRMANDO) }
