/**
 * Clasificador de incidentes usando Gemini.
 *
 * Recibe una anomalía detectada por detectar.js y determina:
 *   - destinatario: 'operaciones' | 'desarrollo' | 'ambos'
 *   - urgencia: 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAJA'
 *   - esProblemaDesarrollo: boolean
 *   - respuestaUsuario: string | null  (propuesta de respuesta si hay usuario afectado)
 *   - accionSugerida: string           (qué debe hacer el operador o dev)
 *   - razonamiento: string
 *
 * Si Gemini falla, retorna una clasificación conservadora (ALTA, ambos).
 */

'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');

// ─── KeyPool mínimo (reutiliza el patrón de tunaywasi-ai) ─────────────────────

function cargarKeys() {
  const keys = [];
  let i = 1;
  while (process.env[`GEMINI_KEY_${i}`]) {
    keys.push(process.env[`GEMINI_KEY_${i}`]);
    i++;
  }
  if (keys.length === 0) throw new Error('No hay GEMINI_KEY_N configuradas.');
  return keys;
}

let _keys = null;
let _keyIdx = 0;

function getKey() {
  if (!_keys) _keys = cargarKeys();
  return _keys[_keyIdx % _keys.length];
}

function rotarKey() {
  if (!_keys) _keys = cargarKeys();
  _keyIdx = (_keyIdx + 1) % _keys.length;
}

// ─── Prompt del agente clasificador ──────────────────────────────────────────

const SYSTEM_PROMPT = `Eres el agente clasificador de incidentes de TunayWasi, una plataforma B2B/B2C de café de especialidad peruano.

Tu trabajo es analizar anomalías detectadas automáticamente en el sistema y determinar:
1. Si es un problema operacional (equipo de operaciones) o un bug de desarrollo (equipo dev) o ambos.
2. La urgencia real del problema.
3. Si hay un usuario afectado, una respuesta empática y clara para enviarle.
4. Qué acción concreta debe tomar quien reciba este incidente.

Contexto del sistema:
- one_pedidos: pedidos de café entre negocios (B2B) y consumidores (B2C) y caficultores
- one_reclamos: disputas formales sobre pedidos (job-disputas las procesa lunes-viernes 6am Lima)
- one_productos: lotes de café publicados por caficultores
- one_auditoria: registro inmutable de todas las acciones del sistema
- ESC-02: pedidos en en_agencia sin acción > 7 días deben auto-marcarse como entregados (cron diario)
- job-disputas: evalúa reclamos pendientes cada día hábil a las 6am Lima

Responde SIEMPRE en JSON válido con exactamente esta estructura:
{
  "destinatario": "operaciones" | "desarrollo" | "ambos",
  "urgencia": "CRITICA" | "ALTA" | "MEDIA" | "BAJA",
  "esProblemaDesarrollo": true | false,
  "respuestaUsuario": "string con respuesta empática para el usuario afectado, o null si no hay usuario afectado",
  "accionSugerida": "descripción concreta de qué hacer",
  "razonamiento": "explicación breve de por qué tomaste esta decisión"
}`;

// ─── Clasificador ─────────────────────────────────────────────────────────────

async function clasificarAnomalia(anomalia) {
  const prompt = `Clasifica esta anomalía del sistema TunayWasi:

Categoría: ${anomalia.categoria}
Severidad detectada: ${anomalia.severidad}
Descripción: ${anomalia.descripcion}
Repo afectado: ${anomalia.repoAfectado || 'desconocido'}
Contexto técnico: ${JSON.stringify(anomalia.contexto, null, 2)}

Determina destinatario, urgencia, si es bug de desarrollo, respuesta al usuario (si aplica) y acción sugerida.`;

  for (let intento = 0; intento < ((_keys || cargarKeys()).length + 1); intento++) {
    const key = getKey();
    try {
      const genAI = new GoogleGenerativeAI(key);
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash-lite',
        systemInstruction: SYSTEM_PROMPT,
        generationConfig: { maxOutputTokens: 512, temperature: 0.2 },
      });

      const result = await model.generateContent(prompt);
      const texto = result.response.text().trim();

      // Extraer JSON — puede venir envuelto en ```json ... ```
      const match = texto.match(/```json\s*([\s\S]*?)\s*```/) || texto.match(/(\{[\s\S]*\})/);
      const jsonStr = match ? match[1] : texto;
      const clasificacion = JSON.parse(jsonStr);

      return {
        destinatario: clasificacion.destinatario || 'ambos',
        urgencia: clasificacion.urgencia || 'ALTA',
        esProblemaDesarrollo: clasificacion.esProblemaDesarrollo ?? true,
        respuestaUsuario: clasificacion.respuestaUsuario || null,
        accionSugerida: clasificacion.accionSugerida || 'Revisar manualmente.',
        razonamiento: clasificacion.razonamiento || '',
        modelo: 'gemini-2.0-flash-lite',
      };
    } catch (err) {
      const isQuota = err?.status === 429 || err?.status === 503 ||
        err?.message?.includes('quota') || err?.message?.includes('UNAVAILABLE');

      if (isQuota && intento < (_keys || cargarKeys()).length - 1) {
        console.warn(`[job-incidentes:clasificar] Quota en key ${_keyIdx}, rotando...`);
        rotarKey();
        continue;
      }

      console.warn(`[job-incidentes:clasificar] Error Gemini para ${anomalia.categoria}:`, err.message);
      // Fallback conservador — no fallar el job por un error de clasificación
      return {
        destinatario: 'ambos',
        urgencia: anomalia.severidad || 'ALTA',
        esProblemaDesarrollo: anomalia.categoria === 'SCHEMA_INVALIDO' || anomalia.categoria === 'AUDITORIA_SILENCIOSA',
        respuestaUsuario: null,
        accionSugerida: `Revisar manualmente: ${anomalia.descripcion}`,
        razonamiento: `Clasificación automática fallida (${err.message}). Usando fallback conservador.`,
        modelo: 'fallback',
      };
    }
  }
}

/**
 * Clasifica todas las anomalías en paralelo (máx 5 concurrentes).
 * @param {Array} anomalias
 * @returns {Promise<Array>} anomalías con campo `clasificacion` agregado
 */
async function clasificarAnomalias(anomalias) {
  const resultados = [];
  // Procesar en lotes de 5 para no saturar la API
  for (let i = 0; i < anomalias.length; i += 5) {
    const lote = anomalias.slice(i, i + 5);
    const clasificados = await Promise.all(
      lote.map(async a => ({
        ...a,
        clasificacion: await clasificarAnomalia(a),
      }))
    );
    resultados.push(...clasificados);
  }
  return resultados;
}

module.exports = { clasificarAnomalias };
