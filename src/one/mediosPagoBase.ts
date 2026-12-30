// Medios de pago: `configurations/pagos`. El admin los enciende por rol y escribe a dónde se paga
// (Admin → Medios de pago). Android (MediosPago.kt), la Lambda culqi-pagar y firestore.rules leen lo mismo.
//   yape           { b2c, b2b, numero, titular, topeCents, qrUrl }   topeCents: monto máximo; null = sin máximo
//   transferencia  { b2c, b2b, banco, cuenta, cci, titular }
//   culqi          { b2c, b2b, piloto }                              piloto: solo la ven las personas piloto
//
// Este archivo no importa nada (ni Firebase ni React) para poder probarlo con `node --test`.

export type MedioPago = 'yape' | 'transferencia' | 'culqi'
export type RolPago = 'b2c' | 'b2b'
export interface ConfigPagos {
  yape: { b2c: boolean; b2b: boolean; numero: string; titular: string; topeCents: number | null; qrUrl: string }
  transferencia: { b2c: boolean; b2b: boolean; banco: string; cuenta: string; cci: string; titular: string }
  culqi: { b2c: boolean; b2b: boolean; piloto: boolean }
}

/** En el orden en que los ve el comprador. */
export const MEDIOS: readonly MedioPago[] = ['yape', 'transferencia', 'culqi']
export const NOMBRE_MEDIO: Record<MedioPago, string> = { yape: 'Yape', transferencia: 'Transferencia', culqi: 'Pasarela de pagos (Culqi)' }
export const NOMBRE_ROL: Record<RolPago, string> = { b2c: 'Consumidores', b2b: 'Empresas' }

const objeto = (x: unknown): Record<string, unknown> => x !== null && typeof x === 'object' ? x as Record<string, unknown> : {}
const texto = (x: unknown) => typeof x === 'string' ? x.trim() : ''
const si = (x: unknown, defecto: boolean) => typeof x === 'boolean' ? x : defecto
export const soloDigitos = (x: string) => x.replace(/\D/g, '')

/** Un dato que falta o no es del tipo esperado toma el valor por defecto de aquí. */
export function leerPagos(datos: unknown): ConfigPagos {
  const d = objeto(datos), y = objeto(d.yape), t = objeto(d.transferencia), c = objeto(d.culqi)
  return {
    yape: {
      b2c: si(y.b2c, true), b2b: si(y.b2b, false), numero: texto(y.numero), titular: texto(y.titular),
      topeCents: Number.isInteger(y.topeCents) && (y.topeCents as number) > 0 ? y.topeCents as number : null, qrUrl: texto(y.qrUrl),
    },
    transferencia: { b2c: si(t.b2c, true), b2b: si(t.b2b, true), banco: texto(t.banco), cuenta: texto(t.cuenta), cci: texto(t.cci), titular: texto(t.titular) },
    culqi: { b2c: si(c.b2c, false), b2b: si(c.b2b, false), piloto: si(c.piloto, true) },
  }
}

/** Error de un dato del formulario del admin, o '' si está bien. firestore.rules revisa lo mismo. */
export function errorDatoPago(campo: string, valor: string): string {
  const v = valor.trim()
  if (campo === 'numero') return /^9\d{8}$/.test(soloDigitos(v)) ? '' : 'Escribe un celular de 9 dígitos que empiece en 9.'
  if (campo === 'cci') return soloDigitos(v).length === 20 ? '' : 'El CCI tiene 20 dígitos.'
  if (campo === 'tope') return !v || /^\d{1,6}(\.\d{1,2})?$/.test(v) && Number(v) > 0 ? '' : 'Escribe un monto mayor a 0 o déjalo vacío.'
  if (campo === 'cuenta') return /^[\d -]{8,30}$/.test(v) ? '' : 'Escribe el número de cuenta, solo números y guiones.'
  return v ? '' : 'Completa este dato.'
}

/** ¿El admin ya escribió a dónde se paga? Sin eso el medio no se le muestra a nadie. */
export function datosCompletos(p: ConfigPagos, m: MedioPago): boolean {
  if (m === 'yape') return !errorDatoPago('numero', p.yape.numero) && !!p.yape.titular
  if (m === 'transferencia') return !!p.transferencia.banco && !!p.transferencia.cuenta && !!p.transferencia.cci && !!p.transferencia.titular
  return true
}

/** Medios que puede elegir este comprador para pagar `totalCents` (sin total no se mira el máximo de Yape). */
export function mediosPara(p: ConfigPagos, quien: { rol: RolPago; esPiloto: boolean; culqiListo: boolean; totalCents?: number }): MedioPago[] {
  return MEDIOS.filter(m => {
    if (!p[m][quien.rol] || !datosCompletos(p, m)) return false
    if (m === 'yape') return p.yape.topeCents === null || (quien.totalCents ?? 0) <= p.yape.topeCents
    if (m === 'culqi') return quien.culqiListo && (!p.culqi.piloto || quien.esPiloto)
    return true
  })
}

/** El medio elegido si todavía se puede usar; si no, el primero disponible. */
export function medioValido(medios: readonly MedioPago[], elegido: MedioPago | undefined): MedioPago {
  return elegido && medios.includes(elegido) ? elegido : medios[0] ?? 'transferencia'
}

export const numeroYapeTxt = (n: string) => soloDigitos(n).replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3')

/** Filas con los datos para pagar. Vacío: el admin todavía no los publica. */
export function datosParaPagar(p: ConfigPagos, m: MedioPago): { k: string; v: string; copiar?: string }[] {
  if (m === 'culqi' || !datosCompletos(p, m)) return []
  if (m === 'yape') return [{ k: 'Número', v: numeroYapeTxt(p.yape.numero), copiar: soloDigitos(p.yape.numero) }, { k: 'A nombre de', v: p.yape.titular }]
  const t = p.transferencia
  return [{ k: 'Banco', v: t.banco }, { k: 'Cuenta', v: t.cuenta, copiar: t.cuenta }, { k: 'CCI', v: t.cci, copiar: t.cci }, { k: 'A nombre de', v: t.titular }]
}

/** Datos de la tienda anterior (configurations/yapePlin y transferencia), para no escribirlos de nuevo. */
export function pagosDeLaTienda(yapePlin: unknown, transferencia: unknown): Pick<ConfigPagos, 'yape' | 'transferencia'> {
  const y = objeto(objeto(yapePlin).yape), t = objeto(transferencia), banco = objeto(Array.isArray(t.banks) ? t.banks[0] : null)
  return leerPagos({
    yape: { numero: soloDigitos(texto(y.phone)).replace(/^51(?=9\d{8}$)/, ''), titular: y.accountName, qrUrl: y.qrImageUrl },
    transferencia: { banco: banco.name, cuenta: banco.accountNumber, cci: soloDigitos(texto(banco.cci)), titular: t.accountHolder },
  })
}
