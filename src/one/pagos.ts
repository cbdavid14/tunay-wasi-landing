/**
 * Plan de pagos a caficultores — TunayWasi
 *
 * B2C (tostado/molido): ciclo semanal, corte miércoles 23:59, pago el viernes.
 * B2B (café verde):     pago exprés, +1 día hábil tras confirmación (máx 7 días).
 *
 * Ref: escrow-y-pagos.md § "Plan de pagos caficultor"
 */

/** Feriados nacionales Perú — actualizar cada año */
const FERIADOS_PERU: Set<string> = new Set([
  '2026-01-01', // Año Nuevo
  '2026-04-02', // Jueves Santo
  '2026-04-03', // Viernes Santo
  '2026-05-01', // Día del Trabajo
  '2026-06-29', // San Pedro y San Pablo
  '2026-07-28', // Fiestas Patrias
  '2026-07-29', // Fiestas Patrias
  '2026-08-30', // Santa Rosa de Lima
  '2026-10-08', // Combate de Angamos
  '2026-11-01', // Todos los Santos
  '2026-12-08', // Inmaculada Concepción
  '2026-12-25', // Navidad
])

function esFeriado(d: Date): boolean {
  const key = d.toISOString().slice(0, 10)
  return FERIADOS_PERU.has(key)
}

function esDiaHabil(d: Date): boolean {
  const dow = d.getDay() // 0=dom, 6=sab
  return dow !== 0 && dow !== 6 && !esFeriado(d)
}

/** Avanza N días hábiles desde una fecha */
function agregarDiasHabiles(base: Date, n: number): Date {
  const result = new Date(base)
  let restantes = n
  while (restantes > 0) {
    result.setDate(result.getDate() + 1)
    if (esDiaHabil(result)) restantes--
  }
  return result
}

/** Avanza hasta el próximo viernes (o el mismo si ya es viernes) */
function proximoViernes(base: Date): Date {
  const dow = base.getDay() // 0=dom … 6=sab
  // 5 = viernes
  const diasHastaViernes = dow <= 5 ? 5 - dow : 6 // si es sab → próx viernes = +6
  if (diasHastaViernes === 0) return new Date(base) // ya es viernes
  const v = new Date(base)
  v.setDate(v.getDate() + diasHastaViernes)
  if (esFeriado(v)) v.setDate(v.getDate() + 7) // feriado → viernes siguiente
  return v
}

export interface FechaPagoResult {
  tLib: Date        // instante en que el dinero queda disponible para corte
  tPago: Date       // fecha prometida de transferencia al caficultor
  diasEspera: number
}

/**
 * Calcula la fecha prometida de pago para un caficultor B2C.
 *
 * T_lib = max(T_conf, T_culqi)
 * - Lunes–Miércoles → viernes de esa semana
 * - Jueves–Domingo  → viernes de la semana siguiente
 */
export function calcularFechaPagoB2C(
  tConf: Date,   // confirmación de entrega (o T_envío + 7 días si no hay acción)
  tCulqi: Date,  // acreditación Culqi (T_compra + 2 días hábiles)
): FechaPagoResult {
  const tLib = tConf > tCulqi ? tConf : tCulqi
  const dow = tLib.getDay() // 0=dom, 1=lun … 6=sab
  // Miércoles = 3 → corte a las 23:59; jueves en adelante va al viernes siguiente
  const pasadoCorte = dow > 3 || dow === 0 // jue, vie, sab, dom
  let tPago: Date
  if (!pasadoCorte) {
    tPago = proximoViernes(tLib) // viernes de esta semana
  } else {
    // saltar al viernes siguiente (+ 7 días al viernes de esta semana)
    const vEstaSemana = proximoViernes(tLib)
    tPago = new Date(vEstaSemana)
    tPago.setDate(tPago.getDate() + 7)
    if (esFeriado(tPago)) tPago.setDate(tPago.getDate() + 7)
  }
  const diasEspera = Math.ceil((tPago.getTime() - tLib.getTime()) / 86_400_000)
  return { tLib, tPago, diasEspera }
}

/**
 * Calcula la fecha prometida de pago para un caficultor B2B (café verde).
 *
 * T_lib_B2B = max(min(T_conf, T_entrega_física + 7d), T_culqi)
 * T_pago_B2B = T_lib_B2B + 1 día hábil (saltando fines de semana y feriados)
 */
export function calcularFechaPagoB2B(
  tConf: Date,          // confirmación del comprador
  tEntregaFisica: Date, // fecha en que el paquete llegó a la tostaduría
  tCulqi: Date,         // acreditación Culqi
): FechaPagoResult {
  const ventanaMaxima = new Date(tEntregaFisica)
  ventanaMaxima.setDate(ventanaMaxima.getDate() + 7)

  const tConfEfectiva = tConf < ventanaMaxima ? tConf : ventanaMaxima
  const tLib = tConfEfectiva > tCulqi ? tConfEfectiva : tCulqi
  const tPago = agregarDiasHabiles(tLib, 1)
  const diasEspera = Math.ceil((tPago.getTime() - tLib.getTime()) / 86_400_000)
  return { tLib, tPago, diasEspera }
}

/**
 * Texto corto para mostrar al caficultor en su portal.
 * Ej: "Pago el viernes 25 de jul" / "Pago el lunes 28 de jul"
 */
export function textoPagoPrometido(result: FechaPagoResult): string {
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  const d = result.tPago
  return `Pago el ${dias[d.getDay()]} ${d.getDate()} de ${meses[d.getMonth()]}`
}
