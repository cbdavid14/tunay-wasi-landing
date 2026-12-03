import React, { useState } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { getMuestrasByCaficultor, responderMuestra, rechazarMuestra } from '../../service'

// ─── Vista de muestras ────────────────────────────────────────────────────────
const MuestrasView: React.FC = () => {
  const { muestras, setMuestras, caficultorId } = useCaficultorContext()

  // Estado local: modal declinar
  const [declinarModal, setDeclinarModal] = useState<{ muestraId: string } | null>(null)
  const [declinarMotivo, setDeclinarMotivo] = useState('')
  const [declinarGuardando, setDeclinarGuardando] = useState(false)

  // Estado local: form inline despacho (reemplaza window.prompt)
  const [despachoMuestraId, setDespachoMuestraId] = useState<string | null>(null)
  const [despachoTracking, setDespachoTracking] = useState('')
  const [despachoAgencia, setDespachoAgencia] = useState('')

  const badgeColor: Record<string, string> = {
    solicitada: '#f59e0b', preparando: '#eab308', enviada: '#8faf8a',
    recibida: 'var(--tw-terra)', evaluada: '#8b5cf6',
    expirada: '#888', rechazada: '#ef4444', descartada: '#888',
  }
  const estadoLabelCaf: Record<string, string> = {
    solicitada:  '🆕 Nueva solicitud', preparando: '📦 En preparación',
    enviada:     '🚚 Enviada',         recibida:   '☕ Recibida',
    evaluada:    '📝 Evaluada',        expirada:   '⌛ Expirada',
    rechazada:   '✕ Rechazada',        descartada: '🗑 Descartada',
  }

  async function refrescarMuestras() {
    const data = await getMuestrasByCaficultor(caficultorId)
    setMuestras(data)
  }

  async function handleDeclinar() {
    if (!declinarModal) return
    setDeclinarGuardando(true)
    try {
      await rechazarMuestra(declinarModal.muestraId, declinarMotivo)
      setDeclinarModal(null)
      setDeclinarMotivo('')
      await refrescarMuestras()
    } finally {
      setDeclinarGuardando(false)
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 16, fontFamily: 'Montserrat, sans-serif' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><NavIcon name="lab" size={18} /> Solicitudes de Muestras</span>
      </h2>

      {muestras.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--tw-text-muted)', fontSize: 14 }}>
          Sin solicitudes de muestras
        </div>
      ) : muestras.map(m => (
        <div key={m.id} style={{ background: 'var(--tw-card2)', borderRadius: 12, padding: '14px 16px', marginBottom: 10, border: '1px solid var(--tw-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)' }}>{m.buyerNombre}</div>
              <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginTop: 2 }}>{m.loteNombre} · {m.pesoGramos}g</div>
              {m.notaComprador && <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginTop: 2, fontStyle: 'italic' }}>"{m.notaComprador}"</div>}
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: (badgeColor[m.estado] ?? '#888') + '22', color: badgeColor[m.estado] ?? '#888', border: `1px solid ${badgeColor[m.estado] ?? '#888'}44` }}>
              {estadoLabelCaf[m.estado] ?? m.estado}
            </span>
          </div>

          {m.estado === 'solicitada' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                onClick={() => responderMuestra(m.id, { estado: 'preparando' }).then(refrescarMuestras)}
                style={{ flex: 1, padding: '7px 0', borderRadius: 8, background: 'var(--tw-sage)', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                ✓ Aceptar
              </button>
              <button
                onClick={() => { setDeclinarModal({ muestraId: m.id }); setDeclinarMotivo('') }}
                style={{ flex: 1, padding: '7px 0', borderRadius: 8, background: 'var(--tw-error, #c95a4b)', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                ✕ Declinar
              </button>
            </div>
          )}

          {m.estado === 'preparando' && (
            <div style={{ marginTop: 8 }}>
              {despachoMuestraId === m.id ? (
                <div style={{ background: 'var(--tw-card)', border: '1.5px solid var(--tw-terra)', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Registrar despacho</div>
                  <input
                    type="text"
                    placeholder="Código de tracking"
                    value={despachoTracking}
                    onChange={e => setDespachoTracking(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-card2)', color: 'var(--tw-text)', fontSize: 12, boxSizing: 'border-box', marginBottom: 8 }}
                  />
                  <input
                    type="text"
                    placeholder="Agencia (OLVA, Shalom, Serpost…)"
                    value={despachoAgencia}
                    onChange={e => setDespachoAgencia(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-card2)', color: 'var(--tw-text)', fontSize: 12, boxSizing: 'border-box', marginBottom: 8 }}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={async () => {
                        if (!despachoTracking.trim() || !despachoAgencia.trim()) return
                        await responderMuestra(m.id, { estado: 'enviada', codigoTracking: despachoTracking.trim(), agenciaEnvio: despachoAgencia.trim() })
                        setDespachoMuestraId(null); setDespachoTracking(''); setDespachoAgencia('')
                        await refrescarMuestras()
                      }}
                      disabled={!despachoTracking.trim() || !despachoAgencia.trim()}
                      style={{ flex: 2, padding: '7px 0', borderRadius: 8, background: despachoTracking.trim() && despachoAgencia.trim() ? 'var(--tw-terra)' : '#444', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: despachoTracking.trim() && despachoAgencia.trim() ? 'pointer' : 'not-allowed' }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><NavIcon name="package" size={12} />Confirmar despacho</span>
                    </button>
                    <button
                      onClick={() => { setDespachoMuestraId(null); setDespachoTracking(''); setDespachoAgencia('') }}
                      style={{ flex: 1, padding: '7px 0', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => { setDespachoMuestraId(m.id); setDespachoTracking(''); setDespachoAgencia('') }}
                  style={{ width: '100%', padding: '7px 0', borderRadius: 8, background: 'var(--tw-terra)', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><NavIcon name="package" size={12} />Registrar despacho</span>
                </button>
              )}
            </div>
          )}

          {m.estado === 'enviada' && (
            <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginTop: 6 }}>
              Enviado por {m.agenciaEnvio} · Tracking: <strong style={{ color: 'var(--tw-text)' }}>{m.codigoTracking}</strong>
            </div>
          )}
        </div>
      ))}

      {/* Modal declinar */}
      {declinarModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 500, background: 'rgba(0,0,0,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: 'var(--tw-card)', borderRadius: 14, padding: 24, maxWidth: 400, width: '100%', boxShadow: '0 8px 32px rgba(0,0,0,.3)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Declinar muestra</h3>
            <textarea
              value={declinarMotivo}
              onChange={e => setDeclinarMotivo(e.target.value)}
              placeholder="Motivo (opcional)…"
              style={{ width: '100%', minHeight: 80, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-card2)', color: 'var(--tw-text)', fontSize: 12, fontFamily: 'Montserrat, sans-serif', resize: 'vertical', boxSizing: 'border-box', marginBottom: 16 }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setDeclinarModal(null)} style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'none', fontSize: 13, fontWeight: 600, color: 'var(--tw-text-muted)', cursor: 'pointer' }}>
                Cancelar
              </button>
              <button onClick={handleDeclinar} disabled={declinarGuardando} style={{ flex: 2, padding: '10px 0', borderRadius: 8, border: 'none', background: '#c95a4b', fontSize: 13, fontWeight: 700, color: '#fff', cursor: declinarGuardando ? 'not-allowed' : 'pointer', opacity: declinarGuardando ? 0.7 : 1 }}>
                {declinarGuardando ? 'Guardando...' : '✕ Confirmar declinar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Página pública exportable ────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMisMuestras: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="muestras">
      <MuestrasView />
    </CafLayout>
  )
}

export default CafMisMuestras
