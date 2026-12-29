'use strict'

// Qué archivos privados existen, quién los sube y quién los ve. Todo lo demás se rechaza.
const FOTO = ['jpg', 'png', 'webp', 'heic', 'heif']
const FOTO_O_PDF = [...FOTO, 'pdf']

// ids: cuántas personas lleva la ruta (cualquiera de ellas ve el archivo). admin: solo el admin lo sube.
const CARPETAS = {
  kyc:         { base: 'kyc', ids: 1, formatos: FOTO },                       // DNI y selfie del caficultor
  digesa:      { base: 'privado/digesa', ids: 1, formatos: FOTO_O_PDF },      // registro sanitario (TRIB-01)
  vouchers:    { base: 'privado/vouchers', ids: 1, formatos: FOTO_O_PDF },    // comprobante de pago (SEC-04)
  empresa:     { base: 'privado/empresa', ids: 1, formatos: FOTO_O_PDF },     // documentos de la empresa
  evidencias:  { base: 'privado/evidencias', ids: 1, formatos: FOTO_O_PDF },  // calidad del lote (EV-PUB-02)
  constancias: { base: 'privado/constancias', ids: 1, formatos: FOTO_O_PDF, admin: true }, // pago al caficultor
  pedidos:     { base: 'privado/pedidos', ids: 2, formatos: FOTO_O_PDF },     // comprador y caficultor
}
const ID = /^[A-Za-z0-9_-]{1,128}$/

/** Como en firestore.rules: correo verificado y de la casa. */
function esAdmin(token) {
  const email = token.email || ''
  return token.email_verified === true && (/^[^@]+@tunaywasi\.pe$/.test(email) || email === 'tunaywasi@gmail.com')
}

/** { error } o { formatos, ruta } para subir un archivo nuevo. `nombre` lo pone el servidor. */
function rutaParaSubir(token, carpeta, ids, nombre) {
  const c = Object.hasOwn(CARPETAS, carpeta) ? CARPETAS[carpeta] : null
  if (!c || !Array.isArray(ids) || ids.length !== c.ids || !ids.every(i => typeof i === 'string' && ID.test(i))) return { error: 400 }
  if (c.admin ? !esAdmin(token) : !ids.includes(token.uid)) return { error: 403 }
  return { formatos: c.formatos, ruta: `${c.base}/${ids.join('/')}/${nombre}` }
}

/** { error } o { publicId, formato } de un archivo guardado que `token` puede ver. */
function rutaParaVer(token, ruta) {
  if (typeof ruta !== 'string' || ruta.length > 400) return { error: 400 }
  for (const c of Object.values(CARPETAS)) {
    if (!ruta.startsWith(c.base + '/')) continue
    const partes = ruta.slice(c.base.length + 1).split('/')
    const m = /^([A-Za-z0-9_-]+)\.([a-z]+)$/.exec(partes.pop() || '')
    if (!m || !c.formatos.includes(m[2]) || partes.length !== c.ids || !partes.every(i => ID.test(i))) return { error: 400 }
    if (!partes.includes(token.uid) && !esAdmin(token)) return { error: 403 }
    return { publicId: ruta.slice(0, -(m[2].length + 1)), formato: m[2] }
  }
  return { error: 400 }
}

module.exports = { CARPETAS, esAdmin, rutaParaSubir, rutaParaVer }
