/**
 * Job de pedidos TunayWasi ONE (cada hora, GitHub Actions: job-pedidos.yml).
 *
 *   1. Vence pedidos sin pago (ORD-02) → cancelado + motivo PAYMENT_EXPIRED.
 *   2. Devuelve los kg reservados de todo pedido cancelado que aún no los devolvió (stockLiberado).
 *   3. Confirma solo un pedido 7 días después de dejarlo en la agencia, sin reclamo (ESC-02),
 *      y pone la fecha prometida de pago al caficultor (ESC-05).
 *   4. Cierra las solicitudes de muestra sin respuesta en 48 h (devuelve la muestra al lote) y descarta
 *      las recibidas hace 15 días sin catar (MUE-05/06).
 *   5. Publica las cifras reales de las landings en configurations/landing_cifras
 *      (caficultores en catálogo, regiones y cupos beta tomados), en vez de números fijos en el código.
 *
 * Nunca transfiere dinero ni toca pedidos con disputa. Reemplaza a la Cloud Function
 * cancelarPedidosExpiradosONE, que no está desplegada y sumaba a kgDisponibles por error.
 *
 * Uso:
 *   node jobs/pedidos/index.js            (escribe)
 *   node jobs/pedidos/index.js --dry-run  (solo muestra lo que haría)
 */
'use strict';

const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');
const R = require('./reglas');
const { fechaPagoPrometida } = require('./pagos');
// Mismos avisos de campana que la Lambda avisos-pedido (archivo sin dependencias).
const Avisos = require('../../lambda/avisos-pedido/avisos');

const DRY_RUN = process.argv.includes('--dry-run');
const COL = { PEDIDOS: 'one_pedidos', PRODUCTOS: 'one_productos', PAGOS: 'one_pagos_caficultor', AUDITORIA: 'one_auditoria', MUESTRAS: 'one_muestras' };

// Base de Firestore: QA (alpaso-app) usa '(default)'; prod (tunay-wasi) solo tiene la base 'default'.
// Se elige con FIRESTORE_DATABASE (variable del repo en GitHub); sin ella, '(default)'.
const FIRESTORE_DATABASE = (process.env.FIRESTORE_DATABASE || '').trim() || '(default)';

