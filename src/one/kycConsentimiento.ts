// Consentimiento para tratar datos biométricos (foto del DNI y selfie) en la verificación de identidad.
// Ley 29733 (Perú): los datos biométricos son sensibles y piden consentimiento expreso y por escrito.
// Si cambia el texto, subir la versión. La app Android usa el mismo texto y versión (KycConsentimiento.kt).
export const KYC_CONSENTIMIENTO_VERSION = 'kyc-2026-12'
export const KYC_CONSENTIMIENTO_TEXTO =
  'Autorizo a TunayWasi a tratar las fotos de mi DNI y mi selfie, incluida la comparación de mi rostro, ' +
  'solo para verificar mi identidad y prevenir fraudes. Las fotos no se publican, solo las ve el equipo ' +
  'de verificación, y puedo pedir que se eliminen escribiendo a soporte.'

export function registroConsentimientoKyc(canal: 'web' | 'android', fecha: unknown) {
  return { aceptado: true, version: KYC_CONSENTIMIENTO_VERSION, canal, fecha }
}
