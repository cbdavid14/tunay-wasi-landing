// Reglas de las conversaciones de WhatsApp, sin Firebase para poder probarlas (scripts/interruptores).
export type EstadoChat = 'wasi' | 'pide' | 'tu'
interface Hora { toMillis(): number }
export interface ChatWa {
  id: string; nombre?: string; rol?: string; uid?: string; estado: EstadoChat
  ultimoTexto?: string; ultimoDe?: string; ultimoAt?: Hora | null; entranteAt?: Hora | null
}
/** q: 'p' la persona · 'w' Wasi · 't' el equipo · 'n' nota que solo ve el admin. `error`: no se entregó. */
export interface MensajeWa { id: string; q: 'p' | 'w' | 't' | 'n'; texto: string; at?: Hora | null; error?: boolean }

export const NOMBRE_CHAT: Record<EstadoChat, string> = { pide: 'Necesita una persona', tu: 'Atiendes tú', wasi: 'Atiende Wasi' }
/** Lo mismo que revisa la Lambda: 24 h desde su último mensaje, con un margen de 5 minutos. */
export const VENTANA_MS = 24 * 3600_000 - 5 * 60_000
export const puedeEscribirle = (c: ChatWa, ahora = Date.now()) => !!c.entranteAt && ahora - c.entranteAt.toMillis() < VENTANA_MS

/** Celular para mostrar (900 000 001), o null si WhatsApp no dio el número. */
export const celularDeChat = (id: string) => {
  const m = /^(?:51)?(9\d{8})$/.exec(id)
  return m ? m[1].replace(/(\d{3})(?=\d)/g, '$1 ') : /^\d{8,15}$/.test(id) ? `+${id}` : null
}
export const nombreDeChat = (c: ChatWa) => c.nombre?.trim() || celularDeChat(c.id) || 'Sin nombre'

/** Quien espera hace más tiempo va primero; en lo demás, lo más reciente. */
export function chatsDe(chats: ChatWa[], filtro: EstadoChat | 'todas'): ChatWa[] {
  const l = chats.filter(c => filtro === 'todas' || c.estado === filtro)
  return filtro === 'pide' ? [...l].sort((a, b) => (a.ultimoAt?.toMillis() ?? 0) - (b.ultimoAt?.toMillis() ?? 0)) : l
}

const ERRORES: Record<string, string> = {
  fuera_24h: 'Ya pasaron 24 horas desde su último mensaje. Escríbele desde tu WhatsApp.',
  no_atiendes: 'Este chat volvió a Wasi. Toca «Atender yo» para responder.',
  no_enviado: 'WhatsApp no aceptó el mensaje. Inténtalo de nuevo.',
  sin_sesion: 'Tu sesión terminó. Vuelve a ingresar.',
  no_autorizado: 'Ingresa con la cuenta de administración para responder.',
  red: 'Sin conexión. Inténtalo de nuevo.',
}
export const errorDeEnvio = (e?: string) => ERRORES[e ?? ''] ?? 'No se pudo enviar. Inténtalo de nuevo.'
