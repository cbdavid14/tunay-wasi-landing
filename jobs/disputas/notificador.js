/**
 * Notificador del Job de Disputas.
 * Envía resumen al admin cuando hay reclamos que escalaron o tienen recomendación.
 * Usa tunaywasi-ai POST /api/v1/email/send.
 * Best-effort: si falla, el job continúa igual.
 */

'use strict';

const https = require('https');
const http = require('http');
const { URL } = require('url');

const TUNAYWASI_AI_URL = process.env.TUNAYWASI_AI_URL || 'http://localhost:3001';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@tunaywasi.com';

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const body = JSON.stringify(payload);
    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request(options, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function resumenTexto({ escalados, conRecomendacion, esperandoInfo, errores }) {
  const lineas = [`Job de Disputas — ${new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' })}\n`];

  if (escalados.length > 0) {
    lineas.push(`🔴 ESCALADOS (${escalados.length}):`);
    escalados.forEach(r => {
      const flags = r.aiReview?.riskFlags?.join(', ') || '';
      lineas.push(`  • ${r.reclamoId} — ${r.aiReview?.reasoningSummary || ''} ${flags ? `[${flags}]` : ''}`);
    });
    lineas.push('');
  }

  if (conRecomendacion.length > 0) {
    lineas.push(`🟡 CON RECOMENDACIÓN (${conRecomendacion.length}):`);
    conRecomendacion.forEach(r => {
      const rec = r.aiReview?.recommendedResolution;
      const pct = rec?.refundPercentage != null ? ` (${rec.refundPercentage}%)` : '';
      lineas.push(`  • ${r.reclamoId} — ${rec?.type || ''}${pct} — ${r.aiReview?.reasoningSummary || ''}`);
    });
    lineas.push('');
  }

  if (esperandoInfo.length > 0) {
    lineas.push(`🟠 ESPERANDO INFO (${esperandoInfo.length}):`);
    esperandoInfo.forEach(r => {
      lineas.push(`  • ${r.reclamoId} — ${r.aiReview?.reasoningSummary || ''}`);
    });
    lineas.push('');
  }

  if (errores.length > 0) {
    lineas.push(`⛔ ERRORES DE PROCESAMIENTO (${errores.length}):`);
    errores.forEach(r => {
      lineas.push(`  • ${r.reclamoId} — ${r.error || ''}`);
    });
  }

  return lineas.join('\n');
}

async function notificarAdmin({ escalados, conRecomendacion, esperandoInfo, errores }) {
  const total = escalados.length + conRecomendacion.length + esperandoInfo.length;
  if (total === 0) return;

  const resumen = resumenTexto({ escalados, conRecomendacion, esperandoInfo, errores });

  const payload = {
    template: 'admin_disputas_resumen',
    to: ADMIN_EMAIL,
    data: {
      resumen,
      total_escalados: String(escalados.length),
      total_recomendacion: String(conRecomendacion.length),
      total_esperando_info: String(esperandoInfo.length),
      total_errores: String(errores.length),
      fecha: new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' }),
    },
  };

  const url = `${TUNAYWASI_AI_URL}/api/v1/email/send`;
  console.log(`[job-disputas:notificador] Enviando resumen a ${ADMIN_EMAIL} vía ${url}`);

  const resp = await postJson(url, payload);
  if (resp.status >= 200 && resp.status < 300) {
    console.log('[job-disputas:notificador] Notificación enviada OK.');
  } else {
    console.warn(`[job-disputas:notificador] Respuesta inesperada: ${resp.status} — ${resp.body}`);
  }
}

module.exports = { notificarAdmin };
