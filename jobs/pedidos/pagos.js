/**
 * Copia en JS de src/one/pagos.ts (plan de pagos al caficultor, ESC-05).
 * Si cambia allá, cambiar aquí también.
 */
'use strict';

const FERIADOS_PERU = new Set([
  '2026-01-01', '2026-04-02', '2026-04-03', '2026-05-01', '2026-06-29', '2026-07-28',
  '2026-07-29', '2026-08-30', '2026-10-08', '2026-11-01', '2026-12-08', '2026-12-25',
]);

const esFeriado = (d) => FERIADOS_PERU.has(d.toISOString().slice(0, 10));
const esDiaHabil = (d) => d.getDay() !== 0 && d.getDay() !== 6 && !esFeriado(d);

function agregarDiasHabiles(base, n) {
  const r = new Date(base);
  let restantes = n;
  while (restantes > 0) {
    r.setDate(r.getDate() + 1);
    if (esDiaHabil(r)) restantes--;
  }
  return r;
}

function proximoViernes(base) {
  const dow = base.getDay();
  const dias = dow <= 5 ? 5 - dow : 6;
  if (dias === 0) return new Date(base);
  const v = new Date(base);
  v.setDate(v.getDate() + dias);
  if (esFeriado(v)) v.setDate(v.getDate() + 7);
  return v;
}

function fechaPagoB2C(tConf, tCulqi) {
  const tLib = tConf > tCulqi ? tConf : tCulqi;
  const dow = tLib.getDay();
  const pasadoCorte = dow > 3 || dow === 0;
  if (!pasadoCorte) return proximoViernes(tLib);
  const t = proximoViernes(tLib);
  t.setDate(t.getDate() + 7);
  if (esFeriado(t)) t.setDate(t.getDate() + 7);
  return t;
}

function fechaPagoB2B(tConf, tEntregaFisica, tCulqi) {
  const ventana = new Date(tEntregaFisica);
  ventana.setDate(ventana.getDate() + 7);
  const tConfEf = tConf < ventana ? tConf : ventana;
  const tLib = tConfEf > tCulqi ? tConfEf : tCulqi;
  return agregarDiasHabiles(tLib, 1);
}

const TIPOS_VERDE = ['verde', 'verde_grano', 'cafe_verde'];

/** Igual que fechaPagoPrometidaDesdeHoy de service.ts. */
function fechaPagoPrometida(pedido, ahora, tCulqi) {
  const esB2B = (pedido.items ?? []).some((i) => TIPOS_VERDE.includes(i.tipoCafe));
  return esB2B ? fechaPagoB2B(ahora, ahora, tCulqi) : fechaPagoB2C(ahora, tCulqi);
}

module.exports = { fechaPagoPrometida, fechaPagoB2C, fechaPagoB2B };
