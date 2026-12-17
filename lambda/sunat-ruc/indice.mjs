// Índice del padrón reducido de SUNAT partido en fragmentos pequeños, para consultar un RUC
// sin descargar el padrón completo (~400 MB). Lo usan el job que arma el índice
// (scripts/padron-indice) y la Lambda que responde la consulta.
//
// Fragmento: los 2 primeros dígitos (tipo: 10, 15, 17, 20) y los 3 siguientes.
// Cada fragmento es un .txt.gz con una fila por RUC: ruc|razón social|estado|condición|ubigeo|dirección

/** Clave del fragmento de un RUC, por ejemplo '20/601'. */
export function claveFragmento(ruc) {
  return `${ruc.slice(0, 2)}/${ruc.slice(2, 5)}`
}

/** RUC de 11 dígitos con dígito verificador válido (módulo 11 de SUNAT). */
export function esRucValido(ruc) {
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const suma = pesos.reduce((s, p, i) => s + p * Number(ruc[i]), 0)
  const dv = (11 - (suma % 11)) % 10
  return dv === Number(ruc[10])
}

const vacio = v => !v || v.trim() === '' || v.trim() === '-'

/**
 * Convierte una fila del padrón de SUNAT a la fila corta del índice.
 * Padrón: RUC|NOMBRE|ESTADO|CONDICIÓN|UBIGEO|TIPO VÍA|NOMBRE VÍA|CÓD. ZONA|TIPO ZONA|NÚMERO|INTERIOR|LOTE|DPTO.|MANZANA|KM|
 */
export function filaCorta(linea) {
  const c = linea.split('|')
  const ruc = c[0]
  if (!/^\d{11}$/.test(ruc)) return null
  const partes = [
    [c[5], c[6]].filter(v => !vacio(v)).join(' '),
    vacio(c[9]) ? '' : `NRO. ${c[9]}`,
    vacio(c[10]) ? '' : `INT. ${c[10]}`,
    vacio(c[12]) ? '' : `DPTO. ${c[12]}`,
    vacio(c[13]) ? '' : `MZA. ${c[13]}`,
    vacio(c[11]) ? '' : `LOTE ${c[11]}`,
    vacio(c[14]) ? '' : `KM. ${c[14]}`,
    [c[7], c[8]].filter(v => !vacio(v)).join(' '),
  ].filter(Boolean)
  const limpio = v => (vacio(v) ? '' : v.trim().replace(/\|/g, ' '))
  return [ruc, limpio(c[1]), limpio(c[2]), limpio(c[3]), limpio(c[4]), partes.join(' ')].join('|')
}

/** Busca un RUC en el texto de un fragmento. */
export function buscarEnFragmento(texto, ruc) {
  const inicio = texto.startsWith(`${ruc}|`) ? 0 : texto.indexOf(`\n${ruc}|`)
  if (inicio < 0) return null
  const desde = inicio === 0 ? 0 : inicio + 1
  const fin = texto.indexOf('\n', desde)
  const [, razonSocial, estado, condicion, ubigeo, direccion] = texto.slice(desde, fin < 0 ? undefined : fin).split('|')
  return {
    ruc,
    razonSocial,
    estado,
    condicion,
    ubigeo,
    direccion,
    activo: (estado ?? '').toUpperCase() === 'ACTIVO',
    habido: (condicion ?? '').toUpperCase() === 'HABIDO',
  }
}
