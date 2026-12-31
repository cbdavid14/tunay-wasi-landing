// REG-01/02 — Un DNI o un RUC tiene una sola cuenta, sea para vender o para comprar.
// Claves del índice one_documentos. Sin dependencias: lo usan la web, los trabajos nocturnos y las pruebas.

export const claveDni = (dni: string) => `DNI_${dni}`
export const claveRuc = (ruc: string) => `RUC_${ruc}`

/** Lo que hay que reservar. Un RUC 10 lleva dentro el DNI de su titular (dígitos 3 al 10): se reservan los dos. */
export function clavesDe({ dni, ruc }: { dni?: string | null; ruc?: string | null }): string[] {
  return [...new Set([
    ...(ruc ? [claveRuc(ruc)] : []),
    ...(ruc?.startsWith('10') ? [claveDni(ruc.slice(2, 10))] : []),
    ...(dni ? [claveDni(dni)] : []),
  ])]
}

interface PerfilConDocumentos {
  dni?: string | null
  consumidor?: { dni?: string | null } | null
  empresa?: { ruc?: string | null } | null
  caficultor?: { dni?: string | null; habilitacionTostado?: { ruc?: string | null } | null } | null
}

/** Todas las claves que usa un perfil. El RUC de cooperativa no cuenta (REG-03). */
export function clavesDelPerfil(p: PerfilConDocumentos): string[] {
  return [...new Set([
    ...clavesDe({ dni: p.dni }), ...clavesDe({ dni: p.consumidor?.dni }), ...clavesDe({ ruc: p.empresa?.ruc }),
    ...clavesDe({ dni: p.caficultor?.dni, ruc: p.caficultor?.habilitacionTostado?.ruc }),
  ])]
}

export const MSG_DOCUMENTO = {
  DNI: 'Este DNI ya está registrado en otra cuenta. Cada persona tiene una sola cuenta: entra con la que ya tienes o escríbenos por WhatsApp.',
  RUC: 'Este RUC ya está registrado en otra cuenta. Cada empresa tiene una sola cuenta: entra con la que ya tiene o escríbenos por WhatsApp.',
} as const
