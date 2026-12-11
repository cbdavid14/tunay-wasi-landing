/**
 * Motor de reglas determinista para disputas TunayWasi.
 *
 * Basado en: operacional_resolucion_disputas_v2.md — Secciones 9, 10 y 14
 * Versión del documento: v2.0 · Noviembre 2026
 *
 * INVARIANTES (nunca violar):
 *   - Este módulo NUNCA escribe en humanDecision
 *   - Este módulo NUNCA ejecuta reembolsos ni liberaciones de fondos
 *   - Este módulo NUNCA cierra una disputa
 *   - Casos marcados ESCALADO no se procesan con reglas de Prioridad 3
 */

'use strict';

// ─── Constantes alineadas con la documentación ────────────────────────────────

/** §10 SLA: plazo B2C desde que el pedido pasa a en_agencia */
const PLAZO_RECLAMO_B2C_HORAS = 48;

/** §10 SLA: plazo B2B desde que el pedido pasa a en_agencia */
const PLAZO_RECLAMO_B2B_HORAS = 72;

/** §9 Escalación por monto: B2C > S/500 → escalar (500 × 100 centavos) */
const UMBRAL_ESCALACION_B2C_CENTS = 50_000;

/** §9 Escalación por monto: B2B > S/2,000 → escalar */
const UMBRAL_ESCALACION_B2B_CENTS = 200_000;

/** §9 Reclamos del mismo comprador resueltos a su favor en los últimos 90 días que activan escalación */
const MAX_RECLAMOS_COMPRADOR_90D = 2;

/** §9 Reclamos del caficultor en los últimos 90 días que activan escalación */
const MAX_RECLAMOS_CAFICULTOR_90D = 2;

/** §9 Días hábiles máximos antes de escalar por antigüedad */
const MAX_DIAS_HABILES_ABIERTO = 5;

/** §9 Horas hábiles restantes para vencer SLA que activan escalación */
const HORAS_ALERTA_SLA = 24;

/** §14 §5.2 Tolerancias de cantidad */
const TOLERANCIA_CANTIDAD_MIN_PCT = 5;   // < 5% → no reembolsar
const TOLERANCIA_CANTIDAD_MED_PCT = 15;  // 5–15% → proporcional; > 15% → total


// ─── Helpers ──────────────────────────────────────────────────────────────────

function ahoraISO() {
  return new Date().toISOString();
}

/** Días hábiles entre dos fechas (lunes–viernes, sin feriados). */
function diasHabiles(desde, hasta) {
  let d = new Date(desde);
  const fin = new Date(hasta);
  let dias = 0;
  while (d < fin) {
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) dias++;
    d.setDate(d.getDate() + 1);
  }
  return dias;
}

/** Horas totales entre dos fechas ISO. */
function horasEntre(desde, hasta) {
  return (new Date(hasta) - new Date(desde)) / 36e5;
}

/**
 * Construye el objeto aiReview que se escribe en one_reclamos.
 * NUNCA toca humanDecision.
 */
function buildAiReview({ status, classification, evidenceSummary, riskFlags, recommendation, reasoning }) {
  return {
    status,
    model: 'job-disputas-v2.0-deterministic',
    classification,
    evidenceSummary: evidenceSummary || [],
    riskFlags: riskFlags || [],
    recommendedResolution: recommendation,
    reasoningSummary: reasoning,
    createdAt: ahoraISO(),
  };
}

function escalar(motivo, riskFlags = []) {
  return buildAiReview({
    status: 'COMPLETED',
    classification: 'ESCALADO',
    riskFlags,
    recommendation: { type: 'ESCALATE', refundPercentage: null },
    reasoning: motivo,
  });
}

function pedirInfo(motivo) {
  return buildAiReview({
    status: 'COMPLETED',
    classification: 'INFO_REQUERIDA',
    recommendation: { type: 'REQUEST_INFO', refundPercentage: null },
    reasoning: motivo,
  });
}

function recomendar(type, refundPercentage, reasoning, evidenceSummary = []) {
  return buildAiReview({
    status: 'COMPLETED',
    classification: type,
    evidenceSummary,
    recommendation: { type, refundPercentage },
    reasoning,
  });
}


// ─── API pública ──────────────────────────────────────────────────────────────

/**
 * Evalúa un reclamo y devuelve el aiReview a escribir en Firestore.
 *
 * @param {object} reclamo     — Documento de one_reclamos
 * @param {object} pedido      — Documento de one_pedidos (mismo pedidoId)
 * @param {object} contexto    — { reclamosCompradorUltimos90d, reclamosCaficultorUltimos90d, rolComprador }
 * @returns {{ aiReview: object, nuevoEstado: string|null }}
 *   aiReview    → escribir en reclamo.aiReview
 *   nuevoEstado → nuevo estado del reclamo si el job lo cambia; null si no lo cambia
 */
