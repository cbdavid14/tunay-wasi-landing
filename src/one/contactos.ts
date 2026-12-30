// Personas que pidieron un regalo en las landings (`one_leads`), para Admin → Contactos.
// Este archivo no importa nada para poder probarlo con `node --test`.

export interface ContactoWeb {
  id: string
  segmento: string
  nombre: string
  empresa?: string
  email?: string
  celular?: string
  volumenMensual?: string
  etapa?: string
  novedades?: boolean
  createdAt?: { toMillis(): number } | null
  contactadoAt?: unknown
}

// De menor a mayor: el orden decide qué negocio va primero
export const VOLUMENES: Record<string, string> = { 'menos-10kg': 'Menos de 10 kg', '10-50kg': '10 a 50 kg', '50-200kg': '50 a 200 kg', 'mas-200kg': 'Más de 200 kg' }
export const ETAPAS: Record<string, string> = { 'listo-cotizar': 'Listo para cotizar', comparando: 'Compara proveedores', explorando: 'Solo averigua' }

export const listoParaCotizar = (c: ContactoWeb): boolean => c.segmento === 'b2b' && c.etapa === 'listo-cotizar'
export const porCotizar = (l: ContactoWeb[]): number => l.filter(c => listoParaCotizar(c) && !c.contactadoAt).length

/** Primero quien está listo para cotizar y, entre ellos, quien compra más. Después, lo más reciente. */
export function ordenarContactos<T extends ContactoWeb>(l: T[]): T[] {
  const kg = (c: ContactoWeb) => listoParaCotizar(c) ? Object.keys(VOLUMENES).indexOf(c.volumenMensual ?? '') : 0
  // Sin fecha: recién guardado, el servidor aún no la confirma
  const cuando = (c: ContactoWeb) => c.createdAt?.toMillis() ?? Number.MAX_SAFE_INTEGER
  return [...l].sort((a, b) => Number(listoParaCotizar(b)) - Number(listoParaCotizar(a)) || kg(b) - kg(a) || cuando(b) - cuando(a))
}

export function buscarContactos<T extends ContactoWeb>(l: T[], texto: string): T[] {
  const q = texto.trim().toLowerCase()
  return q ? l.filter(c => [c.nombre, c.empresa, c.email, c.celular].join(' ').toLowerCase().includes(q)) : l
}

/** Mensaje ya escrito para que el admin lo revise y lo envíe. */
export function mensajePara(c: ContactoWeb): { asunto: string; texto: string } {
  const hola = `Hola, ${c.nombre.trim().split(' ')[0]}. Soy de Tunay Wasi.`
  const cosa = c.segmento === 'b2b' ? 'plantilla' : 'guía'
  return listoParaCotizar(c)
    ? { asunto: 'Tu cotización de café', texto: `${hola}\n\nNos contaste que ${c.empresa || 'tu negocio'} está listo para cotizar café. ¿Qué tipo de café buscas y para cuándo lo necesitas?` }
    : { asunto: `Tu ${cosa} de Tunay Wasi`, texto: `${hola}\n\n¿Pudiste abrir tu ${cosa}? Si tienes dudas, responde este mensaje.` }
}
