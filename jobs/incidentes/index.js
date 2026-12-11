/**
 * Orquestador del Job de Incidentes.
 *
 * 1. Detecta anomalías en Firestore (detectar.js — determinista, sin IA)
 * 2. Clasifica cada anomalía con Gemini (clasificador.js)
 * 3. Lee incidentes ABIERTO reportados por usuarios en one_incidentes
 * 4. Escribe todos los incidentes en one_incidentes con estado PENDIENTE_APROBACION
 * 5. Notifica al admin por email (notificador.js)
 *
 * INVARIANTES:
 *   - Nunca responde directamente al usuario (requiere aprobación admin)
 *   - Nunca ejecuta acciones financieras
 *   - Nunca cierra una disputa (eso es job-disputas)
 *   - Incidentes con pedidoId explícito se derivan a disputas, no se procesan aquí
 *
 * Uso:
 *   node jobs/incidentes/index.js
 *   node jobs/incidentes/index.js --dry-run
 */

'use strict';

const admin           = require('firebase-admin');
const { detectarAnomalias }   = require('./detectar');
const { clasificarAnomalias } = require('./clasificador');
const { notificarAdmin }      = require('./notificador');

// ─── Firebase ─────────────────────────────────────────────────────────────────

function initFirebase() {
  if (admin.apps.length) return admin.firestore();
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    : require('../../firebase-service-account.json');
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  return admin.firestore();
}

const COL = {
  INCIDENTES: 'one_incidentes',
};

function ahoraISO() {
  return new Date().toISOString();
}

// ─── Leer incidentes ABIERTO reportados por usuarios ─────────────────────────

/**
 * Lee incidentes en estado ABIERTO que ya existen en one_incidentes
 * (reportados por usuarios desde el portal o app).
 * Los convierte al mismo formato que las anomalías detectadas automáticamente.
 */
async function leerIncidentesUsuario(db) {
  const snap = await db.collection(COL.INCIDENTES)
    .where('estado', '==', 'ABIERTO')
    .where('tipo', '==', 'usuario')
    .get();

  return snap.docs.map(doc => {
    const inc = { id: doc.id, ...doc.data() };
    return {
      _docId: inc.id,          // ya existe en Firestore — no crear nuevo
      tipo: 'usuario',
      categoria: 'REPORTE_USUARIO',
      severidad: inc.severidad || 'MEDIA',
      descripcion: inc.descripcion,
      entidadAfectada: inc.entidadAfectada || null,
      repoAfectado: null,
      contexto: {
        reportadoPor: inc.reportadoPor,
        origen: inc.origen,
        createdAt: inc.createdAt,
      },
    };
  });
}

// ─── Escribir incidente en Firestore ─────────────────────────────────────────

