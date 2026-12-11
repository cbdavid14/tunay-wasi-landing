/**
 * Notificador del Job de Incidentes.
 *
 * Envía email al admin vía tunaywasi-ai POST /api/v1/email/send.
 * Best-effort: si falla, el job continúa igual.
 */

'use strict';

const https = require('https');
const http = require('http');
const { URL } = require('url');

const TUNAYWASI_AI_URL = process.env.TUNAYWASI_AI_URL || 'http://localhost:3001';
const ADMIN_EMAIL      = process.env.ADMIN_EMAIL      || 'admin@tunaywasi.com';

function postJson(url, payload) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const body   = JSON.stringify(payload);
    const options = {
      hostname: parsed.hostname,
      port:     parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path:     parsed.pathname,
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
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

function resumenTexto(incidentes) {
  const criticos = incidentes.filter(i => i.clasificacion?.urgencia === 'CRITICA');
  const altos    = incidentes.filter(i => i.clasificacion?.urgencia === 'ALTA');
  const medios   = incidentes.filter(i => i.clasificacion?.urgencia === 'MEDIA');
  const devItems = incidentes.filter(i => i.clasificacion?.esProblemaDesarrollo);

  const lineas = [
    `Job de Incidentes — ${new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' })}\n`,
    `Total detectados: ${incidentes.length}`,
    `  🔴 Críticos: ${criticos.length}`,
    `  🟠 Altos: ${altos.length}`,
    `  🟡 Medios: ${medios.length}`,
    `  🔧 Requieren revisión dev: ${devItems.length}`,
    '',
    'INCIDENTES PENDIENTES DE APROBACIÓN:',
  ];

  for (const inc of incidentes) {
    const urgencia  = inc.clasificacion?.urgencia || 'DESCONOCIDA';
    const dest      = inc.clasificacion?.destinatario || '?';
    const emoji     = urgencia === 'CRITICA' ? '🔴' : urgencia === 'ALTA' ? '🟠' : urgencia === 'MEDIA' ? '🟡' : '⚪';
    lineas.push(`\n${emoji} [${inc.categoria}] → ${dest.toUpperCase()}`);
    lineas.push(`   ${inc.descripcion}`);
    lineas.push(`   Acción: ${inc.clasificacion?.accionSugerida || '—'}`);
    if (inc.incidenteId) {
      lineas.push(`   ID: ${inc.incidenteId}`);
    }
  }

  lineas.push('\nRevisar y aprobar respuestas en AdminONE → tab Incidentes.');
  return lineas.join('\n');
}

async function notificarAdmin(incidentes) {
  if (incidentes.length === 0) return;

  const criticos = incidentes.filter(i => i.clasificacion?.urgencia === 'CRITICA').length;
  const altos    = incidentes.filter(i => i.clasificacion?.urgencia === 'ALTA').length;
  const devItems = incidentes.filter(i => i.clasificacion?.esProblemaDesarrollo).length;

  const resumen = resumenTexto(incidentes);
  const payload = {
    template: 'admin_incidente_resumen',
    to: ADMIN_EMAIL,
    data: {
      resumen,
      total_incidentes:  String(incidentes.length),
      total_criticos:    String(criticos),
      total_altos:       String(altos),
      total_dev:         String(devItems),
      fecha: new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' }),
    },
  };

  const url = `${TUNAYWASI_AI_URL}/api/v1/email/send`;
  console.log(`[job-incidentes:notificador] Enviando resumen a ${ADMIN_EMAIL} vía ${url}`);

  try {
    const resp = await postJson(url, payload);
    if (resp.status >= 200 && resp.status < 300) {
      console.log('[job-incidentes:notificador] Notificación enviada OK.');
    } else {
      console.warn(`[job-incidentes:notificador] Respuesta inesperada: ${resp.status} — ${resp.body}`);
    }
  } catch (err) {
    console.warn('[job-incidentes:notificador] Error al notificar:', err.message);
  }
}

module.exports = { notificarAdmin };
