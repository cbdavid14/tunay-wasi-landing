// TRIB-01 — HabilitarTostadoDrawer: panel lateral flotante (420 px, desde la derecha) que pide una sola vez
// el RUC propio (10 o 20), la razón social y el Registro Sanitario DIGESA para vender café tostado o molido.
// En pantallas angostas se muestra como hoja inferior. Se pinta en un portal encima de la página, así que
// lo que el caficultor estaba llenando (por ejemplo, el formulario de Nuevo lote) queda intacto.
import React, { useEffect, useRef, useState } from 'react'
import { esDocumentoDuplicado } from '../../../documentos'
import { Ayuda } from '../../../components/Ayuda'
import { createPortal } from 'react-dom'
import { db } from '@/shared/firebase'
import { useCaficultorContext } from './CafLayout'
import {
  consultarRucSunat, enviarHabilitacionTostado, errorArchivoCertificado, errorRegistroDigesa,
  errorRucTostado, sunatNoHabilitado, type ConsultaSunat,
} from '../../../habilitacionTostado'
import type { TostadoValidationStatus } from '../../../types'

interface Props {
  open: boolean
  onClose: () => void
}

type EstadoSunat = 'idle' | 'checking' | 'ok' | 'manual' | 'err'

function useAngosto(): boolean {
  const query = '(max-width: 640px)'
  const [angosto, setAngosto] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const fn = () => setAngosto(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return angosto
}

const label: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 4 }
const ayuda: React.CSSProperties = { fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 4, lineHeight: 1.45 }
const input: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 9,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)',
  fontSize: 13, fontFamily: 'Montserrat, sans-serif', outline: 'none',
}
const chip = (color: string): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 6,
  fontSize: 10, fontWeight: 700, color, border: `1px solid ${color}`, marginTop: 6,
})

/** Texto del botón del 5.º paso y del aviso en Nuevo lote, según el estado. */
export function ctaHabilitarTostado(status?: TostadoValidationStatus | null): string {
  if (status === 'APPROVED') return '✓ RUC Aprobado'
  if (status === 'PENDING_REVIEW') return '⏳ En revisión'
  if (status === 'REJECTED') return 'Corregir →'
  return 'Habilitar →'
}

