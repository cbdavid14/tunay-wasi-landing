// Caficultores que ya tienen un cupo reservado de la primera etapa: `one_invitaciones/{id}`.
// Son datos personales: solo los lee y escribe el admin (firestore.rules). El job de pedidos los cuenta
// con la misma comparación (jobs/pedidos/reglas.js, esInvitado).
// Este archivo no importa nada para poder probarlo con `node --test`.

export interface Invitacion { id?: string; nombre: string; correo: string; celular: string }
export interface Contacto { email?: string | null; telefono?: string | null; /** Correo con el que pidió probar la app Android. */ app?: string | null }

/** Celular peruano en 9 dígitos, o null. Acepta +51, espacios y guiones. */
export function celularPeru(valor: unknown): string | null {
  const d = String(valor ?? '').replace(/\D/g, '')
  const local = d.length === 11 && d.startsWith('51') ? d.slice(2) : d
  return /^9\d{8}$/.test(local) ? local : null
}

export function esInvitado(persona: Contacto | undefined, i: Pick<Invitacion, 'correo' | 'celular'>): boolean {
  if (!persona) return false
  const correo = (persona.email ?? '').trim().toLowerCase()
  const celular = celularPeru(persona.telefono)
  return (!!correo && correo === (i.correo ?? '').trim().toLowerCase()) || (!!celular && celular === celularPeru(i.celular))
}