function initFirebase() {
  if (!admin.apps.length) {
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
      ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
      : require('../../firebase-service-account.json'); // solo en local, nunca en el repo
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  log(`Base de Firestore: ${FIRESTORE_DATABASE}`);
  return getFirestore(admin.app(), FIRESTORE_DATABASE);
}

const log = (...a) => console.log(DRY_RUN ? '[dry-run]' : '', ...a);

async function auditar(db, accion, pedidoId, detalle) {
  if (DRY_RUN) return;
  await db.collection(COL.AUDITORIA).add({
    accion, pedidoId, detalle, origen: 'job-pedidos', fecha: admin.firestore.FieldValue.serverTimestamp(),
  }).catch(() => {});
}

// Avisos de campana (one_notificaciones). Si fallan, el cambio del pedido ya quedó hecho.
async function avisar(db, evento, pedidoId, pedido) {
  try {
    await Avisos.guardarAvisos(db, Avisos.avisosDe({ evento, pedidoId, pedido }));
  } catch (err) {
    log(`Aviso ${evento} de ${pedidoId} no guardado: ${err.message}`);
  }
}

async function vencerSinPago(db, ahora) {
  const snap = await db.collection(COL.PEDIDOS).where('pagoStatus', 'in', ['pendiente', 'rechazado']).get();
  let n = 0;
  for (const d of snap.docs) {
    if (!R.debeVencer(d.data(), ahora)) continue;
    n++;
    log(`Vence ${d.id} (sin pago)`);
    if (DRY_RUN) continue;
    await d.ref.update({
      cancelado: true,
      motivoCancelacion: 'PAYMENT_EXPIRED',
      cancellationReason: 'PAYMENT_EXPIRED',
      canceladoAt: ahora.toISOString(),
      canceladoPor: 'job-pedidos',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    await avisar(db, 'pedido_vencido', d.id, { ...d.data(), cancelado: true, motivoCancelacion: 'PAYMENT_EXPIRED' });
    await auditar(db, 'PEDIDO_VENCIDO', d.id, {});
  }
  return n;
}

async function liberarStock(db) {
  const snap = await db.collection(COL.PEDIDOS).where('cancelado', '==', true).get();
  let n = 0;
  for (const d of snap.docs) {
    if (!R.debeLiberarStock(d.data())) continue;
    n++;
    if (DRY_RUN) {
      log(`Devuelve stock de ${d.id}:`, R.kgPorLote(d.data()));
      continue;
    }
    // Transacción: relee el pedido para no devolver dos veces si otra pasada corre a la vez.
    const devuelto = await db.runTransaction(async (tx) => {
      const ps = await tx.get(d.ref);
      const p = ps.data();
      if (!p || !R.debeLiberarStock(p)) return null;
      const porLote = R.kgPorLote(p);
      const refs = Object.keys(porLote).map((id) => db.collection(COL.PRODUCTOS).doc(id));
      const lotes = await Promise.all(refs.map((r) => tx.get(r)));
      lotes.forEach((ls, i) => {
        if (!ls.exists) return;
        const reservados = Number(ls.data().kgReservados ?? 0);
        const nuevo = Math.max(0, Math.round((reservados - porLote[ls.id]) * 1000) / 1000);
        tx.update(refs[i], { kgReservados: nuevo, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      });
      tx.update(d.ref, { stockLiberado: true, stockLiberadoAt: new Date().toISOString() });
      return porLote;
    });
    if (devuelto) {
      log(`Devuelve stock de ${d.id}:`, devuelto);
      await auditar(db, 'STOCK_LIBERADO', d.id, { kg: devuelto });
    }
  }
  return n;
}

async function confirmarSinReclamo(db, ahora) {
  const snap = await db.collection(COL.PEDIDOS).where('logisticaStatus', '==', 'en_agencia').get();
  let n = 0;
  for (const d of snap.docs) {
    const p = d.data();
    if (!R.debeAutoConfirmar(p, ahora)) continue;
    n++;
    const cafs = R.caficultoresDe(p);
    log(`Confirma solo ${d.id} (${R.DIAS_CONFIRMACION_AUTOMATICA} días en agencia sin reclamo)`);
    if (DRY_RUN) continue;
    const updates = {
      logisticaStatus: 'entregado',
      recepcionConfirmada: true,
      escrowStatus: 'RELEASED',
      autoConfirmado: true,
      autoConfirmadoAt: ahora.toISOString(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    for (const id of cafs) {
      if (p.enviosCaficultor?.[id]) updates[`enviosCaficultor.${id}.logisticaStatus`] = 'entregado';
    }
    await d.ref.update(updates);
    const tCulqi = R.aFecha(p.createdAt) ?? ahora;
    const tPago = fechaPagoPrometida(p, ahora, tCulqi).toISOString();
    await Promise.allSettled(cafs.map((id) =>
      db.collection(COL.PAGOS).doc(`${d.id}_${id}`).update({ fechaPagoPrometida: tPago })));
    await avisar(db, 'conformidad_automatica', d.id, { ...p, logisticaStatus: 'entregado', recepcionConfirmada: true, autoConfirmado: true });
    await auditar(db, 'RECEPCION_AUTO_CONFIRMADA', d.id, { fechaPagoPrometida: tPago });
  }
  return n;
}

async function vencerMuestras(db, ahora) {
  const snap = await db.collection(COL.MUESTRAS).where('estado', 'in', ['pendiente', 'solicitada', 'recibida']).get();
  let n = 0;
  for (const d of snap.docs) {
    const previsto = R.vencimientoMuestra(d.data(), ahora);
    if (!previsto) continue;
    n++;
    log(`Cierra la muestra ${d.id}: ${previsto.estado}${previsto.motivoDeclinacion ? ` (${previsto.motivoDeclinacion})` : ` (${R.DIAS_CATA_MUESTRA} días sin catar)`}`);
    if (DRY_RUN) continue;
    // Transacción: si alguien respondió o cató justo ahora, no se pisa.
    const cerrada = await db.runTransaction(async (tx) => {
      const ms = await tx.get(d.ref);
      const m = ms.data();
      const cambios = m && R.vencimientoMuestra(m, ahora);
      if (!cambios) return null;
      // Sin respuesta: la muestra apartada vuelve al lote. Las anteriores a este flujo (sin envío) no apartaron stock.
      if (cambios.estado === 'declinada' && m.envio && m.loteId) {
        const loteRef = db.collection(COL.PRODUCTOS).doc(m.loteId);
        const lote = (await tx.get(loteRef)).data();
        if (typeof lote?.muestras?.stock === 'number') {
          tx.update(loteRef, { 'muestras.stock': lote.muestras.stock + 1, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        }
      }
      tx.update(d.ref, cambios);
      return cambios.estado;
    });
    if (cerrada) {
      await db.collection(COL.AUDITORIA).add({
        accion: cerrada === 'declinada' ? 'MUESTRA_EXPIRADA' : 'MUESTRA_DESCARTADA', muestraId: d.id, origen: 'job-pedidos',
        fecha: admin.firestore.FieldValue.serverTimestamp(),
      }).catch(() => {});
    }
  }
  return n;
}

async function publicarCifras(db, ahora) {
  const productos = (await db.collection(COL.PRODUCTOS).where('status', 'in', R.STATUS_EN_VENTA).get()).docs.map(d => d.data());
  const ids = [...new Set(productos.map(p => p.caficultorId).filter(Boolean))];
  const regionDe = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const refs = ids.slice(i, i + 100).map(id => db.collection('one_usuarios').doc(id));
    for (const u of await db.getAll(...refs)) if (u.exists) regionDe.set(u.id, u.data().caficultor?.region);
  }
  const [caf, inv, neg] = await Promise.all([
    db.collection('one_accesos').where('rol', '==', 'seller').where('estado', '==', 'APROBADO').get(),
    db.collection('one_invitaciones').get(),
    db.collection('one_usuarios').where('rol', '==', 'buyer_b2b').where('empresa.estadoAprobacion', '==', 'APPROVED').count().get(),
  ]);
  const aprobados = caf.empty ? [] : (await db.getAll(...caf.docs.map(d => db.collection('one_usuarios').doc(d.id)))).map(u => u.data() ?? {});
  const cifras = R.armarCifras(productos, regionDe, {
    caficultores: R.cuposOcupados(aprobados, inv.docs.map(d => d.data())), negociosAprobados: neg.data().count,
  });
  log(`Cifras de landing: ${cifras.caficultoresEnCatalogo} caficultores en catálogo, ${cifras.regiones.length} regiones, cupos ${cifras.cuposTomadosCaficultores}/${cifras.cuposCaficultores} caficultores y ${cifras.cuposTomadosNegocios}/${cifras.cuposBeta} negocios`);
  if (DRY_RUN) return cifras;
  await db.collection('configurations').doc('landing_cifras').set({ ...cifras, actualizadoAt: ahora.toISOString() });
  return cifras;
}

async function main() {
  const db = initFirebase();
  const ahora = new Date();
  const vencidos = await vencerSinPago(db, ahora);
  const liberados = await liberarStock(db);
  const confirmados = await confirmarSinReclamo(db, ahora);
  const muestras = await vencerMuestras(db, ahora);
  // Las cifras no deben frenar el resto del job si fallan
  await publicarCifras(db, ahora).catch(e => log(`No se pudieron publicar las cifras de landing: ${e.message}`));
  log(`Listo: ${vencidos} vencidos, ${liberados} con stock devuelto, ${confirmados} confirmados solos, ${muestras} muestras vencidas.`);
}

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