async function escribirIncidente(db, incidente, dryRun) {
  const ahora = ahoraISO();

  const doc = {
    tipo:              incidente.tipo,
    origen:            incidente.tipo === 'sistema' ? 'job' : (incidente.contexto?.origen || 'formulario'),
    estado:            'PENDIENTE_APROBACION',
    severidad:         incidente.clasificacion?.urgencia || incidente.severidad,
    categoria:         incidente.categoria,
    descripcion:       incidente.descripcion,
    entidadAfectada:   incidente.entidadAfectada || null,
    repoAfectado:      incidente.repoAfectado || null,
    reportadoPor:      incidente.contexto?.reportadoPor || null,
    aiAnalisis: {
      destinatario:        incidente.clasificacion?.destinatario,
      urgencia:            incidente.clasificacion?.urgencia,
      esProblemaDesarrollo: incidente.clasificacion?.esProblemaDesarrollo,
      respuestaUsuarioPropuesta: incidente.clasificacion?.respuestaUsuario,
      accionSugerida:      incidente.clasificacion?.accionSugerida,
      razonamiento:        incidente.clasificacion?.razonamiento,
      modelo:              incidente.clasificacion?.modelo,
      clasificadoAt:       ahora,
    },
    githubIssueUrl:    null,
    githubPrUrl:       null,
    resolucion:        null,
    createdAt:         ahora,
    updatedAt:         ahora,
  };

  if (dryRun) {
    console.log(`[job-incidentes] [DRY RUN] Escribiría incidente:`, JSON.stringify(doc, null, 2));
    return 'dry-run-id';
  }

  // Si el incidente ya tiene _docId (fue reportado por usuario), actualizar en lugar de crear
  if (incidente._docId) {
    await db.collection(COL.INCIDENTES).doc(incidente._docId).update({
      estado:    'PENDIENTE_APROBACION',
      aiAnalisis: doc.aiAnalisis,
      updatedAt: ahora,
    });
    return incidente._docId;
  }

  const ref = await db.collection(COL.INCIDENTES).add(doc);
  return ref.id;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  if (dryRun) console.log('[job-incidentes] Modo DRY RUN — no se escribirá en Firestore.');

  const db = initFirebase();

  // 1. Detectar anomalías del sistema (determinista)
  console.log('[job-incidentes] Detectando anomalías del sistema...');
  const anomaliasSistema = await detectarAnomalias(db);
  console.log(`[job-incidentes] ${anomaliasSistema.length} anomalía(s) del sistema detectada(s).`);

  // 2. Leer incidentes ABIERTO reportados por usuarios
  console.log('[job-incidentes] Leyendo incidentes de usuarios pendientes...');
  const incidentesUsuario = await leerIncidentesUsuario(db);
  console.log(`[job-incidentes] ${incidentesUsuario.length} incidente(s) de usuarios pendientes.`);

  const todos = [...anomaliasSistema, ...incidentesUsuario];

  if (todos.length === 0) {
    console.log('[job-incidentes] Sin incidentes pendientes. Job finalizado.');
    return;
  }

  // 3. Clasificar con Gemini
  console.log(`[job-incidentes] Clasificando ${todos.length} incidente(s) con Gemini...`);
  const clasificados = await clasificarAnomalias(todos);

  // 4. Escribir en Firestore
  const escritos = [];
  for (const inc of clasificados) {
    try {
      const id = await escribirIncidente(db, inc, dryRun);
      escritos.push({ ...inc, incidenteId: id });
      const dest = inc.clasificacion?.destinatario || '?';
      const urg  = inc.clasificacion?.urgencia || '?';
      console.log(`[job-incidentes] ${inc.categoria} → ${dest} / ${urg} (id: ${id})`);
    } catch (err) {
      console.error(`[job-incidentes] Error escribiendo incidente ${inc.categoria}:`, err.message);
    }
  }

  // 5. Resumen
  const paraDev   = escritos.filter(i => i.clasificacion?.esProblemaDesarrollo);
  const paraOps   = escritos.filter(i => !i.clasificacion?.esProblemaDesarrollo);
  const criticos  = escritos.filter(i => i.clasificacion?.urgencia === 'CRITICA');

  console.log('\n[job-incidentes] Resumen:');
  console.log(`  Total procesados:      ${escritos.length}`);
  console.log(`  Para operaciones:      ${paraOps.length}`);
  console.log(`  Para desarrollo:       ${paraDev.length}`);
  console.log(`  Críticos:              ${criticos.length}`);

  // 6. Notificar al admin
  if (!dryRun && escritos.length > 0) {
    try {
      await notificarAdmin(escritos);
    } catch (err) {
      console.warn('[job-incidentes] Error enviando notificación:', err.message);
    }
  }

  if (criticos.length > 0) {
    console.error(`[job-incidentes] ${criticos.length} incidente(s) CRÍTICO(s) detectado(s).`);
    process.exit(1); // Salir con error para que GitHub Actions marque el run como fallido
  }
}

main().catch(err => {
  console.error('[job-incidentes] Error fatal:', err);
  process.exit(1);
});
