/**
 * Orquestador del Job de Disputas.
 *
 * Consulta one_reclamos en Firestore, aplica reglas deterministas y escribe
 * aiReview en cada reclamo. También actualiza el estado del reclamo si
 * corresponde (ESPERANDO_INFO o ESCALADO) y registra en one_auditoria.
 *
 * INVARIANTES:
 *   - Nunca escribe en humanDecision
 *   - Nunca ejecuta reembolsos ni liberaciones de fondos
 *   - Nunca cierra una disputa
 *
 * Uso:
 *   node jobs/disputas/index.js
 *   node jobs/disputas/index.js --dry-run
 */

'use strict';

const admin = require('firebase-admin');
const { evaluarReclamo } = require('./reglas');
const { notificarAdmin } = require('./notificador');

// ─── Inicialización Firebase ──────────────────────────────────────────────────

function initFirebase() {
  if (admin.apps.length) return admin.firestore();

  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    : require('../../firebase-service-account.json');  // local dev fallback

  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  return admin.firestore();
}

// ─── Colecciones ──────────────────────────────────────────────────────────────

const COL = {
  RECLAMOS:  'one_reclamos',
  PEDIDOS:   'one_pedidos',
  AUDITORIA: 'one_auditoria',
};

/** Estados que el job debe procesar. */
const ESTADOS_PROCESABLES = ['ABIERTO', 'EN_REVISION'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function ahoraISO() {
  return new Date().toISOString();
}

/**
 * Cuenta reclamos del comprador resueltos a su favor en los últimos 90 días.
 * "A su favor" = estado RESUELTO_COMPRADOR.
 */
async function contarReclamosCompradorUltimos90d(db, negocioId) {
  const hace90d = new Date(Date.now() - 90 * 24 * 36e5).toISOString();
  const snap = await db.collection(COL.RECLAMOS)
    .where('negocioId', '==', negocioId)
    .where('estado', '==', 'RESUELTO_COMPRADOR')
    .where('createdAt', '>=', hace90d)
    .get();
  return snap.size;
}

/**
 * Cuenta reclamos del caficultor (como parte involucrada) en los últimos 90 días.
 */
async function contarReclamosCaficultorUltimos90d(db, caficultorId) {
  const hace90d = new Date(Date.now() - 90 * 24 * 36e5).toISOString();
  const snap = await db.collection(COL.RECLAMOS)
    .where('caficultorId', '==', caficultorId)
    .where('createdAt', '>=', hace90d)
    .get();
  return snap.size;
}

/**
 * Escribe un evento en one_auditoria (inmutable — solo add, no update).
 * El job escribe con actor.type = 'SYSTEM'.
 */
async function registrarAuditoria(db, { reclamoId, accion, estadoPrevio, estadoNuevo, razon }) {
  await db.collection(COL.AUDITORIA).add({
    entityType: 'DISPUTE',
    entityId: reclamoId,
    action: accion,
    actor: { type: 'SYSTEM', id: 'job-disputas' },
    previousState: estadoPrevio,
    newState: estadoNuevo,
    reason: razon,
    createdAt: ahoraISO(),
  });
}

// ─── Procesamiento de un reclamo ──────────────────────────────────────────────

async function procesarReclamo(db, reclamoDoc, dryRun) {
  const reclamo = { id: reclamoDoc.id, ...reclamoDoc.data() };

  // Obtener el pedido asociado
  const pedidoSnap = await db.collection(COL.PEDIDOS).doc(reclamo.pedidoId).get();
  if (!pedidoSnap.exists) {
    console.warn(`[job-disputas] Pedido ${reclamo.pedidoId} no encontrado para reclamo ${reclamo.id}. Saltando.`);
    return { reclamoId: reclamo.id, resultado: 'PEDIDO_NO_ENCONTRADO' };
  }
  const pedido = { id: pedidoSnap.id, ...pedidoSnap.data() };

  // Contexto histórico del comprador y caficultor
  const [reclamosComprador, reclamosCaficultor] = await Promise.all([
    contarReclamosCompradorUltimos90d(db, reclamo.negocioId),
    contarReclamosCaficultorUltimos90d(db, reclamo.caficultorId),
  ]);

  // Determinar rol del comprador desde el pedido o el reclamo
  const rolComprador = pedido.negocioRol || reclamo.negocioRol || 'buyer_b2b';

  const contexto = {
    reclamosCompradorUltimos90d: reclamosComprador,
    reclamosCaficultorUltimos90d: reclamosCaficultor,
    rolComprador,
  };

  // Aplicar reglas deterministas
  const { aiReview, nuevoEstado } = evaluarReclamo(reclamo, pedido, contexto);

  console.log(`[job-disputas] Reclamo ${reclamo.id} (${reclamo.tipo}) → ${aiReview.recommendedResolution.type}${nuevoEstado ? ` → estado: ${nuevoEstado}` : ''}`);

  if (dryRun) {
    return { reclamoId: reclamo.id, aiReview, nuevoEstado, dryRun: true };
  }

  // Escribir aiReview en el reclamo — NUNCA toca humanDecision
  const updatePayload = {
    aiReview,
    updatedAt: ahoraISO(),
  };
  if (nuevoEstado && nuevoEstado !== reclamo.estado) {
    updatePayload.estado = nuevoEstado;
  }

  await db.collection(COL.RECLAMOS).doc(reclamo.id).update(updatePayload);

  // Registrar en auditoría
  await registrarAuditoria(db, {
    reclamoId: reclamo.id,
    accion: nuevoEstado ? `JOB_ESTADO_CAMBIADO_A_${nuevoEstado}` : 'JOB_AI_REVIEW_COMPLETADO',
    estadoPrevio: { estado: reclamo.estado },
    estadoNuevo: { estado: nuevoEstado || reclamo.estado, aiReview },
    razon: aiReview.reasoningSummary,
  });

  return { reclamoId: reclamo.id, aiReview, nuevoEstado, dryRun: false };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  if (dryRun) console.log('[job-disputas] Modo DRY RUN — no se escribirá en Firestore.');

  const db = initFirebase();

  // Consultar reclamos procesables (ABIERTO o EN_REVISION)
  // Firestore no permite OR en where(), hacemos dos queries
  const [snapAbiertos, snapEnRevision] = await Promise.all([
    db.collection(COL.RECLAMOS).where('estado', '==', 'ABIERTO').get(),
    db.collection(COL.RECLAMOS).where('estado', '==', 'EN_REVISION').get(),
  ]);

  const docs = [...snapAbiertos.docs, ...snapEnRevision.docs];
  // Deduplicar por si un doc aparece en ambas queries (no debería, pero por seguridad)
  const vistos = new Set();
  const docsFiltrados = docs.filter(d => {
    if (vistos.has(d.id)) return false;
    vistos.add(d.id);
    return true;
  });

  console.log(`[job-disputas] ${docsFiltrados.length} reclamo(s) a procesar.`);

  if (docsFiltrados.length === 0) {
    console.log('[job-disputas] Sin reclamos pendientes. Job finalizado.');
    return;
  }

  const resultados = [];
  for (const doc of docsFiltrados) {
    try {
      const resultado = await procesarReclamo(db, doc, dryRun);
      resultados.push(resultado);
    } catch (err) {
      console.error(`[job-disputas] Error procesando reclamo ${doc.id}:`, err.message);
      resultados.push({ reclamoId: doc.id, resultado: 'ERROR', error: err.message });
    }
  }

  // Resumen
  const escalados = resultados.filter(r => r.nuevoEstado === 'ESCALADO');
  const esperandoInfo = resultados.filter(r => r.nuevoEstado === 'ESPERANDO_INFO');
  const conRecomendacion = resultados.filter(r =>
    r.aiReview && !['ESCALADO', 'INFO_REQUERIDA'].includes(r.aiReview.classification)
  );
  const errores = resultados.filter(r => r.resultado === 'ERROR');

  console.log(`[job-disputas] Resumen:`);
  console.log(`  Total procesados: ${resultados.length}`);
  console.log(`  Escalados: ${escalados.length}`);
  console.log(`  Esperando info: ${esperandoInfo.length}`);
  console.log(`  Con recomendación: ${conRecomendacion.length}`);
  console.log(`  Errores: ${errores.length}`);

  // Notificar al admin si hay casos que requieren atención
  if (!dryRun && (escalados.length > 0 || conRecomendacion.length > 0)) {
    try {
      await notificarAdmin({ escalados, conRecomendacion, esperandoInfo, errores });
    } catch (err) {
      // La notificación es best-effort — no detiene el job
      console.warn('[job-disputas] Error enviando notificación al admin:', err.message);
    }
  }

  // Salir con código de error si hubo errores de procesamiento
  if (errores.length > 0) {
    console.error(`[job-disputas] ${errores.length} error(es) durante el procesamiento.`);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('[job-disputas] Error fatal:', err);
  process.exit(1);
});
