/**
 * Reglas puras del job de pedidos (sin Firestore), para poder probarlas.
 *
 *   ORD-02  Un pedido sin pago vence en expiresAt (B2C 24 h; B2B aprobado 72 h). Al vencer se cancela.
 *   INV     Todo pedido cancelado devuelve sus kg reservados (kgReservados del lote) una sola vez.
 *   ESC-02  7 días calendario después de dejar el pedido en la agencia, sin reclamo, se confirma solo.
 *   MUE-06  El caficultor tiene 48 h para responder una solicitud de muestra; sin respuesta se cierra y no se cobra nada.
 *   MUE-05  El negocio tiene 15 días desde que la recibe para catarla o descartarla; si no, se descarta sola.
 */
'use strict';

const DIAS_CONFIRMACION_AUTOMATICA = 7;
const HORAS_RESPUESTA_MUESTRA = 48;
const DIAS_CATA_MUESTRA = 15;
/** Igual que SIN_RESPUESTA de src/one/muestras.ts: con este motivo las apps muestran «Venció sin respuesta». */
const MOTIVO_SIN_RESPUESTA = 'Sin respuesta en 48 h';

/** Igual que parseKgFromPresentacion de src/one/service.ts (lo que reservó el checkout). */
function kgDeItem(item) {
  const qty = Number(item.qty ?? 0);
  const kg = {
    '250g': 0.25, '500g': 0.5, '1kg': 1, '5kg': 5, '10kg': 10, '20kg': 20, '1quintal': 46, '1saco': 60,
  }[item.presentacion];
  return kg ? kg * qty : 0;
}

