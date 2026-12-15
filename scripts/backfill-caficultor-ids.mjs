#!/usr/bin/env node
/**
 * backfill-caficultor-ids.mjs — Completa caficultorIds en pedidos antiguos de one_pedidos.
 *
 * Las reglas nuevas (SEC-P01) dejan leer un pedido solo a su comprador, al admin y a los caficultores
 * en caficultorId o caficultorIds. Los pedidos creados antes no tienen caficultorIds; los de un solo
 * caficultor siguen visibles por caficultorId, pero los de varios caficultores quedarían ocultos.
 *
 * Por defecto solo muestra lo que cambiaría. Para escribir, agrega --aplicar.
 *   node scripts/backfill-caficultor-ids.mjs --proyecto alpaso-app
 *   node scripts/backfill-caficultor-ids.mjs --proyecto alpaso-app --aplicar
 *
 * Usa las credenciales de `gcloud auth application-default login`. No toca nada más del pedido.
 */

import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const args = process.argv.slice(2)
const proyecto = args[args.indexOf('--proyecto') + 1]
const aplicar = args.includes('--aplicar')
if (!args.includes('--proyecto') || !proyecto || proyecto.startsWith('--')) {
  console.error('Falta --proyecto (por ejemplo: --proyecto alpaso-app)')
  process.exit(1)
}

initializeApp({ credential: applicationDefault(), projectId: proyecto })
const db = getFirestore()

const snap = await db.collection('one_pedidos').get()
let pendientes = 0
let batch = db.batch()
let enBatch = 0

for (const d of snap.docs) {
  const p = d.data()
  if (Array.isArray(p.caficultorIds) && p.caficultorIds.length) continue
  const ids = [...new Set((p.items ?? []).map(i => i?.caficultorId).filter(Boolean))]
  if (!ids.length && p.caficultorId) ids.push(p.caficultorId)
  if (!ids.length) { console.log(`- ${d.id}: sin caficultor en las líneas, se deja igual`); continue }
  pendientes++
  console.log(`${aplicar ? '✓' : '·'} ${d.id}: caficultorIds = [${ids.join(', ')}]`)
  if (aplicar) {
    batch.update(d.ref, { caficultorIds: ids })
    if (++enBatch === 400) { await batch.commit(); batch = db.batch(); enBatch = 0 }
  }
}
if (aplicar && enBatch) await batch.commit()

console.log(`\n${pendientes} pedido(s) ${aplicar ? 'actualizados' : 'por actualizar (corre con --aplicar para escribir)'} en ${proyecto}.`)