export const HabilitarTostadoDrawer: React.FC<Props> = ({ open, onClose }) => {
  const { caficultorId, isDemo, perfilFiscal, setPerfilFiscal, toast } = useCaficultorContext()
  const angosto = useAngosto()
  const status = perfilFiscal?.tostadoValidationStatus ?? null
  const previo = perfilFiscal?.habilitacionTostado
  const soloLectura = status === 'PENDING_REVIEW' || status === 'APPROVED'

  const [ruc, setRuc] = useState('')
  const [razonSocial, setRazonSocial] = useState('')
  const [digesa, setDigesa] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [estadoSunat, setEstadoSunat] = useState<EstadoSunat>('idle')
  const [sunat, setSunat] = useState<ConsultaSunat | null>(null)
  const [errorRuc, setErrorRuc] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const consultaId = useRef(0)

  // Al abrir: precargar lo que ya conocemos (RUC del registro o de un envío rechazado).
  useEffect(() => {
    if (!open || soloLectura) return
    const rucInicial = previo?.ruc ?? (perfilFiscal?.tipoRegistroCaficultor === 'RUC_PROPIO' ? perfilFiscal.ruc ?? '' : '')
    if (rucInicial && !ruc) { setRuc(rucInicial); revisarRuc(rucInicial) }
    if (previo?.razonSocial && !razonSocial) setRazonSocial(previo.razonSocial)
    if (previo?.registroSanitarioDigesa && !digesa) setDigesa(previo.registroSanitarioDigesa)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !enviando) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, enviando, onClose])

  async function revisarRuc(valor: string) {
    const id = ++consultaId.current
    setSunat(null)
    setEstadoSunat('idle')
    if (valor.length < 11) { setErrorRuc(null); return }
    const err = errorRucTostado(valor, perfilFiscal?.dni)
    setErrorRuc(err)
    if (err) { setEstadoSunat('err'); return }
    setEstadoSunat('checking')
    const r = isDemo
      ? await new Promise<ConsultaSunat>(res => setTimeout(() => res({ razonSocial: 'CAFÉ DEMO E.I.R.L.', estado: 'ACTIVO', condicion: 'HABIDO' }), 700))
      : await consultarRucSunat(valor)
    if (id !== consultaId.current) return
    if (!r) { setEstadoSunat('manual'); return }
    if (sunatNoHabilitado(r)) {
      setEstadoSunat('err')
      setErrorRuc(`SUNAT indica ${[r.estado, r.condicion].filter(Boolean).join(' · ')}. Para vender tostado tu RUC debe estar Activo y Habido.`)
      return
    }
    setSunat(r)
    setRazonSocial(r.razonSocial)
    setEstadoSunat('ok')
  }

  function elegirArchivo(f: File | undefined) {
    if (!f) return
    const err = errorArchivoCertificado(f)
    if (err) { toast(err, 'error'); return }
    setArchivo(f)
  }

  const errDigesa = digesa ? errorRegistroDigesa(digesa) : null
  const listo = ruc.length === 11 && !errorRuc && estadoSunat !== 'checking' && estadoSunat !== 'err' &&
    razonSocial.trim().length >= 3 && !!digesa && !errDigesa && !!archivo

  async function guardar() {
    if (!listo || !archivo) return
    setEnviando(true)
    try {
      const datos = { ruc, razonSocial, registroSanitarioDigesa: digesa, sunat }
      const habilitacion = isDemo
        ? { ruc, razonSocial: razonSocial.trim(), registroSanitarioDigesa: digesa.trim().toUpperCase(), certificadoPath: 'demo' }
        : await enviarHabilitacionTostado(db, caficultorId, datos, archivo)
      setPerfilFiscal(prev => ({ ...(prev ?? {}), tostadoValidationStatus: 'PENDING_REVIEW', habilitacionTostado: habilitacion }))
      toast('Datos enviados a revisión. Te avisaremos cuando estén aprobados.', 'ok')
      onClose()
    } catch (e) {
      console.error(e)
      toast(e instanceof Error && (esDocumentoDuplicado(e) || /5 MB|ya fue enviada/.test(e.message)) ? e.message : 'No se pudo enviar. Inténtalo de nuevo.', 'error')
    } finally {
      setEnviando(false)
    }
  }

  if (!open) return null

  const panel: React.CSSProperties = angosto
    ? { position: 'fixed', left: 0, right: 0, bottom: 0, maxHeight: '88dvh', borderRadius: '18px 18px 0 0', borderTop: '1px solid var(--tw-border)' }
    : { position: 'absolute', top: 0, right: 0, bottom: 0, width: 420, maxWidth: '100vw', borderLeft: '1px solid var(--tw-border)', boxShadow: '-12px 0 32px rgba(0,0,0,.25)' }

  // En escritorio el panel nace debajo del header fijo del portal, igual que "Datos de mi finca".
  const capa: React.CSSProperties = angosto
    ? { position: 'fixed', inset: 0, zIndex: 9000 }
    : { position: 'fixed', top: 'var(--header-h, 52px)', left: 0, right: 0, bottom: 0, zIndex: 9000 }

  const contenido = (
    <div role="presentation" style={capa}>
      <div onClick={() => !enviando && onClose()} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.45)' }} />
      <aside
        role="dialog" aria-modal="true" aria-labelledby="ht-titulo"
        style={{ ...panel, background: 'var(--tw-card)', display: 'flex', flexDirection: 'column', fontFamily: 'Montserrat, sans-serif', zIndex: 1 }}
      >
        {angosto && <div aria-hidden="true" style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--tw-border)', margin: '10px auto 0' }} />}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '18px 20px 12px', borderBottom: '1px solid var(--tw-border)' }}>
          <div style={{ flex: 1 }}>
            <div id="ht-titulo" style={{ fontSize: 15, fontWeight: 800, color: 'var(--tw-text)' }}>🏷 Habilitar venta de café tostado y molido</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 4, fontStyle: 'italic' }}>
              Solo se completa una vez. Si solo vendes café verde, basta con tu DNI.
            </div>
          </div>
          <button onClick={onClose} disabled={enviando} aria-label="Cerrar"
            style={{ background: 'none', border: '1px solid var(--tw-border)', borderRadius: 8, width: 30, height: 30, cursor: 'pointer', color: 'var(--tw-text-muted)', fontSize: 14 }}>✕</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {soloLectura && previo ? (
            <div>
              <div style={{
                padding: '10px 12px', borderRadius: 9, marginBottom: 14, fontSize: 12, lineHeight: 1.5,
                ...(status === 'APPROVED'
                  ? { background: 'rgba(143,175,138,.12)', border: '1px solid var(--tw-sage)', color: 'var(--tw-sage)' }
                  : { background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.35)', color: '#c9a060' }),
              }}>
                {status === 'APPROVED'
                  ? '✓ RUC aprobado · Habilitado para Café Verde, Tostado y Molido. Ya puedes publicar lotes de café verde, tostado y molido.'
                  : '⏳ Recibimos tus datos. El equipo TunayWasi los revisa y te avisa. Mientras tanto puedes guardar lotes de tostado como borrador.'}
              </div>
              {[['RUC', status === 'APPROVED' ? `✓ ${previo.ruc} · Aprobado` : previo.ruc], ['Razón social', previo.razonSocial], ['Registro Sanitario DIGESA', previo.registroSanitarioDigesa], ['Certificado', previo.certificadoPath ? 'Recibido' : '—']].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--tw-border)', fontSize: 12 }}>
                  <span style={{ color: 'var(--tw-text-muted)' }}>{k}</span>
                  <span style={{ color: k === 'RUC' && status === 'APPROVED' ? 'var(--tw-sage)' : 'var(--tw-text)', fontWeight: 700, textAlign: 'right' }}>{v}</span>
                </div>
              ))}
            </div>
          ) : (
            <div>
              {status === 'REJECTED' && previo?.motivoRechazo && (
                <div style={{ padding: '10px 12px', borderRadius: 9, marginBottom: 14, fontSize: 12, background: 'rgba(201,90,75,.08)', border: '1px solid rgba(201,90,75,.35)', color: 'var(--tw-text)' }}>
                  <strong style={{ color: '#c95a4b' }}>Necesitamos que corrijas tus datos:</strong> {previo.motivoRechazo}
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <label style={label} htmlFor="ht-ruc">1. RUC propio (11 dígitos)</label>
                <input id="ht-ruc" style={input} inputMode="numeric" maxLength={11} value={ruc} placeholder="10XXXXXXXXX o 20XXXXXXXXX"
                  onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 11); setRuc(v); revisarRuc(v) }} />
                {estadoSunat === 'checking' && <span style={chip('var(--tw-text-muted)')}>Consultando SUNAT…</span>}
                {estadoSunat === 'ok' && <span style={chip('var(--tw-sage)')}>✓ SUNAT: {sunat?.estado ?? 'ACTIVO'} · {sunat?.condicion ?? 'HABIDO'}</span>}
                {estadoSunat === 'manual' && <div style={ayuda}>No pudimos consultar SUNAT en este momento. Escribe tu razón social; la verificaremos antes de aprobar.</div>}
                {errorRuc && <div style={{ ...ayuda, color: '#c95a4b' }}>{errorRuc}</div>}
                <Ayuda k="tostado" />
                <Ayuda k="sunat" />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={label} htmlFor="ht-razon">2. Razón Social / Nombre comercial</label>
                <input id="ht-razon" style={{ ...input, ...(estadoSunat === 'ok' ? { opacity: .8 } : {}) }} value={razonSocial}
                  readOnly={estadoSunat === 'ok'} placeholder="Se completa con los datos de SUNAT"
                  onChange={e => setRazonSocial(e.target.value)} />
                <div style={ayuda}>Lo completamos con los datos de SUNAT.</div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={label} htmlFor="ht-digesa">3. Código de Registro Sanitario DIGESA</label>
                <input id="ht-digesa" style={input} value={digesa} placeholder="Como figura en tu certificado" maxLength={40}
                  onChange={e => setDigesa(e.target.value)} />
                {errDigesa && <div style={{ ...ayuda, color: '#c95a4b' }}>{errDigesa}</div>}
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" style={{ display: 'none' }}
                  onChange={e => { elegirArchivo(e.target.files?.[0]); e.target.value = '' }} />
                <button type="button" onClick={() => fileRef.current?.click()}
                  style={{ marginTop: 8, width: '100%', padding: '10px', borderRadius: 9, border: '1.5px dashed var(--tw-border)', background: 'var(--tw-bg)', color: archivo ? 'var(--tw-sage)' : 'var(--tw-text-muted)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                  {archivo ? `✓ ${archivo.name} · cambiar` : '📎 Subir foto o PDF del certificado'}
                </button>
                <div style={ayuda}>La foto se comprime antes de subirla. Solo tú y el equipo TunayWasi pueden verla.</div>
              </div>
            </div>
          )}
        </div>

        <div style={{ padding: '12px 20px calc(16px + env(safe-area-inset-bottom, 0px))', borderTop: '1px solid var(--tw-border)' }}>
          {soloLectura ? (
            <button type="button" onClick={onClose}
              style={{ width: '100%', padding: '12px', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              Cerrar
            </button>
          ) : (
            <button type="button" onClick={guardar} disabled={!listo || enviando}
              style={{ width: '100%', padding: '12px', borderRadius: 9, border: 'none', background: listo ? 'var(--tw-terra)' : 'var(--tw-border)', color: listo ? '#fff' : 'var(--tw-text-muted)', fontSize: 13, fontWeight: 800, cursor: listo && !enviando ? 'pointer' : 'not-allowed', fontFamily: 'Montserrat, sans-serif', opacity: enviando ? .7 : 1 }}>
              {enviando ? 'Enviando…' : '💾 Guardar y enviar a revisión'}
            </button>
          )}
        </div>
      </aside>
    </div>
  )

  return createPortal(contenido, document.body)
}

export default HabilitarTostadoDrawer
