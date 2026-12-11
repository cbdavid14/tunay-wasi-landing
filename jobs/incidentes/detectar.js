/**
 * Detector de anomalías del sistema TunayWasi.
 *
 * Consulta Firestore directamente y retorna una lista de anomalías detectadas.
 * No usa IA — es determinista. La clasificación la hace el agente en clasificador.js.
 *
 * Anomalías detectadas:
 *   - Pedidos bloqueados en en_agencia > 7 días sin disputaId activo (ESC-02)
 *   - Reclamos ABIERTO sin aiReview después de 48h hábiles (job-disputas no corrió)
 *   - Lotes con validUntil vencido pero aún activos en catálogo
 *   - Documentos en one_reclamos sin negocioId (bug de escritura)
 *   - one_auditoria sin entradas nuevas en 48h hábiles (job dejó de escribir)
 */

'use strict';

const COL = {
  PEDIDOS:   'one_pedidos',
  RECLAMOS:  'one_reclamos',
  PRODUCTOS: 'one_productos',
  AUDITORIA: 'one_auditoria',
};

function ahoraISO() {
  return new Date().toISOString();
}

function hace(horas) {
  return new Date(Date.now() - horas * 36e5).toISOString();
}

function haceDias(dias) {
  return new Date(Date.now() - dias * 24 * 36e5).toISOString();
}

/**
 * Pedidos en en_agencia sin movimiento > 7 días y sin disputa activa.
 * Regla ESC-02: auto-entregado debe haber corrido — si no corrió, es una anomalía.
 */
async function detectarPedidosBloqueados(db) {
  const snap = await db.collection(COL.PEDIDOS)
    .where('logisticaStatus', '==', 'en_agencia')
    .where('updatedAt', '<', haceDias(7))
    .get();

  const anomalias = [];
  for (const doc of snap.docs) {
    const pedido = { id: doc.id, ...doc.data() };
    // Saltar si tiene disputa activa (ENT-03: auto-entregado no aplica con disputaId)
    if (pedido.disputaId) continue;
    anomalias.push({
      tipo: 'sistema',
      categoria: 'PEDIDO_BLOQUEADO',
      severidad: 'ALTA',
      descripcion: `Pedido ${pedido.id} lleva más de 7 días en en_agencia sin entregarse automáticamente. El cron de auto-entregado (ESC-02) no procesó este caso.`,
      entidadAfectada: { coleccion: COL.PEDIDOS, id: pedido.id },
      repoAfectado: 'tunay-wasi-landing',
      contexto: {
        pedidoId: pedido.id,
        negocioId: pedido.negocioId,
        caficultorId: pedido.caficultorId,
        updatedAt: pedido.updatedAt,
        totalCents: pedido.totalCents,
      },
    });
  }
  return anomalias;
}

/**
 * Reclamos ABIERTO o EN_REVISION sin aiReview después de 48h.
 * Indica que job-disputas no procesó estos reclamos.
 */
async function detectarReclamosSinReview(db) {
  const hace48h = hace(48);

  const [snapAbiertos, snapEnRevision] = await Promise.all([
    db.collection(COL.RECLAMOS).where('estado', '==', 'ABIERTO').where('createdAt', '<', hace48h).get(),
    db.collection(COL.RECLAMOS).where('estado', '==', 'EN_REVISION').where('createdAt', '<', hace48h).get(),
  ]);

  const docs = [...snapAbiertos.docs, ...snapEnRevision.docs];
  const anomalias = [];

  for (const doc of docs) {
    const reclamo = { id: doc.id, ...doc.data() };
    if (reclamo.aiReview) continue; // ya tiene review, no es anomalía

    anomalias.push({
      tipo: 'sistema',
      categoria: 'RECLAMO_SIN_REVIEW',
      severidad: 'ALTA',
      descripcion: `Reclamo ${reclamo.id} lleva más de 48h ${reclamo.estado} sin aiReview. El job-disputas no lo procesó.`,
      entidadAfectada: { coleccion: COL.RECLAMOS, id: reclamo.id },
      repoAfectado: 'tunay-wasi-landing',
      contexto: {
        reclamoId: reclamo.id,
        tipo: reclamo.tipo,
        estado: reclamo.estado,
        pedidoId: reclamo.pedidoId,
        negocioId: reclamo.negocioId || null,
        createdAt: reclamo.createdAt,
      },
    });
  }
  return anomalias;
}