function evaluarReclamo(reclamo, pedido, contexto) {
  const ahora = new Date();
  const { reclamosCompradorUltimos90d = 0, reclamosCaficultorUltimos90d = 0, rolComprador = 'buyer_b2b' } = contexto;

  // ── PRIORIDAD 1: Validación de plazo (§14 Prioridad 1) ──────────────────────
  // Referencia: pedido pasa a en_agencia (campo logisticaStatus y la fecha en que cambió)
  // En el modelo v2 se usa pedido.updatedAt como proxy del cambio a en_agencia
  // si no hay campo dedicado.
  const fechaReferenciaEnvio = pedido.envioAt || pedido.updatedAt || pedido.createdAt;
  const horasDesdeEnvio = horasEntre(fechaReferenciaEnvio, ahora);
  const plazoCaducado_b2c = rolComprador === 'buyer_b2c' && horasDesdeEnvio > PLAZO_RECLAMO_B2C_HORAS;
  const plazoCaducado_b2b = rolComprador === 'buyer_b2b' && horasDesdeEnvio > PLAZO_RECLAMO_B2B_HORAS;

  if (plazoCaducado_b2c || plazoCaducado_b2b) {
    const horas = rolComprador === 'buyer_b2c' ? PLAZO_RECLAMO_B2C_HORAS : PLAZO_RECLAMO_B2B_HORAS;
    return {
      aiReview: buildAiReview({
        status: 'COMPLETED',
        classification: 'PLAZO_VENCIDO',
        riskFlags: ['FUERA_DE_PLAZO'],
        recommendation: { type: 'REJECT_OUT_OF_TIME', refundPercentage: 0 },
        reasoning: `Reclamo presentado fuera de plazo. ${rolComprador === 'buyer_b2c' ? 'B2C' : 'B2B'} tiene ${horas}h desde que el pedido pasó a en_agencia. Han transcurrido ${Math.round(horasDesdeEnvio)}h.`,
      }),
      nuevoEstado: 'ESCALADO',
    };
  }

  // ── PRIORIDAD 2: Escalación inmediata (§14 Prioridad 2 / §9) ────────────────

  // Monto alto
  if (rolComprador === 'buyer_b2c' && pedido.totalCents > UMBRAL_ESCALACION_B2C_CENTS) {
    return {
      aiReview: escalar(
        `Monto del pedido supera S/500 para B2C (S/${(pedido.totalCents / 100).toFixed(2)}). Requiere revisión humana.`,
        ['MONTO_ALTO_B2C']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }
  if (rolComprador === 'buyer_b2b' && pedido.totalCents > UMBRAL_ESCALACION_B2B_CENTS) {
    return {
      aiReview: escalar(
        `Monto del pedido supera S/2,000 para B2B (S/${(pedido.totalCents / 100).toFixed(2)}). Requiere revisión humana.`,
        ['MONTO_ALTO_B2B']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // Historial de reclamos del comprador
  if (reclamosCompradorUltimos90d >= MAX_RECLAMOS_COMPRADOR_90D) {
    return {
      aiReview: escalar(
        `Comprador tiene ${reclamosCompradorUltimos90d} reclamos resueltos a su favor en los últimos 90 días (límite: ${MAX_RECLAMOS_COMPRADOR_90D}).`,
        ['HISTORIAL_COMPRADOR']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // Historial de reclamos del caficultor
  if (reclamosCaficultorUltimos90d >= MAX_RECLAMOS_CAFICULTOR_90D) {
    return {
      aiReview: escalar(
        `Caficultor tiene ${reclamosCaficultorUltimos90d} reclamos en los últimos 90 días (límite: ${MAX_RECLAMOS_CAFICULTOR_90D}).`,
        ['HISTORIAL_CAFICULTOR']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // Antigüedad del caso
  const diasAbierto = diasHabiles(reclamo.createdAt, ahora);
  if (diasAbierto > MAX_DIAS_HABILES_ABIERTO) {
    return {
      aiReview: escalar(
        `Caso lleva ${diasAbierto} días hábiles abierto sin resolución (máximo: ${MAX_DIAS_HABILES_ABIERTO}).`,
        ['CASO_ANTIGUO']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // SLA próximo a vencer (7 días hábiles × 8h/día = 56h hábiles como proxy simple)
  const horasAbierto = horasEntre(reclamo.createdAt, ahora);
  const SLA_TOTAL_HORAS = MAX_DIAS_HABILES_ABIERTO * 8;
  if (SLA_TOTAL_HORAS - horasAbierto <= HORAS_ALERTA_SLA) {
    return {
      aiReview: escalar(
        `Quedan menos de ${HORAS_ALERTA_SLA}h hábiles para vencer el SLA de resolución.`,
        ['SLA_CRITICO']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // ── PRIORIDAD 3: Resolución por tipo (§14 Prioridad 3 / §5) ─────────────────
  const tipo = reclamo.tipo;

  // --- producto_danado (§5.1) --------------------------------------------------
  if (tipo === 'producto_danado') {
    const evidenciaComprador = (reclamo.evidencia?.comprador || reclamo.fotosUrls || []);
    const tieneEvidenciaComprador = evidenciaComprador.length >= 2; // foto paquete + foto producto
    const tieneDescripcion = (reclamo.descripcion || '').length > 20;
    const evidenciaCaficultor = (reclamo.evidencia?.caficultor || []);
    const caficultorTieneEmbalaje = evidenciaCaficultor.length > 0;

    // Daño atribuible al courier: caficultor tiene evidencia de embalaje correcto
    if (caficultorTieneEmbalaje && tieneEvidenciaComprador) {
      return {
        aiReview: recomendar(
          'COURIER_CLAIM',
          null,
          'El caficultor aportó evidencia de embalaje correcto y el comprador reporta daño. El daño es atribuible al courier. Facilitar reclamación al courier; no atribuir automáticamente al caficultor.',
          ['evidencia_embalaje_caficultor', 'daño_en_transito']
        ),
        nuevoEstado: null,
      };
    }

    // Comprador tiene evidencia, caficultor no respondió (el job no puede medir las 24h de respuesta
    // del caficultor directamente, pero puede detectar ausencia de evidencia del caficultor)
    if (tieneEvidenciaComprador && tieneDescripcion && !caficultorTieneEmbalaje) {
      return {
        aiReview: recomendar(
          'REEMBOLSO_SEGUN_SEVERIDAD',
          null,  // admin determina el % según severidad real
          'Comprador aportó evidencia (foto paquete + producto + descripción). Caficultor no aportó evidencia de embalaje. Recomendar reembolso según severidad. Admin debe determinar el porcentaje (20%, 50% u 80% según §6).',
          ['evidencia_comprador_completa', 'sin_respuesta_caficultor']
        ),
        nuevoEstado: null,
      };
    }

    // Evidencia insuficiente → pedir más info
    return {
      aiReview: pedirInfo(
        'Evidencia insuficiente para producto_danado. Se requiere: foto del paquete exterior + foto del producto afectado + descripción detallada del daño.'
      ),
      nuevoEstado: 'ESPERANDO_INFO',
    };
  }

  // --- cantidad_incorrecta (§5.2) ----------------------------------------------
  if (tipo === 'cantidad_incorrecta') {
    const evidenciaComprador = (reclamo.evidencia?.comprador || reclamo.fotosUrls || []);
    const evidenciaCaficultor = (reclamo.evidencia?.caficultor || []);
    const tieneBalanza = evidenciaComprador.some(url =>
      (typeof url === 'string') && (url.toLowerCase().includes('balanza') || url.toLowerCase().includes('peso'))
    );

    // Calcular discrepancia si están disponibles los campos
    const kgPedido = reclamo.kgPedido || null;
    const kgRecibido = reclamo.kgRecibido || null;
    const discrepanciaPct = (kgPedido && kgRecibido)
      ? Math.abs((kgPedido - kgRecibido) / kgPedido) * 100
      : null;

    if (discrepanciaPct !== null) {
      if (discrepanciaPct < TOLERANCIA_CANTIDAD_MIN_PCT) {
        return {
          aiReview: recomendar(
            'NO_REEMBOLSAR',
            0,
            `Discrepancia de cantidad (${discrepanciaPct.toFixed(1)}%) dentro de la tolerancia operativa del ${TOLERANCIA_CANTIDAD_MIN_PCT}%. No procede reembolso.`,
          ),
          nuevoEstado: null,
        };
      }
      if (discrepanciaPct <= TOLERANCIA_CANTIDAD_MED_PCT) {
        return {
          aiReview: recomendar(
            'REEMBOLSO_PROPORCIONAL',
            Math.round(discrepanciaPct),
            `Discrepancia de ${discrepanciaPct.toFixed(1)}% (rango 5–15%). Reembolso proporcional recomendado.`,
          ),
          nuevoEstado: null,
        };
      }
      // > 15%
      if (evidenciaComprador.length > 0 || evidenciaCaficultor.length > 0) {
        return {
          aiReview: recomendar(
            'REEMBOLSO_TOTAL',
            100,
            `Discrepancia de ${discrepanciaPct.toFixed(1)}% supera el ${TOLERANCIA_CANTIDAD_MED_PCT}% con evidencia disponible. Reembolso total recomendado.`,
          ),
          nuevoEstado: null,
        };
      }
      // > 15% sin evidencia clara → escalar
      return {
        aiReview: escalar(
          `Discrepancia de ${discrepanciaPct.toFixed(1)}% supera el ${TOLERANCIA_CANTIDAD_MED_PCT}% pero las evidencias son contradictorias o insuficientes.`,
          ['EVIDENCIAS_CONTRADICTORIAS']
        ),
        nuevoEstado: 'ESCALADO',
      };
    }

    // Sin datos de kg → pedir info (B2B requiere foto de balanza calibrada)
    return {
      aiReview: pedirInfo(
        `Para cantidad_incorrecta se requiere: cantidad pedida (kg), cantidad recibida (kg) y fotografía de balanza calibrada (obligatorio para B2B según §5.2).`
      ),
      nuevoEstado: 'ESPERANDO_INFO',
    };
  }

  // --- no_recibido (§5.3) -------------------------------------------------------
  if (tipo === 'no_recibido') {
    const transport = pedido.transport || {};
    const tieneGuia = !!(transport.trackingNumber);
    const tieneEvidenciaEntregaCourier = !!(transport.trackingStatus === 'entregado' || reclamo.firmaEntrega || reclamo.fotoEntregaCourier);

    // Firma o foto de entrega → escalación obligatoria
    if (tieneEvidenciaEntregaCourier) {
      return {
        aiReview: escalar(
          'no_recibido con firma o foto de entrega del courier. Escalación obligatoria por §14.',
          ['FIRMA_ENTREGA_EXISTENTE']
        ),
        nuevoEstado: 'ESCALADO',
      };
    }

    // Sin guía válida del caficultor → reembolso total recomendado
    if (!tieneGuia) {
      return {
        aiReview: recomendar(
          'REEMBOLSO_TOTAL',
          100,
          'Caficultor no registró guía de envío válida. Según §5.3, procede reembolso total.',
          ['SIN_GUIA_CAFICULTOR']
        ),
        nuevoEstado: null,
      };
    }

    // Con guía pero courier sin evidencia de entrega → reembolso total recomendado
    if (tieneGuia && !tieneEvidenciaEntregaCourier) {
      return {
        aiReview: recomendar(
          'REEMBOLSO_TOTAL',
          100,
          'Courier no tiene evidencia de entrega. Según §5.3, procede reembolso total.',
          ['SIN_EVIDENCIA_COURIER']
        ),
        nuevoEstado: null,
      };
    }

    // Caso ambiguo → escalar
    return {
      aiReview: escalar(
        'no_recibido con evidencias contradictorias. Escalación obligatoria.',
        ['EVIDENCIAS_CONTRADICTORIAS']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // --- otro (§5.4) --------------------------------------------------------------
  if (tipo === 'otro') {
    // Intentar reclasificar según descripción
    const desc = (reclamo.descripcion || '').toLowerCase();
    const posibleReclasificacion =
      desc.includes('dañ') || desc.includes('roto') || desc.includes('húmedo') ? 'producto_danado' :
      desc.includes('cantidad') || desc.includes('kg') || desc.includes('falt') ? 'cantidad_incorrecta' :
      desc.includes('no llegó') || desc.includes('no recib') || desc.includes('no llegó') ? 'no_recibido' :
      null;

    if (posibleReclasificacion) {
      return {
        aiReview: pedirInfo(
          `Tipo "otro" puede corresponder a "${posibleReclasificacion}" según la descripción. Solicitar confirmación del tipo correcto al negocio antes de proceder.`
        ),
        nuevoEstado: 'ESPERANDO_INFO',
      };
    }

    // No se puede reclasificar → escalar
    return {
      aiReview: escalar(
        'Tipo "otro" no puede reclasificarse automáticamente. Requiere revisión del coordinador.',
        ['TIPO_NO_CLASIFICABLE']
      ),
      nuevoEstado: 'ESCALADO',
    };
  }

  // Tipo desconocido (no debería ocurrir con el enum documentado)
  return {
    aiReview: escalar(
      `Tipo de reclamo desconocido: "${tipo}". Escalar a coordinador.`,
      ['TIPO_DESCONOCIDO']
    ),
    nuevoEstado: 'ESCALADO',
  };
}


module.exports = {
  evaluarReclamo,
  // Exportar constantes para tests
  PLAZO_RECLAMO_B2C_HORAS,
  PLAZO_RECLAMO_B2B_HORAS,
  UMBRAL_ESCALACION_B2C_CENTS,
  UMBRAL_ESCALACION_B2B_CENTS,
  MAX_RECLAMOS_COMPRADOR_90D,
  MAX_RECLAMOS_CAFICULTOR_90D,
  MAX_DIAS_HABILES_ABIERTO,
  TOLERANCIA_CANTIDAD_MIN_PCT,
  TOLERANCIA_CANTIDAD_MED_PCT,
};
