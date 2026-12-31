'use strict'

// Invitación a la app Android (Firebase App Distribution). La persona escribe el correo de Google de su
// celular en /probar-app; aquí se agrega como probador de la última versión y Firebase le manda el correo.
// Solo la piden caficultores aprobados, y cada cuenta puede invitar hasta MAX_CORREOS correos distintos.

const API = 'https://firebaseappdistribution.googleapis.com/v1'
const MAX_CORREOS = 3
const MAX_ENVIOS = 10

class Rechazo extends Error {
  constructor(statusCode, codigo) { super(codigo); this.statusCode = statusCode; this.codigo = codigo }
}

const correoLimpio = c => {
  const x = typeof c === 'string' ? c.trim().toLowerCase() : ''
  return x.length <= 120 && /^[^\s@/"<>]+@[^\s@/"<>]+\.[^\s@/"<>]+$/.test(x) ? x : null
}

/** Última versión publicada y su invitación a `correo`. Devuelve el enlace para instalarla. */
async function invitarEnFirebase({ appId, correo, accessToken, pedir = fetch }) {
  const app = `${API}/projects/${appId.split(':')[1]}/apps/${appId}`
  const opciones = { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' } }
  const leer = async (url, extra) => {
    const r = await pedir(url, { ...opciones, ...extra })
    if (!r.ok) throw new Error(`App Distribution ${r.status}: ${(await r.text()).slice(0, 200)}`)
    return r.json()
  }
  const { releases } = await leer(`${app}/releases?pageSize=1&orderBy=createTime%20desc`)
  const version = releases?.[0]
  if (!version) throw new Rechazo(409, 'sin_version')
  await leer(`${API}/${version.name}:distribute`, { method: 'POST', body: JSON.stringify({ testerEmails: [correo] }) })
  return version.testingUri ?? null
}

async function invitar({ db, uid, correo, enviar, ahora = () => new Date() }) {
  const c = correoLimpio(correo)
  if (!c) throw new Rechazo(400, 'correo_invalido')
  const usuario = db.collection('one_usuarios').doc(uid)
  // Solo la escribe esta Lambda: las reglas no abren esta colección a nadie
  const cuenta = db.collection('one_invitaciones_app').doc(uid)
  await db.runTransaction(async tx => {
    const [u, acceso, previa] = await Promise.all([tx.get(usuario), tx.get(db.collection('one_accesos').doc(uid)), tx.get(cuenta)])
    if (u.data()?.rol !== 'seller' || acceso.data()?.estado !== 'APROBADO') throw new Rechazo(403, 'no_aprobado')
    const correos = previa.data()?.correos ?? []
    const envios = previa.data()?.envios ?? 0
    if (envios >= MAX_ENVIOS || (!correos.includes(c) && correos.length >= MAX_CORREOS)) throw new Rechazo(429, 'muchos_intentos')
    tx.set(cuenta, { correos: correos.includes(c) ? correos : [...correos, c], envios: envios + 1, updatedAt: ahora() })
    // El pedido queda a la vista del admin aunque el envío falle
    tx.update(usuario, { appAndroid: { correo: c, pedidoAt: ahora() } })
  })
  const enlace = await enviar(c)
  await usuario.update({ 'appAndroid.enviadaAt': ahora() })
  return { correo: c, enlace }
}

module.exports = { Rechazo, correoLimpio, invitar, invitarEnFirebase, MAX_CORREOS, MAX_ENVIOS }
