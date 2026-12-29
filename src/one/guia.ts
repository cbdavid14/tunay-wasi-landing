/**
 * Guía de envío que registra el caficultor al despachar (él es el remitente).
 * El formato es el mismo que pide tunay-wasi-logistics-api (guideSchema) y que revisan las reglas de
 * Firestore (guiaValida). Android tiene la misma lógica en core/data/pedidos/GuiaEnvio.kt.
 * Shalom y Olva llevan datos propios; las demás agencias, solo un código de seguimiento libre.
 */
export type GuiaEnvioONE =
  | { courier: 'shalom'; orderNumber: string; orderCode: string }
  | { courier: 'olva'; trackingNumber: string; emision: string }

/** Lo que se escribe en el formulario. */
export interface GuiaForm {
  numero: string
  /** Shalom: código de 4 caracteres. Olva: año de emisión. */
  codigo: string
  /** Opcional: clave que el caficultor puso en la agencia. El comprador la necesita para recoger. */
  clave: string
}

export interface GuiaLista {
  /** Texto que ya leían las pantallas, los avisos y las versiones anteriores de la app. */
  codigoAgencia: string
  guia?: GuiaEnvioONE
  claveRecojo?: string
}

export const GUIA_VACIA: GuiaForm = { numero: '', codigo: '', clave: '' }

export const pideGuia = (agencia: string): agencia is GuiaEnvioONE['courier'] => agencia === 'shalom' || agencia === 'olva'

/** Id con el que se registra la guía: el catálogo puede traer «olva_courier» o «shalom_jaen». */
export function agenciaDeGuia(id: string): string {
  const x = id.toLowerCase()
  return x.startsWith('shalom') ? 'shalom' : x.startsWith('olva') ? 'olva' : id
}

const sinEspacios = (t: string) => t.replace(/\s+/g, '')

/** Entrega directa y domicilio no llevan clave. Mismo formato que guiaValida en firestore.rules. */
export const pideClave = (agencia: string, recojo: boolean) => recojo && agencia !== 'otra'

/** Datos listos para guardar, o el primer problema para mostrar al caficultor. `recojo`: se recoge en agencia. */
export function leerGuia(agencia: string, f: GuiaForm, recojo = true): { ok: true; datos: GuiaLista } | { ok: false; error: string } {
  const numero = sinEspacios(f.numero)
  const clave = pideClave(agencia, recojo) ? sinEspacios(f.clave) : ''
  if (clave && !/^[0-9A-Za-z]{3,8}$/.test(clave)) return { ok: false, error: 'La clave de recojo tiene de 3 a 8 letras o números.' }
  const conClave = clave ? { claveRecojo: clave } : {}
  if (agencia === 'shalom') {
    const orderCode = sinEspacios(f.codigo).toUpperCase()
    if (!/^\d{8,12}$/.test(numero)) return { ok: false, error: 'El número de orden de Shalom tiene de 8 a 12 dígitos.' }
    if (!/^[A-Z0-9]{4}$/.test(orderCode)) return { ok: false, error: 'El código de Shalom tiene 4 letras o números.' }
    if (clave && !/^\d{4}$/.test(clave)) return { ok: false, error: 'La clave de recojo de Shalom tiene 4 dígitos.' }
    return {
      ok: true,
      datos: {
        codigoAgencia: `${numero} · ${orderCode}`, guia: { courier: 'shalom', orderNumber: numero, orderCode },
        ...conClave,
      },
    }
  }
  if (agencia === 'olva') {
    // El comprobante puede traer el año completo: 2026 → 26
    const emision = sinEspacios(f.codigo).replace(/^20(?=\d{2}$)/, '')
    if (!/^\d{4,12}$/.test(numero)) return { ok: false, error: 'El número de tracking de Olva tiene de 4 a 12 dígitos.' }
    if (!/^\d{2}$/.test(emision)) return { ok: false, error: 'Indica el año de emisión de la guía, por ejemplo 26.' }
    return { ok: true, datos: { codigoAgencia: `${numero}-${emision}`, guia: { courier: 'olva', trackingNumber: numero, emision }, ...conClave } }
  }
  const libre = f.numero.trim()
  return libre ? { ok: true, datos: { codigoAgencia: libre, ...conClave } } : { ok: false, error: 'Escribe el código de seguimiento.' }
}

/** Página del courier donde el comprador consulta su envío (Shalom pide un captcha: lo resuelve la persona). */
export function enlaceRastreo(agencia: string | undefined): string | null {
  if (agencia === 'shalom') return 'https://shalom.com.pe/rastrea'
  if (agencia === 'olva') return 'https://tracking.olvacourier.com/'
  return null
}
