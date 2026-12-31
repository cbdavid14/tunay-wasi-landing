// REG-01/02 — Registra en one_documentos el DNI y el RUC de las cuentas que ya existen, y muestra los repetidos.
// Por defecto solo informa: no escribe. `--aplicar` guarda. Nunca imprime números completos.
//   FIREBASE_SERVICE_ACCOUNT_JSON=…  o  GOOGLE_APPLICATION_CREDENTIALS=archivo.json
//   FIRESTORE_DATABASE=default (producción)   node scripts/documentos/indexar.mjs [--aplicar]
import { pathToFileURL } from 'node:url'
import { clavesDelPerfil } from '../../src/one/documentosBase.ts'

const oculto = clave => clave.replace(/\d+(\d{3})$/, '…$1')
/** Entre cuentas repetidas se queda la ya aprobada; si no, la más antigua. */
const peso = u => (u.estadoKyc === 'ACTIVO' || u.empresa?.estadoAprobacion === 'APPROVED' ? 0 : 1)

export function planificar(usuarios, indice) {
  const porClave = new Map()
  for (const u of usuarios) for (const c of clavesDelPerfil(u)) porClave.set(c, [...(porClave.get(c) ?? []), u])
  const crear = [], repetidos = []
  for (const [clave, lista] of porClave) {
    const orden = [...lista].sort((a, b) => peso(a) - peso(b) || (a._creado ?? 0) - (b._creado ?? 0))
    const dueno = indice.get(clave) ?? orden[0].uid
    if (!indice.has(clave)) crear.push({ clave, uid: dueno, rol: orden[0].rol ?? '' })
    if (lista.length > 1 || lista[0].uid !== dueno) repetidos.push({ clave, dueno, otros: lista.filter(u => u.uid !== dueno).map(u => u.uid) })
  }
  // Formato anterior: un DNI por tipo de cuenta
  const viejas = [...indice.keys()].filter(c => /^DNI_(B2C|SELLER)_/.test(c))
  return { crear, repetidos, viejas }
}

async function main() {
  const { default: admin } = await import('firebase-admin')
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore')
  const cuenta = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  const app = admin.initializeApp(cuenta ? { credential: admin.credential.cert(JSON.parse(cuenta)) }
    : process.env.GOOGLE_APPLICATION_CREDENTIALS ? {} : { projectId: process.env.GCLOUD_PROJECT })
  const db = process.env.FIRESTORE_DATABASE ? getFirestore(app, process.env.FIRESTORE_DATABASE) : getFirestore(app)
  const aplicar = process.argv.includes('--aplicar')
  const usuarios = (await db.collection('one_usuarios').get()).docs.map(d => ({ ...d.data(), uid: d.id, _creado: d.createTime.toMillis() }))
  const indice = new Map((await db.collection('one_documentos').get()).docs.map(d => [d.id, d.data().uid]))
  const { crear, repetidos, viejas } = planificar(usuarios, indice)
  console.log(`${usuarios.length} cuentas · ${crear.length} documentos por registrar · ${repetidos.length} repetidos · ${viejas.length} con el formato anterior`)
  for (const r of repetidos) console.log(`  REPETIDO ${oculto(r.clave)}: se queda ${r.dueno}; también en ${r.otros.join(', ')}`)
  if (!aplicar) { console.log('Solo informe: no se guardó nada.'); return }
  for (const c of crear) {
    await db.collection('one_documentos').doc(c.clave)
      .create({ uid: c.uid, rol: c.rol, tipo: c.clave.slice(0, 3), createdAt: FieldValue.serverTimestamp() })
  }
  for (const c of viejas) await db.collection('one_documentos').doc(c).delete()
  console.log('Guardado.')
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
