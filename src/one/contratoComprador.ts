/**
 * Contrato de comprador: lo que firma una empresa. El texto completo es la página /contrato
 * (ContratoCompradorONE.tsx); aquí van la versión y el resumen que se ve al firmar.
 * Al cambiar el contrato, sube la versión: las reglas de Firestore y la app Android usan la misma.
 */
export const CONTRATO_VERSION = '1.4'

export const CONTRATO_RESUMEN: { ico: string; titulo: string; texto: string }[] = [
  { ico: '💳', titulo: 'Pagas dentro de TunayWasi', texto: 'El pago queda guardado hasta que confirmas que tu pedido llegó bien.' },
  { ico: '📦', titulo: 'Tienes 72 horas para reclamar', texto: 'Desde la entrega, con fotos. Si no reclamas, el caficultor cobra.' },
  { ico: '↩️', titulo: 'Puedes cancelar antes del envío', texto: 'Te devolvemos todo en 3 a 5 días hábiles.' },
  { ico: '🚫', titulo: 'No se paga por fuera', texto: 'Si pagas directo al caficultor, no podemos protegerte y tu cuenta se puede suspender.' },
]

export const CARGOS_FIRMANTE = ['Representante legal', 'Dueño o dueña', 'Encargado de compras autorizado'] as const

export interface FirmanteContrato { nombre: string; dni: string; cargo: string }

/** Lo que falta para firmar, o null si está completo. */
export function problemaFirma(f: FirmanteContrato, acepta: boolean): string | null {
  if (f.nombre.trim().split(/\s+/).length < 2 || f.nombre.trim().length < 5) return 'Escribe el nombre completo.'
  if (!/^\d{8}$/.test(f.dni)) return 'El DNI tiene 8 números.'
  if (!(CARGOS_FIRMANTE as readonly string[]).includes(f.cargo)) return 'Elige el cargo.'
  if (!acepta) return 'Marca la casilla para aceptar el contrato.'
  return null
}