/**
 * Lotes con validUntil vencido pero aún en status activo.
 * El cron de expiración de lotes no los marcó como EXPIRED.
 */
async function detectarLotesVencidos(db) {
  const ahora = ahoraISO();
  const snap = await db.collection(COL.PRODUCTOS)
    .where('status', '==', 'activo')
    .where('validUntil', '<', ahora)
    .get();

  return snap.docs.map(doc => {
    const lote = { id: doc.id, ...doc.data() };
    return {
      tipo: 'sistema',
      categoria: 'LOTE_VENCIDO_ACTIVO',
      severidad: 'MEDIA',
      descripcion: `Lote ${lote.id} (${lote.nombre || lote.variedad || 'sin nombre'}) tiene validUntil vencido pero sigue en status activo. Visible en catálogo.`,
      entidadAfectada: { coleccion: COL.PRODUCTOS, id: lote.id },
      repoAfectado: 'tunay-wasi-landing',
      contexto: {
        loteId: lote.id,
        caficultorId: lote.caficultorId,
        validUntil: lote.validUntil,
        precioBaseKgCents: lote.precioBaseKgCents,
      },
    };
  });
}

/**
 * Reclamos sin negocioId — indica bug en el flujo que crea documentos en one_reclamos.
 */
async function detectarReclamosSinNegocioId(db) {
  const snap = await db.collection(COL.RECLAMOS)
    .where('estado', 'in', ['ABIERTO', 'EN_REVISION'])
    .get();

  const anomalias = [];
  for (const doc of snap.docs) {
    const reclamo = { id: doc.id, ...doc.data() };
    if (!reclamo.negocioId) {
      anomalias.push({
        tipo: 'sistema',
        categoria: 'SCHEMA_INVALIDO',
        severidad: 'ALTA',
        descripcion: `Reclamo ${reclamo.id} no tiene negocioId. Esto indica un bug en el código que crea reclamos — el job-disputas falla silenciosamente en estos documentos.`,
        entidadAfectada: { coleccion: COL.RECLAMOS, id: reclamo.id },
        repoAfectado: 'tunay-wasi-landing',
        contexto: {
          reclamoId: reclamo.id,
          camposFaltantes: ['negocioId'],
          pedidoId: reclamo.pedidoId || null,
          createdAt: reclamo.createdAt,
        },
      });
    }
  }
  return anomalias;
}

/**
 * one_auditoria sin entradas nuevas en 48h hábiles.
 * Indica que ningún job escribió en auditoría — posible detención silenciosa.
 */
async function detectarSilencioAuditoria(db) {
  const snap = await db.collection(COL.AUDITORIA)
    .where('createdAt', '>=', hace(48))
    .limit(1)
    .get();

  if (!snap.empty) return []; // hay entradas recientes, todo bien

  return [{
    tipo: 'sistema',
    categoria: 'AUDITORIA_SILENCIOSA',
    severidad: 'MEDIA',
    descripcion: 'No hay entradas en one_auditoria en las últimas 48 horas. Posible detención silenciosa de jobs automáticos (job-disputas, cron auto-entregado).',
    entidadAfectada: { coleccion: COL.AUDITORIA, id: null },
    repoAfectado: 'tunay-wasi-landing',
    contexto: { ultimasHorasRevisadas: 48 },
  }];
}

/**
 * Punto de entrada: ejecuta todos los detectores en paralelo.
 * @param {FirebaseFirestore.Firestore} db
 * @returns {Promise<Array>} lista de anomalías detectadas
 */
async function detectarAnomalias(db) {
  const resultados = await Promise.allSettled([
    detectarPedidosBloqueados(db),
    detectarReclamosSinReview(db),
    detectarLotesVencidos(db),
    detectarReclamosSinNegocioId(db),
    detectarSilencioAuditoria(db),
  ]);

  const anomalias = [];
  const nombres = [
    'pedidos_bloqueados',
    'reclamos_sin_review',
    'lotes_vencidos',
    'reclamos_sin_negocioId',
    'silencio_auditoria',
  ];

  for (let i = 0; i < resultados.length; i++) {
    const r = resultados[i];
    if (r.status === 'fulfilled') {
      anomalias.push(...r.value);
    } else {
      console.warn(`[job-incidentes:detectar] Error en detector "${nombres[i]}":`, r.reason?.message);
    }
  }

  return anomalias;
}

module.exports = { detectarAnomalias };
