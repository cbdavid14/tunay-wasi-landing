'use strict'

// Firmas de Cloudinary. La clave secreta nunca sale de aquí. Los archivos se guardan con type=authenticated:
// sin firma no se pueden abrir, ni el original ni sus variantes.
const { createHash } = require('node:crypto')

function cuenta(env = process.env) {
  const { CLOUDINARY_CLOUD_NAME: nube, CLOUDINARY_API_KEY: clave, CLOUDINARY_API_SECRET: secreto } = env
  if (!nube || !clave || !secreto) throw new Error('Falta configurar Cloudinary')
  return {
    clave, secreto,
    api: `${env.CLOUDINARY_API_URL || 'https://api.cloudinary.com'}/v1_1/${nube}/image`,
    raiz: env.CARPETA_RAIZ ? `${env.CARPETA_RAIZ}/` : '',   // separa QA de producción en la misma cuenta
  }
}

function firmar(campos, secreto) {
  const texto = Object.keys(campos).sort().map(k => `${k}=${campos[k]}`).join('&')
  return createHash('sha1').update(texto + secreto).digest('hex')
}

/** Datos para que el navegador suba el archivo directo a Cloudinary. Sirven una vez: no reemplazan nada. */
function permisoDeSubida(c, ruta, formatos, ahoraSeg) {
  const campos = {
    allowed_formats: formatos.join(','), overwrite: 'false', public_id: c.raiz + ruta, timestamp: String(ahoraSeg), type: 'authenticated',
  }
  return { url: `${c.api}/upload`, campos: { ...campos, api_key: c.clave, signature: firmar(campos, c.secreto) } }
}

/** Enlace al archivo original que deja de servir a los `segundos`. */
function enlaceTemporal(c, publicId, formato, ahoraSeg, segundos) {
  const campos = {
    expires_at: String(ahoraSeg + segundos), format: formato, public_id: c.raiz + publicId, timestamp: String(ahoraSeg), type: 'authenticated',
  }
  return `${c.api}/download?${new URLSearchParams({ ...campos, api_key: c.clave, signature: firmar(campos, c.secreto) })}`
}

module.exports = { cuenta, firmar, permisoDeSubida, enlaceTemporal }