/** Fecha (Date) desde ISO, Timestamp de Firestore o número. */
function aFecha(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v === 'object' && typeof v._seconds === 'number') return new Date(v._seconds * 1000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** ¿El pedido venció sin pago y hay que cancelarlo? */
function debeVencer(p, ahora) {
  if (p.cancelado) return false;
  if (!['pendiente', 'rechazado'].includes(p.pagoStatus)) return false;
  if (p.validacionB2b === 'PENDIENTE_VALIDACION') return false; // espera la revisión del admin
  if (p.disputaId) return false;
  const vence = aFecha(p.expiresAt) ?? aFecha(p.expiraAt) ?? aFecha(p.expiraEn);
  return !!vence && vence < ahora;
}

/** kg a devolver por lote: { productoId: kg } */
function kgPorLote(p) {
  const mapa = {};
  for (const it of p.items ?? []) {
    if (!it.productoId) continue;
    const kg = kgDeItem(it);
    if (kg > 0) mapa[it.productoId] = (mapa[it.productoId] ?? 0) + kg;
  }
  return mapa;
}

/** ¿Hay que devolver el stock de este pedido? */
function debeLiberarStock(p) {
  return !!p.cancelado && !p.stockLiberado;
}

/** Caficultores del pedido (como caficultoresDelPedido de la web). */
function caficultoresDe(p) {
  const ids = new Set();
  for (const it of p.items ?? []) if (it.caficultorId) ids.add(it.caficultorId);
  for (const id of p.caficultorIds ?? []) ids.add(id);
  if (!ids.size && p.caficultorId) ids.add(p.caficultorId);
  return [...ids];
}

/**
 * Momento desde el que corren los 7 días, o null si todavía no aplica.
 * Con varios caficultores, todos deben haber despachado y cuenta el último despacho.
 */
function inicioVentana(p) {
  if (p.logisticaStatus !== 'en_agencia') return null;
  const cafs = caficultoresDe(p);
  const envios = p.enviosCaficultor ?? {};
  if (cafs.length > 1) {
    let ultimo = null;
    for (const id of cafs) {
      const e = envios[id];
      if (!e || !['en_agencia', 'entregado'].includes(e.logisticaStatus)) return null;
      const f = aFecha(e.enAgenciaAt) ?? aFecha(p.enAgenciaAt) ?? aFecha(p.updatedAt);
      if (!f) return null;
      if (!ultimo || f > ultimo) ultimo = f;
    }
    return ultimo;
  }
  return aFecha(p.enAgenciaAt) ?? aFecha(p.updatedAt);
}

/** ¿Se confirma solo? (ESC-02) */
function debeAutoConfirmar(p, ahora) {
  if (p.cancelado || p.disputaId || p.recepcionConfirmada) return false;
  const inicio = inicioVentana(p);
  if (!inicio) return false;
  return ahora.getTime() - inicio.getTime() >= DIAS_CONFIRMACION_AUTOMATICA * 86_400_000;
}

/** ¿La solicitud de muestra lleva 48 h sin respuesta del caficultor? (MUE-06). «solicitada» es el nombre anterior de «pendiente». */
function debeExpirarMuestra(m, ahora) {
  if (!['pendiente', 'solicitada'].includes(m.estado)) return false;
  const desde = aFecha(m.fechaSolicitud) ?? aFecha(m.createdAt);
  return !!desde && ahora.getTime() - desde.getTime() >= HORAS_RESPUESTA_MUESTRA * 3_600_000;
}

/** ¿Pasaron 15 días desde que el negocio la recibió, sin cata ni descarte? (MUE-05) */
function debeDescartarMuestra(m, ahora) {
  if (m.estado !== 'recibida') return false;
  const desde = aFecha(m.fechaRecibida) ?? aFecha(m.updatedAt);
  return !!desde && ahora.getTime() - desde.getTime() >= DIAS_CATA_MUESTRA * 86_400_000;
}

/** Cambio que le toca a la muestra por vencimiento, o null. */
function vencimientoMuestra(m, ahora) {
  const cierre = { fechaCierre: ahora.toISOString(), cerradaPor: 'job-pedidos', updatedAt: ahora.toISOString() };
  if (debeExpirarMuestra(m, ahora)) return { estado: 'declinada', motivoDeclinacion: MOTIVO_SIN_RESPUESTA, ...cierre };
  if (debeDescartarMuestra(m, ahora)) return { estado: 'descartada', ...cierre };
  return null;
}

// Cifras públicas de las landings (configurations/landing_cifras). Solo conteos y regiones: nada personal.
const STATUS_EN_VENTA = ['activo', 'available', 'AVAILABLE', 'active'];
const CUPOS_BETA = 50;
const CUPOS_CAFICULTORES = 20;

// Misma comparación que src/one/invitaciones.ts (esInvitado).
const celularPeru = v => {
  const d = String(v ?? '').replace(/\D/g, '');
  const l = d.length === 11 && d.startsWith('51') ? d.slice(2) : d;
  return /^9\d{8}$/.test(l) ? l : '';
};
const correoDe = v => String(v ?? '').trim().toLowerCase();

/** Cupos ocupados: caficultores aprobados más los invitados que aún no se aprueban (sin contar a nadie dos veces). */
function cuposOcupados(aprobados, invitados) {
  const correos = new Set(aprobados.map(a => correoDe(a.email)).filter(Boolean));
  const celulares = new Set(aprobados.map(a => celularPeru(a.telefono)).filter(Boolean));
  return aprobados.length + invitados.filter(i => !correos.has(correoDe(i.correo)) && !celulares.has(celularPeru(i.celular))).length;
}

/**
 * @param productos   lotes (con caficultorId y status)
 * @param regionDe    caficultorId → región del caficultor
 * @param conteos     { caficultores: cupos ocupados (cuposOcupados), negociosAprobados }
 */
function armarCifras(productos, regionDe, { caficultores, negociosAprobados }) {
  const enCatalogo = new Set(productos
    .filter(p => STATUS_EN_VENTA.includes(p.status) && p.caficultorId)
    .map(p => p.caficultorId));
  const regiones = [...new Set([...enCatalogo]
    .map(id => String(regionDe.get(id) || '').trim())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const tope = (n, max) => Math.min(Math.max(0, n | 0), max);
  return {
    caficultoresEnCatalogo: enCatalogo.size,
    regiones,
    cuposBeta: CUPOS_BETA,
    cuposCaficultores: CUPOS_CAFICULTORES,
    cuposTomadosCaficultores: tope(caficultores, CUPOS_CAFICULTORES),
    cuposTomadosNegocios: tope(negociosAprobados, CUPOS_BETA),
  };
}

module.exports = {
  STATUS_EN_VENTA, CUPOS_BETA, CUPOS_CAFICULTORES, cuposOcupados, armarCifras,
  DIAS_CONFIRMACION_AUTOMATICA, HORAS_RESPUESTA_MUESTRA, debeExpirarMuestra, DIAS_CATA_MUESTRA, debeDescartarMuestra, vencimientoMuestra, kgDeItem, aFecha, debeVencer, kgPorLote, debeLiberarStock,
  caficultoresDe, inicioVentana, debeAutoConfirmar,
};
